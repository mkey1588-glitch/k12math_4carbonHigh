import React, { useEffect, useId, useRef, useState } from 'react';
import {
  CognitiveStageId,
  ConceptNode,
  FreshTransferVariant,
  NumberLineTransferConfig,
  SliderCalibrationConfig,
} from '../types/curriculum';
import { COGNITIVE_STAGES } from '../data/realmsAndStrands';
import {
  ExactFractionPosition,
  computeNumberLineAlignment,
  evaluateNumberLineSubmission,
} from '../data/numberLineMath';
import {
  ChallengeAttemptInput,
  ChallengeEvidenceRecord,
  ChallengeTransactionOutcome,
  createEmptyEvidenceRecord,
  getNextUnseenTransferItemId,
  isTransferItemUnseen,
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
  BookOpen,
  Ruler,
} from 'lucide-react';

interface ChallengeArenaProps {
  node: ConceptNode;
  effectiveStage: CognitiveStageId;
  completedChallenges: string[];
  challengeRecords: Record<string, ChallengeEvidenceRecord>;
  streak: number;
  onHintOpened: (challengeId: string) => void;
  onTransferItemHintOpened?: (challengeId: string, itemId: string) => void;
  onSubmitAttempt: (input: ChallengeAttemptInput) => ChallengeTransactionOutcome;
  onSelectTransferItem: (
    challengeId: string,
    itemId: string
  ) => ChallengeEvidenceRecord;
  onAdvanceTransferVariant: (
    challengeId: string,
    variantCount?: number
  ) => string | null;
}

interface FeedbackState {
  outcome: ChallengeTransactionOutcome;
  title: string;
  detail: string;
  guidance?: string;
}

type ReturnOrigin =
  | { kind: 'line-button'; itemId: string }
  | { kind: 'item-chip'; itemId: string }
  | { kind: 'slider-launch' };

