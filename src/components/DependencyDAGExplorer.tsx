import React, { useMemo, useState } from 'react';
import {
  ALL_CONCEPTS,
  CONCEPT_MAP,
  DEPENDENCY_EDGES,
  getDirectPrerequisites,
  getDirectUnlocks,
  getFullAncestry,
  getFullDescendants,
  isNodeUnlocked,
} from '../data/dependencyGraph';
import { REALMS, STRANDS } from '../data/realmsAndStrands';
import { MathStrandId, RealmId, DependencyRelationType } from '../types/curriculum';
import { MathFormula } from './MathFormula';
import { UnmetPrerequisitesList } from './UnmetPrerequisitesPanel';
import { soundEngine } from '../audio/soundEngine';
import { ArrowRight, GitBranch, Compass, Lock, Play, Sparkles } from 'lucide-react';

interface DependencyDAGExplorerProps {
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onEnterChamber: (nodeId: string, triggerEl?: HTMLElement | null) => void;
  assessedNodeIds: ReadonlySet<string>;
  sandboxUnlockAll: boolean;
  getNodeStars: (nodeId: string, challengeIds: string[]) => number;
}

const STRAND_ORDER: MathStrandId[] = [
  'number',
  'algebra',
  'ratios',
  'geometry',
  'data',
  'calculus',
];

const REALM_ORDER: RealmId[] = ['k-2', '3-5', '6-8', '9-12'];

const RELATION_BADGES: Record<
  DependencyRelationType,
  { label: string; colorClass: string }
> = {
  prerequisite: {
    label: 'Direct Prerequisite',
    colorClass: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40',
  },
  generalization: {
    label: 'Conceptual Generalization',
    colorClass: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  },
  'geometric-algebraic-bridge': {
    label: 'Geometry ↔ Algebra Bridge',
    colorClass: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/40',
  },
  'inverse-duality': {
    label: 'Inverse Duality',
    colorClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  },
};

