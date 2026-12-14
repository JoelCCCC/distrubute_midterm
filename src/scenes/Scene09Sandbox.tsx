import React, { useState } from 'react';
import {
  Send,
  BookOpenCheck,
  PlusCircle,
  RotateCcw,
  Terminal,
  Sparkles,
} from 'lucide-react';
import {
  ClusterNode,
  ConsistencyLevel,
  createClusterNodes,
  isStronglyConsistent,
  replayHintsForNode,
  simulateRead,
  simulateWrite,
} from '../sim/clusterEngine';
import { addNodeToRing, getReplicaNodes, hashPartitionKey } from '../sim/hashRing';
import { AnimatedPacketSpec, RingCanvas } from '../components/RingCanvas';

interface LogEntry {
  id: number;
  tone: 'cyan' | 'emerald' | 'amber' | 'rose' | 'violet';
  text: string;
}

const LEVELS: ConsistencyLevel[] = ['ONE', 'QUORUM', 'ALL'];

export const Scene09Sandbox: React.FC = () => {
  const [nodes, setNodes] = useState<ClusterNode[]>(() => createClusterNodes(6));
  const [coordinatorId, setCoordinatorId] = useState<string>('node-1');
  const [clickMode, setClickMode] = useState<'kill' | 'coord'>('kill');
  const [keyInput, setKeyInput] = useState('student_demo');
  const [valInput, setValInput] = useState('hello_v1');
  const [rf, setRf] = useState(3);
  const [writeCL, setWriteCL] = useState<ConsistencyLevel>('QUORUM');
  const [readCL, setReadCL] = useState<ConsistencyLevel>('QUORUM');
  const [packets, setPackets] = useState<AnimatedPacketSpec[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: 1,
      tone: 'cyan',
      text: 'Sandbox ready! Click any node on the ring to kill/revive it, or test a Q&A scenario below.',
    },
  ]);
  const [seq, setSeq] = useState(1);

  const pushLog = (tone: LogEntry['tone'], text: string) => {
    setLogs((prev) => [{ id: Date.now() + Math.random(), tone, text }, ...prev.slice(0, 14)]);
  };

  const token = hashPartitionKey(keyInput);
  const replicas = getReplicaNodes(token.tokenAngle, nodes, rf);
  const strong = isStronglyConsistent(readCL, writeCL, rf);

  const handleWrite = () => {
    const nextSeq = seq + 1;
    setSeq(nextSeq);
    const res = simulateWrite(nodes, keyInput, valInput, coordinatorId, rf, writeCL);
    setNodes(res.updatedNodes);
    setValInput(`hello_v${res.version + 1}`);

    const pkts: AnimatedPacketSpec[] = res.replicaIds.map((repId, idx) => ({
      id: `sb-w-${nextSeq}-${repId}`,
      fromNodeId: coordinatorId,
      toNodeId: repId,
      color: res.ackedIds.includes(repId) ? '#22d3ee' : '#f43f5e',
      label: res.ackedIds.includes(repId) ? `v${res.version}` : 'DOWN',
      dashed: !res.ackedIds.includes(repId),
      delay: idx * 0.1,
      duration: 0.75,
    }));
    setPackets(pkts);
    pushLog(res.success ? 'emerald' : 'rose', `[WRITE ${writeCL}] ${res.reason}`);
  };

  const handleRead = () => {
    const nextSeq = seq + 1;
    setSeq(nextSeq);
    const res = simulateRead(nodes, keyInput, coordinatorId, rf, readCL, {
      preferStaleReplica: !strong,
      applyReadRepair: true,
    });
    setNodes(res.repairedNodes);

    const pkts: AnimatedPacketSpec[] = res.queriedIds.map((repId, idx) => ({
      id: `sb-r-${nextSeq}-${repId}`,
      fromNodeId: repId,
      toNodeId: coordinatorId,
      color: res.isStaleRead ? '#f59e0b' : '#34d399',
      label: res.returnedRecord ? `v${res.returnedRecord.version}` : 'null',
      delay: idx * 0.1,
      duration: 0.75,
    }));
    setPackets(pkts);
    pushLog(
      !res.success ? 'rose' : res.isStaleRead ? 'amber' : res.readRepairTriggered ? 'violet' : 'emerald',
      `[READ ${readCL}] ${res.reason}`
    );
  };

  const handleNodeClick = (nodeId: string) => {
    const target = nodes.find((n) => n.id === nodeId);
    if (!target) return;

    if (clickMode === 'coord') {
      if (target.status === 'down') {
        pushLog('rose', `${target.label} is DOWN — cannot act as Coordinator.`);
        return;
      }
      setCoordinatorId(nodeId);
      pushLog('cyan', `Coordinator switched to ${target.label}.`);
      return;
    }

    if (target.status === 'down') {
      const replay = replayHintsForNode(nodes, nodeId);
      setNodes(replay.updatedNodes);
      const nextSeq = seq + 1;
      setSeq(nextSeq);
      if (replay.replayedHints.length > 0) {
        setPackets(
          replay.replayedHints.map((h, i) => ({
            id: `sb-h-${nextSeq}-${h.id}-${i}`,
            fromNodeId: h.storedOnNodeId,
            toNodeId: nodeId,
            color: '#fbbf24',
            label: `HINT v${h.version}`,
            delay: i * 0.15,
            duration: 0.85,
          }))
        );
        pushLog(
          'amber',
          `${target.label} REVIVED! Replayed ${replay.replayedHints.length} Hinted Handoff(s).`
        );
      } else {
        pushLog('emerald', `${target.label} REVIVED and rejoined the token ring.`);
      }
    } else {
      setNodes((prev) =>
        prev.map((n) => (n.id === nodeId ? { ...n, status: 'down' } : n))
      );
      if (coordinatorId === nodeId) {
        const fallback = nodes.find((n) => n.id !== nodeId && n.status === 'up');
        if (fallback) setCoordinatorId(fallback.id);
      }
      pushLog('rose', `${target.label} KILLED! Click it again to revive.`);
    }
  };

  const handleAddNode = () => {
    if (nodes.length >= 8) return;
    const expandedRing = addNodeToRing(nodes);
    const nextNodes: ClusterNode[] = expandedRing.map((rn) => {
      const existing = nodes.find((n) => n.id === rn.id);
      return existing ? { ...existing, angle: rn.angle } : { ...rn, data: {}, hints: [] };
    });
    setNodes(nextNodes);
    pushLog('cyan', `Scaled out cluster to ${nextNodes.length} nodes!`);
  };

  const runScenarioKillTwo = () => {
    const fresh = createClusterNodes(6);
    const reps = getReplicaNodes(hashPartitionKey(keyInput).tokenAngle, fresh, 3);
    const coord = fresh.find((n) => !reps.slice(0, 2).some((r) => r.id === n.id))!.id;
    fresh.find((n) => n.id === reps[0].id)!.status = 'down';
    fresh.find((n) => n.id === reps[1].id)!.status = 'down';
    setNodes(fresh);
    setCoordinatorId(coord);
    setRf(3);
    setWriteCL('QUORUM');
    setReadCL('QUORUM');
    pushLog(
      'amber',
      `Scenario loaded: 2 of 3 replicas for "${keyInput}" are DOWN! Press "Write" with QUORUM to show UnavailableException, then switch to ONE to see it succeed!`
    );
  };

  const nodeBadges = Object.fromEntries(
    nodes
      .filter((n) => n.data[keyInput.trim() || 'default_key'])
      .map((n) => {
        const rec = n.data[keyInput.trim() || 'default_key'];
        return [n.id, { text: `v${rec.version}`, tone: 'emerald' as const }];
      })
  );
  const hintCounts = Object.fromEntries(nodes.map((n) => [n.id, n.hints.length]));

  const logColors: Record<LogEntry['tone'], string> = {
    cyan: 'text-cyan-300 border-cyan-500/30 bg-cyan-950/25',
    emerald: 'text-emerald-300 border-emerald-500/30 bg-emerald-950/25',
    amber: 'text-amber-300 border-amber-500/30 bg-amber-950/25',
    rose: 'text-rose-300 border-rose-500/30 bg-rose-950/25',
    violet: 'text-violet-300 border-violet-500/30 bg-violet-950/25',
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Interactive Ring */}
      <div className="lg:col-span-6 rounded-2xl bg-slate-900/75 border border-slate-800 p-5 flex flex-col items-center">
        <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-mono text-slate-300">
            {nodes.filter((n) => n.status === 'up').length}/{nodes.length} UP •{' '}
            <span className={strong ? 'text-emerald-400' : 'text-amber-400'}>
              {strong ? 'Strong (R+W>N)' : 'Eventual (R+W≤N)'}
            </span>
          </span>
          <div className="flex gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[11px]">
            <button
              onClick={() => setClickMode('kill')}
              className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                clickMode === 'kill' ? 'bg-rose-500 text-white' : 'text-slate-400'
              }`}
            >
              Click = Kill/Revive
            </button>
            <button
              onClick={() => setClickMode('coord')}
              className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                clickMode === 'coord' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'
              }`}
            >
              Click = Coord
            </button>
          </div>
        </div>

        <RingCanvas
          nodes={nodes}
          coordinatorId={coordinatorId}
          highlightedNodeIds={replicas.filter((r) => r.status === 'up').map((r) => r.id)}
          tokenPin={{ angle: token.tokenAngle, label: token.key }}
          packets={packets}
          nodeBadges={nodeBadges}
          hintCounts={hintCounts}
          onNodeClick={handleNodeClick}
          centerLabel={{
            title: `RF=${rf}`,
            subtitle: `W:${writeCL} / R:${readCL}`,
          }}
        />

        {/* Quick Q&A Preset Triggers */}
        <div className="w-full mt-3 pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={runScenarioKillTwo}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-xs font-semibold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Q&A Preset: Kill 2 Replicas + QUORUM
          </button>
          <div className="flex gap-2">
            <button
              onClick={handleAddNode}
              disabled={nodes.length >= 8}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-emerald-300 text-xs font-semibold cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              + Node
            </button>
            <button
              onClick={() => {
                setNodes(createClusterNodes(6));
                setCoordinatorId('node-1');
                setRf(3);
                setWriteCL('QUORUM');
                setReadCL('QUORUM');
                setPackets([]);
                pushLog('cyan', 'Cluster reset to 6 healthy nodes.');
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Right: Sandbox Control Room & Live Event Log */}
      <div className="lg:col-span-6 space-y-4">
        {/* Query Controls */}
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-mono text-slate-400 mb-1">
                Partition Key
              </label>
              <input
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono text-slate-400 mb-1">
                Value to Write
              </label>
              <input
                value={valInput}
                onChange={(e) => setValInput(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-mono text-slate-400 mb-1">RF (N)</label>
              <div className="flex gap-1">
                {[1, 2, 3].map((v) => (
                  <button
                    key={v}
                    onClick={() => setRf(v)}
                    className={`flex-1 py-1 rounded-lg text-xs font-mono font-bold cursor-pointer ${
                      rf === v ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-mono text-violet-300 mb-1">Write CL</label>
              <select
                value={writeCL}
                onChange={(e) => setWriteCL(e.target.value as ConsistencyLevel)}
                className="w-full px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white"
              >
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-mono text-emerald-300 mb-1">Read CL</label>
              <select
                value={readCL}
                onChange={(e) => setReadCL(e.target.value as ConsistencyLevel)}
                className="w-full px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white"
              >
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              onClick={handleWrite}
              className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Execute Write
            </button>
            <button
              onClick={handleRead}
              className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition cursor-pointer"
            >
              <BookOpenCheck className="w-4 h-4" />
              Execute Read
            </button>
          </div>
        </div>

        {/* Live Cluster Event Log */}
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-400 mb-2.5">
            <Terminal className="w-4 h-4 text-cyan-400" />
            <span>Live Cluster Event Log</span>
          </div>
          <div className="space-y-1.5 max-h-[250px] overflow-y-auto pr-1">
            {logs.map((entry) => (
              <div
                key={entry.id}
                className={`px-3 py-2 rounded-lg border text-xs font-mono leading-relaxed ${logColors[entry.tone]}`}
              >
                {entry.text}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
