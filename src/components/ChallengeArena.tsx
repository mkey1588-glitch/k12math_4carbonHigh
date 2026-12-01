import React, { useEffect, useId, useState } from 'react';
import {
  CognitiveStageId,
  ConceptNode,
  SliderCalibrationConfig,
} from '../types/curriculum';
import { COGNITIVE_STAGES } from '../data/realmsAndStrands';
import {
  ChallengeAttemptInput,
  ChallengeEvidenceRecord,
  ChallengeTransactionOutcome,
  createEmptyEvidenceRecord,
} from '../state/useGameState';
import { MathFormula } from './MathFormula';
import { soundEngine } from '../audio/soundEngine';
import {
  CheckCircle2,
  Flame,
  HelpCircle,
  Sparkles,
  Target,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  History,
} from 'lucide-react';

interface ChallengeArenaProps {
  node: ConceptNode;
  effectiveStage: CognitiveStageId;
  completedChallenges: string[];
  challengeRecords: Record<string, ChallengeEvidenceRecord>;
  streak: number;
  onHintOpened: (challengeId: string) => void;
  onSubmitAttempt: (input: ChallengeAttemptInput) => ChallengeTransactionOutcome;
  onAdvanceTransferVariant: (challengeId: string, variantCount: number) => void;
}

interface FeedbackState {
  outcome: ChallengeTransactionOutcome;
  title: string;
  detail: string;
  guidance?: string;
}

