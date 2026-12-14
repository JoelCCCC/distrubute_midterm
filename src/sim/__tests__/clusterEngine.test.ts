import { describe, expect, it } from 'vitest';
import {
  computeQuorum,
  createClusterNodes,
  isStronglyConsistent,
  replayHintsForNode,
  requiredAcks,
  simulateRead,
  simulateWrite,
} from '../clusterEngine';
import { getReplicaNodes, hashPartitionKey } from '../hashRing';

describe('clusterEngine simulation', () => {
  it('computes quorum and R + W > N strong consistency accurately', () => {
    expect(computeQuorum(3)).toBe(2);
    expect(computeQuorum(5)).toBe(3);
    expect(requiredAcks('ONE', 3)).toBe(1);
    expect(requiredAcks('QUORUM', 3)).toBe(2);
    expect(requiredAcks('ALL', 3)).toBe(3);

    expect(isStronglyConsistent('QUORUM', 'QUORUM', 3)).toBe(true); // 2 + 2 > 3
    expect(isStronglyConsistent('ONE', 'ALL', 3)).toBe(true); // 1 + 3 > 3
    expect(isStronglyConsistent('ONE', 'QUORUM', 3)).toBe(false); // 1 + 2 <= 3
    expect(isStronglyConsistent('ONE', 'ONE', 3)).toBe(false); // 1 + 1 <= 3
  });

  it('stores Hinted Handoffs for down replicas and replays them on revival', () => {
    const nodes = createClusterNodes(6);
    const key = 'order_101';
    const replicas = getReplicaNodes(hashPartitionKey(key).tokenAngle, nodes, 3);
    const victimId = replicas[1].id;
    const coordinatorId = nodes.find((n) => n.id !== victimId)!.id;

    // Kill one replica
    nodes.find((n) => n.id === victimId)!.status = 'down';

    // Write with QUORUM (2 of 3) should still succeed and save a hint on coordinator
    const writeRes = simulateWrite(nodes, key, 'shipped', coordinatorId, 3, 'QUORUM');
    expect(writeRes.success).toBe(true);
    expect(writeRes.ackedIds).toHaveLength(2);
    expect(writeRes.hintedIds).toEqual([victimId]);

    const coordAfterWrite = writeRes.updatedNodes.find((n) => n.id === coordinatorId)!;
    expect(coordAfterWrite.hints).toHaveLength(1);

    // Revive victim -> hint should replay and sync data
    const replay = replayHintsForNode(writeRes.updatedNodes, victimId);
    expect(replay.replayedHints).toHaveLength(1);
    const revivedNode = replay.updatedNodes.find((n) => n.id === victimId)!;
    expect(revivedNode.status).toBe('up');
    expect(revivedNode.data[key]?.value).toBe('shipped');
    expect(replay.updatedNodes.find((n) => n.id === coordinatorId)!.hints).toHaveLength(0);
  });

  it('fails write when CL=ALL and one replica is down', () => {
    const nodes = createClusterNodes(6);
    const key = 'payment_7';
    const replicas = getReplicaNodes(hashPartitionKey(key).tokenAngle, nodes, 3);
    const downId = replicas[0].id;
    const coordId = nodes.find((n) => n.id !== downId)!.id;
    nodes.find((n) => n.id === downId)!.status = 'down';

    const res = simulateWrite(nodes, key, '$50', coordId, 3, 'ALL');
    expect(res.success).toBe(false);
    expect(res.required).toBe(3);
    expect(res.ackedIds).toHaveLength(2);
  });

  it('demonstrates stale read with ONE/ONE and Read Repair with QUORUM', () => {
    const nodes = createClusterNodes(6);
    const key = 'profile_alice';
    const replicas = getReplicaNodes(hashPartitionKey(key).tokenAngle, nodes, 3);
    const coordId = nodes[0].id;

    // Initial v1 write to all 3 replicas
    const w1 = simulateWrite(nodes, key, 'bio_v1', coordId, 3, 'ALL');
    // v2 write skips 2 replicas (simulating ONE write reaching 1 replica first)
    const w2 = simulateWrite(w1.updatedNodes, key, 'bio_v2', coordId, 3, 'ONE', {
      enableHints: false,
      skipReplicaIds: [replicas[1].id, replicas[2].id],
    });
    expect(w2.success).toBe(true);

    // Read ONE preferring stale replica -> returns stale v1!
    const rStale = simulateRead(w2.updatedNodes, key, coordId, 3, 'ONE', {
      preferStaleReplica: true,
    });
    expect(rStale.success).toBe(true);
    expect(rStale.isStaleRead).toBe(true);
    expect(rStale.returnedRecord?.value).toBe('bio_v1');

    // Read ALL -> sees v2 and triggers Read Repair on the 2 stale replicas!
    const rRepair = simulateRead(w2.updatedNodes, key, coordId, 3, 'ALL');
    expect(rRepair.success).toBe(true);
    expect(rRepair.isStaleRead).toBe(false);
    expect(rRepair.returnedRecord?.value).toBe('bio_v2');
    expect(rRepair.readRepairTriggered).toBe(true);
    expect(rRepair.staleReplicaIds).toHaveLength(2);
  });
});
