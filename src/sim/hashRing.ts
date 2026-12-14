export interface RingNode {
  id: string;
  label: string;
  angle: number; // 0..359 degrees
  color: string;
  status: 'up' | 'down';
  rack: string;
  vnodeAngles: number[];
}

export interface TokenHashResult {
  key: string;
  hash32: number;
  tokenAngle: number;
  tokenDisplay: string;
}

export interface TokenSlot {
  angle: number;
  nodeId: string;
  color: string;
}

export const NODE_PALETTE = [
  '#22d3ee', // cyan-400
  '#a78bfa', // violet-400
  '#34d399', // emerald-400
  '#fbbf24', // amber-400
  '#f472b6', // pink-400
  '#60a5fa', // blue-400
  '#fb923c', // orange-400
  '#2dd4bf', // teal-400
];

const RACKS = ['Rack-A', 'Rack-B', 'Rack-C'];

/**
 * Deterministic MurmurHash3 (32-bit x86) used to simulate Cassandra's Murmur3Partitioner.
 */
export function murmur3Hash32(input: string, seed = 0x9747b28c): number {
  let h1 = seed >>> 0;
  const c1 = 0xcc9e2d51;
  const c2 = 0x1b873593;
  const len = input.length;
  let i = 0;

  while (i + 4 <= len) {
    let k1 =
      (input.charCodeAt(i) & 0xff) |
      ((input.charCodeAt(i + 1) & 0xff) << 8) |
      ((input.charCodeAt(i + 2) & 0xff) << 16) |
      ((input.charCodeAt(i + 3) & 0xff) << 24);

    k1 = Math.imul(k1, c1);
    k1 = (k1 << 15) | (k1 >>> 17);
    k1 = Math.imul(k1, c2);

    h1 ^= k1;
    h1 = (h1 << 13) | (h1 >>> 19);
    h1 = Math.imul(h1, 5) + 0xe6546b64;
    i += 4;
  }

  let k1 = 0;
  const rem = len & 3;
  if (rem === 3) k1 ^= (input.charCodeAt(i + 2) & 0xff) << 16;
  if (rem >= 2) k1 ^= (input.charCodeAt(i + 1) & 0xff) << 8;
  if (rem >= 1) {
    k1 ^= input.charCodeAt(i) & 0xff;
    k1 = Math.imul(k1, c1);
    k1 = (k1 << 15) | (k1 >>> 17);
    k1 = Math.imul(k1, c2);
    h1 ^= k1;
  }

  h1 ^= len;
  h1 ^= h1 >>> 16;
  h1 = Math.imul(h1, 0x85ebca6b);
  h1 ^= h1 >>> 13;
  h1 = Math.imul(h1, 0xc2b2ae35);
  h1 ^= h1 >>> 16;

  return h1 >>> 0;
}

/**
 * Hashes a partition key into a deterministic position (0..359.99°) on the token ring
 * and produces a signed Cassandra-style token label.
 */
export function hashPartitionKey(key: string): TokenHashResult {
  const normalized = key.trim() || 'default_key';
  const hash32 = murmur3Hash32(normalized);
  const tokenAngle = Number(((hash32 / 0xffffffff) * 360).toFixed(2)) % 360;

  // Map 0..2^32-1 into a readable signed token range (-922..+922 × 10^16)
  const signedRatio = hash32 / 0xffffffff - 0.5; // -0.5 .. +0.5
  const signedVal = Math.round(signedRatio * 18446);
  const tokenDisplay = `${signedVal >= 0 ? '+' : ''}${signedVal.toLocaleString()}T`;

  return {
    key: normalized,
    hash32,
    tokenAngle,
    tokenDisplay,
  };
}

/**
 * Creates evenly spaced nodes around the token ring, each with 3 deterministic vnode tokens.
 */
export function createRingNodes(count: number): RingNode[] {
  const safeCount = Math.max(1, Math.min(count, 8));
  const step = 360 / safeCount;

  return Array.from({ length: safeCount }, (_, idx) => {
    const id = `node-${idx + 1}`;
    const angle = Number((idx * step).toFixed(2));
    // Deterministic spread of 3 virtual nodes per physical node
    const vnodeAngles = [
      angle,
      Number(((angle + 120 + idx * 7) % 360).toFixed(2)),
      Number(((angle + 240 + idx * 13) % 360).toFixed(2)),
    ];

    return {
      id,
      label: `Node ${idx + 1}`,
      angle,
      color: NODE_PALETTE[idx % NODE_PALETTE.length],
      status: 'up',
      rack: RACKS[idx % RACKS.length],
      vnodeAngles,
    };
  });
}

