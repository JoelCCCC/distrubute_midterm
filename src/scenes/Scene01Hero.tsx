import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Zap,
  ShieldCheck,
  TrendingUp,
  Globe2,
  Play,
  Pause,
  Flame,
  Lightbulb,
} from 'lucide-react';
import { createRingNodes } from '../sim/hashRing';
import { AnimatedPacketSpec, RingCanvas } from '../components/RingCanvas';

const INITIAL_NODES = createRingNodes(6);
const WORKLOADS = [
  { label: 'Netflix Play', color: '#f43f5e' },
  { label: 'Discord Msg', color: '#a78bfa' },
  { label: 'IoT Temp', color: '#34d399' },
  { label: 'Uber Ping', color: '#22d3ee' },
];

export const Scene01Hero: React.FC = () => {
  const [streaming, setStreaming] = useState(true);
  const [packets, setPackets] = useState<AnimatedPacketSpec[]>([]);
  const [nodeCounts, setNodeCounts] = useState<Record<string, number>>({
    'node-1': 12,
    'node-2': 14,
    'node-3': 11,
    'node-4': 13,
    'node-5': 12,
    'node-6': 15,
  });
  const [opsPerSec, setOpsPerSec] = useState(42000);
  const seqRef = useRef(0);

  const fireBatch = (count: number, boostOps = false) => {
    const newPackets: AnimatedPacketSpec[] = [];
    const increments: Record<string, number> = {};

    for (let i = 0; i < count; i++) {
      seqRef.current += 1;
      const targetNode = INITIAL_NODES[seqRef.current % INITIAL_NODES.length];
      const workload = WORKLOADS[seqRef.current % WORKLOADS.length];
      increments[targetNode.id] = (increments[targetNode.id] ?? 0) + 1;

      newPackets.push({
        id: `hero-pkt-${seqRef.current}`,
        fromPoint: { x: 210, y: 210 },
        toNodeId: targetNode.id,
        color: workload.color,
        label: count <= 4 ? workload.label : undefined,
        delay: i * 0.06,
        duration: 0.85,
      });
    }

    setPackets(newPackets);
    setNodeCounts((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(increments)) {
        next[k] = (next[k] ?? 0) + v;
      }
      return next;
    });

    if (boostOps) {
      setOpsPerSec(185000);
      setTimeout(() => setOpsPerSec(48000), 1600);
    }
  };

  useEffect(() => {
    if (!streaming) return;
    const timer = setInterval(() => {
      fireBatch(2);
    }, 1150);
    return () => clearInterval(timer);
  }, [streaming]);

  const badges = Object.fromEntries(
    INITIAL_NODES.map((n) => [
      n.id,
      { text: `${nodeCounts[n.id] ?? 0} ops`, tone: 'cyan' as const },
    ])
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      {/* Left: Animated Hero Token Ring */}
      <div className="lg:col-span-6 rounded-2xl bg-slate-900/70 border border-slate-800 p-5 flex flex-col items-center">
        <div className="w-full flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-mono text-emerald-300 uppercase tracking-wider">
              6 Equal Peer Nodes • Masterless Ring
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-mono font-bold">
            ~{opsPerSec.toLocaleString()} writes/sec
          </span>
        </div>

        <RingCanvas
          nodes={INITIAL_NODES}
          packets={packets}
          nodeBadges={badges}
          centerLabel={{
            title: 'No Master',
            subtitle: 'Every node accepts writes',
          }}
        />

        {/* Live Action Controls */}
        <div className="w-full mt-3 flex flex-wrap items-center justify-center gap-2.5">
          <button
            onClick={() => fireBatch(12, true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-slate-950 font-bold text-sm shadow-lg shadow-cyan-500/20 transition cursor-pointer"
          >
            <Flame className="w-4 h-4" />
            Simulate Traffic Spike
          </button>
          <button
            onClick={() => setStreaming((s) => !s)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-medium transition cursor-pointer"
          >
            {streaming ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {streaming ? 'Pause Stream' : 'Resume Stream'}
          </button>
        </div>
      </div>

      {/* Right: Beginner Explanation & Pillars */}
      <div className="lg:col-span-6 space-y-4">
        {/* Real-world Analogy */}
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm mb-1">
            <Lightbulb className="w-4 h-4" />
            <span>Simple Mental Model</span>
          </div>
          <p className="text-sm text-amber-100/90 leading-relaxed">
            Imagine a library with <strong>one boss librarian</strong> — if 10,000 students show up or the boss gets sick, everything stops.{' '}
            <strong>Apache Cassandra</strong> is a <strong>circle of equal teammates</strong>: you can hand your request to <em>any</em> teammate and it still works even if several go offline.
          </p>
        </div>

        {/* 4 Core Superpowers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            {
              icon: ShieldCheck,
              title: 'Always-On (No SPOF)',
              desc: 'Masterless peer-to-peer design means no single server crash can take down the database.',
              accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
            },
            {
              icon: TrendingUp,
              title: 'Linear Scalability',
              desc: 'Need 2× throughput or storage? Add 2× commodity nodes — zero downtime, no re-architecting.',
              accent: 'text-cyan-400 bg-cyan-500/15 border-cyan-500/30',
            },
            {
              icon: Zap,
              title: 'Blazing-Fast Writes',
              desc: 'Append-only storage engine writes straight to memory + sequential log without random disk seeks.',
              accent: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
            },
            {
              icon: Globe2,
              title: 'Multi-Datacenter Native',
              desc: 'Replicate seamlessly across continents so users everywhere get low latency and disaster survival.',
              accent: 'text-violet-400 bg-violet-500/15 border-violet-500/30',
            },
          ].map((item, idx) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.08 }}
              className="rounded-xl bg-slate-900/80 border border-slate-800 p-4 hover:border-slate-700 transition"
            >
              <div
                className={`w-9 h-9 rounded-lg border flex items-center justify-center mb-2.5 ${item.accent}`}
              >
                <item.icon className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-white">{item.title}</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>

        {/* Who Uses Cassandra */}
        <div className="rounded-xl bg-slate-900/60 border border-slate-800 px-4 py-3">
          <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">
            Trusted at Massive Scale By
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              'Netflix (Viewing History)',
              'Discord (Trillions of Msgs)',
              'Apple (100k+ Nodes)',
              'Uber (Trip Logs)',
              'Spotify & IoT Telemetry',
            ].map((brand) => (
              <span
                key={brand}
                className="px-2.5 py-1 rounded-lg bg-slate-800/90 border border-slate-700/70 text-xs text-slate-200 font-medium"
              >
                {brand}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