export const ChallengeArena: React.FC<ChallengeArenaProps> = ({
  node,
  effectiveStage,
  completedChallenges,
  challengeRecords,
  streak,
  onHintOpened,
  onTransferItemHintOpened,
  onSubmitAttempt,
  onSelectTransferItem,
  onAdvanceTransferVariant,
}) => {
  const slider1Id = useId();
  const slider2Id = useId();
  const unitSelectId = useId();
  const numberLineRangeId = useId();
  const unalignedReasonId = useId();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const slider1Ref = useRef<HTMLInputElement | null>(null);
  const numberLineRangeRef = useRef<HTMLInputElement | null>(null);
  const launchNumberLineBtnRef = useRef<HTMLButtonElement | null>(null);
  const practiceNumberLineBtnRef = useRef<HTMLButtonElement | null>(null);
  const launchFreshBtnRef = useRef<HTMLButtonElement | null>(null);
  const returnOriginRef = useRef<ReturnOrigin | null>(null);

  const [activeIdx, setActiveIdx] = useState<number>(0);
  const challenge = node.challenges[activeIdx] || node.challenges[0];
  const nodeChallengeIds = node.challenges.map((c) => c.id);

  const record =
    challengeRecords[challenge.id] ?? createEmptyEvidenceRecord();
  const transferVariants = challenge.freshTransferVariants ?? [];
  const hasTransferPool = transferVariants.length > 0;
  const isIndependentlyMastered = completedChallenges.includes(challenge.id);

  const unseenVariants = transferVariants.filter((v) =>
    isTransferItemUnseen(record, v.id)
  );
  const attemptedVariants = transferVariants.filter(
    (v) => !isTransferItemUnseen(record, v.id)
  );
  const lineVariant =
    transferVariants.find((v) => v.kind === 'number-line') ?? null;
  const lineVariantIsUnseen = Boolean(
    lineVariant &&
      isTransferItemUnseen(record, lineVariant.id) &&
      !isIndependentlyMastered
  );
  const unseenSliderVariants = transferVariants.filter(
    (v) => v.kind !== 'number-line' && isTransferItemUnseen(record, v.id)
  );
  const isBankExhausted =
    hasTransferPool && unseenVariants.length === 0 && !isIndependentlyMastered;

  const [inTransferMode, setInTransferMode] = useState<boolean>(false);
  const [selectedTransferId, setSelectedTransferId] = useState<string | null>(
    record.activeTransferItemId
  );

  const resolvedTransferId =
    selectedTransferId ??
    record.activeTransferItemId ??
    unseenVariants[0]?.id ??
    transferVariants[0]?.id ??
    null;

  const activeTransferVariant: FreshTransferVariant | null = hasTransferPool
    ? transferVariants.find((v) => v.id === resolvedTransferId) ??
      unseenVariants[0] ??
      transferVariants[0] ??
      null
    : null;

  const activeItemRec = activeTransferVariant
    ? record.transferItemRecords[activeTransferVariant.id]
    : undefined;
  const activeItemIsUnseen = Boolean(
    activeTransferVariant &&
      isTransferItemUnseen(record, activeTransferVariant.id) &&
      !isIndependentlyMastered
  );
  const activeItemIsLegacyAmbiguous = Boolean(
    activeItemRec && !activeItemRec.itemHistoryAvailable
  );
  const activeItemHintUsed = Boolean(activeItemRec?.hintUsed);

  const isNumberLineMode = Boolean(
    inTransferMode &&
      activeTransferVariant?.kind === 'number-line' &&
      activeTransferVariant.numberLineConfig
  );
  const activeNumberLineConfig: NumberLineTransferConfig | undefined =
    isNumberLineMode ? activeTransferVariant?.numberLineConfig : undefined;

  const activeSliderConfig: SliderCalibrationConfig | undefined =
    inTransferMode && activeTransferVariant
      ? activeTransferVariant.sliderConfig
      : challenge.sliderConfig;

  const [val1, setVal1] = useState<number>(activeSliderConfig?.initial ?? 0);
  const [val2, setVal2] = useState<number>(
    activeSliderConfig?.secondaryInitial ?? 0
  );
  const [lineIntervals, setLineIntervals] = useState<number>(
    activeNumberLineConfig?.initialIntervals ?? 12
  );
  const [linePosition, setLinePosition] = useState<ExactFractionPosition>({
    numerator: activeNumberLineConfig?.initialTick ?? 5,
    denominator: activeNumberLineConfig?.initialIntervals ?? 12,
  });
  const lineAlignment = computeNumberLineAlignment(linePosition, lineIntervals);

  const selectTickOnCurrentGrid = (tick: number) => {
    const clamped = Math.max(0, Math.min(lineIntervals, Math.round(tick)));
    setLinePosition({ numerator: clamped, denominator: lineIntervals });
    soundEngine.playHarmonicTone(280 + clamped * 14, 0.07);
  };

  const handlePartitionChange = (nextIntervals: number) => {
    if (!Number.isFinite(nextIntervals) || nextIntervals < 1) return;
    setLineIntervals(nextIntervals);
    soundEngine.playClick(1.05);
  };
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [showLineHint, setShowLineHint] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const focusTransferControl = (variant: FreshTransferVariant) => {
    requestAnimationFrame(() => {
      if (variant.kind === 'number-line') {
        numberLineRangeRef.current?.focus();
      } else {
        slider1Ref.current?.focus();
      }
    });
  };

  useEffect(() => {
    setActiveIdx(0);
  }, [node.id]);

  // Reset local controls when switching challenge tab or concept node
  useEffect(() => {
    setInTransferMode(false);
    returnOriginRef.current = null;
    const ch = node.challenges[activeIdx] || node.challenges[0];
    const chRec = challengeRecords[ch.id] ?? createEmptyEvidenceRecord();
    setSelectedTransferId(chRec.activeTransferItemId);
    setVal1(ch.sliderConfig?.initial ?? 0);
    setVal2(ch.sliderConfig?.secondaryInitial ?? 0);
    setSelectedOpt(null);
    setShowHint(false);
    setShowLineHint(false);
    setFeedback(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx, node.id]);

  const openTransferItem = (
    variant: FreshTransferVariant,
    origin: ReturnOrigin
  ) => {
    returnOriginRef.current = origin;
    onSelectTransferItem(challenge.id, variant.id);
    setSelectedTransferId(variant.id);
    setInTransferMode(true);
    if (variant.kind === 'number-line' && variant.numberLineConfig) {
      setLineIntervals(variant.numberLineConfig.initialIntervals);
      setLinePosition({
        numerator: variant.numberLineConfig.initialTick,
        denominator: variant.numberLineConfig.initialIntervals,
      });
    } else if (variant.sliderConfig) {
      setVal1(variant.sliderConfig.initial);
      setVal2(variant.sliderConfig.secondaryInitial ?? 0);
    }
    setShowHint(false);
    setShowLineHint(false);
    setFeedback(null);
    focusTransferControl(variant);
  };

  const handleReturnToGuidedTrial = () => {
    const savedOrigin = returnOriginRef.current;
    setInTransferMode(false);
    setVal1(challenge.sliderConfig?.initial ?? 0);
    setVal2(challenge.sliderConfig?.secondaryInitial ?? 0);
    setShowLineHint(false);
    setFeedback(null);

    requestAnimationFrame(() => {
      if (savedOrigin?.kind === 'item-chip' && containerRef.current) {
        const chip = containerRef.current.querySelector<HTMLElement>(
          `[data-testid="select-transfer-item-${savedOrigin.itemId}"]`
        );
        if (chip && chip.isConnected) {
          chip.focus();
          return;
        }
      }
      if (savedOrigin?.kind === 'line-button') {
        if (launchNumberLineBtnRef.current?.isConnected) {
          launchNumberLineBtnRef.current.focus();
          return;
        }
        if (practiceNumberLineBtnRef.current?.isConnected) {
          practiceNumberLineBtnRef.current.focus();
          return;
        }
        if (containerRef.current) {
          const lineChip = containerRef.current.querySelector<HTMLElement>(
            `[data-testid="select-transfer-item-${savedOrigin.itemId}"]`
          );
          if (lineChip && lineChip.isConnected) {
            lineChip.focus();
            return;
          }
        }
      }
      if (
        savedOrigin?.kind === 'slider-launch' &&
        launchFreshBtnRef.current?.isConnected
      ) {
        launchFreshBtnRef.current.focus();
        return;
      }
      slider1Ref.current?.focus();
    });
  };

  const handleLaunchUnseenCalibration = () => {
    if (!hasTransferPool) return;
    const preferredActive =
      record.activeTransferItemId &&
      isTransferItemUnseen(record, record.activeTransferItemId)
        ? transferVariants.find((v) => v.id === record.activeTransferItemId)
        : undefined;
    const targetVariant =
      (preferredActive && preferredActive.kind !== 'number-line'
        ? preferredActive
        : unseenSliderVariants[0]) ??
      preferredActive ??
      unseenVariants[0] ??
      transferVariants[0];
    if (!targetVariant) return;
    openTransferItem(targetVariant, { kind: 'slider-launch' });
  };

  const handleLaunchNumberLineTransfer = () => {
    if (!lineVariant) return;
    openTransferItem(lineVariant, {
      kind: 'line-button',
      itemId: lineVariant.id,
    });
  };

  const handleLoadNextUnseenCalibration = () => {
    if (!hasTransferPool) return;
    const nextId =
      onAdvanceTransferVariant(challenge.id) ??
      getNextUnseenTransferItemId(
        challenge.id,
        record,
        activeTransferVariant?.id
      );
    if (!nextId) return;
    const nextVariant = transferVariants.find((v) => v.id === nextId);
    if (!nextVariant) return;
    openTransferItem(
      nextVariant,
      returnOriginRef.current ?? { kind: 'slider-launch' }
    );
  };

  const handleOpenPracticeBank = () => {
    if (!hasTransferPool) return;
    const fallbackVariant =
      transferVariants.find((v) => v.id === resolvedTransferId) ??
      transferVariants[0];
    if (!fallbackVariant) return;
    openTransferItem(fallbackVariant, {
      kind: 'item-chip',
      itemId: fallbackVariant.id,
    });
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
      if (outcome.isPracticeReview) {
        return {
          outcome,
          title: `Practice Calibration Recorded (${shardNotice} · 0 Assessed Stars)`,
          detail: mathExplanation,
          guidance: outcome.bankExhausted
            ? 'Every calibration in this bank was already attempted or hinted, so solving this item remains practice only and awards 0 independent stars.'
            : 'This item was previously attempted or used its hint, so it remains practice only (0 independent stars). Switch to a genuinely unused item below to qualify for Independent Mastery!',
        };
      }
      return {
        outcome,
        title: `Assisted Practice Recorded (${shardNotice} · 0 Assessed Stars)`,
        detail: mathExplanation,
        guidance: hasTransferPool
          ? isBankExhausted
            ? 'Solved with scaffold hint assistance (0 assessed stars). All calibrations in this pool were already attempted; Practice Mode remains open below.'
            : 'Because the complete solution hint was opened on this trial, open an unseen Equivalent-Fraction Calibration or Number-Line Transfer below and solve it on your first unaided response to earn Independent Mastery!'
          : 'Solved with scaffold hint assistance (counted as practice; 0 assessed stars).',
      };
    }

    return {
      outcome,
      title:
        outcome.evidence === 'assisted'
          ? outcome.isPracticeReview
            ? 'Recorded Earlier — Practice calibration was already recorded (+0 Stars, +0 Shards)'
            : 'Recorded Earlier — Assisted practice reward was already recorded (+0 Stars, +0 Shards)'
          : 'Recorded Earlier — Mastery & one-time reward were already recorded (+0 Stars, +0 Shards)',
      detail: mathExplanation,
      guidance:
        outcome.evidence === 'assisted' && hasTransferPool
          ? outcome.bankExhausted
            ? 'All calibrations in this bank have been attempted — continue revisiting any item below for practice (0 assessed stars).'
            : 'Select an unseen calibration or unused number-line item below to earn your Independent Assessed Mastery Star!'
          : undefined,
    };
  };

  const handleNumberLineCheck = () => {
    if (!activeNumberLineConfig || !activeTransferVariant) return;
    const alignment = computeNumberLineAlignment(linePosition, lineIntervals);
    if (!alignment.isAligned) {
      return;
    }
    const evalRes = evaluateNumberLineSubmission(
      activeNumberLineConfig,
      alignment.exactTick,
      lineIntervals
    );

    const outcome = onSubmitAttempt({
      nodeId: node.id,
      nodeChallengeIds,
      challengeId: challenge.id,
      correct: evalRes.ok,
      submittedAnswer: evalRes.submittedFraction,
      isFreshTransfer: true,
      transferItemId: activeTransferVariant.id,
      transferVariantTitle: activeTransferVariant.title,
    });

    if (evalRes.ok) {
      setFeedback(
        buildSuccessFeedback(outcome, activeTransferVariant.deepWhyExplanation)
      );
    } else {
      let detailSuffix: string;
      if (outcome.bankExhausted) {
        detailSuffix = `All ${transferVariants.length} calibrations in this pool have now been attempted — independent transfer stars are closed for this trial, and Practice Mode remains open below.`;
      } else if (outcome.isPracticeReview) {
        detailSuffix =
          'Adjust the number line to keep practicing this item, or select a genuinely unused calibration below when ready.';
      } else {
        detailSuffix =
          'Because independent transfer requires a correct first unaided response, load the next unseen calibration below when ready!';
      }

      setFeedback({
        outcome,
        title: 'Diagnostic Insight — Adjust & Try Again!',
        detail: `${evalRes.diagnosticMessage} ${detailSuffix}`,
      });
    }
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

    const isTransferSubmission =
      inTransferMode && Boolean(activeTransferVariant);

    const outcome = onSubmitAttempt({
      nodeId: node.id,
      nodeChallengeIds,
      challengeId: challenge.id,
      correct: ok,
      submittedAnswer,
      isFreshTransfer: isTransferSubmission,
      transferItemId:
        isTransferSubmission && activeTransferVariant
          ? activeTransferVariant.id
          : undefined,
      transferVariantTitle:
        isTransferSubmission && activeTransferVariant
          ? activeTransferVariant.title
          : undefined,
    });

    if (ok) {
      const explanation =
        isTransferSubmission && activeTransferVariant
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

      let detailSuffix: string;
      if (isTransferSubmission) {
        if (outcome.bankExhausted) {
          detailSuffix = `All ${transferVariants.length} calibrations in this pool have now been attempted — independent transfer stars are closed for this trial, and Practice Mode remains open below.`;
        } else if (outcome.isPracticeReview) {
          detailSuffix =
            'Adjust the slider to keep practicing this attempted item, or select an unseen calibration below when ready.';
        } else {
          detailSuffix =
            'Because independent transfer requires a correct first unaided response, load the next unseen calibration below when ready!';
        }
      } else {
        detailSuffix = `Open your ${COGNITIVE_STAGES[effectiveStage].label} hint below if you need guided help!`;
      }

      setFeedback({
        outcome,
        title: 'Diagnostic Insight — Adjust & Try Again!',
        detail: `Calibration off: ${parts.join(' and ')}. ${detailSuffix}`,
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
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Independent Evidence (Unaided)</span>
        </span>
      );
    }
    if (record.evidence === 'independent-transfer') {
      return (
        <span
          data-testid="challenge-evidence-badge"
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/20 border border-cyan-400/50 text-cyan-100"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <span>
            Fresh Independent Evidence (Unaided Transfer
            {record.transferVerifiedTitle
              ? `: ${record.transferVerifiedTitle}`
              : ''}
            )
          </span>
        </span>
      );
    }
    if (record.evidence === 'legacy-unverified-hint') {
      return (
        <span
          data-testid="challenge-evidence-badge"
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/20 border border-indigo-400/50 text-indigo-200"
        >
          <History className="w-3.5 h-3.5 shrink-0" />
          <span>
            Legacy Accomplishment (Hint history unavailable · Mastery preserved)
          </span>
        </span>
      );
    }
    if (record.evidence === 'assisted') {
      return (
        <span
          data-testid="challenge-evidence-badge"
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 border border-amber-400/50 text-amber-200"
        >
          <HelpCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Assisted Practice (Hint Used · 0 Assessed Stars)</span>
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

  const renderTransferItemButtons = () => {
    if (!hasTransferPool) return null;
    return (
      <div
        data-testid="transfer-bank-selector"
        role="group"
        aria-label="Calibration bank items"
        className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10"
      >
        {transferVariants.map((v, idx) => {
          const itemRec = record.transferItemRecords[v.id];
          const unseen =
            isTransferItemUnseen(record, v.id) && !isIndependentlyMastered;
          const legacyUnknown = Boolean(itemRec && !itemRec.itemHistoryAvailable);
          const isCurrent =
            inTransferMode && activeTransferVariant?.id === v.id;

          let statusSuffix: string;
          if (unseen) {
            statusSuffix = 'Unseen Eligible';
          } else if (legacyUnknown) {
            statusSuffix = 'Legacy History Unavailable · Practice';
          } else if (itemRec?.hintUsed && (itemRec.attemptCount ?? 0) === 0) {
            statusSuffix = 'Hint Used · Practice';
          } else if (itemRec?.practiceCompleted) {
            statusSuffix = 'Practiced';
          } else {
            statusSuffix = 'Attempted · Practice';
          }

          return (
            <button
              key={v.id}
              type="button"
              data-testid={`select-transfer-item-${v.id}`}
              aria-pressed={isCurrent}
              onClick={() => {
                soundEngine.playClick(1.08);
                openTransferItem(v, { kind: 'item-chip', itemId: v.id });
              }}
              className={`max-w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                isCurrent
                  ? unseen
                    ? 'bg-cyan-400/25 border-cyan-300 text-cyan-100 shadow-sm'
                    : 'bg-amber-400/25 border-amber-300 text-amber-100 shadow-sm'
                  : unseen
                  ? 'bg-slate-900/90 border-cyan-500/40 text-cyan-200 hover:border-cyan-300'
                  : 'bg-slate-900/80 border-slate-700 text-slate-300 hover:border-amber-400/60 hover:text-amber-100'
              }`}
            >
              {unseen
                ? `Item ${idx + 1}: ${v.title} (${statusSuffix})`
                : `Practice ${idx + 1}: ${v.title} (${statusSuffix})`}
            </button>
          );
        })}
      </div>
    );
  };

  const renderNumberLineButton = () => {
    if (!lineVariant || inTransferMode) return null;
    if (lineVariantIsUnseen) {
      return (
        <button
          ref={launchNumberLineBtnRef}
          type="button"
          data-testid="launch-numberline-transfer-btn"
          onClick={() => {
            soundEngine.playClick(1.18);
            handleLaunchNumberLineTransfer();
          }}
          className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-400 text-slate-950 font-extrabold text-xs hover:brightness-110 transition cursor-pointer max-w-full"
        >
          <Ruler className="w-3.5 h-3.5 shrink-0" />
          <span>Try Number-Line Transfer</span>
        </button>
      );
    }
    return (
      <button
        ref={practiceNumberLineBtnRef}
        type="button"
        data-testid="practice-numberline-transfer-btn"
        onClick={() => {
          soundEngine.playClick(1.12);
          handleLaunchNumberLineTransfer();
        }}
        className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400/20 border border-amber-300/50 text-amber-100 font-bold text-xs hover:bg-amber-400/30 transition cursor-pointer max-w-full"
      >
        <Ruler className="w-3.5 h-3.5 shrink-0" />
        <span>Practice Number-Line Transfer</span>
      </button>
    );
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

  const showTelemetryStrip =
    !record.hintHistoryAvailable ||
    record.hintUsed ||
    record.firstSubmittedAnswer !== null ||
    record.assistedCompleted ||
    Boolean(record.legacyTransferHistoryIncomplete) ||
    Boolean(inTransferMode && activeItemRec);

  // Surface calibration & number-line transfer bank after any calibration activity, hint, or prior attempt
  const showBankSection =
    hasTransferPool &&
    (record.hintUsed ||
      record.firstSubmittedAnswer !== null ||
      isIndependentlyMastered ||
      inTransferMode ||
      attemptedVariants.length > 0);

  return (
    <div
      ref={containerRef}
      className="flex flex-col gap-4 h-full overflow-y-auto pr-1 min-w-0"
    >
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
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer max-w-full text-left ${
                  active
                    ? 'bg-amber-400/20 border-amber-300 text-amber-100 shadow-md'
                    : 'bg-slate-900/75 border-slate-700/80 text-slate-300 hover:border-slate-500'
                }`}
              >
                {solved ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : assistedOnly ? (
                  <HelpCircle className="w-4 h-4 text-amber-300 shrink-0" />
                ) : (
                  <Target className="w-4 h-4 text-amber-300 shrink-0" />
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
      <div className="prism-panel-gold rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span
              data-testid="challenge-mode-eyebrow"
              className={`text-[11px] font-mono-tech uppercase tracking-wider ${
                inTransferMode && !activeItemIsUnseen
                  ? 'text-amber-200'
                  : 'text-amber-300'
              }`}
            >
              {inTransferMode && activeTransferVariant
                ? activeItemIsUnseen
                  ? activeTransferVariant.kind === 'number-line'
                    ? `Fresh Number-Line Transfer (${unseenVariants.length} of ${transferVariants.length} Unseen) · ${activeTransferVariant.title}`
                    : `Fresh Equivalent-Fraction Calibration (${unseenVariants.length} of ${transferVariants.length} Unseen) · ${activeTransferVariant.title}`
                  : activeItemIsLegacyAmbiguous
                  ? `Practice Calibration Review (Legacy History Unavailable · Practice Only) · ${activeTransferVariant.title}`
                  : activeItemHintUsed && (activeItemRec?.attemptCount ?? 0) === 0
                  ? `Practice Calibration Review (Hint Used · Practice Only) · ${activeTransferVariant.title}`
                  : `Practice Calibration Review (Attempted Item · Practice Only) · ${activeTransferVariant.title}`
                : challenge.mode === 'slider-target'
                ? 'Interactive Calibration Trial'
                : 'Diagnostic Misconception Trial'}
            </span>
            {renderEvidenceBadge()}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {inTransferMode ? (
              <button
                type="button"
                data-testid="exit-transfer-mode-btn"
                onClick={() => {
                  soundEngine.playClick();
                  handleReturnToGuidedTrial();
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-200 hover:text-white cursor-pointer"
              >
                ← Return to Calibration Trial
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

        {/* Telemetry Strip for Hint Use, First Submitted Answer, Assisted Correction & Item Provenance */}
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

            {record.legacyTransferHistoryIncomplete ? (
              <span
                data-testid="legacy-transfer-history-notice"
                className="text-indigo-200"
              >
                Prior Pool Item History: Unavailable (Legacy Save)
              </span>
            ) : null}

            {inTransferMode && activeTransferVariant && activeItemRec ? (
              <span
                data-testid="active-item-telemetry"
                className="text-cyan-200"
              >
                {!activeItemRec.itemHistoryAvailable
                  ? 'Item History: Unavailable (Legacy Save · Practice Only)'
                  : activeItemRec.attemptCount > 0
                  ? `Item First Answer: ${
                      activeItemRec.firstSubmittedAnswer ?? 'Recorded'
                    } · Attempts: ${activeItemRec.attemptCount}${
                      activeItemRec.hintUsed ? ' · Item Hint Used' : ''
                    }`
                  : activeItemRec.hintUsed
                  ? 'Item Hint Used: Yes (Practice Mode)'
                  : ''}
              </span>
            ) : null}
          </div>
        ) : null}

        <p className="text-sm text-slate-300 leading-relaxed bg-slate-950/55 rounded-xl p-3.5 border border-slate-800/80">
          {activeStoryContext}
        </p>

        <h3 className="text-base md:text-lg font-bold text-white">
          {activePrompt}
        </h3>

        {/* Interactive Mode N: Equal-Interval Number-Line Transfer */}
        {isNumberLineMode && activeNumberLineConfig ? (
          <div
            data-testid="numberline-transfer-widget"
            className="space-y-4 pt-2 min-w-0"
          >
            <div className="rounded-xl bg-slate-950/80 border border-emerald-400/40 p-3.5 sm:p-4 space-y-4 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <label
                    htmlFor={unitSelectId}
                    className="text-xs font-semibold text-slate-200"
                  >
                    Requested Unit Partition:
                  </label>
                  <select
                    id={unitSelectId}
                    aria-label="Requested unit intervals"
                    data-testid="numberline-unit-select"
                    value={lineIntervals}
                    onChange={(e) => {
                      handlePartitionChange(Number(e.target.value));
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-cyan-200 cursor-pointer max-w-full"
                  >
                    {activeNumberLineConfig.unitOptions.map((opt) => (
                      <option key={opt.intervals} value={opt.intervals}>
                        {opt.intervals} equal intervals — {opt.unitName}
                      </option>
                    ))}
                  </select>
                </div>

                <span className="text-xs font-mono-tech text-emerald-300">
                  Target: {activeNumberLineConfig.targetLabel} in{' '}
                  {activeNumberLineConfig.requestedUnitName} (/ {' '}
                  {activeNumberLineConfig.requestedIntervals})
                </span>
              </div>

              {/* Touch & Keyboard Accessible Partition Selector Pills */}
              <div
                role="group"
                aria-label="Equal interval partitions"
                data-testid="numberline-partition-pills"
                className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
              >
                {activeNumberLineConfig.unitOptions.map((opt) => {
                  const isCurrentPartition = lineIntervals === opt.intervals;
                  return (
                    <button
                      key={opt.intervals}
                      type="button"
                      data-testid={`partition-option-${opt.intervals}`}
                      aria-pressed={isCurrentPartition}
                      onClick={() => handlePartitionChange(opt.intervals)}
                      className={`min-h-[36px] px-2 py-1.5 rounded-lg border text-[11px] font-semibold transition cursor-pointer touch-manipulation text-center ${
                        isCurrentPartition
                          ? 'bg-cyan-400/25 border-cyan-300 text-cyan-100 shadow-sm'
                          : 'bg-slate-900/90 border-slate-700 text-slate-300 hover:border-cyan-400/60 hover:text-cyan-100'
                      }`}
                    >
                      {opt.unitName}
                    </button>
                  );
                })}
              </div>

              {/* Visible [0, 1] Equal-Partition Number Line synchronized with exact fraction state */}
              <div
                data-testid="numberline-visual-track"
                className="pt-6 pb-3 px-4 rounded-xl bg-slate-900/90 border border-slate-800 select-none min-w-0 overflow-hidden"
              >
                <div className="relative h-8 w-full">
                  {/* Main [0, 1] rail */}
                  <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-slate-700" />
                  {/* Highlighted span from 0 to exact selected fraction */}
                  <div
                    className="absolute left-0 top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all duration-100"
                    style={{
                      width: `${lineAlignment.percent}%`,
                    }}
                  />

                  {/* Bounding neighbor interval highlight when between ticks */}
                  {!lineAlignment.isAligned ? (
                    <div
                      data-testid="numberline-bounding-interval"
                      className="absolute top-1/2 -translate-y-1/2 h-2.5 rounded-full bg-cyan-400/25 border border-cyan-300/60 pointer-events-none"
                      style={{
                        left: `${(lineAlignment.lowerTick / lineIntervals) * 100}%`,
                        width: `${(1 / lineIntervals) * 100}%`,
                      }}
                    />
                  ) : null}

                  {/* Equal partition tick marks (touch & pointer operable) */}
                  {Array.from({ length: lineIntervals + 1 }, (_, k) => {
                    const pct = (k / lineIntervals) * 100;
                    const isExactSelected =
                      lineAlignment.isAligned && k === lineAlignment.exactTick;
                    const isBoundingNeighbor =
                      !lineAlignment.isAligned &&
                      (k === lineAlignment.lowerTick ||
                        k === lineAlignment.upperTick);
                    const isEndpoint = k === 0 || k === lineIntervals;
                    return (
                      <button
                        key={k}
                        type="button"
                        tabIndex={-1}
                        data-testid={`numberline-tick-${k}`}
                        aria-label={`Select ${k}/${lineIntervals} on number line`}
                        aria-pressed={isExactSelected}
                        onClick={() => {
                          selectTickOnCurrentGrid(k);
                        }}
                        style={{ left: `${pct}%` }}
                        className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 ${
                          lineIntervals <= 9 ? 'w-5' : 'w-4'
                        } h-8 flex items-center justify-center cursor-pointer touch-manipulation group`}
                      >
                        <span
                          className={`block rounded-full transition-all ${
                            isExactSelected
                              ? 'w-3.5 h-3.5 bg-amber-300 ring-2 ring-amber-100 shadow'
                              : isBoundingNeighbor
                              ? 'w-2 h-4 bg-cyan-300 ring-1 ring-cyan-100'
                              : isEndpoint
                              ? 'w-1 h-4 bg-slate-200 group-hover:bg-cyan-300'
                              : 'w-0.5 h-3 bg-slate-400 group-hover:bg-cyan-300'
                          }`}
                        />
                      </button>
                    );
                  })}

                  {/* Distinct point indicator on the rail when strictly between ticks */}
                  {!lineAlignment.isAligned ? (
                    <div
                      data-testid="numberline-unaligned-point"
                      style={{ left: `${lineAlignment.percent}%` }}
                      className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rotate-45 bg-cyan-300 border border-slate-950 shadow pointer-events-none"
                    />
                  ) : null}

                  {/* Active floating marker callout showing exact preserved or aligned position */}
                  <div
                    data-testid="numberline-active-marker"
                    data-position={lineAlignment.displayFraction}
                    data-aligned={lineAlignment.isAligned ? 'true' : 'false'}
                    style={{
                      left: `${lineAlignment.percent}%`,
                      transform:
                        lineAlignment.percent <= 6
                          ? 'translateX(0%)'
                          : lineAlignment.percent >= 94
                          ? 'translateX(-100%)'
                          : 'translateX(-50%)',
                    }}
                    className={`absolute -top-5 px-1.5 py-0.5 rounded font-mono-tech font-extrabold text-[10px] leading-none whitespace-nowrap shadow ${
                      lineAlignment.isAligned
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-cyan-300 text-slate-950'
                    }`}
                  >
                    {lineAlignment.displayFraction}
                  </div>
                </div>

                <div className="flex justify-between text-[11px] font-mono-tech text-slate-300 mt-1">
                  <span>0 (0/{lineIntervals})</span>
                  <span>1 ({lineIntervals}/{lineIntervals})</span>
                </div>
              </div>

              {/* Alignment Readout & Between-Ticks Teaching Guide */}
              <div
                data-testid="numberline-alignment-status"
                aria-live="polite"
                className={`text-xs font-mono-tech px-2.5 py-1.5 rounded-lg border ${
                  lineAlignment.isAligned
                    ? 'bg-emerald-950/35 border-emerald-400/35 text-emerald-200'
                    : 'bg-cyan-950/50 border-cyan-400/50 text-cyan-100'
                }`}
              >
                {lineAlignment.isAligned
                  ? `Exact tick match: ${lineAlignment.displayFraction} lands on tick ${lineAlignment.exactTick} of ${lineIntervals}.`
                  : `Between ticks: ${lineAlignment.displayFraction} stays at its exact position strictly between ${lineAlignment.lowerLabel} and ${lineAlignment.upperLabel} on / ${lineIntervals}.`}
              </div>

              {!lineAlignment.isAligned ? (
                <div
                  id={unalignedReasonId}
                  role="status"
                  data-testid="numberline-unaligned-notice"
                  className="rounded-xl bg-cyan-950/55 border border-cyan-400/55 p-3 text-xs text-cyan-100 leading-relaxed space-y-2"
                >
                  <div className="font-bold text-cyan-200">
                    Unaligned Preview Unavailable for Assessment —{' '}
                    {lineAlignment.displayFraction} Lies Between{' '}
                    {lineAlignment.lowerLabel} and {lineAlignment.upperLabel}
                  </div>
                  <p>
                    {lineIntervals} equal intervals cannot express{' '}
                    {lineAlignment.displayFraction} as a whole-number tick count
                    ({lineAlignment.lowerLabel} &lt;{' '}
                    {lineAlignment.displayFraction} &lt;{' '}
                    {lineAlignment.upperLabel}). To submit a representable
                    answer, switch the partition to a compatible unit (such as{' '}
                    {activeNumberLineConfig.requestedUnitName}, /{' '}
                    {activeNumberLineConfig.requestedIntervals}) or deliberately
                    choose a tick on this grid. Previewing partitions never
                    spends an attempt, marks a hint, or awards evidence.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      data-testid="choose-lower-tick-btn"
                      onClick={() =>
                        selectTickOnCurrentGrid(lineAlignment.lowerTick)
                      }
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-900 border border-cyan-400/60 text-[11px] font-bold text-cyan-100 hover:bg-cyan-400/20 cursor-pointer touch-manipulation"
                    >
                      Choose {lineAlignment.lowerLabel}
                    </button>
                    <button
                      type="button"
                      data-testid="choose-upper-tick-btn"
                      onClick={() =>
                        selectTickOnCurrentGrid(lineAlignment.upperTick)
                      }
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-900 border border-cyan-400/60 text-[11px] font-bold text-cyan-100 hover:bg-cyan-400/20 cursor-pointer touch-manipulation"
                    >
                      Choose {lineAlignment.upperLabel}
                    </button>
                  </div>
                </div>
              ) : null}

              {/* Synchronized Keyboard Range Control */}
              <div>
                <div className="flex flex-wrap justify-between gap-1 text-sm mb-1.5">
                  <label
                    htmlFor={numberLineRangeId}
                    className="font-semibold text-slate-200"
                  >
                    Number-Line Position
                  </label>
                  <span
                    data-testid="numberline-selected-readout"
                    className="font-mono-tech font-bold text-amber-300 text-base"
                  >
                    {lineAlignment.displayFraction}
                  </span>
                </div>
                <input
                  ref={numberLineRangeRef}
                  id={numberLineRangeId}
                  type="range"
                  min={0}
                  max={lineIntervals}
                  step={lineAlignment.isAligned ? 1 : 'any'}
                  value={
                    lineAlignment.isAligned
                      ? lineAlignment.exactTick
                      : (linePosition.numerator * lineIntervals) /
                        linePosition.denominator
                  }
                  aria-label="Number-Line Position"
                  aria-valuetext={
                    lineAlignment.isAligned
                      ? `${lineAlignment.displayFraction} (exact tick ${lineAlignment.exactTick} of ${lineIntervals})`
                      : `${lineAlignment.displayFraction} (between ${lineAlignment.lowerLabel} and ${lineAlignment.upperLabel})`
                  }
                  onKeyDown={(e) => {
                    if (!lineAlignment.isAligned) {
                      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        selectTickOnCurrentGrid(lineAlignment.upperTick);
                      } else if (
                        e.key === 'ArrowLeft' ||
                        e.key === 'ArrowDown'
                      ) {
                        e.preventDefault();
                        selectTickOnCurrentGrid(lineAlignment.lowerTick);
                      } else if (e.key === 'Home' || e.key === 'PageDown') {
                        e.preventDefault();
                        selectTickOnCurrentGrid(0);
                      } else if (e.key === 'End' || e.key === 'PageUp') {
                        e.preventDefault();
                        selectTickOnCurrentGrid(lineIntervals);
                      }
                    }
                  }}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    selectTickOnCurrentGrid(Math.round(v));
                  }}
                  className="prism-slider w-full"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <div
                  data-testid="numberline-coordinate-summary"
                  className="text-xs font-mono-tech text-cyan-200"
                >
                  Selected Coordinate:{' '}
                  <span className="text-amber-300 font-bold">
                    {lineAlignment.displayFraction}
                  </span>{' '}
                  {!lineAlignment.isAligned
                    ? `(between ${lineAlignment.lowerLabel} and ${lineAlignment.upperLabel}) `
                    : ''}
                  vs target {activeNumberLineConfig.targetLabel}
                </div>
                <button
                  type="button"
                  data-testid="numberline-submit-btn"
                  disabled={!lineAlignment.isAligned}
                  aria-describedby={
                    !lineAlignment.isAligned ? unalignedReasonId : undefined
                  }
                  onClick={handleNumberLineCheck}
                  className={`px-4 sm:px-5 py-2.5 rounded-xl font-extrabold text-xs tracking-wide shadow-lg transition ${
                    lineAlignment.isAligned
                      ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 hover:brightness-110 cursor-pointer'
                      : 'bg-slate-800 border border-slate-600 text-slate-400 opacity-70 cursor-not-allowed'
                  }`}
                >
                  Lock & Calibrate!
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Interactive Mode A: Slider Calibration */}
        {!isNumberLineMode &&
        (challenge.mode === 'slider-target' || inTransferMode) &&
        activeSliderConfig ? (
          <div className="space-y-4 pt-2">
            <div className="rounded-xl bg-slate-950/75 border border-cyan-500/30 p-3.5 sm:p-4 space-y-4">
              <div>
                <div className="flex flex-wrap justify-between gap-1 text-sm mb-1.5">
                  <label
                    htmlFor={slider1Id}
                    className="font-semibold text-slate-200"
                  >
                    {activeSliderConfig.label}
                  </label>
                  <span className="font-mono-tech font-bold text-amber-300 text-base">
                    {val1} {activeSliderConfig.unit}
                  </span>
                </div>
                <input
                  ref={slider1Ref}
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
                  <div className="flex flex-wrap justify-between gap-1 text-sm mb-1.5">
                    <label
                      htmlFor={slider2Id}
                      className="font-semibold text-slate-200"
                    >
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
                  <span className="text-amber-300 font-bold">
                    {formatPreview()}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSliderCheck}
                  className="px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-extrabold text-xs tracking-wide shadow-lg hover:brightness-110 transition cursor-pointer"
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

        {/* Cognitive-Stage Tailored Hint Drawer or Transfer/Practice Mode Notice */}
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
              className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer text-left"
            >
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span>
                {showHint
                  ? 'Hide Developmental Scaffold Hint'
                  : `Need a Hint? (${COGNITIVE_STAGES[effectiveStage].label})`}
              </span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <span
                data-testid="transfer-mode-notice"
                className={`text-xs font-semibold ${
                  activeItemIsUnseen ? 'text-cyan-300' : 'text-amber-200'
                }`}
              >
                {activeItemIsUnseen
                  ? 'Unseen Calibration — A correct first unaided submission earns Independent Mastery!'
                  : activeItemIsLegacyAmbiguous
                  ? 'Practice Mode — Prior item history from an older save cannot be reconstructed; counts as practice only (0 assessed stars).'
                  : activeItemHintUsed && (activeItemRec?.attemptCount ?? 0) === 0
                  ? 'Practice Mode — Line hint opened on this item; counts as practice only (0 assessed stars). Unused items below remain eligible!'
                  : `Practice Mode — Previously attempted item (first submission: ${
                      activeItemRec?.firstSubmittedAnswer ?? 'recorded'
                    }); counts as practice only (0 assessed stars).`}
              </span>

              {isNumberLineMode && activeNumberLineConfig && activeTransferVariant ? (
                <button
                  type="button"
                  data-testid="line-transfer-hint-btn"
                  onClick={() => {
                    soundEngine.playClick(1.05);
                    if (!showLineHint) {
                      onTransferItemHintOpened?.(
                        challenge.id,
                        activeTransferVariant.id
                      );
                    }
                    setShowLineHint((h) => !h);
                  }}
                  className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer text-left"
                >
                  <HelpCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {showLineHint
                      ? 'Hide Number-Line Hint'
                      : `Need a Line Hint? (${COGNITIVE_STAGES[effectiveStage].label})`}
                  </span>
                </button>
              ) : null}
            </div>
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
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                {COGNITIVE_STAGES[effectiveStage].label} —{' '}
                {COGNITIVE_STAGES[effectiveStage].pedagogy}
              </span>
            </div>
            {challenge.scaffoldHints[effectiveStage]}
          </div>
        ) : null}

        {isNumberLineMode && activeNumberLineConfig && showLineHint ? (
          <div
            data-testid="line-transfer-hint-panel"
            className="rounded-xl bg-cyan-950/45 border border-cyan-400/40 p-3.5 text-xs text-cyan-100 leading-relaxed"
          >
            <div className="font-bold text-cyan-300 mb-1 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                Number-Line Hint ({COGNITIVE_STAGES[effectiveStage].label}) —
                Practice Mode Active for This Item
              </span>
            </div>
            {activeNumberLineConfig.scaffoldHints[effectiveStage]}
          </div>
        ) : null}

        {/* Calibration Bank: Unseen Pool, Number-Line Transfer, Honest End-of-Bank State & Explicit Practice Access */}
        {showBankSection ? (
          isBankExhausted ? (
            <div
              data-testid="transfer-bank-exhausted"
              className="rounded-xl bg-amber-950/45 border border-amber-400/55 p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>
                      End of Calibration Bank — All {transferVariants.length}{' '}
                      Items Attempted
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Every item in this pool already has a recorded attempt or
                    used hint, so independent transfer stars are closed for this
                    trial. Explicit Practice Mode remains open below so you can
                    revisit or continue practicing any item with full diagnostic
                    feedback (0 assessed stars).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!inTransferMode ? (
                    <>
                      <button
                        type="button"
                        data-testid="open-transfer-practice-btn"
                        onClick={() => {
                          soundEngine.playClick(1.1);
                          handleOpenPracticeBank();
                        }}
                        className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs hover:brightness-110 transition cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Open Calibration Practice Review</span>
                      </button>
                      {renderNumberLineButton()}
                    </>
                  ) : (
                    <button
                      type="button"
                      data-testid="continue-current-practice-btn"
                      onClick={() => {
                        soundEngine.playClick(1.08);
                        if (
                          activeTransferVariant?.kind === 'number-line' &&
                          activeTransferVariant.numberLineConfig
                        ) {
                          setLineIntervals(
                            activeTransferVariant.numberLineConfig
                              .initialIntervals
                          );
                          setLinePosition({
                            numerator:
                              activeTransferVariant.numberLineConfig.initialTick,
                            denominator:
                              activeTransferVariant.numberLineConfig
                                .initialIntervals,
                          });
                        } else if (activeTransferVariant?.sliderConfig) {
                          setVal1(activeTransferVariant.sliderConfig.initial);
                          setVal2(
                            activeTransferVariant.sliderConfig
                              .secondaryInitial ?? 0
                          );
                        }
                        setFeedback(null);
                        if (activeTransferVariant) {
                          focusTransferControl(activeTransferVariant);
                        }
                      }}
                      className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs hover:brightness-110 transition cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Continue Practicing Current Item</span>
                    </button>
                  )}
                </div>
              </div>

              {renderTransferItemButtons()}
            </div>
          ) : !isIndependentlyMastered ? (
            <div
              data-testid="fresh-transfer-callout"
              className="rounded-xl bg-cyan-950/45 border border-cyan-400/50 p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-bold text-cyan-200">
                    {inTransferMode && !activeItemIsUnseen
                      ? `Unseen Calibrations Remaining (${unseenVariants.length} of ${transferVariants.length} Eligible)`
                      : `Ready to Demonstrate Independent Mastery? (${unseenVariants.length} of ${transferVariants.length} Unseen Eligible)`}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {inTransferMode && !activeItemIsUnseen
                      ? 'The item shown above is in Practice Mode (previously attempted or hint used). Switch to a genuinely unused calibration below for an independent attempt, or return to practice anytime!'
                      : 'Choose a fresh equivalent-fraction calibration or number-line transfer below and solve it on your first unaided submission to earn your Assessed Mastery Star.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!inTransferMode ? (
                    <>
                      {unseenSliderVariants.length > 0 ? (
                        <button
                          ref={launchFreshBtnRef}
                          type="button"
                          data-testid="launch-fresh-transfer-btn"
                          onClick={() => {
                            soundEngine.playClick(1.15);
                            handleLaunchUnseenCalibration();
                          }}
                          className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-400 text-slate-950 font-extrabold text-xs hover:brightness-110 transition cursor-pointer max-w-full"
                        >
                          <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                          <span>Try Fresh Equivalent-Fraction Calibration</span>
                        </button>
                      ) : null}
                      {renderNumberLineButton()}
                    </>
                  ) : !activeItemIsUnseen ? (
                    <button
                      type="button"
                      data-testid="next-fresh-transfer-btn"
                      onClick={() => {
                        soundEngine.playClick(1.15);
                        handleLoadNextUnseenCalibration();
                      }}
                      className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-400 text-slate-950 font-extrabold text-xs hover:brightness-110 transition cursor-pointer max-w-full"
                    >
                      <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Load Next Unseen Calibration ({unseenVariants.length}{' '}
                        Left)
                      </span>
                    </button>
                  ) : null}
                </div>
              </div>

              {renderTransferItemButtons()}
            </div>
          ) : (
            <div
              data-testid="transfer-mastered-practice-panel"
              className="rounded-xl bg-emerald-950/35 border border-emerald-400/40 p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-200">
                  Independent Mastery Verified — Optional Calibration &
                  Number-Line Practice Bank (+0 Duplicate Rewards)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {!inTransferMode ? (
                    <>
                      <button
                        type="button"
                        data-testid="open-transfer-practice-btn"
                        onClick={() => {
                          soundEngine.playClick(1.08);
                          handleOpenPracticeBank();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-400/20 border border-emerald-300/50 text-emerald-100 text-xs font-semibold hover:bg-emerald-400/30 cursor-pointer"
                      >
                        Revisit Practice Calibrations
                      </button>
                      {renderNumberLineButton()}
                    </>
                  ) : null}
                </div>
              </div>
              {renderTransferItemButtons()}
            </div>
          )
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
