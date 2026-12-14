import {
  RingNode,
  createRingNodes,
  getReplicaNodes,
  hashPartitionKey,
} from './hashRing';

export type ConsistencyLevel = 'ONE' | 'QUORUM' | 'ALL';

export interface StoredRecord {
  key: string;
  value: string;
  version: number;
  timestamp: number;
}

export interface HintRecord {
  id: string;
  targetNodeId: string;
  storedOnNodeId: string;
  key: string;
  value: string;
  version: number;
  timestamp: number;
}

export interface ClusterNode extends RingNode {
  data: Record<string, StoredRecord>;
  hints: HintRecord[];
}

export interface WriteSimulationResult {
  success: boolean;
  key: string;
  value: string;
  version: number;
  tokenAngle: number;
  tokenDisplay: string;
  coordinatorId: string;
  replicaIds: string[];
  ackedIds: string[];
  failedIds: string[];
  hintedIds: string[];
  required: number;
  reason: string;
  updatedNodes: ClusterNode[];
}

export interface ReadSimulationResult {
  success: boolean;
  key: string;
  tokenAngle: number;
  coordinatorId: string;
  replicaIds: string[];
  queriedIds: string[];
  respondingIds: string[];
  required: number;
  returnedRecord: StoredRecord | null;
  latestClusterVersion: number;
  isStaleRead: boolean;
  staleReplicaIds: string[];
  readRepairTriggered: boolean;
  reason: string;
  repairedNodes: ClusterNode[];
}

export interface HintReplayResult {
  revivedNodeId: string;
  replayedHints: HintRecord[];
  updatedNodes: ClusterNode[];
}

export function createClusterNodes(count = 6): ClusterNode[] {
  return createRingNodes(count).map((node) => ({
    ...node,
    data: {},
    hints: [],
  }));
}

export function computeQuorum(rf: number): number {
  return Math.floor(rf / 2) + 1;
}

export function requiredAcks(level: ConsistencyLevel, rf: number): number {
  switch (level) {
    case 'ONE':
      return 1;
    case 'QUORUM':
      return computeQuorum(rf);
    case 'ALL':
      return rf;
  }
}

export function isStronglyConsistent(
  readCL: ConsistencyLevel,
  writeCL: ConsistencyLevel,
  rf: number
): boolean {
  return requiredAcks(readCL, rf) + requiredAcks(writeCL, rf) > rf;
}

function cloneNodes(nodes: ClusterNode[]): ClusterNode[] {
  return nodes.map((n) => ({
    ...n,
    data: { ...n.data },
    hints: [...n.hints],
  }));
}

export interface SimulateWriteOptions {
  enableHints?: boolean;
  skipReplicaIds?: string[]; // Simulates a temporarily slow/lagging replica
  timestamp?: number;
}

