import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  Cpu,
  HardDrive,
  Trash2,
  Combine,
  Zap,
  Search,
  RotateCcw,
  ShieldCheck,
  ArrowDown,
} from 'lucide-react';
import {
  LsmReadTrace,
  LsmState,
  compactSSTables,
  createInitialLsmState,
  deleteLsmRow,
  flushMemtable,
  traceLsmRead,
  writeLsmRow,
} from '../sim/lsmEngine';

const SAMPLE_KEYS = ['alice', 'bob', 'cara', 'dan', 'eva'];

function createDemoLsm(): LsmState {
  let s = createInitialLsmState(4);
  s = writeLsmRow(s, 'alice', 'score:10').state;
  s = writeLsmRow(s, 'bob', 'score:20').state;
  s = flushMemtable(s).state;
  s = writeLsmRow(s, 'cara', 'score:35').state;
  return s;
}

export const Scene07StorageEngine: React.FC = () => {
  const [lsm, setLsm] = useState<LsmState>(() => createDemoLsm());
  const [mode, setMode] = useState<'write' | 'read'>('write');
  const [selectedKey, setSelectedKey] = useState<string>('alice');
  const [valCounter, setValCounter] = useState<number>(40);
  const [activityMsg, setActivityMsg] = useState<string>(
    'Click "Write Row" to watch data hit CommitLog + Memtable simultaneously — zero random disk seeks!'
  );
  const [readTrace, setReadTrace] = useState<LsmReadTrace | null>(null);

  const handleWrite = (key = selectedKey) => {
    const nextVal = `score:${valCounter}`;
    setValCounter((v) => v + 10);
    const res = writeLsmRow(lsm, key, nextVal);
    setLsm(res.state);
    setReadTrace(null);
    setActivityMsg(
      res.autoFlushed
        ? `Wrote "${key} = ${nextVal}" → Memtable reached 4/4 and AUTO-FLUSHED to immutable ${res.flushedTableId} on disk!`
        : `Appended "${key} = ${nextVal}" sequentially to CommitLog + sorted RAM Memtable → Instant ACK!`
    );
  };

  const handleBurst = () => {
    let curr = lsm;
    let counter = valCounter;
    let flushedId: string | null = null;
    for (let i = 0; i < 4; i++) {
      const k = SAMPLE_KEYS[(counter / 10 + i) % SAMPLE_KEYS.length];
      const res = writeLsmRow(curr, k, `score:${counter}`);
      curr = res.state;
      counter += 10;
      if (res.flushedTableId) flushedId = res.flushedTableId;
    }
    setLsm(curr);
    setValCounter(counter);
    setReadTrace(null);
    setActivityMsg(
      flushedId
        ? `Burst of 4 writes filled RAM Memtable and flushed cleanly into ${flushedId}!`
        : 'Burst of 4 fast sequential writes appended to CommitLog + Memtable!'
    );
  };

  const handleDelete = () => {
    const res = deleteLsmRow(lsm, selectedKey);
    setLsm(res.state);
    setReadTrace(null);
    setActivityMsg(
      `Deleted "${selectedKey}" by writing a TOMBSTONE marker! In Cassandra, even deletes are fast appends — cleaned up later during Compaction.`
    );
  };

  const handleCompact = () => {
    if (lsm.sstables.length === 0) {
      setActivityMsg('No SSTables on disk yet — write a few rows to trigger a flush first!');
      return;
    }
    const res = compactSSTables(lsm);
    setLsm(res.state);
    setReadTrace(null);
    setActivityMsg(
      `Compaction merged ${res.mergedTables} SSTable(s) → Reclaimed ${res.reclaimedVersions} overwritten version(s) and purged ${res.purgedTombstones} tombstone(s)!`
    );
  };

  const handleTraceRead = (key = selectedKey) => {
    const trace = traceLsmRead(lsm, key);
    setReadTrace(trace);
    setActivityMsg(
      trace.result.status === 'found'
        ? `Read "${key}" → Found "${trace.result.entry?.value}" (Bloom Filters skipped ${trace.diskReadsSavedByBloom} SSTable disk read(s)!)`
        : trace.result.status === 'deleted'
          ? `Read "${key}" → Found Tombstone (row was deleted!)`
          : `Read "${key}" → Key not found (Bloom Filters saved ${trace.diskReadsSavedByBloom} disk read(s)!)`
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Mode & Action Bar */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
        {/* Mode Switch */}
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => {
              setMode('write');
              setReadTrace(null);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === 'write'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Write Path (LSM-Tree)
          </button>
          <button
            onClick={() => setMode('read')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === 'read'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Read Path (Bloom Filters)
          </button>
        </div>

        {/* Key Picker */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-mono text-slate-400">Key:</span>
          {SAMPLE_KEYS.map((k) => (
            <button
              key={k}
              onClick={() => setSelectedKey(k)}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition cursor-pointer ${
                selectedKey === k
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {k}
            </button>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2">
          {mode === 'write' ? (
            <>
              <button
                onClick={() => handleWrite()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                Write "{selectedKey}"
              </button>
              <button
                onClick={handleBurst}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-bold text-xs transition cursor-pointer"
              >
                +4 Burst (Flush!)
              </button>
              <button
                onClick={handleDelete}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/90 hover:bg-rose-400 text-white font-bold text-xs transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete (Tombstone)
              </button>
              <button
                onClick={handleCompact}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-bold text-xs transition cursor-pointer"
              >
                <Combine className="w-3.5 h-3.5" />
                Compact
              </button>
            </>
          ) : (
            <button
              onClick={() => handleTraceRead()}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              Trace Read for "{selectedKey}"
            </button>
          )}

          <button
            onClick={() => {
              setLsm(createDemoLsm());
              setReadTrace(null);
              setActivityMsg('Reset node storage engine to initial state.');
            }}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            title="Reset storage engine"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Status Banner */}
      <div className="rounded-xl bg-cyan-950/35 border border-cyan-500/30 px-4 py-2.5 text-xs sm:text-sm text-cyan-100">
        {activityMsg}
      </div>

      {/* 3-Column Internal Storage Architecture */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Stage 1: CommitLog */}
        <div className="lg:col-span-3 rounded-2xl bg-slate-900/75 border border-amber-500/35 p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
              <FileText className="w-4 h-4" />
              <span>1. CommitLog</span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
              DISK (Append)
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mb-3">
            Crash-safety journal. Appends sequentially at max disk speed. Cleared after flush.
          </p>

          <div className="flex-1 space-y-1.5 min-h-[150px] rounded-xl bg-slate-950/80 border border-slate-800 p-2.5">
            <AnimatePresence>
              {lsm.commitLog.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-600 font-mono">
                  (empty — recycled on flush)
                </div>
              ) : (
                lsm.commitLog.map((e, i) => (
                  <motion.div
                    key={`cl-${e.timestamp}-${i}`}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono flex items-center justify-between ${
                      e.tombstone
                        ? 'bg-rose-950/60 border border-rose-500/40 text-rose-300'
                        : 'bg-amber-950/30 border border-amber-500/30 text-amber-100'
                    }`}
                  >
                    <span>
                      {e.key} → {e.tombstone ? '☠ TOMB' : e.value}
                    </span>
                    <span className="text-[10px] text-slate-500">t{e.timestamp}</span>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Stage 2: Memtable (RAM) */}
        <div className="lg:col-span-4 rounded-2xl bg-slate-900/75 border border-cyan-500/35 p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm">
              <Cpu className="w-4 h-4" />
              <span>2. Memtable</span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300">
              RAM ({lsm.memtable.length}/{lsm.memtableCapacity})
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mb-2">
            Sorted in-memory buffer. Client gets instant ACK once CommitLog + Memtable finish!
          </p>

          {/* Capacity Fill Meter */}
          <div className="h-2 rounded-full bg-slate-950 overflow-hidden mb-3">
            <div
              className="h-full bg-cyan-400 transition-all duration-300"
              style={{
                width: `${(lsm.memtable.length / lsm.memtableCapacity) * 100}%`,
              }}
            />
          </div>

          <div className="flex-1 space-y-1.5 min-h-[150px] rounded-xl bg-slate-950/80 border border-slate-800 p-2.5">
            <AnimatePresence>
              {lsm.memtable.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-600 font-mono">
                  (just flushed to SSTable!)
                </div>
              ) : (
                lsm.memtable.map((e) => (
                  <motion.div
                    key={`mem-${e.key}-${e.timestamp}`}
                    layout
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono flex items-center justify-between ${
                      e.tombstone
                        ? 'bg-rose-950/60 border border-rose-500/40 text-rose-300'
                        : 'bg-cyan-950/40 border border-cyan-500/35 text-cyan-100'
                    }`}
                  >
                    <span className="font-bold">{e.key}</span>
                    <span>{e.tombstone ? '☠ TOMBSTONE' : e.value}</span>
                    <span className="text-[10px] text-slate-400">t{e.timestamp}</span>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>

          <button
            onClick={() => {
              const f = flushMemtable(lsm);
              setLsm(f.state);
              if (f.flushedTableId) {
                setActivityMsg(`Manually flushed RAM Memtable to immutable ${f.flushedTableId}!`);
              }
            }}
            disabled={lsm.memtable.length === 0}
            className="mt-3 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-cyan-300 transition cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            Flush Memtable to Disk Now
          </button>
        </div>

        {/* Stage 3: Immutable SSTables (Disk) */}
        <div className="lg:col-span-5 rounded-2xl bg-slate-900/75 border border-violet-500/35 p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-violet-300 font-bold text-sm">
              <HardDrive className="w-4 h-4" />
              <span>3. Immutable SSTables ({lsm.sstables.length})</span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-violet-500/20 text-violet-300">
              DISK (Sorted & Read-Only)
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mb-3">
            Never edited in place! Each SSTable has a RAM <strong>Bloom Filter</strong> to skip unnecessary disk reads.
          </p>

          <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
            {lsm.sstables.length === 0 ? (
              <div className="h-[150px] rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-center text-xs text-slate-600 font-mono">
                No SSTables on disk yet
              </div>
            ) : (
              lsm.sstables.map((table) => {
                const traceStep = readTrace?.steps.find((s) => s.targetId === table.id);
                return (
                  <motion.div
                    key={table.id}
                    layout
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`rounded-xl border p-3 bg-slate-950/90 ${
                      traceStep
                        ? traceStep.bloomFilterHit
                          ? 'border-cyan-400 shadow-md shadow-cyan-500/15'
                          : 'border-emerald-500/50 opacity-75'
                        : 'border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-mono font-bold text-violet-300">
                        {table.id}
                      </span>
                      {traceStep ? (
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                            traceStep.bloomFilterHit
                              ? 'bg-cyan-500/20 text-cyan-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {traceStep.bloomFilterHit
                            ? 'Bloom: MAYBE → Scanned'
                            : 'Bloom: NO → Skipped I/O!'}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-[10px] font-mono text-slate-500">
                          <ShieldCheck className="w-3 h-3 text-emerald-400" />
                          Bloom Filter Ready
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {table.entries.map((e) => (
                        <span
                          key={`${table.id}-${e.key}`}
                          className={`px-2 py-1 rounded-md text-[11px] font-mono ${
                            e.tombstone
                              ? 'bg-rose-950/70 text-rose-300 border border-rose-500/40'
                              : e.key === selectedKey && traceStep?.bloomFilterHit
                                ? 'bg-cyan-500 text-slate-950 font-bold'
                                : 'bg-slate-900 text-slate-300 border border-slate-700/70'
                          }`}
                        >
                          {e.key}={e.tombstone ? '☠' : e.value} (t{e.timestamp})
                        </span>
                      ))}
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Read Path Trace Summary (when in Read mode and traced) */}
      {readTrace && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl bg-emerald-950/25 border border-emerald-500/35 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-xs font-mono uppercase tracking-wider text-emerald-300 font-bold">
              Read Path Trace for "{readTrace.key}"
            </span>
            <span className="text-xs font-mono text-emerald-200 bg-emerald-500/20 px-2.5 py-0.5 rounded-full">
              Result: {readTrace.result.status.toUpperCase()}
              {readTrace.result.entry?.value ? ` ("${readTrace.result.entry.value}")` : ''}
            </span>
          </div>
          <div className="space-y-1 text-xs font-mono text-slate-300">
            {readTrace.steps.map((step, i) => (
              <div key={i}>
                {i + 1}. <strong>{step.targetId}:</strong> {step.note}
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
};
