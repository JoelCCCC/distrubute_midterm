import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Send,
  BookOpenCheck,
  Skull,
  RotateCcw,
} from 'lucide-react';
import {
  ClusterNode,
  ConsistencyLevel,
  createClusterNodes,
  isStronglyConsistent,
  requiredAcks,
  simulateRead,
  simulateWrite,
} from '../sim/clusterEngine';
import { getReplicaNodes, hashPartitionKey } from '../sim/hashRing';
import { AnimatedPacketSpec, RingCanvas } from '../components/RingCanvas';

const KEY = 'user_profile';
const RF = 3;
const LEVELS: ConsistencyLevel[] = ['ONE', 'QUORUM', 'ALL'];

function createSeededCluster(): ClusterNode[] {
  const base = createClusterNodes(6);
  const res = simulateWrite(base, KEY, 'v1 (old)', 'node-1', RF, 'ALL');
  return res.updatedNodes;
}

export const Scene06Consistency: React.FC = () => {
  const [nodes, setNodes] = useState<ClusterNode[]>(() => createSeededCluster());
  const [writeCL, setWriteCL] = useState<ConsistencyLevel>('ONE');
  const [readCL, setReadCL] = useState<ConsistencyLevel>('ONE');
  const [packets, setPackets] = useState<AnimatedPacketSpec[]>([]);
  const [staleIds, setStaleIds] = useState<string[]>([]);
  const [resultBanner, setResultBanner] = useState<{
    tone: 'emerald' | 'amber' | 'rose' | 'cyan';
    text: string;
  }>({
    tone: 'cyan',
    text: 'All 3 replicas currently hold v1. Try Write + Read with ONE/ONE, then switch to QUORUM/QUORUM!',
  });
  const [seq, setSeq] = useState(1);

  const token = useMemo(() => hashPartitionKey(KEY), []);
  const replicas = useMemo(
    () => getReplicaNodes(token.tokenAngle, nodes, RF),
    [token.tokenAngle, nodes]
  );

  const wCount = requiredAcks(writeCL, RF);
  const rCount = requiredAcks(readCL, RF);
  const strong = isStronglyConsistent(readCL, writeCL, RF);
  const coordinatorId =
    nodes.find((n) => n.id === 'node-1' && n.status === 'up')?.id ??
    nodes.find((n) => n.status === 'up')?.id ??
    'node-1';

  const handleWrite = () => {
    const nextSeq = seq + 1;
    setSeq(nextSeq);

    // To clearly illustrate R + W <= N, when writeCL < ALL we let the remaining live replicas lag behind
    const liveReplicas = replicas.filter((r) => r.status === 'up');
    const skipReplicaIds =
      liveReplicas.length > wCount
        ? liveReplicas.slice(wCount).map((r) => r.id)
        : [];

    const res = simulateWrite(
      nodes,
      KEY,
      `v${nextSeq}`,
      coordinatorId,
      RF,
      writeCL,
      { enableHints: false, skipReplicaIds }
    );

    setNodes(res.updatedNodes);
    setStaleIds(skipReplicaIds);

    const pkts: AnimatedPacketSpec[] = res.replicaIds.map((repId, idx) => {
      const acked = res.ackedIds.includes(repId);
      const lagged = skipReplicaIds.includes(repId);
      return {
        id: `cl-w-${nextSeq}-${repId}`,
        fromNodeId: coordinatorId,
        toNodeId: repId,
        color: acked ? '#22d3ee' : lagged ? '#f59e0b' : '#f43f5e',
        label: acked ? `W v${res.version}` : lagged ? 'lagging' : 'DOWN',
        dashed: !acked,
        delay: idx * 0.1,
        duration: 0.75,
      };
    });
    setPackets(pkts);

    if (!res.success) {
      setResultBanner({ tone: 'rose', text: res.reason });
    } else if (skipReplicaIds.length > 0) {
      setResultBanner({
        tone: 'amber',
        text: `Write ACKed with ${writeCL} (${res.ackedIds.length}/${RF} replicas updated to v${res.version}; ${skipReplicaIds.length} replica still lags at an older version). Now click "Read Key"!`,
      });
    } else {
      setResultBanner({
        tone: 'emerald',
        text: `Write ACKed with ${writeCL}: all ${res.ackedIds.length} replicas updated to v${res.version}!`,
      });
    }
  };

  const handleRead = () => {
    const nextSeq = seq + 1;
    setSeq(nextSeq);

    // If not strongly consistent, prefer stale replica so students SEE why R + W <= N can return stale data!
    const res = simulateRead(nodes, KEY, coordinatorId, RF, readCL, {
      preferStaleReplica: !strong,
      applyReadRepair: false,
    });

    const pkts: AnimatedPacketSpec[] = res.queriedIds.map((repId, idx) => {
      const ver = nodes.find((n) => n.id === repId)?.data[KEY]?.version ?? 0;
      const isLatest = ver === res.latestClusterVersion;
      return {
        id: `cl-r-${nextSeq}-${repId}`,
        fromNodeId: repId,
        toNodeId: coordinatorId,
        color: isLatest ? '#34d399' : '#f59e0b',
        label: `R → v${ver}`,
        delay: idx * 0.12,
        duration: 0.8,
      };
    });
    setPackets(pkts);

    if (!res.success) {
      setResultBanner({ tone: 'rose', text: res.reason });
    } else if (res.isStaleRead) {
      setResultBanner({ tone: 'amber', text: res.reason });
    } else {
      setResultBanner({
        tone: 'emerald',
        text: `Strong overlap! Queried ${res.queriedIds.length} replica(s) — Last-Write-Wins returned latest v${res.returnedRecord?.version}!`,
      });
    }
  };

  const toggleOneReplicaDown = () => {
    const victim = replicas[replicas.length - 1];
    if (!victim) return;
    const isCurrentlyDown = victim.status === 'down';
    setNodes((prev) =>
      prev.map((n) =>
        n.id === victim.id ? { ...n, status: isCurrentlyDown ? 'up' : 'down' } : n
      )
    );
    setResultBanner({
      tone: isCurrentlyDown ? 'emerald' : 'rose',
      text: isCurrentlyDown
        ? `${victim.label} is back UP! All 3 replicas are online.`
        : `${victim.label} is DOWN! Try writing with ALL (fails!) vs QUORUM (still succeeds with 2/3!).`,
    });
  };

  const victimDown = replicas.some((r) => r.status === 'down');

  // Show version badges on the 3 replica nodes
  const maxVer = Math.max(
    ...replicas.map((r) => r.data[KEY]?.version ?? 0),
    1
  );
  const nodeBadges = Object.fromEntries(
    replicas.map((r) => {
      const v = r.data[KEY]?.version ?? 0;
      return [
        r.id,
        {
          text: r.status === 'down' ? 'OFFLINE' : `v${v}`,
          tone:
            r.status === 'down'
              ? ('rose' as const)
              : v < maxVer
                ? ('amber' as const)
                : ('emerald' as const),
        },
      ];
    })
  );

  const bannerColors = {
    emerald: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200',
    amber: 'bg-amber-500/15 border-amber-500/40 text-amber-200',
    rose: 'bg-rose-500/15 border-rose-500/40 text-rose-200',
    cyan: 'bg-cyan-500/15 border-cyan-500/35 text-cyan-200',
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Ring Visual */}
      <div className="lg:col-span-6 rounded-2xl bg-slate-900/75 border border-slate-800 p-5 flex flex-col items-center">
        <div className="w-full flex items-center justify-between mb-2 text-xs font-mono">
          <span className="text-slate-400">
            Replication Factor: <strong className="text-white">N = {RF}</strong>
          </span>
          <span className="text-cyan-300">
            Replicas: {replicas.map((r) => r.label.replace('Node ', 'N')).join(', ')}
          </span>
        </div>

        <RingCanvas
          nodes={nodes}
          coordinatorId={coordinatorId}
          highlightedNodeIds={replicas.filter((r) => r.status === 'up').map((r) => r.id)}
          staleNodeIds={staleIds}
          tokenPin={{ angle: token.tokenAngle, label: KEY }}
          packets={packets}
          nodeBadges={nodeBadges}
          centerLabel={{
            title: `W=${wCount}, R=${rCount}`,
            subtitle: strong ? 'Overlap Guaranteed!' : 'No Overlap Guarantee',
          }}
        />

        <div
          className={`w-full mt-2 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${bannerColors[resultBanner.tone]}`}
        >
          {resultBanner.text}
        </div>
      </div>

      {/* Right: Tunable Consistency Formula & Controls */}
      <div className="lg:col-span-6 space-y-4">
        {/* Live R + W > N Formula Card */}
        <div
          className={`rounded-2xl border-2 p-5 transition ${
            strong
              ? 'bg-emerald-950/25 border-emerald-500/50'
              : 'bg-amber-950/25 border-amber-500/50'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-300">
              Consistency Formula (N = 3)
            </span>
            <span
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                strong
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-amber-400 text-slate-950'
              }`}
            >
              {strong ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  STRONG CONSISTENCY
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3.5 h-3.5" />
                  EVENTUAL CONSISTENCY
                </>
              )}
            </span>
          </div>

          <div className="flex items-center justify-center gap-3 py-2 font-mono text-xl sm:text-2xl font-extrabold">
            <span className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-cyan-300">
              R ({rCount})
            </span>
            <span className="text-slate-500">+</span>
            <span className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-violet-300">
              W ({wCount})
            </span>
            <span className={strong ? 'text-emerald-400' : 'text-amber-400'}>
              {strong ? '>' : '≤'}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white">
              N ({RF})
            </span>
          </div>

          <p className="text-xs text-slate-300 text-center mt-2">
            {strong
              ? `Because ${rCount} + ${wCount} = ${rCount + wCount} > 3, every read MUST hit at least 1 replica that received the latest write!`
              : `Because ${rCount} + ${wCount} = ${rCount + wCount} ≤ 3, a read might talk only to replicas that haven't seen the latest write yet!`}
          </p>
        </div>

        {/* Selectors for W and R */}
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-violet-300 mb-2">
                Write Consistency (W)
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setWriteCL(lvl)}
                    className={`py-2 rounded-xl text-xs font-mono font-bold transition cursor-pointer ${
                      writeCL === lvl
                        ? 'bg-violet-500 text-white shadow-md shadow-violet-500/20'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-cyan-300 mb-2">
                Read Consistency (R)
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setReadCL(lvl)}
                    className={`py-2 rounded-xl text-xs font-mono font-bold transition cursor-pointer ${
                      readCL === lvl
                        ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              onClick={handleWrite}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
              1. Write New Version
            </button>
            <button
              onClick={handleRead}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition cursor-pointer"
            >
              <BookOpenCheck className="w-4 h-4" />
              2. Read Key
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
            <button
              onClick={toggleOneReplicaDown}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                victimDown
                  ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/20 border border-rose-500/40 text-rose-300'
              }`}
            >
              <Skull className="w-3.5 h-3.5" />
              {victimDown ? 'Revive Down Replica' : 'Kill 1 Replica (Test ALL vs QUORUM)'}
            </button>

            <button
              onClick={() => {
                setNodes(createSeededCluster());
                setPackets([]);
                setStaleIds([]);
                setSeq(1);
                setResultBanner({
                  tone: 'cyan',
                  text: 'Reset all 3 replicas back to v1.',
                });
              }}
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Beginner Cheat Sheet */}
        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-4 text-xs text-slate-300 space-y-1.5">
          <p className="font-bold text-white">Real-World Rule of Thumb:</p>
          <p>
            • <strong className="text-cyan-300">ONE</strong>: Fastest, highest availability (great for IoT metrics / view counters).
          </p>
          <p>
            • <strong className="text-emerald-300">QUORUM + QUORUM</strong>: The sweet spot! Strong consistency AND survives 1 node crash (with RF=3).
          </p>
          <p>
            • <strong className="text-rose-300">ALL</strong>: Strictest, but zero fault tolerance — even 1 dead server causes errors.
          </p>
        </div>
      </div>
    </div>
  );
};
