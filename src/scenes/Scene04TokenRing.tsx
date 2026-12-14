import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Hash,
  PlusCircle,
  RotateCcw,
  Sparkles,
  Grid2x2,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import {
  RingNode,
  addNodeToRing,
  createRingNodes,
  findOwnerNode,
  hashPartitionKey,
} from '../sim/hashRing';
import { AnimatedPacketSpec, RingCanvas, polarToCartesian } from '../components/RingCanvas';

const PRESET_KEYS = [
  'user_alice',
  'order_404',
  'sensor_tokyo',
  'chat_general',
  'movie_inception',
  'trip_9921',
];

export const Scene04TokenRing: React.FC = () => {
  const [nodes, setNodes] = useState<RingNode[]>(() => createRingNodes(4));
  const [useVnodes, setUseVnodes] = useState(false);
  const [inputKey, setInputKey] = useState('user_alice');
  const [placedKeys, setPlacedKeys] = useState<string[]>([
    'user_alice',
    'order_404',
    'sensor_tokyo',
    'chat_general',
  ]);
  const [activeHash, setActiveHash] = useState(() => hashPartitionKey('user_alice'));
  const [packets, setPackets] = useState<AnimatedPacketSpec[]>([]);
  const [lastMovedNote, setLastMovedNote] = useState<string | null>(null);
  const [pktSeq, setPktSeq] = useState(0);

  const owner = useMemo(
    () => findOwnerNode(activeHash.tokenAngle, nodes, useVnodes),
    [activeHash, nodes, useVnodes]
  );

  // Count placed keys per node to show load balance
  const keysPerNode = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const n of nodes) counts[n.id] = 0;
    for (const k of placedKeys) {
      const h = hashPartitionKey(k);
      const o = findOwnerNode(h.tokenAngle, nodes, useVnodes);
      counts[o.id] = (counts[o.id] ?? 0) + 1;
    }
    return counts;
  }, [nodes, placedKeys, useVnodes]);

  const handleHashKey = (keyToHash: string) => {
    const clean = keyToHash.trim() || 'user_alice';
    const result = hashPartitionKey(clean);
    const targetOwner = findOwnerNode(result.tokenAngle, nodes, useVnodes);

    setInputKey(clean);
    setActiveHash(result);
    setLastMovedNote(null);
    setPlacedKeys((prev) => (prev.includes(clean) ? prev : [...prev, clean]));

    const nextSeq = pktSeq + 1;
    setPktSeq(nextSeq);
    const pinPos = polarToCartesian(210, 210, 420 * 0.36, result.tokenAngle);
    setPackets([
      {
        id: `hash-pin-${nextSeq}`,
        fromPoint: { x: 210, y: 210 },
        toPoint: pinPos,
        color: '#f59e0b',
        label: 'hash()',
        duration: 0.55,
      },
      {
        id: `hash-route-${nextSeq}`,
        fromPoint: pinPos,
        toNodeId: targetOwner.id,
        color: targetOwner.color,
        label: clean,
        delay: 0.5,
        duration: 0.7,
      },
    ]);
  };

  const handleAddNode = () => {
    if (nodes.length >= 8) return;
    const prevOwners = new Map(
      placedKeys.map((k) => [k, findOwnerNode(hashPartitionKey(k).tokenAngle, nodes, useVnodes).id])
    );
    const expanded = addNodeToRing(nodes);
    let moved = 0;
    for (const k of placedKeys) {
      const nextOwner = findOwnerNode(hashPartitionKey(k).tokenAngle, expanded, useVnodes).id;
      if (nextOwner !== prevOwners.get(k)) moved++;
    }
    setNodes(expanded);
    setLastMovedNote(
      `Added Node ${expanded.length}! Only ${moved} of ${placedKeys.length} existing key(s) needed to stream to the new node — zero global rehash!`
    );
  };

  const handleReset = () => {
    setNodes(createRingNodes(4));
    setUseVnodes(false);
    setPlacedKeys(['user_alice', 'order_404', 'sensor_tokyo', 'chat_general']);
    setActiveHash(hashPartitionKey('user_alice'));
    setLastMovedNote(null);
    setPackets([]);
  };

  const badges = Object.fromEntries(
    nodes.map((n) => [
      n.id,
      { text: `${keysPerNode[n.id] ?? 0} keys`, tone: 'violet' as const },
    ])
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Interactive Ring */}
      <div className="lg:col-span-6 rounded-2xl bg-slate-900/75 border border-slate-800 p-5 flex flex-col items-center">
        <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-mono uppercase tracking-wider text-cyan-400">
            Token Ring ({nodes.length} Nodes • {useVnodes ? `${nodes.length * 3} Vnodes` : '1 Token / Node'})
          </span>
          <span className="flex items-center gap-1 text-xs font-mono font-bold text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-full">
            <TrendingUp className="w-3.5 h-3.5" />
            ~{nodes.length * 15}k ops/sec (Linear!)
          </span>
        </div>

        <RingCanvas
          nodes={nodes}
          useVnodes={useVnodes}
          highlightedNodeIds={[owner.id]}
          tokenPin={{
            angle: activeHash.tokenAngle,
            label: `${Math.round(activeHash.tokenAngle)}°`,
            ownerNodeId: owner.id,
          }}
          packets={packets}
          nodeBadges={badges}
          centerLabel={{
            title: `${nodes.length} Nodes`,
            subtitle: 'Walk clockwise → Owner',
          }}
        />

        {/* Scaling Controls */}
        <div className="w-full mt-3 flex flex-wrap items-center justify-center gap-2">
          <button
            onClick={handleAddNode}
            disabled={nodes.length >= 8}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs sm:text-sm transition cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            Add Node (Scale Out)
          </button>
          <button
            onClick={() => setUseVnodes((v) => !v)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition cursor-pointer ${
              useVnodes
                ? 'bg-violet-500/25 border-violet-400 text-violet-200'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Grid2x2 className="w-4 h-4" />
            Vnodes: {useVnodes ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs sm:text-sm transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
        </div>

        {lastMovedNote && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full mt-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 px-3.5 py-2 text-xs text-emerald-200"
          >
            {lastMovedNote}
          </motion.div>
        )}
      </div>

      {/* Right: Murmur3 Partitioner Live Pipeline */}
      <div className="lg:col-span-6 space-y-4">
        {/* Custom Key Input */}
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5">
          <label className="block text-xs font-mono uppercase tracking-wider text-amber-400 mb-2">
            Try Any Partition Key (e.g. a Student’s Name!)
          </label>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleHashKey(inputKey);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value)}
              placeholder="e.g. user_alex"
              className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 focus:outline-none text-sm font-mono text-white"
            />
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition cursor-pointer shrink-0"
            >
              <Hash className="w-4 h-4" />
              Hash & Route
            </button>
          </form>

          {/* Quick Preset Keys */}
          <div className="flex flex-wrap gap-1.5 mt-3">
            {PRESET_KEYS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleHashKey(preset)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-xs font-mono text-slate-300 transition cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Step-by-Step Visual Pipeline */}
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-5">
          <div className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-3">
            How Cassandra Locates Data in O(1) Time
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="flex-1 rounded-xl bg-slate-950 border border-slate-700 p-3 text-center">
              <div className="text-[10px] font-mono text-slate-400 uppercase">1. Partition Key</div>
              <div className="text-sm font-mono font-bold text-white mt-1 truncate">
                "{activeHash.key}"
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500 self-center rotate-90 sm:rotate-0 shrink-0" />
            <div className="flex-1 rounded-xl bg-amber-950/35 border border-amber-500/40 p-3 text-center">
              <div className="text-[10px] font-mono text-amber-300 uppercase">2. Murmur3 Hash</div>
              <div className="text-sm font-mono font-bold text-amber-200 mt-1">
                {activeHash.tokenDisplay}
              </div>
              <div className="text-[10px] font-mono text-amber-400/80">
                Ring pos: {Math.round(activeHash.tokenAngle)}°
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500 self-center rotate-90 sm:rotate-0 shrink-0" />
            <div
              className="flex-1 rounded-xl border-2 p-3 text-center bg-slate-950"
              style={{ borderColor: owner.color }}
            >
              <div className="text-[10px] font-mono text-slate-400 uppercase">3. Owner Node</div>
              <div className="text-sm font-bold text-white mt-1">{owner.label}</div>
              <div className="text-[10px] font-mono text-slate-400">
                Clockwise next token
              </div>
            </div>
          </div>
        </div>

        {/* Beginner Explainer Card: Why Vnodes Matter */}
        <div className="rounded-2xl bg-violet-950/25 border border-violet-500/30 p-4 space-y-2">
          <div className="flex items-center gap-2 text-violet-300 font-bold text-sm">
            <Sparkles className="w-4 h-4" />
            <span>Why Virtual Nodes (Vnodes) Are Awesome</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            With <strong>1 token per server</strong>, adding a new node only relieves load from 1 neighbor. Turning <strong>Vnodes ON</strong> gives every physical server multiple slices around the ring, so data spreads evenly and recovery streams from <em>all</em> peers in parallel!
          </p>
        </div>
      </div>
    </div>
  );
};
