import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RingNode } from '../sim/hashRing';

export interface AnimatedPacketSpec {
  id: string;
  fromNodeId?: string;
  toNodeId?: string;
  fromPoint?: { x: number; y: number };
  toPoint?: { x: number; y: number };
  color: string;
  label?: string;
  dashed?: boolean;
  delay?: number;
  duration?: number;
}

export interface RingCanvasProps {
  nodes: RingNode[];
  size?: number;
  useVnodes?: boolean;
  coordinatorId?: string | null;
  highlightedNodeIds?: string[];
  staleNodeIds?: string[];
  tokenPin?: { angle: number; label: string; ownerNodeId?: string } | null;
  packets?: AnimatedPacketSpec[];
  gossipPairs?: [string, string][];
  nodeBadges?: Record<string, { text: string; tone?: 'cyan' | 'emerald' | 'amber' | 'rose' | 'violet' }>;
  hintCounts?: Record<string, number>;
  onNodeClick?: (nodeId: string) => void;
  centerLabel?: { title: string; subtitle?: string };
}

export function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number
): { x: number; y: number } {
  // 0 deg at top (12 o'clock), going clockwise
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number
): string {
  let sweep = endAngle - startAngle;
  if (sweep <= 0) sweep += 360;
  if (sweep >= 359.5) sweep = 359.5;
  const start = polarToCartesian(cx, cy, radius, startAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle + sweep);
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

const BADGE_BG: Record<string, string> = {
  cyan: '#0891b2',
  emerald: '#059669',
  amber: '#d97706',
  rose: '#e11d48',
  violet: '#7c3aed',
};

export const RingCanvas: React.FC<RingCanvasProps> = ({
  nodes,
  size = 420,
  useVnodes = false,
  coordinatorId = null,
  highlightedNodeIds = [],
  staleNodeIds = [],
  tokenPin = null,
  packets = [],
  gossipPairs = [],
  nodeBadges = {},
  hintCounts = {},
  onNodeClick,
  centerLabel,
}) => {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.36;

  const nodePositions = new Map<string, { x: number; y: number }>();
  for (const node of nodes) {
    nodePositions.set(node.id, polarToCartesian(cx, cy, radius, node.angle));
  }

  // Build colored token-range arcs around the ring
  const slots = nodes
    .flatMap((node) =>
      useVnodes
        ? node.vnodeAngles.map((a) => ({ angle: a, color: node.color, nodeId: node.id }))
        : [{ angle: node.angle, color: node.color, nodeId: node.id }]
    )
    .sort((a, b) => a.angle - b.angle);

  const arcs = slots.map((slot, idx) => {
    const prev = slots[(idx - 1 + slots.length) % slots.length];
    return {
      id: `${slot.nodeId}-${slot.angle}-${idx}`,
      d: describeArc(cx, cy, radius, prev.angle, slot.angle),
      color: slot.color,
    };
  });

  const tokenPoint = tokenPin ? polarToCartesian(cx, cy, radius, tokenPin.angle) : null;

  return (
    <div className="relative flex items-center justify-center select-none">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[440px] h-auto overflow-visible"
        role="img"
        aria-label="Cassandra Token Ring Visualization"
      >
        <defs>
          <filter id="glow-cyan" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <radialGradient id="ring-bg-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0891b2" stopOpacity="0.14" />
            <stop offset="70%" stopColor="#0f172a" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#020617" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle ambient backdrop glow */}
        <circle cx={cx} cy={cy} r={radius * 1.25} fill="url(#ring-bg-glow)" />

        {/* Base dashed ring guide */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="#1e293b"
          strokeWidth={10}
        />

        {/* Colored token-ownership arcs */}
        {arcs.map((arc) => (
          <path
            key={arc.id}
            d={arc.d}
            fill="none"
            stroke={arc.color}
            strokeOpacity={0.35}
            strokeWidth={6}
            strokeLinecap="butt"
          />
        ))}

        {/* Clockwise directional ticks */}
        {[0, 90, 180, 270].map((deg) => {
          const p = polarToCartesian(cx, cy, radius + 16, deg);
          return (
            <text
              key={deg}
              x={p.x}
              y={p.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-slate-500 text-[10px] font-mono"
            >
              {deg}°
            </text>
          );
        })}

        {/* Vnode tick markers when vnodes are active */}
        {useVnodes &&
          slots.map((slot, i) => {
            const p = polarToCartesian(cx, cy, radius, slot.angle);
            return (
              <circle
                key={`vnode-${i}`}
                cx={p.x}
                cy={p.y}
                r={4}
                fill={slot.color}
                stroke="#020617"
                strokeWidth={1.5}
              />
            );
          })}

        {/* Gossip heartbeat lines */}
        <AnimatePresence>
          {gossipPairs.map(([fromId, toId], idx) => {
            const p1 = nodePositions.get(fromId);
            const p2 = nodePositions.get(toId);
            if (!p1 || !p2) return null;
            return (
              <motion.line
                key={`gossip-${fromId}-${toId}-${idx}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="#34d399"
                strokeWidth={2}
                strokeDasharray="5 5"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.85, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.1, ease: 'easeInOut' }}
              />
            );
          })}
        </AnimatePresence>

        {/* Center summary text */}
        {centerLabel && (
          <g>
            <text
              x={cx}
              y={cy - (centerLabel.subtitle ? 7 : 0)}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-slate-100 text-[15px] font-bold"
            >
              {centerLabel.title}
            </text>
            {centerLabel.subtitle && (
              <text
                x={cx}
                y={cy + 13}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-slate-400 text-[11px] font-mono"
              >
                {centerLabel.subtitle}
              </text>
            )}
          </g>
        )}

        {/* Token pin for hashed partition key */}
        <AnimatePresence>
          {tokenPin && tokenPoint && (
            <motion.g
              key={`pin-${tokenPin.angle}-${tokenPin.label}`}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            >
              <line
                x1={cx}
                y1={cy}
                x2={tokenPoint.x}
                y2={tokenPoint.y}
                stroke="#f59e0b"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                strokeOpacity={0.7}
              />
              <circle
                cx={tokenPoint.x}
                cy={tokenPoint.y}
                r={8}
                fill="#f59e0b"
                stroke="#020617"
                strokeWidth={2}
                filter="url(#glow-cyan)"
              />
              <rect
                x={tokenPoint.x - 42}
                y={tokenPoint.y - 30}
                width={84}
                height={18}
                rx={5}
                fill="#78350f"
                stroke="#f59e0b"
                strokeWidth={1}
              />
              <text
                x={tokenPoint.x}
                y={tokenPoint.y - 21}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-amber-100 text-[9.5px] font-mono font-semibold"
              >
                {tokenPin.label}
              </text>
            </motion.g>
          )}
        </AnimatePresence>

        {/* Animated data/ACK/hint packets */}
        <AnimatePresence>
          {packets.map((pkt) => {
            const start =
              pkt.fromPoint ?? (pkt.fromNodeId ? nodePositions.get(pkt.fromNodeId) : { x: cx, y: cy });
            const end =
              pkt.toPoint ?? (pkt.toNodeId ? nodePositions.get(pkt.toNodeId) : { x: cx, y: cy });
            if (!start || !end) return null;

            return (
              <g key={pkt.id}>
                <motion.line
                  x1={start.x}
                  y1={start.y}
                  x2={end.x}
                  y2={end.y}
                  stroke={pkt.color}
                  strokeWidth={2}
                  strokeDasharray={pkt.dashed ? '4 4' : undefined}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0, 0.55, 0.25] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: pkt.duration ?? 0.9, delay: pkt.delay ?? 0 }}
                />
                <motion.circle
                  r={7}
                  fill={pkt.color}
                  stroke="#020617"
                  strokeWidth={2}
                  filter="url(#glow-cyan)"
                  initial={{ cx: start.x, cy: start.y, opacity: 0, scale: 0.5 }}
                  animate={{
                    cx: [start.x, end.x],
                    cy: [start.y, end.y],
                    opacity: [0, 1, 1, 0],
                    scale: [0.6, 1.15, 1, 0.6],
                  }}
                  transition={{
                    duration: pkt.duration ?? 0.9,
                    delay: pkt.delay ?? 0,
                    ease: 'easeInOut',
                  }}
                />
                {pkt.label && (
                  <motion.text
                    textAnchor="middle"
                    className="fill-white text-[9px] font-mono font-bold pointer-events-none"
                    initial={{ x: start.x, y: start.y - 12, opacity: 0 }}
                    animate={{
                      x: [start.x, end.x],
                      y: [start.y - 12, end.y - 12],
                      opacity: [0, 1, 1, 0],
                    }}
                    transition={{
                      duration: pkt.duration ?? 0.9,
                      delay: pkt.delay ?? 0,
                      ease: 'easeInOut',
                    }}
                  >
                    {pkt.label}
                  </motion.text>
                )}
              </g>
            );
          })}
        </AnimatePresence>

        {/* Peer-to-peer Nodes */}
        {nodes.map((node) => {
          const pos = nodePositions.get(node.id)!;
          const isDown = node.status === 'down';
          const isCoord = coordinatorId === node.id;
          const isHighlighted = highlightedNodeIds.includes(node.id);
          const isStale = staleNodeIds.includes(node.id);
          const badge = nodeBadges[node.id];
          const hintCount = hintCounts[node.id] ?? 0;

          return (
            <motion.g
              key={node.id}
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{
                opacity: 1,
                scale: 1,
                x: pos.x,
                y: pos.y,
              }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              onClick={() => onNodeClick?.(node.id)}
              className={onNodeClick ? 'cursor-pointer' : undefined}
            >
              {/* Outer highlight pulse */}
              {(isHighlighted || isCoord) && !isDown && (
                <motion.circle
                  r={30}
                  fill="none"
                  stroke={isCoord ? '#22d3ee' : node.color}
                  strokeWidth={2.5}
                  initial={{ scale: 0.9, opacity: 0.8 }}
                  animate={{ scale: [0.95, 1.12, 0.95], opacity: [0.7, 0.25, 0.7] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                />
              )}

              {/* Main node disc */}
              <circle
                r={24}
                fill={isDown ? '#1f1218' : '#0f172a'}
                stroke={
                  isDown
                    ? '#f43f5e'
                    : isStale
                      ? '#f59e0b'
                      : isHighlighted
                        ? '#34d399'
                        : node.color
                }
                strokeWidth={isCoord || isHighlighted ? 3.5 : 2.5}
                strokeDasharray={isDown ? '4 3' : undefined}
              />

              {/* Node label */}
              <text
                y={-2}
                textAnchor="middle"
                dominantBaseline="middle"
                className={`text-[11px] font-bold pointer-events-none ${
                  isDown ? 'fill-rose-400' : 'fill-slate-100'
                }`}
              >
                {node.label.replace('Node ', 'N')}
              </text>
              <text
                y={10}
                textAnchor="middle"
                dominantBaseline="middle"
                className={`text-[8.5px] font-mono pointer-events-none ${
                  isDown ? 'fill-rose-400' : 'fill-slate-400'
                }`}
              >
                {isDown ? 'DOWN' : `${Math.round(node.angle)}°`}
              </text>

              {/* Coordinator badge */}
              {isCoord && !isDown && (
                <g transform="translate(0, -33)">
                  <rect
                    x={-26}
                    y={-8}
                    width={52}
                    height={15}
                    rx={7}
                    fill="#0891b2"
                    stroke="#67e8f9"
                    strokeWidth={1}
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-white text-[8px] font-bold tracking-wide"
                  >
                    COORD
                  </text>
                </g>
              )}

              {/* Data/version badge */}
              {badge && (
                <g transform="translate(0, 32)">
                  <rect
                    x={-28}
                    y={-8}
                    width={56}
                    height={16}
                    rx={6}
                    fill={BADGE_BG[badge.tone ?? 'emerald']}
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-white text-[9px] font-mono font-bold"
                  >
                    {badge.text}
                  </text>
                </g>
              )}

              {/* Hint envelope badge */}
              {hintCount > 0 && (
                <g transform="translate(22, -20)">
                  <circle r={10} fill="#f59e0b" stroke="#020617" strokeWidth={2} />
                  <text
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-slate-950 text-[9px] font-extrabold"
                  >
                    H{hintCount}
                  </text>
                </g>
              )}
            </motion.g>
          );
        })}
      </svg>
    </div>
  );
};
