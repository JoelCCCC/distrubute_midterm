import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Search, Layers, Table2, ArrowRight, CheckCircle2, Clock } from 'lucide-react';

interface ChatMessage {
  time: string;
  author: string;
  text: string;
}

const CHANNELS: Record<string, { node: string; messages: ChatMessage[] }> = {
  '#general': {
    node: 'Node 2',
    messages: [
      { time: '14:05', author: 'Alice', text: 'Demo starts in 5 minutes!' },
      { time: '14:03', author: 'Ben', text: 'Cassandra handles Discord chat like this.' },
      { time: '13:58', author: 'Cara', text: 'Zero JOINs needed!' },
    ],
  },
  '#homework': {
    node: 'Node 5',
    messages: [
      { time: '16:20', author: 'Dan', text: 'Uploaded midterm slides to AWS.' },
      { time: '16:12', author: 'Eva', text: 'Remember R + W > N for Quorum!' },
      { time: '15:40', author: 'Alice', text: 'Lab 4 passed all unit tests.' },
    ],
  },
  '#random': {
    node: 'Node 1',
    messages: [
      { time: '19:01', author: 'Frank', text: 'Coffee break anyone?' },
      { time: '18:45', author: 'Grace', text: 'Just saw a 100k-node cluster talk.' },
    ],
  },
};

export const Scene03DataModel: React.FC = () => {
  const [selectedChannel, setSelectedChannel] = useState<string>('#general');
  const [viewMode, setViewMode] = useState<'table' | 'storage'>('table');
  const [queryCount, setQueryCount] = useState(1);

  const active = CHANNELS[selectedChannel];

  const runQuery = (channel: string) => {
    setSelectedChannel(channel);
    setQueryCount((c) => c + 1);
  };

  return (
    <div className="space-y-5">
      {/* Interactive Query Selector */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono uppercase tracking-wider text-slate-400 mr-1">
            Run Query:
          </span>
          {Object.keys(CHANNELS).map((ch) => (
            <button
              key={ch}
              onClick={() => runQuery(ch)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-mono font-bold transition cursor-pointer ${
                selectedChannel === ch
                  ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              Latest in {ch}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setViewMode('table')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              viewMode === 'table'
                ? 'bg-slate-800 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            Table View
          </button>
          <button
            onClick={() => setViewMode('storage')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              viewMode === 'storage'
                ? 'bg-slate-800 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            On-Disk Wide Partition
          </button>
        </div>
      </div>

      {/* Side-by-side: SQL 3-Table JOIN vs Cassandra Wide-Column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Traditional SQL */}
        <div className="lg:col-span-5 rounded-2xl bg-slate-900/70 border border-slate-800 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-mono uppercase tracking-wider text-amber-400">
                Relational SQL Approach
              </span>
              <span className="text-xs font-mono text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-full">
                3 Tables + JOIN + Sort
              </span>
            </div>

            <div className="space-y-2.5">
              {[
                { name: 'channels', cols: 'id | name', note: `Look up ${selectedChannel}` },
                { name: 'messages', cols: 'id | channel_id | user_id | body | time', note: 'Scan + ORDER BY time DESC' },
                { name: 'users', cols: 'id | username', note: 'JOIN user_id -> author name' },
              ].map((tbl, i) => (
                <motion.div
                  key={`${tbl.name}-${queryCount}`}
                  initial={{ borderColor: '#334155' }}
                  animate={{ borderColor: ['#f59e0b', '#334155'] }}
                  transition={{ duration: 0.9, delay: i * 0.2 }}
                  className="rounded-xl bg-slate-950/90 border p-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-slate-100">{tbl.name}</span>
                    <span className="text-amber-300 text-[11px]">{tbl.note}</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-1">{tbl.cols}</div>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-400 leading-relaxed">
            <strong className="text-amber-300">Why this struggles at massive scale:</strong> Across 500 servers, joining 3 scattered tables requires expensive network hops and sorting on the fly.
          </div>
        </div>

        {/* Right: Cassandra Wide-Column */}
        <div className="lg:col-span-7 rounded-2xl bg-slate-900/75 border border-cyan-500/35 p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <span className="text-xs font-mono uppercase tracking-wider text-cyan-400">
                  Cassandra Query-First Wide-Column Table
                </span>
                <h3 className="text-base font-bold text-white font-mono">
                  messages_by_channel
                </h3>
              </div>
              <span className="flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5" />
                1 Partition Lookup ({active.node}) • 0 JOINs!
              </span>
            </div>

            {/* Key Legend */}
            <div className="flex flex-wrap gap-2 mb-4 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-mono">
                <strong>Partition Key:</strong> channel_id (decides WHICH node)
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-200 font-mono">
                <strong>Clustering Key:</strong> created_at DESC (pre-sorted on disk!)
              </span>
            </div>

            {viewMode === 'table' ? (
              <motion.div
                key={`tbl-${selectedChannel}-${queryCount}`}
                initial={{ opacity: 0.5, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-xl overflow-hidden border border-slate-700/80 bg-slate-950"
              >
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-900 font-mono text-[11px]">
                    <tr>
                      <th className="py-2.5 px-3 text-cyan-300">channel_id (PK)</th>
                      <th className="py-2.5 px-3 text-violet-300">created_at ↓ (CK)</th>
                      <th className="py-2.5 px-3 text-slate-300">author_name</th>
                      <th className="py-2.5 px-3 text-slate-300">message_body</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {active.messages.map((m, idx) => (
                      <motion.tr
                        key={`${selectedChannel}-${m.time}`}
                        initial={{ backgroundColor: 'rgba(34,211,238,0.18)' }}
                        animate={{ backgroundColor: 'rgba(15,23,42,0)' }}
                        transition={{ duration: 0.8, delay: idx * 0.1 }}
                      >
                        <td className="py-2.5 px-3 font-mono font-bold text-cyan-300">
                          {selectedChannel}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-violet-300 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {m.time}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-200">{m.author}</td>
                        <td className="py-2.5 px-3 text-slate-300">{m.text}</td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </motion.div>
            ) : (
              /* On-Disk Nested Map / Wide Partition Visualization */
              <motion.div
                key={`storage-${selectedChannel}-${queryCount}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-cyan-500/40 bg-slate-950 p-4 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="px-2.5 py-1 rounded-md bg-cyan-500 text-slate-950 font-bold">
                    Partition: {selectedChannel}
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-500" />
                  <span className="text-slate-400">
                    Stored contiguously on {active.node} (pre-sorted newest → oldest)
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5 overflow-x-auto pb-1">
                  {active.messages.map((m) => (
                    <div
                      key={m.time}
                      className="flex-1 min-w-[165px] rounded-lg bg-slate-900 border border-violet-500/40 p-3"
                    >
                      <div className="text-[11px] font-mono text-violet-300 font-bold mb-1">
                        CK: {m.time}
                      </div>
                      <div className="text-xs text-slate-200 font-semibold">{m.author}</div>
                      <div className="text-xs text-slate-400 mt-1">"{m.text}"</div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </div>

          {/* Real CQL Definition */}
          <pre className="mt-4 rounded-xl bg-slate-950 border border-slate-800 p-3 text-[11px] sm:text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
{`CREATE TABLE messages_by_channel (
  channel_id text,      -- Partition Key (locates the node)
  created_at timestamp, -- Clustering Column (sorts rows inside partition)
  author_name text,     -- Denormalized (no JOIN to users table!)
  message_body text,
  PRIMARY KEY ((channel_id), created_at)
) WITH CLUSTERING ORDER BY (created_at DESC);`}
          </pre>
        </div>
      </div>
    </div>
  );
};