export const DependencyDAGExplorer: React.FC<DependencyDAGExplorerProps> = ({
  selectedNodeId,
  onSelectNode,
  onEnterChamber,
  assessedNodeIds,
  sandboxUnlockAll,
  getNodeStars,
}) => {
  const activeId = selectedNodeId || 'g9-quadratics-parabolas';
  const [relationFilter, setRelationFilter] = useState<DependencyRelationType | 'all'>('all');

  const activeNode = CONCEPT_MAP.get(activeId) || ALL_CONCEPTS[0];
  const ancestors = useMemo(() => getFullAncestry(activeNode.id), [activeNode.id]);
  const descendants = useMemo(() => getFullDescendants(activeNode.id), [activeNode.id]);
  const directIn = useMemo(() => getDirectPrerequisites(activeNode.id), [activeNode.id]);
  const directOut = useMemo(() => getDirectUnlocks(activeNode.id), [activeNode.id]);
  const activeUnlocked = isNodeUnlocked(
    activeNode.id,
    assessedNodeIds,
    sandboxUnlockAll
  );

  const layout = useMemo(() => {
    const posMap = new Map<string, { x: number; y: number }>();
    const strandCounts = new Map<string, number>();

    ALL_CONCEPTS.forEach((node) => {
      const rowIdx = STRAND_ORDER.indexOf(node.strand);
      const key = `${node.strand}-${Math.floor(node.gradeOrder)}`;
      const dupOffset = strandCounts.get(key) || 0;
      strandCounts.set(key, dupOffset + 1);

      const x = 115 + (node.gradeOrder / 13.5) * 885;
      const y = 66 + rowIdx * 86 + (dupOffset > 0 ? 24 : 0);
      posMap.set(node.id, { x, y });
    });
    return posMap;
  }, []);

  return (
    <div className="w-full h-full pt-16 pb-4 px-3 md:px-5 flex flex-col md:flex-row gap-4 overflow-hidden">
      {/* Left/Main Interactive SVG Curriculum Dependency Matrix */}
      <div className="flex-1 prism-panel rounded-2xl p-4 flex flex-col min-h-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
              <GitBranch className="w-5 h-5 text-cyan-400" />
              K–12 Logical Dependency & Cross-Strand Matrix
            </h2>
            <p className="text-xs text-slate-400">
              Click or focus any node to trace its complete Kindergarten-to-Calculus ancestral tree ({DEPENDENCY_EDGES.length} logical links).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]" role="group" aria-label="Filter link types">
            {(['all', 'prerequisite', 'generalization', 'geometric-algebraic-bridge', 'inverse-duality'] as const).map(
              (rel) => (
                <button
                  key={rel}
                  type="button"
                  aria-pressed={relationFilter === rel}
                  onClick={() => {
                    soundEngine.playClick();
                    setRelationFilter(rel);
                  }}
                  className={`px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                    relationFilter === rel
                      ? 'bg-amber-400/20 border-amber-300 text-amber-200 font-semibold'
                      : 'bg-slate-900/70 border-slate-700/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {rel === 'all'
                    ? 'All Links'
                    : rel === 'geometric-algebraic-bridge'
                    ? 'Geo↔Alg'
                    : rel === 'inverse-duality'
                    ? 'Inverse'
                    : rel.charAt(0).toUpperCase() + rel.slice(1)}
                </button>
              )
            )}
          </div>
        </div>

        <div className="flex-1 overflow-auto relative mt-2 rounded-xl bg-slate-950/60 border border-slate-800/70">
          <svg
            viewBox="0 0 1095 585"
            className="w-full min-w-[740px] h-full min-h-[440px]"
            aria-label="K–12 Curriculum Dependency Graph"
          >
            <defs>
              <marker
                id="arrow-cyan"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee" />
              </marker>
              <marker
                id="arrow-gold"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#fbbf24" />
              </marker>
            </defs>

            {/* Realm Column Bands */}
            {REALM_ORDER.map((rid, idx) => {
              const realm = REALMS[rid];
              const colRanges = [
                { x: 95, w: 205 },
                { x: 300, w: 215 },
                { x: 515, w: 215 },
                { x: 730, w: 350 },
              ][idx];
              return (
                <g key={rid}>
                  <rect
                    x={colRanges.x}
                    y={12}
                    width={colRanges.w - 4}
                    height={560}
                    rx={12}
                    fill={realm.color}
                    fillOpacity={0.04}
                    stroke={realm.color}
                    strokeOpacity={0.16}
                  />
                  <text
                    x={colRanges.x + 12}
                    y={32}
                    fill={realm.color}
                    fontSize="11"
                    fontWeight="700"
                  >
                    {realm.gradeSpan} · {realm.name.split('. ')[1]}
                  </text>
                </g>
              );
            })}

            {/* Strand Row Labels */}
            {STRAND_ORDER.map((sid, idx) => {
              const strand = STRANDS[sid];
              const y = 66 + idx * 86;
              return (
                <g key={sid}>
                  <line
                    x1={95}
                    y1={y}
                    x2={1075}
                    y2={y}
                    stroke="#1e293b"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={12}
                    y={y + 4}
                    fill={strand.color}
                    fontSize="11"
                    fontWeight="700"
                  >
                    {strand.shortName}
                  </text>
                </g>
              );
            })}

            {/* Dependency Curved Directed Edges */}
            {DEPENDENCY_EDGES.map((edge, i) => {
              if (relationFilter !== 'all' && edge.type !== relationFilter) {
                return null;
              }
              const p1 = layout.get(edge.from);
              const p2 = layout.get(edge.to);
              if (!p1 || !p2) return null;

              const isIncomingChain =
                edge.to === activeNode.id ||
                (ancestors.has(edge.to) && ancestors.has(edge.from));
              const isOutgoingChain =
                edge.from === activeNode.id ||
                (descendants.has(edge.from) && descendants.has(edge.to));

              const dx = p2.x - p1.x;
              const cx1 = p1.x + dx * 0.45;
              const cy1 = p1.y - 12;
              const cx2 = p1.x + dx * 0.55;
              const cy2 = p2.y - 12;
              const d = `M ${p1.x} ${p1.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${p2.x} ${p2.y}`;

              const stroke = isIncomingChain
                ? '#22d3ee'
                : isOutgoingChain
                ? '#fbbf24'
                : '#475569';
              const opacity = isIncomingChain || isOutgoingChain ? 0.92 : 0.16;
              const width =
                edge.to === activeNode.id || edge.from === activeNode.id
                  ? 2.8
                  : isIncomingChain || isOutgoingChain
                  ? 1.9
                  : 1.1;

              return (
                <path
                  key={`${edge.from}-${edge.to}-${i}`}
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={width}
                  strokeOpacity={opacity}
                  strokeDasharray={
                    edge.type !== 'prerequisite' ? '5 3' : undefined
                  }
                  markerEnd={
                    isIncomingChain
                      ? 'url(#arrow-cyan)'
                      : isOutgoingChain
                      ? 'url(#arrow-gold)'
                      : undefined
                  }
                />
              );
            })}

            {/* Concept Nodes */}
            {ALL_CONCEPTS.map((node) => {
              const p = layout.get(node.id);
              if (!p) return null;
              const isSelected = node.id === activeNode.id;
              const isAnc = ancestors.has(node.id);
              const isDesc = descendants.has(node.id);
              const unlocked = isNodeUnlocked(node.id, assessedNodeIds, sandboxUnlockAll);
              const stars = getNodeStars(
                node.id,
                node.challenges.map((c) => c.id)
              );

              const strokeColor = isSelected
                ? '#fde047'
                : isAnc
                ? '#22d3ee'
                : isDesc
                ? '#fbbf24'
                : node.accentColor;

              const nodeOpacity = isSelected || isAnc || isDesc ? 1 : 0.48;

              return (
                <g
                  key={node.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${node.gradeLabel}: ${node.title}${unlocked ? '' : ' (Locked)'}`}
                  transform={`translate(${p.x}, ${p.y})`}
                  style={{ cursor: 'pointer', opacity: nodeOpacity }}
                  onClick={() => {
                    soundEngine.playNodeSelect(node.gradeOrder);
                    onSelectNode(node.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      soundEngine.playNodeSelect(node.gradeOrder);
                      onSelectNode(node.id);
                    }
                  }}
                >
                  {isSelected ? (
                    <circle
                      r={24}
                      fill="#fbbf24"
                      fillOpacity={0.22}
                      stroke="#fde047"
                      strokeWidth={1.5}
                    />
                  ) : null}
                  <rect
                    x={-54}
                    y={-18}
                    width={108}
                    height={36}
                    rx={10}
                    fill="#0f172a"
                    stroke={strokeColor}
                    strokeWidth={isSelected ? 2.6 : 1.5}
                  />
                  <text
                    x={0}
                    y={-3}
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="9.5"
                    fontWeight="700"
                  >
                    {node.gradeOrder === 0 ? 'K' : `G${Math.floor(node.gradeOrder)}`} ·{' '}
                    {node.title.length > 14
                      ? `${node.title.slice(0, 13)}…`
                      : node.title}
                  </text>
                  <text
                    x={0}
                    y={10}
                    textAnchor="middle"
                    fill={strokeColor}
                    fontSize="8.5"
                    fontWeight="600"
                  >
                    {!unlocked
                      ? '🔒 Locked'
                      : stars > 0
                      ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`
                      : node.code}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Right Inspector: Selected Node Lineage, Strict Gate Status & Explicit Bridge Insights */}
      <div className="w-full md:w-[310px] lg:w-[390px] prism-panel-gold rounded-2xl p-4 flex flex-col min-h-0 overflow-y-auto">
        <div className="shrink-0 flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-mono-tech uppercase tracking-wider text-amber-300">
              {activeNode.gradeLabel} · {activeNode.code}
            </span>
            <h3 className="text-lg font-bold text-white leading-snug mt-0.5">
              {activeNode.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={(e) => {
              soundEngine.playClick(1.15);
              onEnterChamber(activeNode.id, e.currentTarget);
            }}
            className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs shadow-lg transition cursor-pointer ${
              activeUnlocked
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 hover:brightness-110'
                : 'bg-slate-800 border border-amber-400/50 text-amber-200 hover:border-amber-300'
            }`}
          >
            {activeUnlocked ? (
              <>
                <Play className="w-3.5 h-3.5 fill-slate-950" />
                <span>Enter Lab</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span>Locked</span>
              </>
            )}
          </button>
        </div>

        <div className="shrink-0 mt-2.5 px-3 py-3 rounded-xl bg-slate-950/70 border border-slate-800 text-center overflow-x-auto">
          <MathFormula latex={activeNode.keyEquationLatex} className="text-amber-200 text-xs" />
        </div>

        {!activeUnlocked ? (
          <div className="shrink-0 mt-3">
            <UnmetPrerequisitesList
              node={activeNode}
              assessedNodeIds={assessedNodeIds}
              compact
              onRouteToNode={(prereqId, triggerEl) => {
                onSelectNode(prereqId);
                if (isNodeUnlocked(prereqId, assessedNodeIds, sandboxUnlockAll)) {
                  onEnterChamber(prereqId, triggerEl);
                }
              }}
            />
          </div>
        ) : null}

        <div className="shrink-0 grid grid-cols-2 gap-2 mt-3 text-center">
          <div className="rounded-xl bg-cyan-950/40 border border-cyan-500/30 p-2">
            <div className="text-lg font-extrabold text-cyan-300">{ancestors.size}</div>
            <div className="text-[11px] text-cyan-100/80">Total Ancestor Foundations</div>
          </div>
          <div className="rounded-xl bg-amber-950/40 border border-amber-500/30 p-2">
            <div className="text-lg font-extrabold text-amber-300">{descendants.size}</div>
            <div className="text-[11px] text-amber-100/80">Downstream Topics Powered</div>
          </div>
        </div>

        {/* Incoming Foundations */}
        <div className="mt-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5 mb-2">
            <Compass className="w-3.5 h-3.5" />
            Built Upon ({directIn.length} Incoming Links)
          </h4>
          {directIn.length === 0 ? (
            <div className="text-xs text-slate-400 italic bg-slate-900/50 rounded-xl p-2.5 border border-slate-800">
              Primary Root Node — begins directly from sensory human perception in Kindergarten!
            </div>
          ) : (
            <div className="space-y-2">
              {directIn.map((edge) => {
                const fromNode = CONCEPT_MAP.get(edge.from);
                if (!fromNode) return null;
                const badge = RELATION_BADGES[edge.type];
                return (
                  <button
                    key={edge.from}
                    type="button"
                    onClick={() => {
                      soundEngine.playNodeSelect(fromNode.gradeOrder);
                      onSelectNode(fromNode.id);
                    }}
                    className="w-full text-left p-2.5 rounded-xl bg-slate-900/75 border border-cyan-500/25 hover:border-cyan-400/70 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-cyan-200">
                        {fromNode.gradeLabel}: {fromNode.title}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded border ${badge.colorClass}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-amber-200/90 font-medium mt-1">
                      Invariant: {edge.sharedInvariant}
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                      {edge.bridgeInsight}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Outgoing Unlocks */}
        <div className="mt-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5 mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            Powers & Unlocks ({directOut.length} Outgoing Links)
          </h4>
          {directOut.length === 0 ? (
            <div className="text-xs text-slate-400 italic bg-slate-900/50 rounded-xl p-2.5 border border-slate-800">
              Capstone Summit of K–12 — opens university Multivariable Calculus, Differential Equations & Physics!
            </div>
          ) : (
            <div className="space-y-2">
              {directOut.map((edge) => {
                const toNode = CONCEPT_MAP.get(edge.to);
                if (!toNode) return null;
                const badge = RELATION_BADGES[edge.type];
                return (
                  <button
                    key={edge.to}
                    type="button"
                    onClick={() => {
                      soundEngine.playNodeSelect(toNode.gradeOrder);
                      onSelectNode(toNode.id);
                    }}
                    className="w-full text-left p-2.5 rounded-xl bg-slate-900/75 border border-amber-500/25 hover:border-amber-400/70 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-200 flex items-center gap-1">
                        <ArrowRight className="w-3 h-3" />
                        {toNode.gradeLabel}: {toNode.title}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded border ${badge.colorClass}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-cyan-200/90 font-medium mt-1">
                      Invariant: {edge.sharedInvariant}
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                      {edge.bridgeInsight}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
