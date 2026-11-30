import React, { useState } from 'react';
import {
  BRIDGE_QUESTS,
  CONCEPT_MAP,
  isNodeUnlocked,
} from '../data/dependencyGraph';
import { MathFormula } from './MathFormula';
import { soundEngine } from '../audio/soundEngine';
import {
  CheckCircle2,
  Sparkles,
  Trophy,
  ArrowUpRight,
  AlertCircle,
  Lock,
} from 'lucide-react';

interface BridgeQuestsViewProps {
  completedBridgeQuests: string[];
  assessedNodeIds: ReadonlySet<string>;
  sandboxUnlockAll: boolean;
  onSolveQuest: (questId: string, reward: number) => void;
  onOpenNode: (nodeId: string, triggerEl?: HTMLElement | null) => void;
}

export const BridgeQuestsView: React.FC<BridgeQuestsViewProps> = ({
  completedBridgeQuests,
  assessedNodeIds,
  sandboxUnlockAll,
  onSolveQuest,
  onOpenNode,
}) => {
  const [selectedQuestId, setSelectedQuestId] = useState<string>(BRIDGE_QUESTS[0].id);
  const [pickedOption, setPickedOption] = useState<Record<string, number>>({});

  const activeQuest =
    BRIDGE_QUESTS.find((q) => q.id === selectedQuestId) || BRIDGE_QUESTS[0];
  const chosenIdx = pickedOption[activeQuest.id];

  return (
    <div className="w-full h-full pt-16 pb-4 px-3 md:px-6 flex flex-col md:flex-row gap-4 overflow-hidden">
      {/* Left Quest List */}
      <div className="w-full md:w-[270px] lg:w-[350px] prism-panel rounded-2xl p-4 flex flex-col gap-3 overflow-y-auto">
        <div className="shrink-0">
          <h2 className="text-lg font-display font-bold text-amber-300 flex items-center gap-2">
            <Trophy className="w-5 h-5" />
            Grand Synthesis Quests
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Discover how elementary ideas secretly power high-school algebra, geometry, linear algebra, and calculus!
          </p>
        </div>

        <div className="space-y-2.5">
          {BRIDGE_QUESTS.map((q) => {
            const solved = completedBridgeQuests.includes(q.id);
            const active = q.id === activeQuest.id;
            return (
              <button
                key={q.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedQuestId(q.id);
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer ${
                  active
                    ? 'bg-amber-400/20 border-amber-300 shadow-lg'
                    : 'bg-slate-900/70 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono-tech text-cyan-300">
                    +{q.rewardShards} Shards
                  </span>
                  {solved ? (
                    <span className="flex items-center gap-1 text-[11px] text-emerald-300 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Synthesized
                    </span>
                  ) : null}
                </div>
                <div className="text-sm font-bold text-white mt-1">{q.title}</div>
                <div className="text-xs text-slate-400 mt-0.5">{q.subtitle}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Active Synthesis Arena */}
      <div className="flex-1 prism-panel-gold rounded-2xl p-5 md:p-6 overflow-y-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-mono-tech uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            {activeQuest.synthesisTheme}
          </span>
          <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-xs font-bold text-amber-200">
            Reward: +{activeQuest.rewardShards} Insight Shards
          </span>
        </div>

        <h3 className="text-xl md:text-2xl font-display font-bold text-white">
          {activeQuest.title}
        </h3>

        {/* Connected K-12 Nodes Chain (uses shared strict prerequisite predicate) */}
        <div className="flex flex-wrap items-center gap-2">
          {activeQuest.connectedNodeIds.map((nid, idx) => {
            const cNode = CONCEPT_MAP.get(nid);
            if (!cNode) return null;
            const unlocked = isNodeUnlocked(cNode.id, assessedNodeIds, sandboxUnlockAll);
            return (
              <React.Fragment key={nid}>
                <button
                  type="button"
                  onClick={(e) => {
                    soundEngine.playNodeSelect(cNode.gradeOrder);
                    onOpenNode(cNode.id, e.currentTarget);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    unlocked
                      ? 'bg-slate-900/90 border-cyan-500/35 hover:border-cyan-300 text-cyan-100'
                      : 'bg-slate-900/90 border-amber-500/40 hover:border-amber-300 text-amber-200'
                  }`}
                >
                  <span>
                    {cNode.gradeLabel}: {cNode.title}
                  </span>
                  {unlocked ? (
                    <ArrowUpRight className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  )}
                </button>
                {idx < activeQuest.connectedNodeIds.length - 1 ? (
                  <span className="text-amber-400 font-bold" aria-hidden="true">
                    →
                  </span>
                ) : null}
              </React.Fragment>
            );
          })}
        </div>

        <p className="text-sm text-slate-200 leading-relaxed bg-slate-950/65 border border-slate-800 rounded-xl p-4">
          {activeQuest.storyBrief}
        </p>

        <div className="py-3 px-4 rounded-xl bg-slate-950/85 border border-slate-800 text-center overflow-x-auto">
          <MathFormula
            latex={activeQuest.equationLatex}
            displayMode
            className="text-amber-200 text-sm md:text-base"
          />
        </div>

        <h4 className="text-base font-bold text-white pt-1">{activeQuest.question}</h4>

        <div className="space-y-2.5">
          {activeQuest.options.map((opt, idx) => {
            const isChosen = chosenIdx === idx;
            let cls = 'bg-slate-900/75 border-slate-700/80 hover:border-amber-400/60';
            if (isChosen) {
              cls = opt.isCorrect
                ? 'bg-emerald-950/55 border-emerald-400'
                : 'bg-rose-950/45 border-rose-400';
            }
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setPickedOption((prev) => ({ ...prev, [activeQuest.id]: idx }));
                  if (opt.isCorrect) {
                    onSolveQuest(activeQuest.id, activeQuest.rewardShards);
                  } else {
                    soundEngine.playGentleNudge();
                  }
                }}
                className={`w-full text-left p-4 rounded-xl border transition cursor-pointer ${cls}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-100">{opt.label}</span>
                  {isChosen ? (
                    opt.isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    )
                  ) : null}
                </div>
                {isChosen ? (
                  <p className="text-xs text-slate-200 mt-2 pt-2 border-t border-slate-700/60 leading-relaxed">
                    {opt.explanation}
                  </p>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