export function simulateWrite(
  nodes: ClusterNode[],
  key: string,
  value: string,
  coordinatorId: string,
  rf: number,
  writeCL: ConsistencyLevel,
  options: SimulateWriteOptions = {}
): WriteSimulationResult {
  const { enableHints = true, skipReplicaIds = [], timestamp = Date.now() } = options;
  const hashed = hashPartitionKey(key);
  const updatedNodes = cloneNodes(nodes);

  const coordinator = updatedNodes.find((n) => n.id === coordinatorId);
  const replicas = getReplicaNodes(hashed.tokenAngle, updatedNodes, rf);
  const replicaIds = replicas.map((r) => r.id);
  const required = requiredAcks(writeCL, Math.min(rf, updatedNodes.length));

  if (!coordinator || coordinator.status === 'down') {
    return {
      success: false,
      key: hashed.key,
      value,
      version: 0,
      tokenAngle: hashed.tokenAngle,
      tokenDisplay: hashed.tokenDisplay,
      coordinatorId,
      replicaIds,
      ackedIds: [],
      failedIds: replicaIds,
      hintedIds: [],
      required,
      reason: `Coordinator ${coordinatorId} is DOWN. In Cassandra, clients automatically route to any other live node.`,
      updatedNodes,
    };
  }

  // Determine next logical version for this key across cluster
  let maxVersion = 0;
  for (const node of updatedNodes) {
    const existing = node.data[hashed.key];
    if (existing && existing.version > maxVersion) {
      maxVersion = existing.version;
    }
  }
  const nextVersion = maxVersion + 1;

  const ackedIds: string[] = [];
  const failedIds: string[] = [];
  const hintedIds: string[] = [];

  for (const replica of replicas) {
    const isDropped = skipReplicaIds.includes(replica.id);
    if (replica.status === 'up' && !isDropped) {
      replica.data[hashed.key] = {
        key: hashed.key,
        value,
        version: nextVersion,
        timestamp,
      };
      ackedIds.push(replica.id);
    } else {
      failedIds.push(replica.id);
      if (enableHints) {
        coordinator.hints.push({
          id: `hint-${hashed.key}-v${nextVersion}-${replica.id}`,
          targetNodeId: replica.id,
          storedOnNodeId: coordinator.id,
          key: hashed.key,
          value,
          version: nextVersion,
          timestamp,
        });
        hintedIds.push(replica.id);
      }
    }
  }

  const success = ackedIds.length >= required;
  const reason = success
    ? `Write ACKed (${ackedIds.length}/${required} needed for ${writeCL}).${
        hintedIds.length > 0
          ? ` Saved ${hintedIds.length} hint(s) on ${coordinator.label} for unreachable replica(s).`
          : ''
      }`
    : `Write FAILED (UnavailableException): only ${ackedIds.length} replica(s) ACKed, but ${writeCL} requires ${required}.`;

  return {
    success,
    key: hashed.key,
    value,
    version: nextVersion,
    tokenAngle: hashed.tokenAngle,
    tokenDisplay: hashed.tokenDisplay,
    coordinatorId,
    replicaIds,
    ackedIds,
    failedIds,
    hintedIds,
    required,
    reason,
    updatedNodes,
  };
}

export interface SimulateReadOptions {
  /** If true, picks the stalest live replicas first when R < N (great for demonstrating eventual consistency). */
  preferStaleReplica?: boolean;
  /** If true, automatically repairs stale queried replicas via Read Repair. */
  applyReadRepair?: boolean;
}

