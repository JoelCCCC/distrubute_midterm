import React, { useEffect, useState } from 'react';
import {
  Send,
  Skull,
  HeartPulse,
  Radio,
  Wrench,
  RotateCcw,
  Crown,
} from 'lucide-react';
import {
  ClusterNode,
  createClusterNodes,
  replayHintsForNode,
  simulateRead,
  simulateWrite,
} from '../sim/clusterEngine';
import { getReplicaNodes, hashPartitionKey } from '../sim/hashRing';
import { AnimatedPacketSpec, RingCanvas } from '../components/RingCanvas';

const DEMO_KEY = 'order_8842';

export const Scene05Replication: React.FC = () => {
  const [nodes, setNodes] = useState<ClusterNode[]>(() => createClusterNodes(6));
  const [coordinatorId, setCoordinatorId] = useState<string>('node-1');
  const [rf, setRf] = useState<number>(3);
  const [clickMode, setClickMode] = useState<'coordinator' | 'toggle-health'>('coordinator');
  const [gossipOn, setGossipOn] = useState<boolean>(true);
  const [gossipPairs, setGossipPairs] = useState<[string, string][]>([]);
  const [packets, setPackets] = useState<AnimatedPacketSpec[]>([]);
  const [statusLog, setStatusLog] = useState<string>(
    'Click "Write Data" to see Coordinator N1 replicate to 3 clockwise peers!'
  );
  const [seq, setSeq] = useState(0);

  // Periodic decentralized Gossip waves
  useEffect(() => {
    if (!gossipOn) {
      setGossipPairs([]);
      return;
    }
    const timer = setInterval(() => {
      const live = nodes.filter((n) => n.status === 'up');
      if (live.length < 2) {
        setGossipPairs([]);
        return;
      }
      const pairs: [string, string][] = [];
      for (let i = 0; i < 2; i++) {
        const a = live[Math.floor(Math.random() * live.length)];
        const others = live.filter((n) => n.id !== a.id);
        const b = others[Math.floor(Math.random() * others.length)];
        if (b) pairs.push([a.id, b.id]);
      }
      setGossipPairs(pairs);
    }, 1500);
    return () => clearInterval(timer);
  }, [gossipOn, nodes]);

  const token = hashPartitionKey(DEMO_KEY);
  const replicas = getReplicaNodes(token.tokenAngle, nodes, rf);

  const handleWrite = () => {
    const nextSeq = seq + 1;
    setSeq(nextSeq);
    const val = `status_v${nextSeq}`;
    const res = simulateWrite(nodes, DEMO_KEY, val, coordinatorId, rf, 'ONE');
    setNodes(res.updatedNodes);
    setStatusLog(res.reason);

    const newPkts: AnimatedPacketSpec[] = [];
    res.replicaIds.forEach((repId, idx) => {
      const acked = res.ackedIds.includes(repId);
      newPkts.push({
        id: `rep-w-${nextSeq}-${repId}`,
        fromNodeId: coordinatorId,
        toNodeId: repId,
        color: acked ? '#22d3ee' : '#f43f5e',
        label: acked ? `v${res.version}` : 'DOWN!',
        dashed: !acked,
        delay: idx * 0.12,
        duration: 0.75,
      });
      if (acked && repId !== coordinatorId) {
        newPkts.push({
          id: `rep-ack-${nextSeq}-${repId}`,
          fromNodeId: repId,
          toNodeId: coordinatorId,
          color: '#34d399',
          label: 'ACK',
          delay: 0.75 + idx * 0.1,
          duration: 0.6,
        });
      }
    });
    setPackets(newPkts);
  };

  const handleKillOneReplica = () => {
    const target = replicas.find((r) => r.status === 'up' && r.id !== coordinatorId) ?? replicas[0];
    if (!target) return;
    setNodes((prev) =>
      prev.map((n) => (n.id === target.id ? { ...n, status: 'down' } : n))
    );
    setStatusLog(
      `${target.label} crashed! Gossip peers detect the failure. Now click "Write Data" to trigger Hinted Handoff!`
    );
  };

  const handleReviveAll = () => {
    const downNodes = nodes.filter((n) => n.status === 'down');
    if (downNodes.length === 0) {
      setStatusLog('All nodes are already UP and healthy.');
      return;
    }

    let current = nodes;
    const hintPackets: AnimatedPacketSpec[] = [];
    let totalReplayed = 0;
    const nextSeq = seq + 1;
    setSeq(nextSeq);

    for (const down of downNodes) {
      const replay = replayHintsForNode(current, down.id);
      current = replay.updatedNodes;
      totalReplayed += replay.replayedHints.length;
      replay.replayedHints.forEach((h, idx) => {
        hintPackets.push({
          id: `hint-replay-${nextSeq}-${h.id}-${idx}`,
          fromNodeId: h.storedOnNodeId,
          toNodeId: down.id,
          color: '#fbbf24',
          label: `HINT v${h.version}`,
          delay: idx * 0.18,
          duration: 0.9,
        });
      });
    }

    setNodes(current);
    setPackets(hintPackets);
    setStatusLog(
      totalReplayed > 0
        ? `Revived ${downNodes.map((d) => d.label).join(', ')}! Replayed ${totalReplayed} Hinted Handoff(s) automatically so it caught up!`
        : `Revived ${downNodes.map((d) => d.label).join(', ')} — back in the ring via Gossip!`
    );
  };

  const handleDemoReadRepair = () => {
    // Ensure all nodes are up, write v1 to all, then v2 skipping 1 replica, then read ALL to trigger repair
    const fresh = createClusterNodes(6);
    const w1 = simulateWrite(fresh, DEMO_KEY, 'paid_v1', coordinatorId, 3, 'ALL');
    const reps = getReplicaNodes(token.tokenAngle, w1.updatedNodes, 3);
    const staleNode = reps[reps.length - 1];
    const w2 = simulateWrite(w1.updatedNodes, DEMO_KEY, 'shipped_v2', coordinatorId, 3, 'QUORUM', {
      enableHints: false,
      skipReplicaIds: [staleNode.id],
    });
    const readRes = simulateRead(w2.updatedNodes, DEMO_KEY, coordinatorId, 3, 'ALL', {
      applyReadRepair: true,
    });

    const nextSeq = seq + 1;
    setSeq(nextSeq);
    setRf(3);
    setNodes(readRes.repairedNodes);
    setPackets([
      ...reps.map((r, i) => ({
        id: `rr-q-${nextSeq}-${r.id}`,
        fromNodeId: coordinatorId,
        toNodeId: r.id,
        color: '#a78bfa',
        label: r.id === staleNode.id ? 'stale v1!' : 'v2',
        delay: i * 0.1,
        duration: 0.65,
      })),
      {
        id: `rr-fix-${nextSeq}`,
        fromNodeId: coordinatorId,
        toNodeId: staleNode.id,
        color: '#f472b6',
        label: 'READ REPAIR → v2',
        delay: 0.85,
        duration: 0.85,
      },
    ]);
    setStatusLog(
      `Read Repair! ${staleNode.label} returned stale v1 while peers had v2 — Coordinator returned v2 to client and silently repaired ${staleNode.label} in the background.`
    );
  };

  const handleNodeClick = (nodeId: string) => {
    if (clickMode === 'coordinator') {
      const target = nodes.find((n) => n.id === nodeId);
      if (target?.status === 'down') {
        setStatusLog(`${target.label} is DOWN — pick any live node as Coordinator.`);
        return;
      }
      setCoordinatorId(nodeId);
      setStatusLog(`Switched Coordinator to ${target?.label}! Notice ANY peer can coordinate.`);
    } else {
      const target = nodes.find((n) => n.id === nodeId);
      if (!target) return;
      if (target.status === 'down') {
        const replay = replayHintsForNode(nodes, nodeId);
        setNodes(replay.updatedNodes);
        setStatusLog(
          `${target.label} revived! ${
            replay.replayedHints.length > 0
              ? `Replayed ${replay.replayedHints.length} stored hint(s).`
              : 'Joined cluster via Gossip.'
          }`
        );
      } else {
        setNodes((prev) =>
          prev.map((n) => (n.id === nodeId ? { ...n, status: 'down' } : n))
        );
        if (coordinatorId === nodeId) {
          const fallback = nodes.find((n) => n.id !== nodeId && n.status === 'up');
          if (fallback) setCoordinatorId(fallback.id);
        }
        setStatusLog(`${target.label} killed! Gossip marks it DOWN.`);
      }
    }
  };

  const nodeBadges = Object.fromEntries(
    nodes
      .filter((n) => n.data[DEMO_KEY])
      .map((n) => [
        n.id,
        {
          text: `v${n.data[DEMO_KEY].version}`,
          tone: 'emerald' as const,
        },
      ])
  );

  const hintCounts = Object.fromEntries(nodes.map((n) => [n.id, n.hints.length]));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Interactive Cluster Ring */}
      <div className="lg:col-span-6 rounded-2xl bg-slate-900/75 border border-slate-800 p-5 flex flex-col items-center">
        <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-mono text-cyan-300">
            Key: <strong>{DEMO_KEY}</strong> • RF={rf}
          </span>
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[11px]">
            <button
              onClick={() => setClickMode('coordinator')}
              className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                clickMode === 'coordinator'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400'
              }`}
            >
              Click = Pick Coord
            </button>
            <button
              onClick={() => setClickMode('toggle-health')}
              className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                clickMode === 'toggle-health'
                  ? 'bg-rose-500 text-white'
                  : 'text-slate-400'
              }`}
            >
              Click = Kill/Revive
            </button>
          </div>
        </div>

        <RingCanvas
          nodes={nodes}
          coordinatorId={coordinatorId}
          highlightedNodeIds={replicas.filter((r) => r.status === 'up').map((r) => r.id)}
          tokenPin={{ angle: token.tokenAngle, label: DEMO_KEY }}
          packets={packets}
          gossipPairs={gossipPairs}
          nodeBadges={nodeBadges}
          hintCounts={hintCounts}
          onNodeClick={handleNodeClick}
          centerLabel={{
            title: `RF = ${rf}`,
            subtitle: gossipOn ? 'Gossip: Active' : 'Gossip: Hidden',
          }}
        />

        <div className="w-full mt-2 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs text-cyan-200 leading-relaxed">
          {statusLog}
        </div>
      </div>

      {/* Right: Controls & Beginner Concept Cards */}
      <div className="lg:col-span-6 space-y-4">
        {/* Main Interactive Controls */}
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
              Replication Factor (Copies of Each Row)
            </span>
            <div className="flex gap-1.5">
              {[1, 2, 3].map((val) => (
                <button
                  key={val}
                  onClick={() => setRf(val)}
                  className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition cursor-pointer ${
                    rf === val
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  RF = {val}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={handleWrite}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Write Data
            </button>
            <button
              onClick={handleKillOneReplica}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm transition cursor-pointer"
            >
              <Skull className="w-4 h-4" />
              Kill a Replica
            </button>
            <button
              onClick={handleReviveAll}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition cursor-pointer"
            >
              <HeartPulse className="w-4 h-4" />
              Revive & Replay Hints
            </button>
            <button
              onClick={handleDemoReadRepair}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-bold text-sm transition cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              Demo Read Repair
            </button>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <button
              onClick={() => setGossipOn((g) => !g)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                gossipOn
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              Gossip Heartbeats: {gossipOn ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => {
                setNodes(createClusterNodes(6));
                setCoordinatorId('node-1');
                setRf(3);
                setPackets([]);
                setStatusLog('Cluster reset to 6 healthy nodes.');
              }}
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* 3 Beginner Concept Explainers */}
        <div className="space-y-2.5">
          {[
            {
              icon: Crown,
              color: 'text-cyan-400',
              title: '1. Coordinator Node (Any Node!)',
              body: 'A client connects to ANY live node. That node temporarily acts as Coordinator and forwards the write clockwise to RF replicas.',
            },
            {
              icon: Radio,
              color: 'text-emerald-400',
              title: '2. Gossip Protocol (No Central Monitor)',
              body: 'Every second, each node exchanges state with 1–3 random peers (green dashed lines) so the entire cluster quickly learns which nodes are UP or DOWN.',
            },
            {
              icon: HeartPulse,
              color: 'text-amber-400',
              title: '3. Self-Healing: Hinted Handoff & Read Repair',
              body: 'If a replica is briefly down, the Coordinator saves a yellow Hint ("sticky note") and delivers it when the node returns. If a replica still falls behind, Read Repair silently heals it on the next read!',
            },
          ].map((c) => (
            <div
              key={c.title}
              className="rounded-xl bg-slate-900/70 border border-slate-800 p-3.5 flex items-start gap-3"
            >
              <c.icon className={`w-5 h-5 shrink-0 mt-0.5 ${c.color}`} />
              <div>
                <h4 className="text-sm font-bold text-white">{c.title}</h4>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{c.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
