import React, { useEffect, useId, useRef, useState } from 'react';
import { CognitiveStageId, ConceptNode } from '../types/curriculum';
import { COGNITIVE_STAGES, REALMS, STRANDS } from '../data/realmsAndStrands';
import {
  CONCEPT_MAP,
  getDirectPrerequisites,
  getDirectUnlocks,
  isNodeUnlocked,
} from '../data/dependencyGraph';
import {
  ChallengeAttemptInput,
  ChallengeEvidenceRecord,
  ChallengeTransactionOutcome,
  CognitiveModeSetting,
} from '../state/useGameState';
import { MathFormula } from './MathFormula';
import { Interactive3DModelStudio } from './Interactive3DModelStudio';
import { Interactive2DAnimationStudio } from './Interactive2DAnimationStudio';
import { ChallengeArena } from './ChallengeArena';
import { soundEngine } from '../audio/soundEngine';
import {
  BookOpen,
  Box,
  Compass,
  Film,
  Gamepad2,
  Lightbulb,
  Lock,
  Sparkles,
  Star,
  X,
  ArrowRight,
  Briefcase,
} from 'lucide-react';

interface ConceptChamberProps {
  node: ConceptNode;
  cognitiveSetting: CognitiveModeSetting;
  onChangeCognitiveSetting: (mode: CognitiveModeSetting) => void;
  stars: number;
  participationCount: number;
  completedChallenges: string[];
  challengeRecords: Record<string, ChallengeEvidenceRecord>;
  assessedNodeIds: ReadonlySet<string>;
  sandboxUnlockAll: boolean;
  streak: number;
  onMarkLabExplored: (nodeId: string, kind: '3d' | '2d') => void;
  onHintOpened: (challengeId: string) => void;
  onTransferItemHintOpened: (challengeId: string, itemId: string) => void;
  onSubmitAttempt: (input: ChallengeAttemptInput) => ChallengeTransactionOutcome;
  onSelectTransferItem: (
    challengeId: string,
    itemId: string
  ) => ChallengeEvidenceRecord;
  onAdvanceTransferVariant: (
    challengeId: string,
    variantCount?: number
  ) => string | null;
  onJumpToNode: (nodeId: string, triggerEl?: HTMLElement | null) => void;
  onClose: () => void;
}

type ChamberTab = 'lenses' | '3d' | '2d' | 'challenges';

