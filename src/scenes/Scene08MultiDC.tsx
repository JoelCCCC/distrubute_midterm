import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Globe2,
  Send,
  AlertOctagon,
  CheckCircle2,
  XCircle,
  Zap,
} from 'lucide-react';

export const Scene08MultiDC: React.FC = () => {
  const [usDown, setUsDown] = useState(false);
  const [animDir, setAnimDir] = useState<'eu-to-us' | 'us-to-eu' | null>(null);
  const [animSeq, setAnimSeq] = useState(0);
  const [log, setLog] = useState<string>(
    'Click a regional write to see fast LOCAL_QUORUM (~4ms) plus async cross-ocean replication!'
  );

  const fireWrite = (origin: 'eu' | 'us') => {
    if (origin === 'us' && usDown) {
      setLog(
        'US-East datacenter is offline! Traffic automatically fails over to EU-West with zero data loss.'
      );
      return;
    }
    setAnimSeq((s) => s + 1);
    setAnimDir(origin === 'eu' ? 'eu-to-us' : 'us-to-eu');
    if (origin === 'eu') {
      setLog(
        usDown
          ? 'EU User wrote with LOCAL_QUORUM → ACKed in 4ms! EU-West stays 100% online while US-East is down (hints queued).'
          : 'EU User wrote with LOCAL_QUORUM → Instant 4ms ACK in EU-West, then asynchronously replicated across the Atlantic to US-East!'
      );
    } else {
      setLog(
        'US User wrote with LOCAL_QUORUM → Instant 4ms ACK in US-East, then asynchronously replicated across the Atlantic to EU-West!'
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Interactive Multi-Datacenter Diagram */}
      <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Globe2 className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="text-base font-bold text-white">
                Active-Active Multi-Datacenter Cluster
              </h2>
              <p className="text-xs text-slate-400">
                Both regions accept reads & writes simultaneously using{' '}
                <code className="text-cyan-300">LOCAL_QUORUM</code>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => fireWrite('us')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              US User Write (LOCAL_QUORUM)
            </button>
            <button
              onClick={() => fireWrite('eu')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-bold text-xs transition cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              EU User Write (LOCAL_QUORUM)
            </button>
            <button
              onClick={() => {
                setUsDown((d) => !d);
                setLog(
                  !usDown
                    ? 'US-East datacenter outage simulated! Notice EU-West keeps serving users with 0ms interruption.'
                    : 'US-East datacenter restored and syncing back with EU-West!'
                );
              }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs transition cursor-pointer ${
                usDown
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-rose-500 hover:bg-rose-400 text-white'
              }`}
            >
              <AlertOctagon className="w-3.5 h-3.5" />
              {usDown ? 'Restore US-East DC' : 'Simulate US-East Outage'}
            </button>
          </div>
        </div>

        {/* SVG Two-Region Diagram */}
        <div className="w-full overflow-x-auto">
          <svg viewBox="0 0 760 220" className="w-full max-w-4xl mx-auto h-auto">
            {/* US-East Region Box */}
            <rect
              x="24"
              y="20"
              width="260"
              height="180"
              rx="18"
              fill={usDown ? 'rgba(136,19,55,0.22)' : 'rgba(15,23,42,0.85)'}
              stroke={usDown ? '#f43f5e' : '#0891b2'}
              strokeWidth="2"
              strokeDasharray={usDown ? '6 4' : undefined}
            />
            <text x="154" y="45" textAnchor="middle" className="fill-cyan-300 text-[13px] font-bold">
              US-East (Virginia) {usDown ? '— OFFLINE' : '• RF=3'}
            </text>

            {/* US Mini Ring */}
            <circle cx="154" cy="122" r="46" fill="none" stroke="#1e293b" strokeWidth="5" />
            {[
              { x: 154, y: 76, lbl: 'US1' },
              { x: 194, y: 145, lbl: 'US2' },
              { x: 114, y: 145, lbl: 'US3' },
            ].map((n) => (
              <g key={n.lbl}>
                <circle
                  cx={n.x}
                  cy={n.y}
                  r="18"
                  fill={usDown ? '#2a1219' : '#0f172a'}
                  stroke={usDown ? '#f43f5e' : '#22d3ee'}
                  strokeWidth="2.5"
                />
                <text
                  x={n.x}
                  y={n.y + 4}
                  textAnchor="middle"
                  className={`text-[10px] font-bold ${usDown ? 'fill-rose-400' : 'fill-white'}`}
                >
                  {n.lbl}
                </text>
              </g>
            ))}

            {/* Cross-Atlantic WAN Link */}
            <line
              x1="284"
              y1="115"
              x2="476"
              y2="115"
              stroke="#475569"
              strokeWidth="2.5"
              strokeDasharray="6 6"
            />
            <text x="380" y="96" textAnchor="middle" className="fill-slate-400 text-[11px] font-mono">
              Async WAN Replication
            </text>
            <text x="380" y="138" textAnchor="middle" className="fill-emerald-400 text-[10px] font-mono">
              Users never wait on ~95ms ocean RTT!
            </text>

            {/* Animated Cross-DC Packet */}
            {animDir && !usDown && (
              <motion.circle
                key={`wan-${animSeq}`}
                r="8"
                fill={animDir === 'eu-to-us' ? '#a78bfa' : '#22d3ee'}
                stroke="#020617"
                strokeWidth="2"
                initial={{
                  cx: animDir === 'eu-to-us' ? 476 : 284,
                  cy: 115,
                  opacity: 0,
                }}
                animate={{
                  cx: animDir === 'eu-to-us' ? [476, 284] : [284, 476],
                  cy: 115,
                  opacity: [0, 1, 1, 0],
                }}
                transition={{ duration: 1.15, ease: 'easeInOut' }}
              />
            )}

            {/* EU-West Region Box */}
            <rect
              x="476"
              y="20"
              width="260"
              height="180"
              rx="18"
              fill="rgba(15,23,42,0.85)"
              stroke="#8b5cf6"
              strokeWidth="2"
            />
            <text x="606" y="45" textAnchor="middle" className="fill-violet-300 text-[13px] font-bold">
              EU-West (Frankfurt) • RF=3
            </text>

            {/* EU Mini Ring */}
            <circle cx="606" cy="122" r="46" fill="none" stroke="#1e293b" strokeWidth="5" />
            {[
              { x: 606, y: 76, lbl: 'EU1' },
              { x: 646, y: 145, lbl: 'EU2' },
              { x: 566, y: 145, lbl: 'EU3' },
            ].map((n) => (
              <g key={n.lbl}>
                <circle
                  cx={n.x}
                  cy={n.y}
                  r="18"
                  fill="#0f172a"
                  stroke="#a78bfa"
                  strokeWidth="2.5"
                />
                <text x={n.x} y={n.y + 4} textAnchor="middle" className="fill-white text-[10px] font-bold">
                  {n.lbl}
                </text>
              </g>
            ))}

            {/* Local ACK flash */}
            {animDir && (
              <motion.g
                key={`ack-${animSeq}`}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: [0, 1, 1, 0], scale: [0.85, 1, 1] }}
                transition={{ duration: 1.4 }}
              >
                <rect
                  x={animDir === 'eu-to-us' ? 540 : 88}
                  y="168"
                  width="132"
                  height="22"
                  rx="11"
                  fill="#059669"
                />
                <text
                  x={animDir === 'eu-to-us' ? 606 : 154}
                  y="183"
                  textAnchor="middle"
                  className="fill-white text-[10px] font-mono font-bold"
                >
                  LOCAL ACK in 4ms!
                </text>
              </motion.g>
            )}
          </svg>
        </div>

        <div className="mt-2 rounded-xl bg-slate-950 border border-slate-800 px-4 py-2.5 text-xs sm:text-sm text-cyan-200 flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{log}</span>
        </div>
      </div>

      {/* When to Use vs When NOT to Use Cassandra */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-emerald-950/20 border border-emerald-500/35 p-5">
          <div className="flex items-center gap-2 text-emerald-300 font-bold text-base mb-3">
            <CheckCircle2 className="w-5 h-5" />
            <span>When Cassandra Shines (Best Use Cases)</span>
          </div>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-200">
            <li>• <strong>Time-Series & IoT Telemetry</strong>: millions of sensor readings/sec.</li>
            <li>• <strong>Messaging & Activity Feeds</strong>: Discord chats, Netflix watch history.</li>
            <li>• <strong>Always-On Global Apps</strong>: e-commerce carts & catalogs needing 99.999% uptime across continents.</li>
            <li>• <strong>Write-Heavy Workloads</strong>: logs, clickstreams, fraud/event tracking.</li>
          </ul>
        </div>

        <div className="rounded-2xl bg-rose-950/20 border border-rose-500/35 p-5">
          <div className="flex items-center gap-2 text-rose-300 font-bold text-base mb-3">
            <XCircle className="w-5 h-5" />
            <span>When NOT to Choose Cassandra</span>
          </div>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-200">
            <li>• <strong>Complex Ad-Hoc JOINs</strong>: pick PostgreSQL / MySQL instead.</li>
            <li>• <strong>Multi-Row ACID Bank Transfers</strong>: strict distributed transactions aren’t Cassandra’s strength.</li>
            <li>• <strong>Small Datasets (&lt;100 GB)</strong>: a single Postgres server is much simpler to operate.</li>
            <li>• <strong>Heavy Full-Table Analytics</strong>: pair with Spark/ClickHouse instead of scanning all partitions.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