/**
 * Returns sorted token slots around the ring (either 1 token per node or 3 vnodes per node).
 */
export function getTokenSlots(nodes: RingNode[], useVnodes = false): TokenSlot[] {
  const slots: TokenSlot[] = [];
  for (const node of nodes) {
    if (useVnodes) {
      for (const angle of node.vnodeAngles) {
        slots.push({ angle, nodeId: node.id, color: node.color });
      }
    } else {
      slots.push({ angle: node.angle, nodeId: node.id, color: node.color });
    }
  }
  return slots.sort((a, b) => a.angle - b.angle);
}

/**
 * Finds the primary owning node for a given token angle by walking clockwise around the ring.
 */
export function findOwnerNode<T extends RingNode>(
  tokenAngle: number,
  nodes: T[],
  useVnodes = false
): T {
  if (nodes.length === 0) {
    throw new Error('Token ring must contain at least one node.');
  }

  const normalized = ((tokenAngle % 360) + 360) % 360;
  const slots = getTokenSlots(nodes, useVnodes);
  const matchedSlot = slots.find((slot) => slot.angle >= normalized) ?? slots[0];
  return nodes.find((n) => n.id === matchedSlot.nodeId) ?? nodes[0];
}

/**
 * Walks clockwise from tokenAngle to collect up to `rf` distinct physical replica nodes.
 */
export function getReplicaNodes<T extends RingNode>(
  tokenAngle: number,
  nodes: T[],
  rf: number,
  useVnodes = false
): T[] {
  if (nodes.length === 0) return [];
  const targetCount = Math.max(1, Math.min(rf, nodes.length));
  const normalized = ((tokenAngle % 360) + 360) % 360;
  const slots = getTokenSlots(nodes, useVnodes);

  let startIdx = slots.findIndex((slot) => slot.angle >= normalized);
  if (startIdx === -1) startIdx = 0;

  const seen = new Set<string>();
  const replicas: T[] = [];

  for (let offset = 0; offset < slots.length && replicas.length < targetCount; offset++) {
    const slot = slots[(startIdx + offset) % slots.length];
    if (!seen.has(slot.nodeId)) {
      const node = nodes.find((n) => n.id === slot.nodeId);
      if (node) {
        seen.add(slot.nodeId);
        replicas.push(node);
      }
    }
  }

  return replicas;
}

/**
 * Adds a new node cleanly into the ring by bisecting the largest gap (or spacing evenly).
 */
export function addNodeToRing(nodes: RingNode[]): RingNode[] {
  if (nodes.length >= 8) return nodes;
  const nextNum =
    nodes.reduce((max, n) => {
      const parsed = parseInt(n.id.replace('node-', ''), 10);
      return Number.isNaN(parsed) ? max : Math.max(max, parsed);
    }, 0) + 1;

  const sorted = [...nodes].sort((a, b) => a.angle - b.angle);
  let bestGap = -1;
  let insertAngle = 30;

  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i].angle;
    const next = i + 1 < sorted.length ? sorted[i + 1].angle : sorted[0].angle + 360;
    const gap = next - current;
    if (gap > bestGap) {
      bestGap = gap;
      insertAngle = Number(((current + gap / 2) % 360).toFixed(2));
    }
  }

  const newNode: RingNode = {
    id: `node-${nextNum}`,
    label: `Node ${nextNum}`,
    angle: insertAngle,
    color: NODE_PALETTE[(nextNum - 1) % NODE_PALETTE.length],
    status: 'up',
    rack: RACKS[(nextNum - 1) % RACKS.length],
    vnodeAngles: [
      insertAngle,
      Number(((insertAngle + 120 + nextNum * 7) % 360).toFixed(2)),
      Number(((insertAngle + 240 + nextNum * 13) % 360).toFixed(2)),
    ],
  };

  return [...nodes, newNode].sort((a, b) => a.angle - b.angle);
}
