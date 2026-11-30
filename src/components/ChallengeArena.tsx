import React, { useEffect, useId, useState } from 'react';
import { CognitiveStageId, ConceptNode } from '../types/curriculum';
import { COGNITIVE_STAGES } from '../data/realmsAndStrands';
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
} from 'lucide-react';

interface ChallengeArenaProps {
  node: ConceptNode;
  effectiveStage: CognitiveStageId;
  completedChallenges: string[];
  streak: number;
  onResult: (challengeId: string, correct: boolean) => void;
}

export const ChallengeArena: React.FC<ChallengeArenaProps> = ({
  node,
  effectiveStage,
  completedChallenges,
  streak,
  onResult,
}) => {
  const slider1Id = useId();
  const slider2Id = useId();

  const [activeIdx, setActiveIdx] = useState<number>(0);
  const challenge = node.challenges[activeIdx] || node.challenges[0];

  const [val1, setVal1] = useState<number>(challenge.sliderConfig?.initial ?? 0);
  const [val2, setVal2] = useState<number>(challenge.sliderConfig?.secondaryInitial ?? 0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    setActiveIdx(0);
  }, [node.id]);

  useEffect(() => {
    const ch = node.challenges[activeIdx] || node.challenges[0];
    setVal1(ch.sliderConfig?.initial ?? 0);
    setVal2(ch.sliderConfig?.secondaryInitial ?? 0);
    setSelectedOpt(null);
    setShowHint(false);
    setFeedback(null);
  }, [activeIdx, node]);

  const handleSliderCheck = () => {
    if (!challenge.sliderConfig) return;
    const cfg = challenge.sliderConfig;
    const ok1 = Math.abs(val1 - cfg.target) <= cfg.tolerance;
    const ok2 =
      cfg.secondaryTarget === undefined ||
      Math.abs(val2 - cfg.secondaryTarget) <= (cfg.secondaryTolerance ?? 0);

    if (ok1 && ok2) {
      setFeedback({
        correct: true,
        message: challenge.deepWhyExplanation,
      });
      onResult(challenge.id, true);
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
        correct: false,
        message: `Calibration off: ${parts.join(' and ')}. Open your ${
          COGNITIVE_STAGES[effectiveStage].label
        } hint below to see the structure!`,
      });
      onResult(challenge.id, false);
    }
  };

  const handleOptionSelect = (idx: number) => {
    if (!challenge.options) return;
    setSelectedOpt(idx);
    const opt = challenge.options[idx];
    setFeedback({
      correct: opt.isCorrect,
      message: opt.diagnosticFeedback,
    });
    onResult(challenge.id, opt.isCorrect);
  };

  const formatPreview = () => {
    if (!challenge.sliderConfig) return '';
    return challenge.sliderConfig.livePreviewFormula
      .replaceAll('{v}', String(val1))
      .replaceAll('{v2}', String(val2));
  };

  const alreadyCompleted = completedChallenges.includes(challenge.id);

  return (
    <div className="flex flex-col gap-4 h-full overflow-y-auto pr-1">
      {/* Challenge Selector Bar + Combo Streak */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Concept challenge trials">
          {node.challenges.map((ch, i) => {
            const solved = completedChallenges.includes(ch.id);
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
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono-tech uppercase tracking-wider text-amber-300">
            {challenge.mode === 'slider-target'
              ? 'Interactive Calibration Trial'
              : 'Diagnostic Misconception Trial'}
          </span>
          {challenge.formulaHintLatex ? (
            <div className="px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-800">
              <MathFormula latex={challenge.formulaHintLatex} className="text-xs text-cyan-200" />
            </div>
          ) : null}
        </div>

        <p className="text-sm text-slate-300 leading-relaxed bg-slate-950/55 rounded-xl p-3.5 border border-slate-800/80">
          {challenge.storyContext}
        </p>

        <h3 className="text-base md:text-lg font-bold text-white">{challenge.prompt}</h3>

        {/* Interactive Mode A: Slider Calibration */}
        {challenge.mode === 'slider-target' && challenge.sliderConfig ? (
          <div className="space-y-4 pt-2">
            <div className="rounded-xl bg-slate-950/75 border border-cyan-500/30 p-4 space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1.5">
                  <label htmlFor={slider1Id} className="font-semibold text-slate-200">
                    {challenge.sliderConfig.label}
                  </label>
                  <span className="font-mono-tech font-bold text-amber-300 text-base">
                    {val1} {challenge.sliderConfig.unit}
                  </span>
                </div>
                <input
                  id={slider1Id}
                  type="range"
                  min={challenge.sliderConfig.min}
                  max={challenge.sliderConfig.max}
                  step={challenge.sliderConfig.step}
                  value={val1}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setVal1(v);
                    soundEngine.playHarmonicTone(280 + v * 14, 0.07);
                  }}
                  className="prism-slider w-full"
                />
              </div>

              {challenge.sliderConfig.secondaryLabel ? (
                <div>
                  <div className="flex justify-between text-sm mb-1.5">
                    <label htmlFor={slider2Id} className="font-semibold text-slate-200">
                      {challenge.sliderConfig.secondaryLabel}
                    </label>
                    <span className="font-mono-tech font-bold text-cyan-300 text-base">
                      {val2}
                    </span>
                  </div>
                  <input
                    id={slider2Id}
                    type="range"
                    min={challenge.sliderConfig.secondaryMin ?? 0}
                    max={challenge.sliderConfig.secondaryMax ?? 10}
                    step={challenge.sliderConfig.secondaryStep ?? 1}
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
                  Live Readout: <span className="text-amber-300 font-bold">{formatPreview()}</span>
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
        {challenge.mode === 'multi-choice-diagnostic' && challenge.options ? (
          <div className="space-y-2.5 pt-2">
            {challenge.options.map((opt, idx) => {
              const isPicked = selectedOpt === idx;
              let borderStyle = 'border-slate-700/80 bg-slate-900/70 hover:border-amber-400/60';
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
                    <span className="text-sm font-semibold text-slate-100">{opt.label}</span>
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
                      <MathFormula latex={opt.latex} className="text-xs text-amber-200" />
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Cognitive-Stage Tailored Hint Drawer */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick(1.05);
              setShowHint((h) => !h);
            }}
            className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
            {showHint
              ? 'Hide Developmental Scaffold Hint'
              : `Need a Hint? (${COGNITIVE_STAGES[effectiveStage].label})`}
          </button>

          {feedback?.correct && activeIdx < node.challenges.length - 1 ? (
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

        {showHint ? (
          <div className="rounded-xl bg-cyan-950/45 border border-cyan-400/40 p-3.5 text-xs text-cyan-100 leading-relaxed">
            <div className="font-bold text-cyan-300 mb-1 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {COGNITIVE_STAGES[effectiveStage].label} — {COGNITIVE_STAGES[effectiveStage].pedagogy}
            </div>
            {challenge.scaffoldHints[effectiveStage]}
          </div>
        ) : null}

        {/* Rich Diagnostic Feedback Banner */}
        {feedback ? (
          <div
            role="status"
            className={`rounded-xl p-4 border text-xs md:text-sm leading-relaxed ${
              feedback.correct
                ? 'bg-emerald-950/55 border-emerald-400/60 text-emerald-100'
                : 'bg-amber-950/50 border-amber-400/50 text-amber-100'
            }`}
          >
            <div className="font-bold mb-1 flex items-center gap-1.5">
              {feedback.correct ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>
                    {alreadyCompleted
                      ? 'Mastery Verified! (One-time assessment reward already recorded)'
                      : 'Mastery Verified! (+Assessed Star & Insight Shards Earned)'}
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-amber-300" />
                  <span>Diagnostic Insight — Adjust & Try Again!</span>
                </>
              )}
            </div>
            <p>{feedback.message}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
};