export const ConceptChamber: React.FC<ConceptChamberProps> = ({
  node,
  cognitiveSetting,
  onChangeCognitiveSetting,
  stars,
  participationCount,
  completedChallenges,
  challengeRecords,
  assessedNodeIds,
  sandboxUnlockAll,
  streak,
  onMarkLabExplored,
  onHintOpened,
  onTransferItemHintOpened,
  onSubmitAttempt,
  onSelectTransferItem,
  onAdvanceTransferVariant,
  onJumpToNode,
  onClose,
}) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const [activeTab, setActiveTab] = useState<ChamberTab>('lenses');

  useEffect(() => {
    setActiveTab('lenses');
  }, [node.id]);

  // Focus dialog close control on open, support Escape & focus trap
  useEffect(() => {
    closeBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        soundEngine.playClick(0.85);
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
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

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const effectiveStage: CognitiveStageId =
    cognitiveSetting === 'auto' ? node.nativeStage : cognitiveSetting;

  const realm = REALMS[node.realm];
  const strand = STRANDS[node.strand];
  const prereqs = getDirectPrerequisites(node.id);
  const unlocks = getDirectUnlocks(node.id);

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/85 backdrop-blur-xl flex items-center justify-center p-2 md:p-5">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-6xl h-[94vh] prism-panel-gold rounded-3xl flex flex-col overflow-hidden"
      >
        {/* Top Sanctuary Header */}
        <div className="px-4 md:px-5 py-3 border-b border-slate-800/90 bg-slate-950/60 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tech">
              <span
                className="px-2 py-0.5 rounded-full font-bold"
                style={{
                  backgroundColor: `${realm.color}22`,
                  color: realm.color,
                  border: `1px solid ${realm.color}55`,
                }}
              >
                {node.gradeLabel}
              </span>
              <span className="text-slate-400">{node.code}</span>
              <span style={{ color: strand.color }}>· {strand.name}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 mt-0.5">
              <h2
                id={titleId}
                className="text-base sm:text-lg md:text-2xl font-display font-bold text-white"
              >
                {node.title}
              </h2>
              <div
                className="flex items-center gap-0.5"
                aria-label={`Assessed mastery: ${stars} of 3 stars`}
              >
                {[1, 2, 3].map((idx) => (
                  <Star
                    key={idx}
                    className={`w-4 h-4 ${
                      idx <= stars
                        ? 'text-amber-300 fill-amber-300'
                        : 'text-slate-600'
                    }`}
                  />
                ))}
              </div>
              <span
                data-testid="chamber-participation-badge"
                className="text-[10px] font-mono-tech px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-cyan-200"
              >
                Labs Participated: {participationCount}/2
              </span>
            </div>
          </div>

          {/* Live Cognitive Stage Translator Selector + Named Close Control */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex flex-wrap items-center gap-1 bg-slate-900/90 border border-slate-700/80 rounded-xl p-1 text-[11px]"
              role="group"
              aria-label="Cognitive scaffolding stage"
            >
              <button
                type="button"
                aria-pressed={cognitiveSetting === 'auto'}
                onClick={() => onChangeCognitiveSetting('auto')}
                className={`px-2 py-1 rounded-lg transition cursor-pointer ${
                  cognitiveSetting === 'auto'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
                title="Automatically match this grade’s native cognitive development stage"
              >
                Auto ({COGNITIVE_STAGES[node.nativeStage].ageRange})
              </button>
              {(['explorer', 'builder', 'architect', 'theorist'] as CognitiveStageId[]).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    aria-pressed={cognitiveSetting === st}
                    onClick={() => onChangeCognitiveSetting(st)}
                    className={`px-2 py-1 rounded-lg transition cursor-pointer ${
                      cognitiveSetting === st
                        ? 'bg-cyan-400 text-slate-950 font-bold'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                    title={COGNITIVE_STAGES[st].description}
                  >
                    {st.charAt(0).toUpperCase() + st.slice(1)}
                  </button>
                )
              )}
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={() => {
                soundEngine.playClick(0.85);
                onClose();
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 hover:text-white hover:border-rose-400/60 transition flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              aria-label="Close Concept Chamber"
            >
              <X className="w-4 h-4" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Multi-Dimensional Mode Switcher */}
        <div className="px-4 md:px-5 py-2.5 bg-slate-900/65 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex flex-wrap items-center gap-1.5 md:gap-2"
            role="tablist"
            aria-label="Concept learning dimensions"
          >
            {(
              [
                {
                  id: 'lenses',
                  label: '1. Cognitive Lenses & Life Scenarios',
                  icon: BookOpen,
                },
                {
                  id: '3d',
                  label: '2. Interactive 3D Model',
                  icon: Box,
                },
                {
                  id: '2d',
                  label: '3. Dynamic 2D Animation',
                  icon: Film,
                },
                {
                  id: 'challenges',
                  label: `4. Challenge Arena (${
                    node.challenges.filter((c) => completedChallenges.includes(c.id)).length
                  }/${node.challenges.length})`,
                  icon: Gamepad2,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    soundEngine.playClick(1.05);
                    setActiveTab(tab.id);
                    if (tab.id === '3d') onMarkLabExplored(node.id, '3d');
                    if (tab.id === '2d') onMarkLabExplored(node.id, '2d');
                  }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-md'
                      : 'bg-slate-950/70 border border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden xl:block px-3 py-1 rounded-lg bg-slate-950/80 border border-slate-800">
            <MathFormula latex={node.keyEquationLatex} className="text-xs text-amber-200" />
          </div>
        </div>

        {/* Main Content Body */}
        <div className="flex-1 min-h-0 p-4 md:p-5 overflow-y-auto">
          {activeTab === 'lenses' ? (
            <div className="space-y-5">
              {/* Guiding Wonder Question + Active Cognitive Stage Banner */}
              <div className="rounded-2xl bg-gradient-to-r from-slate-900/95 via-indigo-950/50 to-slate-900/95 border border-indigo-400/30 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] uppercase tracking-wider font-bold text-cyan-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Core Wonder Question
                  </div>
                  <p className="text-sm md:text-base font-semibold text-white mt-0.5">
                    {node.coreQuestion}
                  </p>
                </div>
                <div className="shrink-0 rounded-xl bg-slate-950/80 border border-slate-700/80 px-3.5 py-2 text-xs">
                  <div
                    className="font-bold"
                    style={{ color: COGNITIVE_STAGES[effectiveStage].badgeColor }}
                  >
                    Active Lens: {COGNITIVE_STAGES[effectiveStage].label}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {COGNITIVE_STAGES[effectiveStage].pedagogy}
                  </div>
                </div>
              </div>

              {/* 4 Multi-Perspective Explanatory Lenses */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {node.lenses.map((lens) => (
                  <div
                    key={lens.id}
                    className="prism-panel rounded-2xl p-4 flex flex-col justify-between gap-3 border border-slate-800/90 hover:border-amber-400/40 transition"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                          {lens.title} · {lens.subtitle}
                        </span>
                      </div>
                      <h4 className="text-sm md:text-base font-bold text-white">
                        {lens.headline}
                      </h4>
                      <p className="text-xs md:text-sm text-slate-300 leading-relaxed">
                        {lens.explanation}
                      </p>

                      {lens.formulaLatex ? (
                        <div className="py-2 px-3 rounded-xl bg-slate-950/80 border border-slate-800/90 overflow-x-auto text-center">
                          <MathFormula
                            latex={lens.formulaLatex}
                            className="text-xs md:text-sm text-amber-200"
                          />
                        </div>
                      ) : null}
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-800/80">
                      <div className="rounded-xl bg-cyan-950/35 border border-cyan-500/30 p-2.5 text-xs text-cyan-100">
                        <span className="font-bold text-cyan-300">
                          {COGNITIVE_STAGES[effectiveStage].ageRange} Translation:{' '}
                        </span>
                        {lens.stageAdaptations[effectiveStage]}
                      </div>

                      <div className="flex items-start gap-2 text-xs text-amber-200/90">
                        <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                        <span>{lens.mentalModelTip}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Practical Real-World Career & Life Scenarios + Connected Lineage */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="prism-panel rounded-2xl p-4 space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                    <Briefcase className="w-4 h-4" />
                    Real-Life Scenarios & Practical Applications
                  </h4>
                  {node.scenarios.map((sc, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-slate-950/65 border border-slate-800 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-emerald-300">{sc.roleTitle}</span>
                        <span className="text-slate-400">{sc.domain}</span>
                      </div>
                      <p className="text-xs text-slate-200 font-medium">{sc.hook}</p>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {sc.practicalExample}
                      </p>
                      <div className="text-[11px] text-amber-300 font-semibold pt-1">
                        Takeaway: {sc.takeaway}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Interconnected Prerequisites & Unlocks (governed by shared strict predicate) */}
                <div className="prism-panel rounded-2xl p-4 space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                    <Compass className="w-4 h-4" />
                    Logical Dependencies & Connected Topics
                  </h4>
                  <div className="space-y-2">
                    {prereqs.map((edge) => {
                      const fromN = CONCEPT_MAP.get(edge.from);
                      if (!fromN) return null;
                      const fromUnlocked = isNodeUnlocked(
                        fromN.id,
                        assessedNodeIds,
                        sandboxUnlockAll
                      );
                      return (
                        <button
                          key={edge.from}
                          type="button"
                          onClick={(e) => {
                            soundEngine.playNodeSelect(fromN.gradeOrder);
                            onJumpToNode(fromN.id, e.currentTarget);
                          }}
                          className="w-full text-left p-2.5 rounded-xl bg-cyan-950/30 border border-cyan-500/30 hover:border-cyan-300 transition cursor-pointer"
                        >
                          <div className="text-xs font-bold text-cyan-200 flex items-center justify-between gap-2">
                            <span>
                              ← {edge.type === 'prerequisite' ? 'Prerequisite' : 'Bridge'} ({fromN.gradeLabel}):{' '}
                              {fromN.title}
                            </span>
                            {!fromUnlocked ? (
                              <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                            ) : null}
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            {edge.bridgeInsight}
                          </div>
                        </button>
                      );
                    })}

                    {unlocks.map((edge) => {
                      const toN = CONCEPT_MAP.get(edge.to);
                      if (!toN) return null;
                      const toUnlocked = isNodeUnlocked(
                        toN.id,
                        assessedNodeIds,
                        sandboxUnlockAll
                      );
                      return (
                        <button
                          key={edge.to}
                          type="button"
                          onClick={(e) => {
                            soundEngine.playNodeSelect(toN.gradeOrder);
                            onJumpToNode(toN.id, e.currentTarget);
                          }}
                          className="w-full text-left p-2.5 rounded-xl bg-amber-950/30 border border-amber-500/30 hover:border-amber-300 transition cursor-pointer"
                        >
                          <div className="text-xs font-bold text-amber-200 flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1">
                              <span>Powers ({toN.gradeLabel}): {toN.title}</span>
                              <ArrowRight className="w-3 h-3" />
                            </span>
                            {!toUnlocked ? (
                              <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                            ) : null}
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            {edge.bridgeInsight}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {activeTab === '3d' ? (
            <Interactive3DModelStudio
              node={node}
              onInteract={() => onMarkLabExplored(node.id, '3d')}
            />
          ) : null}

          {activeTab === '2d' ? (
            <Interactive2DAnimationStudio
              node={node}
              onInteract={() => onMarkLabExplored(node.id, '2d')}
            />
          ) : null}

          {activeTab === 'challenges' ? (
            <ChallengeArena
              node={node}
              effectiveStage={effectiveStage}
              completedChallenges={completedChallenges}
              challengeRecords={challengeRecords}
              streak={streak}
              onHintOpened={onHintOpened}
              onTransferItemHintOpened={onTransferItemHintOpened}
              onSubmitAttempt={onSubmitAttempt}
              onSelectTransferItem={onSelectTransferItem}
              onAdvanceTransferVariant={onAdvanceTransferVariant}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
};