export function simulateRead(
  nodes: ClusterNode[],
  key: string,
  coordinatorId: string,
  rf: number,
  readCL: ConsistencyLevel,
  options: SimulateReadOptions = {}
): ReadSimulationResult {
  const { preferStaleReplica = false, applyReadRepair = true } = options;
  const hashed = hashPartitionKey(key);
  const repairedNodes = cloneNodes(nodes);
  const replicas = getReplicaNodes(hashed.tokenAngle, repairedNodes, rf);
  const replicaIds = replicas.map((r) => r.id);
  const required = requiredAcks(readCL, Math.min(rf, repairedNodes.length));

  const coordinator = repairedNodes.find((n) => n.id === coordinatorId);
  if (!coordinator || coordinator.status === 'down') {
    return {
      success: false,
      key: hashed.key,
      tokenAngle: hashed.tokenAngle,
      coordinatorId,
      replicaIds,
      queriedIds: [],
      respondingIds: [],
      required,
      returnedRecord: null,
      latestClusterVersion: 0,
      isStaleRead: false,
      staleReplicaIds: [],
      readRepairTriggered: false,
      reason: `Coordinator ${coordinatorId} is DOWN. Pick any live node to coordinate the read.`,
      repairedNodes,
    };
  }

  let latestClusterVersion = 0;
  for (const r of replicas) {
    const rec = r.data[hashed.key];
    if (rec && rec.version > latestClusterVersion) {
      latestClusterVersion = rec.version;
    }
  }

  const liveReplicas = replicas.filter((r) => r.status === 'up');
  const orderedReplicas = [...liveReplicas].sort((a, b) => {
    const va = a.data[hashed.key]?.version ?? 0;
    const vb = b.data[hashed.key]?.version ?? 0;
    return preferStaleReplica ? va - vb : vb - va;
  });

  const queriedReplicas = orderedReplicas.slice(0, required);
  const queriedIds = queriedReplicas.map((r) => r.id);

  if (queriedReplicas.length < required) {
    return {
      success: false,
      key: hashed.key,
      tokenAngle: hashed.tokenAngle,
      coordinatorId,
      replicaIds,
      queriedIds,
      respondingIds: queriedIds,
      required,
      returnedRecord: null,
      latestClusterVersion,
      isStaleRead: false,
      staleReplicaIds: [],
      readRepairTriggered: false,
      reason: `Read FAILED (UnavailableException): only ${liveReplicas.length} replica(s) UP, but ${readCL} requires ${required}.`,
      repairedNodes,
    };
  }

  // Last-Write-Wins across queried replicas
  let winningRecord: StoredRecord | null = null;
  for (const r of queriedReplicas) {
    const rec = r.data[hashed.key];
    if (rec && (!winningRecord || rec.version > winningRecord.version)) {
      winningRecord = rec;
    }
  }

  const staleReplicaIds: string[] = [];
  if (winningRecord) {
    for (const r of queriedReplicas) {
      const rec = r.data[hashed.key];
      if (!rec || rec.version < winningRecord.version) {
        staleReplicaIds.push(r.id);
        if (applyReadRepair) {
          r.data[hashed.key] = { ...winningRecord };
        }
      }
    }
  }

  const returnedVersion = winningRecord?.version ?? 0;
  const isStaleRead = latestClusterVersion > 0 && returnedVersion < latestClusterVersion;
  const readRepairTriggered = staleReplicaIds.length > 0;

  let reason = '';
  if (!winningRecord) {
    reason = `Read succeeded (${queriedReplicas.length}/${required} for ${readCL}), but key "${hashed.key}" was not found.`;
  } else if (isStaleRead) {
    reason = `Stale read! Returned v${winningRecord.version} ("${winningRecord.value}") while newer v${latestClusterVersion} exists on another replica because R + W ≤ N.`;
  } else if (readRepairTriggered) {
    reason = `Read succeeded with latest v${winningRecord.version} ("${winningRecord.value}") and triggered Read Repair on ${staleReplicaIds.length} stale replica(s)!`;
  } else {
    reason = `Read succeeded (${queriedReplicas.length}/${required} for ${readCL}): returned latest v${winningRecord.version} ("${winningRecord.value}").`;
  }

  return {
    success: true,
    key: hashed.key,
    tokenAngle: hashed.tokenAngle,
    coordinatorId,
    replicaIds,
    queriedIds,
    respondingIds: queriedIds,
    required,
    returnedRecord: winningRecord,
    latestClusterVersion,
    isStaleRead,
    staleReplicaIds,
    readRepairTriggered,
    reason,
    repairedNodes,
  };
}

/**
 * Brings a DOWN node back UP and replays any pending Hinted Handoffs stored for it.
 */
export function replayHintsForNode(
  nodes: ClusterNode[],
  revivedNodeId: string
): HintReplayResult {
  const updatedNodes = cloneNodes(nodes);
  const target = updatedNodes.find((n) => n.id === revivedNodeId);
  if (!target) {
    return { revivedNodeId, replayedHints: [], updatedNodes };
  }

  target.status = 'up';
  const replayedHints: HintRecord[] = [];

  for (const node of updatedNodes) {
    const matching = node.hints.filter((h) => h.targetNodeId === revivedNodeId);
    if (matching.length > 0) {
      node.hints = node.hints.filter((h) => h.targetNodeId !== revivedNodeId);
      for (const hint of matching) {
        const existing = target.data[hint.key];
        if (!existing || hint.version > existing.version) {
          target.data[hint.key] = {
            key: hint.key,
            value: hint.value,
            version: hint.version,
            timestamp: hint.timestamp,
          };
        }
        replayedHints.push(hint);
      }
    }
  }

  return {
    revivedNodeId,
    replayedHints,
    updatedNodes,
  };
}
