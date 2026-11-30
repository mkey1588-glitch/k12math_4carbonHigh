import React, { useEffect, useId, useRef } from 'react';
import { ConceptNode } from '../types/curriculum';
import {
  CONCEPT_MAP,
  getStrictPrerequisites,
  getUnmetPrerequisites,
  isNodeUnlocked,
} from '../data/dependencyGraph';
import { soundEngine } from '../audio/soundEngine';
import { ArrowRight, CheckCircle2, Lock, Play, Unlock, X } from 'lucide-react';

/**
 * Finds the nearest unlocked strict prerequisite in the upstream chain of `startNodeId`
 * so a Campaign learner always has an actionable topic they can enter immediately.
 */
function findNearestUnlockedFoundation(
  startNodeId: string,
  assessedNodeIds: ReadonlySet<string>
): ConceptNode | null {
  const queue = [startNodeId];
  const visited = new Set<string>([startNodeId]);
  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (isNodeUnlocked(curr, assessedNodeIds, false)) {
      return CONCEPT_MAP.get(curr) ?? null;
    }
    for (const edge of getStrictPrerequisites(curr)) {
      if (!visited.has(edge.from)) {
        visited.add(edge.from);
        queue.push(edge.from);
      }
    }
  }
  return null;
}

interface UnmetPrerequisitesListProps {
  node: ConceptNode;
  assessedNodeIds: ReadonlySet<string>;
  onRouteToNode: (nodeId: string, triggerEl?: HTMLElement | null) => void;
  compact?: boolean;
}

export const UnmetPrerequisitesList: React.FC<UnmetPrerequisitesListProps> = ({
  node,
  assessedNodeIds,
  onRouteToNode,
  compact = false,
}) => {
  const strictEdges = getStrictPrerequisites(node.id);
  const unmetNodes = getUnmetPrerequisites(node.id, assessedNodeIds);

  if (strictEdges.length === 0) return null;

  const firstUnmet = unmetNodes[0];
  const nearestPlayable = firstUnmet
    ? findNearestUnlockedFoundation(firstUnmet.id, assessedNodeIds)
    : null;

  return (
    <div
      data-testid="unmet-prerequisites-panel"
      className={`rounded-xl bg-slate-950/85 border border-amber-500/40 ${
        compact ? 'p-3 space-y-2' : 'p-4 space-y-3'
      }`}
    >
      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
        <Lock className="w-3.5 h-3.5 shrink-0" />
        <span>
          Campaign Gate Closed · {unmetNodes.length} of {strictEdges.length} Prerequisite
          {strictEdges.length === 1 ? '' : 's'} Unmet
        </span>
      </div>

      <p className="text-[11px] text-slate-300 leading-relaxed">
        Complete at least one assessed challenge in every declared prerequisite to unlock{' '}
        <strong className="text-white">{node.title}</strong> (exploratory 3D/2D labs grant
        participation only):
      </p>

      <ul className="space-y-1.5" aria-label={`Prerequisites for ${node.title}`}>
        {strictEdges.map((edge) => {
          const prereq = CONCEPT_MAP.get(edge.from);
          if (!prereq) return null;
          const met = assessedNodeIds.has(prereq.id);
          const prereqUnlocked = isNodeUnlocked(prereq.id, assessedNodeIds, false);

          return (
            <li
              key={prereq.id}
              className={`rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2 text-xs ${
                met
                  ? 'bg-emerald-950/35 border-emerald-500/35 text-emerald-100'
                  : 'bg-slate-900/90 border-slate-700/80 text-slate-100'
              }`}
            >
              <div className="min-w-0">
                <div className="font-semibold truncate flex items-center gap-1.5">
                  {met ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  )}
                  <span>
                    {prereq.gradeLabel}: {prereq.title}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                  {met
                    ? 'Assessed & Demonstrated'
                    : prereqUnlocked
                    ? 'Unlocked — Ready to assess now'
                    : 'Locked — Inspect upstream prerequisite chain'}
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  soundEngine.playNodeSelect(prereq.gradeOrder);
                  onRouteToNode(prereq.id, e.currentTarget);
                }}
                className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  prereqUnlocked
                    ? 'bg-amber-400 text-slate-950 hover:brightness-110'
                    : 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/30'
                }`}
              >
                {prereqUnlocked ? (
                  <>
                    <Play className="w-3 h-3 fill-slate-950" />
                    <span>Open</span>
                  </>
                ) : (
                  <>
                    <span>Route</span>
                    <ArrowRight className="w-3 h-3" />
                  </>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {nearestPlayable &&
      !unmetNodes.some((u) => u.id === nearestPlayable.id) ? (
        <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-400">
            Next unlocked foundation: <strong className="text-cyan-200">{nearestPlayable.title}</strong>
          </span>
          <button
            type="button"
            onClick={(e) => {
              soundEngine.playNodeSelect(nearestPlayable.gradeOrder);
              onRouteToNode(nearestPlayable.id, e.currentTarget);
            }}
            className="shrink-0 px-2.5 py-1 rounded-lg bg-emerald-400 text-slate-950 font-bold hover:brightness-110 cursor-pointer"
          >
            Start Foundation
          </button>
        </div>
      ) : null}
    </div>
  );
};

interface PrerequisiteGateModalProps {
  node: ConceptNode;
  assessedNodeIds: ReadonlySet<string>;
  onRouteToPrerequisite: (prereqId: string) => void;
  onEnableOpenOdyssey: () => void;
  onClose: () => void;
}

export const PrerequisiteGateModal: React.FC<PrerequisiteGateModalProps> = ({
  node,
  assessedNodeIds,
  onRouteToPrerequisite,
  onEnableOpenOdyssey,
  onClose,
}) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[110] bg-slate-950/85 backdrop-blur-lg flex items-center justify-center p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-lg prism-panel-gold rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono-tech uppercase text-amber-300">
              {node.gradeLabel} · Campaign Prerequisite Gate
            </div>
            <h2 id={titleId} className="text-lg font-display font-bold text-white mt-0.5">
              {node.title} is Locked
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            aria-label="Close Prerequisite Gate"
            onClick={onClose}
            className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-white flex items-center gap-1 text-xs cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        <UnmetPrerequisitesList
          node={node}
          assessedNodeIds={assessedNodeIds}
          onRouteToNode={(prereqId) => onRouteToPrerequisite(prereqId)}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-xs text-slate-400">
          <span>Want free exploration across all grades instead?</span>
          <button
            type="button"
            onClick={onEnableOpenOdyssey}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-400/50 text-emerald-200 font-semibold hover:bg-emerald-900/60 cursor-pointer"
          >
            <Unlock className="w-3.5 h-3.5" />
            <span>Switch to Open Odyssey</span>
          </button>
        </div>
      </div>
    </div>
  );
};
