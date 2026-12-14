import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Zap,
  Skull,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Server,
  Crown,
} from 'lucide-react';

export const Scene02Comparison: React.FC = () => {
  const [primaryCrashed, setPrimaryCrashed] = useState(false);
  const [cassNode1Down, setCassNode1Down] = useState(false);
  const [sqlLoad, setSqlLoad] = useState(25);
  const [sqlAccepted, setSqlAccepted] = useState(12);
  const [sqlRejected, setSqlRejected] = useState(0);
  const [cassCounts, setCassCounts] = useState([3, 3, 3, 3]);
  const [pulseKey, setPulseKey] = useState(0);

  const sendWriteBurst = () => {
    setPulseKey((k) => k + 1);
    const burst = 8;

    if (primaryCrashed) {
      setSqlRejected((r) => r + burst);
    } else {
      setSqlAccepted((a) => a + burst);
      setSqlLoad((l) => Math.min(100, l + 28));
    }

    setCassCounts((prev) => {
      const next = [...prev];
      const liveIndices = cassNode1Down ? [1, 2, 3] : [0, 1, 2, 3];
      for (let i = 0; i < burst; i++) {
        const idx = liveIndices[i % liveIndices.length];
        next[idx] += 1;
      }
      return next;
    });
  };

  const toggleCrash = () => {
    const nextCrash = !primaryCrashed;
    setPrimaryCrashed(nextCrash);
    setCassNode1Down(nextCrash);
    if (!nextCrash) {
      setSqlLoad(35);
    }
  };

  const resetAll = () => {
    setPrimaryCrashed(false);
    setCassNode1Down(false);
    setSqlLoad(25);
    setSqlAccepted(12);
    setSqlRejected(0);
    setCassCounts([3, 3, 3, 3]);
  };

  const cassTotal = cassCounts.reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5">
      {/* Live Demo Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900/80 border border-slate-800 px-4 py-3">
        <div className="text-sm text-slate-300">
          <span className="font-bold text-white">Live Side-by-Side Test:</span> Send writes and crash 1 server in both databases.
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={sendWriteBurst}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm transition cursor-pointer"
          >
            <Zap className="w-4 h-4" />
            Send Write Burst (+8)
          </button>
          <button
            onClick={toggleCrash}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition cursor-pointer ${
              primaryCrashed
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                : 'bg-rose-500 hover:bg-rose-400 text-white'
            }`}
          >
            <Skull className="w-4 h-4" />
            {primaryCrashed ? 'Recover Crashed Server' : 'Crash Primary / Kill 1 Node'}
          </button>
          <button
            onClick={resetAll}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
        </div>
      </div>

      {/* Side-by-Side Visual Race */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* LEFT: Traditional Primary-Replica */}
        <div
          className={`rounded-2xl border p-5 transition ${
            primaryCrashed
              ? 'bg-rose-950/25 border-rose-500/60'
              : 'bg-slate-900/75 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-rose-400">
                Traditional Master-Slave (SQL / Primary-Replica)
              </span>
              <h2 className="text-lg font-bold text-white">Single Primary Bottleneck</h2>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold ${
                primaryCrashed
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  : sqlLoad > 75
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-slate-800 text-slate-300'
              }`}
            >
              {primaryCrashed ? 'WRITES BLOCKED!' : `CPU Load: ${sqlLoad}%`}
            </span>
          </div>

          {/* Architecture Visual */}
          <div className="flex flex-col items-center py-3 space-y-5">
            {/* Primary Node */}
            <motion.div
              key={`primary-${pulseKey}-${primaryCrashed}`}
              animate={
                primaryCrashed
                  ? { x: [0, -6, 6, -4, 4, 0] }
                  : { scale: [1, 1.04, 1] }
              }
              transition={{ duration: 0.35 }}
              className={`w-full max-w-xs rounded-xl border-2 p-4 text-center relative ${
                primaryCrashed
                  ? 'bg-rose-950/60 border-rose-500 text-rose-200'
                  : sqlLoad > 75
                    ? 'bg-amber-950/40 border-amber-400 text-amber-100'
                    : 'bg-slate-800/90 border-blue-400 text-white'
              }`}
            >
              <div className="flex items-center justify-center gap-2 font-bold text-sm">
                <Crown className="w-4 h-4 text-amber-400" />
                <span>PRIMARY (All Writes Go Here)</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-slate-950 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    primaryCrashed
                      ? 'bg-rose-500 w-full'
                      : sqlLoad > 75
                        ? 'bg-amber-400'
                        : 'bg-blue-400'
                  }`}
                  style={{ width: primaryCrashed ? '100%' : `${sqlLoad}%` }}
                />
              </div>
              <p className="text-xs font-mono mt-2">
                {primaryCrashed
                  ? 'OFFLINE — Failover Election in Progress!'
                  : `Accepted: ${sqlAccepted} writes`}
              </p>
            </motion.div>

            {/* Read-only Replicas */}
            <div className="grid grid-cols-3 gap-3 w-full">
              {['Read Replica 1', 'Read Replica 2', 'Read Replica 3'].map((name) => (
                <div
                  key={name}
                  className="rounded-xl bg-slate-950/80 border border-slate-700/80 p-3 text-center"
                >
                  <Server className="w-4 h-4 text-slate-400 mx-auto mb-1" />
                  <div className="text-xs font-semibold text-slate-300">{name}</div>
                  <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                    Read-Only
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Status Footer */}
          <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
            {primaryCrashed ? (
              <span className="flex items-center gap-1.5 text-rose-400 font-semibold">
                <AlertTriangle className="w-4 h-4" />
                Downtime! {sqlRejected} writes rejected while waiting for failover.
              </span>
            ) : (
              <span className="text-slate-400">
                Single point of failure; vertical scaling hits hardware limits.
              </span>
            )}
          </div>
        </div>

        {/* RIGHT: Apache Cassandra Peer-to-Peer */}
        <div className="rounded-2xl bg-slate-900/75 border border-emerald-500/35 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                Apache Cassandra (Masterless Peer-to-Peer)
              </span>
              <h2 className="text-lg font-bold text-white">Every Node Can Write</h2>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
              100% AVAILABLE • 0 REJECTED
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 py-3">
            {cassCounts.map((count, idx) => {
              const isDown = idx === 0 && cassNode1Down;
              return (
                <motion.div
                  key={`cass-${idx}-${pulseKey}`}
                  animate={!isDown ? { scale: [1, 1.03, 1] } : {}}
                  transition={{ duration: 0.3, delay: idx * 0.05 }}
                  className={`rounded-xl border-2 p-3.5 transition ${
                    isDown
                      ? 'bg-rose-950/40 border-rose-500/70 border-dashed text-rose-300'
                      : 'bg-slate-800/80 border-emerald-400/70 text-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">Node {idx + 1}</span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                        isDown
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {isDown ? 'DOWN' : 'READ + WRITE'}
                    </span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-slate-950 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isDown ? 'bg-rose-500/40 w-1/4' : 'bg-cyan-400'
                      }`}
                      style={{ width: isDown ? '0%' : `${Math.min(100, count * 6)}%` }}
                    />
                  </div>
                  <p className="text-xs font-mono text-slate-300 mt-2">
                    {isDown
                      ? 'Bypassed automatically'
                      : `Handled: ${count} writes (low load)`}
                  </p>
                </motion.div>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              {cassNode1Down
                ? `Node 1 is down, yet all ${cassTotal} writes succeeded seamlessly on Peers 2–4!`
                : `Total ${cassTotal} writes spread evenly across all 4 equal peers.`}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Row: CAP Theorem + Database Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* CAP Theorem Triangle */}
        <div className="lg:col-span-4 rounded-2xl bg-slate-900/70 border border-slate-800 p-4 flex flex-col items-center justify-center">
          <p className="text-xs font-mono uppercase tracking-wider text-cyan-400 mb-2">
            CAP Theorem Position
          </p>
          <svg viewBox="0 0 260 185" className="w-full max-w-[250px] h-auto">
            <polygon
              points="130,22 36,158 224,158"
              fill="rgba(15,23,42,0.7)"
              stroke="#334155"
              strokeWidth="2.5"
            />
            {/* Highlight AP Edge */}
            <line
              x1="36"
              y1="158"
              x2="224"
              y2="158"
              stroke="#22d3ee"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="130" cy="22" r="14" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
            <text x="130" y="26" textAnchor="middle" className="fill-slate-300 text-[12px] font-bold">
              C
            </text>
            <text x="130" y="10" textAnchor="middle" className="fill-slate-400 text-[9px]">
              Consistency
            </text>

            <circle cx="36" cy="158" r="15" fill="#0891b2" stroke="#67e8f9" strokeWidth="2" />
            <text x="36" y="162" textAnchor="middle" className="fill-white text-[12px] font-bold">
              A
            </text>
            <text x="36" y="182" textAnchor="middle" className="fill-cyan-300 text-[9px] font-semibold">
              Availability
            </text>

            <circle cx="224" cy="158" r="15" fill="#0891b2" stroke="#67e8f9" strokeWidth="2" />
            <text x="224" y="162" textAnchor="middle" className="fill-white text-[12px] font-bold">
              P
            </text>
            <text x="224" y="182" textAnchor="middle" className="fill-cyan-300 text-[9px] font-semibold">
              Partition Tol.
            </text>

            {/* Cassandra Badge on AP edge */}
            <rect x="65" y="130" width="130" height="24" rx="12" fill="#0e7490" stroke="#22d3ee" />
            <text x="130" y="145" textAnchor="middle" className="fill-white text-[10px] font-bold">
              Cassandra (AP + Tunable C)
            </text>
          </svg>
        </div>

        {/* Comparison Table */}
        <div className="lg:col-span-8 rounded-2xl bg-slate-900/70 border border-slate-800 p-4 overflow-x-auto">
          <p className="text-xs font-mono uppercase tracking-wider text-cyan-400 mb-3">
            Quick Comparison vs. Other Databases
          </p>
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px] uppercase">
                <th className="py-2 pr-3">Feature</th>
                <th className="py-2 px-3">SQL (PostgreSQL / MySQL)</th>
                <th className="py-2 px-3">Document (MongoDB)</th>
                <th className="py-2 pl-3 text-cyan-300">Apache Cassandra</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-200">
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-slate-300">Architecture</td>
                <td className="py-2.5 px-3 text-slate-400">Primary-Replica</td>
                <td className="py-2.5 px-3 text-slate-400">Primary-Secondary shards</td>
                <td className="py-2.5 pl-3 text-emerald-300 font-semibold">Masterless Peer-to-Peer Ring</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-slate-300">Write Scaling</td>
                <td className="py-2.5 px-3 text-slate-400">Vertical (bigger server)</td>
                <td className="py-2.5 px-3 text-slate-400">Horizontal via sharding</td>
                <td className="py-2.5 pl-3 text-emerald-300 font-semibold">Linear Horizontal (just add nodes)</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-slate-300">Single Point of Failure</td>
                <td className="py-2.5 px-3 text-rose-300">Primary node failover</td>
                <td className="py-2.5 px-3 text-amber-300">Shard primary election</td>
                <td className="py-2.5 pl-3 text-emerald-300 font-semibold">None (Always-On)</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-slate-300">JOINs & ACID</td>
                <td className="py-2.5 px-3 text-emerald-300">Full JOINs + Multi-row ACID</td>
                <td className="py-2.5 px-3 text-slate-300">Limited lookups & txns</td>
                <td className="py-2.5 pl-3 text-amber-300">No JOINs (Query-first tables)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
