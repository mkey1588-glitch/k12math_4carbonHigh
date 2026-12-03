import { NumberLineTransferConfig } from '../types/curriculum';

export type NumberLineEvaluationReason =
  | 'exact'
  | 'wrong-unit-equivalent'
  | 'too-low'
  | 'too-high'
  | 'wrong-unit-too-low'
  | 'wrong-unit-too-high';

export interface NumberLineEvaluationResult {
  ok: boolean;
  reason: NumberLineEvaluationReason;
  submittedFraction: string;
  diagnosticMessage: string;
}

/**
 * Evaluates a learner's point `(tick / intervals)` on `[0, 1]` against `cfg`:
 * - Uses exact integer cross-multiplication (`tick * targetDenominator` vs `targetNumerator * intervals`)
 * - Distinguishes an equivalent fraction in the wrong requested unit (e.g. `12/16` or `3/4` when `twelfths / 12` is requested)
 * - Reports explicit lower (`too low` / move right) vs higher (`too high` / move left) direction
 */
export function evaluateNumberLineSubmission(
  cfg: NumberLineTransferConfig,
  tick: number,
  intervals: number
): NumberLineEvaluationResult {
  const safeIntervals = Math.max(1, Math.round(intervals));
  const safeTick = Math.max(0, Math.min(safeIntervals, Math.round(tick)));
  const submittedFraction = `${safeTick}/${safeIntervals}`;

  const lhs = safeTick * cfg.targetDenominator;
  const rhs = cfg.targetNumerator * safeIntervals;
  const isValueEqual = lhs === rhs;
  const isRightUnit = safeIntervals === cfg.requestedIntervals;

  if (isValueEqual && isRightUnit && safeTick === cfg.targetTick) {
    return {
      ok: true,
      reason: 'exact',
      submittedFraction,
      diagnosticMessage: `${submittedFraction} matches ${cfg.targetLabel} in the requested ${cfg.requestedUnitName} unit (${cfg.requestedIntervals} equal intervals).`,
    };
  }

  if (isValueEqual && !isRightUnit) {
    return {
      ok: false,
      reason: 'wrong-unit-equivalent',
      submittedFraction,
      diagnosticMessage: `Equivalent value at ${cfg.targetLabel}, wrong requested unit: ${submittedFraction} equals ${cfg.targetLabel} on [0, 1], but this task explicitly requests ${cfg.requestedUnitName} (${cfg.requestedIntervals} equal intervals, / ${cfg.requestedIntervals}) rather than / ${safeIntervals}. Switch the unit partition to ${cfg.requestedIntervals} equal intervals to identify ${cfg.targetLabel} as ${cfg.targetTick}/${cfg.requestedIntervals}!`,
    };
  }

  const isLow = lhs < rhs;
  const stepPerUnit = cfg.requestedIntervals / cfg.targetDenominator;
  const unitSpanPhrase = Number.isInteger(stepPerUnit)
    ? `each 1/${cfg.targetDenominator} spans ${stepPerUnit}/${cfg.requestedIntervals}, so ${cfg.targetLabel} lands at ${cfg.targetTick}/${cfg.requestedIntervals}`
    : `${cfg.targetLabel} lands at ${cfg.targetTick}/${cfg.requestedIntervals}`;

  if (isRightUnit) {
    return {
      ok: false,
      reason: isLow ? 'too-low' : 'too-high',
      submittedFraction,
      diagnosticMessage: isLow
        ? `Point ${submittedFraction} is too low (to the left of ${cfg.targetLabel} on the number line — move rightward): with ${cfg.requestedIntervals} equal intervals, ${unitSpanPhrase}.`
        : `Point ${submittedFraction} is too high (to the right of ${cfg.targetLabel} on the number line — move leftward): with ${cfg.requestedIntervals} equal intervals, ${unitSpanPhrase}.`,
    };
  }

  return {
    ok: false,
    reason: isLow ? 'wrong-unit-too-low' : 'wrong-unit-too-high',
    submittedFraction,
    diagnosticMessage: `Point ${submittedFraction} uses the wrong requested unit (/ ${safeIntervals} instead of ${cfg.requestedUnitName} / ${cfg.requestedIntervals}) and is ${
      isLow
        ? `too low (to the left of ${cfg.targetLabel} — move rightward)`
        : `too high (to the right of ${cfg.targetLabel} — move leftward)`
    }. Switch to ${cfg.requestedIntervals} equal intervals and mark ${cfg.targetTick}/${cfg.requestedIntervals}!`,
  };
}