export const ChallengeArena: React.FC<ChallengeArenaProps> = ({
  node,
  effectiveStage,
  completedChallenges,
  challengeRecords,
  streak,
  onHintOpened,
  onSubmitAttempt,
  onAdvanceTransferVariant,
}) => {
  const slider1Id = useId();
  const slider2Id = useId();

  const [activeIdx, setActiveIdx] = useState<number>(0);
  const challenge = node.challenges[activeIdx] || node.challenges[0];
  const nodeChallengeIds = node.challenges.map((c) => c.id);

  const record =
    challengeRecords[challenge.id] ?? createEmptyEvidenceRecord();
  const transferVariants = challenge.freshTransferVariants ?? [];
  const hasTransferPool = transferVariants.length > 0;
  const activeTransferVariant = hasTransferPool
    ? transferVariants[record.transferVariantIndex % transferVariants.length]
    : null;

  const [inTransferMode, setInTransferMode] = useState<boolean>(false);
  const activeSliderConfig: SliderCalibrationConfig | undefined =
    inTransferMode && activeTransferVariant
      ? activeTransferVariant.sliderConfig
      : challenge.sliderConfig;

  const [val1, setVal1] = useState<number>(activeSliderConfig?.initial ?? 0);
  const [val2, setVal2] = useState<number>(
    activeSliderConfig?.secondaryInitial ?? 0
  );
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  useEffect(() => {
    setActiveIdx(0);
  }, [node.id]);

  // Reset local controls when switching challenge tab or toggling transfer mode / variant
  useEffect(() => {
    setInTransferMode(false);
    const ch = node.challenges[activeIdx] || node.challenges[0];
    setVal1(ch.sliderConfig?.initial ?? 0);
    setVal2(ch.sliderConfig?.secondaryInitial ?? 0);
    setSelectedOpt(null);
    setShowHint(false);
    setFeedback(null);
  }, [activeIdx, node]);

  const enterTransferMode = (advanceFirst = false) => {
    if (!hasTransferPool) return;
    let nextIdx = record.transferVariantIndex % transferVariants.length;
    if (advanceFirst) {
      onAdvanceTransferVariant(challenge.id, transferVariants.length);
      nextIdx = (record.transferVariantIndex + 1) % transferVariants.length;
    }
    const nextVariant = transferVariants[nextIdx];
    setInTransferMode(true);
    setVal1(nextVariant.sliderConfig.initial);
    setVal2(nextVariant.sliderConfig.secondaryInitial ?? 0);
    setShowHint(false);
    setFeedback(null);
  };

  const buildSuccessFeedback = (
    outcome: ChallengeTransactionOutcome,
    mathExplanation: string
  ): FeedbackState => {
    if (outcome.kind === 'first-award') {
      const starPhrase =
        outcome.starsDelta > 0
          ? `+${outcome.starsDelta} Assessed ${
              outcome.starsDelta === 1 ? 'Star' : 'Stars'
            }`
          : 'Assessed Evidence Recorded';
      const shardPhrase =
        outcome.shardsDelta > 0
          ? `, +${outcome.shardsDelta} Insight Shards`
          : '';
      return {
        outcome,
        title:
          outcome.evidence === 'independent-transfer'
            ? `Fresh Independent Evidence Newly Awarded! (${starPhrase}${shardPhrase})`
            : `Independent Mastery Newly Awarded! (${starPhrase}${shardPhrase})`,
        detail: mathExplanation,
      };
    }

    if (outcome.kind === 'assisted-practice') {
      const shardNotice =
        outcome.shardsDelta > 0
          ? `+${outcome.shardsDelta} Practice Shards`
          : 'Practice Shards Preserved';
      return {
        outcome,
        title: `Assisted Practice Recorded (${shardNotice} · 0 Assessed Stars)`,
        detail: mathExplanation,
        guidance: outcome.requiresFreshVariantForIndependent
          ? 'Independent evidence requires a correct first unaided response on a fresh calibration. Load the next fresh equivalent-fraction item below!'
          : hasTransferPool
          ? 'Because the complete solution hint was opened on this trial, launch a Fresh Equivalent-Fraction Calibration below and solve it on your first unaided response to earn Independent Mastery!'
          : 'Solved with scaffold hint assistance (counted as practice; 0 assessed stars).',
      };
    }

    // 'previously-awarded'
    return {
      outcome,
      title:
        outcome.evidence === 'assisted'
          ? 'Recorded Earlier — Assisted practice reward was already recorded (+0 Stars, +0 Shards)'
          : 'Recorded Earlier — Mastery & one-time reward were already recorded (+0 Stars, +0 Shards)',
      detail: mathExplanation,
      guidance:
        outcome.evidence === 'assisted' && hasTransferPool
          ? 'Launch a Fresh Equivalent-Fraction Calibration below to earn your Independent Assessed Mastery Star!'
          : undefined,
    };
  };

  const handleSliderCheck = () => {
    if (!activeSliderConfig) return;
    const cfg = activeSliderConfig;
    const ok1 = Math.abs(val1 - cfg.target) <= cfg.tolerance;
    const ok2 =
      cfg.secondaryTarget === undefined ||
      Math.abs(val2 - cfg.secondaryTarget) <= (cfg.secondaryTolerance ?? 0);
    const ok = ok1 && ok2;

    const submittedAnswer = cfg.secondaryLabel
      ? `${val1}${cfg.unit ? ` ${cfg.unit}` : ''}, ${val2}`
      : `${val1}${cfg.unit ? ` ${cfg.unit}` : ''}`;

    const outcome = onSubmitAttempt({
      nodeId: node.id,
      nodeChallengeIds,
      challengeId: challenge.id,
      correct: ok,
      submittedAnswer,
      isFreshTransfer: inTransferMode && Boolean(activeTransferVariant),
      transferVariantTitle:
        inTransferMode && activeTransferVariant
          ? activeTransferVariant.title
          : undefined,
    });

    if (ok) {
      const explanation =
        inTransferMode && activeTransferVariant
          ? activeTransferVariant.deepWhyExplanation
          : challenge.deepWhyExplanation;
      setFeedback(buildSuccessFeedback(outcome, explanation));
    } else {
      const parts: string[] = [];
      if (!ok1) {
        const isLow = val1 < cfg.target;
        const customDetail = isLow
          ? cfg.lowDiagnostic?.replaceAll('{v}', String(val1))
          : cfg.highDiagnostic?.replaceAll('{v}', String(val1));
        parts.push(
          customDetail
            ? `${cfg.label} (${val1}${cfg.unit ? ` ${cfg.unit}` : ''}) is ${
                isLow ? 'too low' : 'too high'
              } — ${customDetail}`
            : `${cfg.label} (${val1}${cfg.unit ? ` ${cfg.unit}` : ''}) is ${
                isLow ? 'too low' : 'too high'
              } (adjust ${isLow ? 'upward' : 'downward'} toward the target relation)`
        );
      }
      if (!ok2 && cfg.secondaryLabel && cfg.secondaryTarget !== undefined) {
        parts.push(
          `${cfg.secondaryLabel} (${val2}) is ${
            val2 < cfg.secondaryTarget ? 'too low' : 'too high'
          }`
        );
      }
      setFeedback({
        outcome,
        title: 'Diagnostic Insight — Adjust & Try Again!',
        detail: inTransferMode
          ? `Calibration off: ${parts.join(
              ' and '
            )}. Because independent transfer requires a correct first unaided response, load the next fresh calibration below when ready!`
          : `Calibration off: ${parts.join(' and ')}. Open your ${
              COGNITIVE_STAGES[effectiveStage].label
            } hint below if you need guided help!`,
      });
    }
  };

  const handleOptionSelect = (idx: number) => {
    if (!challenge.options) return;
    setSelectedOpt(idx);
    const opt = challenge.options[idx];
    const outcome = onSubmitAttempt({
      nodeId: node.id,
      nodeChallengeIds,
      challengeId: challenge.id,
      correct: opt.isCorrect,
      submittedAnswer: opt.label,
      isFreshTransfer: false,
    });

    if (opt.isCorrect) {
      setFeedback(buildSuccessFeedback(outcome, opt.diagnosticFeedback));
    } else {
      setFeedback({
        outcome,
        title: 'Diagnostic Insight — Adjust & Try Again!',
        detail: opt.diagnosticFeedback,
      });
    }
  };

  const formatPreview = () => {
    if (!activeSliderConfig) return '';
    return activeSliderConfig.livePreviewFormula
      .replaceAll('{v}', String(val1))
      .replaceAll('{v2}', String(val2));
  };

  const renderEvidenceBadge = () => {
    if (record.evidence === 'independent') {
      return (
        <span
          data-testid="challenge-evidence-badge"
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 border border-emerald-400/50 text-emerald-200"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Independent Evidence (Unaided)
        </span>
      );
    }
    if (record.evidence === 'independent-transfer') {
      return (
        <span
          data-testid="challenge-evidence-badge"
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/20 border border-cyan-400/50 text-cyan-100"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
          Fresh Independent Evidence (Unaided Transfer
          {record.transferVerifiedTitle ? `: ${record.transferVerifiedTitle}` : ''})
        </span>
      );
    }
    if (record.evidence === 'legacy-unverified-hint') {
      return (
        <span
          data-testid="challenge-evidence-badge"
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/20 border border-indigo-400/50 text-indigo-200"
        >
          <History className="w-3.5 h-3.5" />
          Legacy Accomplishment (Hint history unavailable · Mastery preserved)
        </span>
      );
    }
    if (record.evidence === 'assisted') {
      return (
        <span
          data-testid="challenge-evidence-badge"
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 border border-amber-400/50 text-amber-200"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          Assisted Practice (Hint Used · 0 Assessed Stars)
        </span>
      );
    }
    if (record.hintUsed) {
      return (
        <span
          data-testid="challenge-evidence-badge"
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 border border-amber-400/35 text-amber-200"
        >
          Hint Opened (Assisted Mode)
        </span>
      );
    }
    return null;
  };

  const activeFormulaLatex =
    inTransferMode && activeTransferVariant
      ? activeTransferVariant.formulaHintLatex
      : challenge.formulaHintLatex;
  const activeStoryContext =
    inTransferMode && activeTransferVariant
      ? activeTransferVariant.storyContext
      : challenge.storyContext;
  const activePrompt =
    inTransferMode && activeTransferVariant
      ? activeTransferVariant.prompt
      : challenge.prompt;

  const isIndependentlyMastered = completedChallenges.includes(challenge.id);
  const showTelemetryStrip =
    !record.hintHistoryAvailable ||
    record.hintUsed ||
    record.firstSubmittedAnswer !== null ||
    record.assistedCompleted;

  return (
    <div className="flex flex-col gap-4 h-full overflow-y-auto pr-1">
      {/* Challenge Selector Bar + Combo Streak */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Concept challenge trials"
        >
          {node.challenges.map((ch, i) => {
            const solved = completedChallenges.includes(ch.id);
            const chRec = challengeRecords[ch.id];
            const assistedOnly = !solved && chRec?.evidence === 'assisted';
            const active = i === activeIdx;
            return (
              <button
                key={ch.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  soundEngine.playClick();
                  setActiveIdx(i);
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  active
                    ? 'bg-amber-400/20 border-amber-300 text-amber-100 shadow-md'
                    : 'bg-slate-900/75 border-slate-700/80 text-slate-300 hover:border-slate-500'
                }`}
              >
                {solved ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : assistedOnly ? (
                  <HelpCircle className="w-4 h-4 text-amber-300" />
                ) : (
                  <Target className="w-4 h-4 text-amber-300" />
                )}
                <span>
                  Trial {i + 1}: {ch.title}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-xs font-bold text-amber-200">
          <Flame className="w-4 h-4 text-amber-400" />
          <span>Streak: {streak}x</span>
        </div>
      </div>

      {/* Story & Prompt Card */}
      <div className="prism-panel-gold rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono-tech uppercase tracking-wider text-amber-300">
              {inTransferMode && activeTransferVariant
                ? `Fresh Equivalent-Fraction Calibration · ${activeTransferVariant.title}`
                : challenge.mode === 'slider-target'
                ? 'Interactive Calibration Trial'
                : 'Diagnostic Misconception Trial'}
            </span>
            {renderEvidenceBadge()}
          </div>

          <div className="flex items-center gap-2">
            {inTransferMode ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setInTransferMode(false);
                  setVal1(challenge.sliderConfig?.initial ?? 0);
                  setVal2(challenge.sliderConfig?.secondaryInitial ?? 0);
                  setFeedback(null);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-300 hover:text-white cursor-pointer"
              >
                ← Back to Guided Trial
              </button>
            ) : null}

            {activeFormulaLatex ? (
              <div className="px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-800">
                <MathFormula
                  latex={activeFormulaLatex}
                  className="text-xs text-cyan-200"
                />
              </div>
            ) : null}
          </div>
        </div>

        {/* Telemetry Strip for Hint Use, First Submitted Answer & Assisted Correction */}
        {showTelemetryStrip ? (
          <div
            data-testid="challenge-telemetry-strip"
            className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono-tech text-slate-300 bg-slate-950/70 border border-slate-800/90 rounded-xl px-3 py-1.5"
          >
            {!record.hintHistoryAvailable ? (
              <span>Hint History: Unavailable (Legacy Save)</span>
            ) : (
              <>
                <span>Hint Used: {record.hintUsed ? 'Yes' : 'No'}</span>
                <span>
                  First Answer: {record.firstSubmittedAnswer ?? 'Pending'}
                </span>
                {record.assistedCompleted ? (
                  <span className="text-amber-300">
                    Assisted Correction: Completed
                  </span>
                ) : null}
              </>
            )}
          </div>
        ) : null}

        <p className="text-sm text-slate-300 leading-relaxed bg-slate-950/55 rounded-xl p-3.5 border border-slate-800/80">
          {activeStoryContext}
        </p>

        <h3 className="text-base md:text-lg font-bold text-white">
          {activePrompt}
        </h3>

        {/* Interactive Mode A: Slider Calibration */}
        {(challenge.mode === 'slider-target' || inTransferMode) &&
        activeSliderConfig ? (
          <div className="space-y-4 pt-2">
            <div className="rounded-xl bg-slate-950/75 border border-cyan-500/30 p-4 space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1.5">
                  <label htmlFor={slider1Id} className="font-semibold text-slate-200">
                    {activeSliderConfig.label}
                  </label>
                  <span className="font-mono-tech font-bold text-amber-300 text-base">
                    {val1} {activeSliderConfig.unit}
                  </span>
                </div>
                <input
                  id={slider1Id}
                  type="range"
                  min={activeSliderConfig.min}
                  max={activeSliderConfig.max}
                  step={activeSliderConfig.step}
                  value={val1}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setVal1(v);
                    soundEngine.playHarmonicTone(280 + v * 14, 0.07);
                  }}
                  className="prism-slider w-full"
                />
              </div>

              {activeSliderConfig.secondaryLabel ? (
                <div>
                  <div className="flex justify-between text-sm mb-1.5">
                    <label htmlFor={slider2Id} className="font-semibold text-slate-200">
                      {activeSliderConfig.secondaryLabel}
                    </label>
                    <span className="font-mono-tech font-bold text-cyan-300 text-base">
                      {val2}
                    </span>
                  </div>
                  <input
                    id={slider2Id}
                    type="range"
                    min={activeSliderConfig.secondaryMin ?? 0}
                    max={activeSliderConfig.secondaryMax ?? 10}
                    step={activeSliderConfig.secondaryStep ?? 1}
                    value={val2}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setVal2(v);
                      soundEngine.playHarmonicTone(320 + v * 14, 0.07);
                    }}
                    className="prism-slider w-full"
                  />
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <div className="text-xs font-mono-tech text-cyan-200">
                  Live Readout:{' '}
                  <span className="text-amber-300 font-bold">{formatPreview()}</span>
                </div>
                <button
                  type="button"
                  onClick={handleSliderCheck}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-extrabold text-xs tracking-wide shadow-lg hover:brightness-110 transition cursor-pointer"
                >
                  Lock & Calibrate!
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Interactive Mode B: Diagnostic Multi-Choice */}
        {!inTransferMode &&
        challenge.mode === 'multi-choice-diagnostic' &&
        challenge.options ? (
          <div className="space-y-2.5 pt-2">
            {challenge.options.map((opt, idx) => {
              const isPicked = selectedOpt === idx;
              let borderStyle =
                'border-slate-700/80 bg-slate-900/70 hover:border-amber-400/60';
              if (isPicked) {
                borderStyle = opt.isCorrect
                  ? 'border-emerald-400 bg-emerald-950/50'
                  : 'border-rose-400 bg-rose-950/45';
              }
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleOptionSelect(idx)}
                  className={`w-full text-left p-3.5 rounded-xl border transition flex flex-col gap-1.5 cursor-pointer ${borderStyle}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-100">
                      {opt.label}
                    </span>
                    {isPicked ? (
                      opt.isCorrect ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                      )
                    ) : null}
                  </div>
                  {opt.latex ? (
                    <div>
                      <MathFormula
                        latex={opt.latex}
                        className="text-xs text-amber-200"
                      />
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Cognitive-Stage Tailored Hint Drawer (Hidden during Unaided Fresh Transfer Check) */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
          {!inTransferMode ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick(1.05);
                if (!showHint) {
                  onHintOpened(challenge.id);
                }
                setShowHint((h) => !h);
              }}
              className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
              {showHint
                ? 'Hide Developmental Scaffold Hint'
                : `Need a Hint? (${COGNITIVE_STAGES[effectiveStage].label})`}
            </button>
          ) : (
            <span className="text-xs font-semibold text-cyan-300">
              Unaided Transfer Mode — Hints disabled so first correct response earns Independent Mastery!
            </span>
          )}

          {feedback &&
          feedback.outcome.kind !== 'incorrect' &&
          activeIdx < node.challenges.length - 1 ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick(1.2);
                setActiveIdx(activeIdx + 1);
              }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs hover:brightness-110 cursor-pointer"
            >
              Next Trial <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>

        {!inTransferMode && showHint ? (
          <div
            data-testid="challenge-hint-panel"
            className="rounded-xl bg-cyan-950/45 border border-cyan-400/40 p-3.5 text-xs text-cyan-100 leading-relaxed"
          >
            <div className="font-bold text-cyan-300 mb-1 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {COGNITIVE_STAGES[effectiveStage].label} —{' '}
              {COGNITIVE_STAGES[effectiveStage].pedagogy}
            </div>
            {challenge.scaffoldHints[effectiveStage]}
          </div>
        ) : null}

        {/* Fresh Equivalent-Fraction Transfer Callout when Hint was Used */}
        {hasTransferPool && record.hintUsed && !isIndependentlyMastered ? (
          <div
            data-testid="fresh-transfer-callout"
            className="rounded-xl bg-cyan-950/45 border border-cyan-400/50 p-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-cyan-200">
                Ready to Demonstrate Fresh Independent Mastery?
              </div>
              <p className="text-[11px] text-slate-300">
                {inTransferMode && record.transferAttemptsOnCurrent > 0
                  ? 'You already tried this transfer variant — load a brand-new equivalent-fraction item for a clean first unaided attempt!'
                  : 'Solve a fresh equivalent-fraction calibration with different numbers and context on your first unaided try to earn your Assessed Mastery Star.'}
              </p>
            </div>

            {!inTransferMode ? (
              <button
                type="button"
                data-testid="launch-fresh-transfer-btn"
                onClick={() => {
                  soundEngine.playClick(1.15);
                  enterTransferMode(record.transferAttemptsOnCurrent > 0);
                }}
                className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-400 text-slate-950 font-extrabold text-xs hover:brightness-110 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Try Fresh Equivalent-Fraction Calibration</span>
              </button>
            ) : record.transferAttemptsOnCurrent > 0 ? (
              <button
                type="button"
                data-testid="next-fresh-transfer-btn"
                onClick={() => {
                  soundEngine.playClick(1.15);
                  enterTransferMode(true);
                }}
                className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-400 text-slate-950 font-extrabold text-xs hover:brightness-110 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Load Next Fresh Calibration</span>
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Transaction-Driven Outcome Banner */}
        {feedback ? (
          <div
            role="status"
            data-testid="challenge-outcome-banner"
            className={`rounded-xl p-4 border text-xs md:text-sm leading-relaxed space-y-1.5 ${
              feedback.outcome.kind === 'first-award'
                ? 'bg-emerald-950/60 border-emerald-400/70 text-emerald-100'
                : feedback.outcome.kind === 'assisted-practice'
                ? 'bg-amber-950/55 border-amber-400/60 text-amber-100'
                : feedback.outcome.kind === 'previously-awarded'
                ? 'bg-sky-950/55 border-sky-400/55 text-sky-100'
                : 'bg-rose-950/45 border-rose-400/55 text-amber-100'
            }`}
          >
            <div className="font-bold flex items-center gap-1.5">
              {feedback.outcome.kind === 'first-award' ||
              feedback.outcome.kind === 'previously-awarded' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
              )}
              <span>{feedback.title}</span>
            </div>
            <p>{feedback.detail}</p>
            {feedback.guidance ? (
              <p className="text-xs font-semibold text-cyan-200 pt-1 border-t border-white/10">
                {feedback.guidance}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
};
