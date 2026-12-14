import { describe, expect, it } from 'vitest';
import {
  addNodeToRing,
  createRingNodes,
  findOwnerNode,
  getReplicaNodes,
  hashPartitionKey,
} from '../hashRing';

describe('hashRing simulation engine', () => {
  it('hashes partition keys deterministically into 0..360 token angles', () => {
    const a1 = hashPartitionKey('user_alice');
    const a2 = hashPartitionKey('user_alice');
    const b = hashPartitionKey('user_bob');

    expect(a1.hash32).toBe(a2.hash32);
    expect(a1.tokenAngle).toBe(a2.tokenAngle);
    expect(a1.tokenAngle).toBeGreaterThanOrEqual(0);
    expect(a1.tokenAngle).toBeLessThan(360);
    expect(a1.hash32).not.toBe(b.hash32);
  });

  it('wraps clockwise around 360 degrees to find the owning node', () => {
    const nodes = createRingNodes(4); // angles: 0, 90, 180, 270
    expect(findOwnerNode(10, nodes).id).toBe('node-2'); // 90
    expect(findOwnerNode(90, nodes).id).toBe('node-2'); // exact match
    expect(findOwnerNode(355, nodes).id).toBe('node-1'); // wraps to 0
  });

  it('collects distinct clockwise replicas up to RF', () => {
    const nodes = createRingNodes(6);
    const replicas = getReplicaNodes(15, nodes, 3);
    expect(replicas).toHaveLength(3);
    expect(new Set(replicas.map((r) => r.id)).size).toBe(3);
    expect(replicas.map((r) => r.id)).toEqual(['node-2', 'node-3', 'node-4']);
  });

  it('never duplicates physical nodes when vnodes are enabled', () => {
    const nodes = createRingNodes(4);
    const replicas = getReplicaNodes(50, nodes, 3, true);
    expect(replicas).toHaveLength(3);
    expect(new Set(replicas.map((r) => r.id)).size).toBe(3);
  });

  it('adds a new node bisecting the largest gap', () => {
    const nodes = createRingNodes(4);
    const expanded = addNodeToRing(nodes);
    expect(expanded).toHaveLength(5);
    expect(expanded.some((n) => n.id === 'node-5')).toBe(true);
  });
});
