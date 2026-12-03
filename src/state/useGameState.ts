import { useState, useCallback, useEffect, useRef } from 'react';
import { CognitiveStageId } from '../types/curriculum';
import {
  CHALLENGE_MAP,
  CONCEPT_MAP,
  ORIGINAL_V3_TRANSFER_IDS_BY_CHALLENGE,
  VALID_BRIDGE_QUEST_IDS,
  VALID_CHALLENGE_IDS,
} from '../data/dependencyGraph';
import { soundEngine } from '../audio/soundEngine';

export const STORAGE_KEY = 'prismia_k12_odyssey_v1';

export const FULL_ASSESSMENT_SHARDS = 60;
export const ASSISTED_PRACTICE_SHARDS = 20;

export type CognitiveModeSetting = 'auto' | CognitiveStageId;

export type EvidenceOrigin =
  | 'unattempted'
  | 'assisted'
  | 'independent'
  | 'independent-transfer'
  | 'legacy-unverified-hint';

export interface TransferItemAttemptRecord {
  firstSubmittedAnswer: string | null;
  attemptCount: number;
  firstAttemptCorrect: boolean;
  practiceCompleted: boolean;
  /** True when the learner opened the item-level scaffold hint on this transfer item */
  hintUsed?: boolean;
  /** False when migrated from an older save where per-item history could not be reconstructed */
  itemHistoryAvailable: boolean;
}

export interface ChallengeEvidenceRecord {
  evidence: EvidenceOrigin;
  hintUsed: boolean;
  hintHistoryAvailable: boolean;
  firstSubmittedAnswer: string | null;
  assistedCompleted: boolean;
  shardsClaimed: number;
  /** Stable ID of the currently selected transfer/practice item */
  activeTransferItemId: string | null;
  /** Per-transfer-item attempt & first-submission records keyed by stable `variant.id` */
  transferItemRecords: Record<string, TransferItemAttemptRecord>;
  /** True when migrated from an older save whose per-item transfer history could not be reconstructed */
  legacyTransferHistoryIncomplete?: boolean;
  transferVerifiedItemId?: string;
  transferVerifiedTitle?: string;
}

export type TransactionOutcomeKind =
  | 'incorrect'
  | 'first-award'
  | 'assisted-practice'
  | 'previously-awarded';

export interface ChallengeTransactionOutcome {
  kind: TransactionOutcomeKind;
  evidence: EvidenceOrigin;
  starsDelta: number;
  shardsDelta: number;
  record: ChallengeEvidenceRecord;
  /** True when transfer item was not eligible for 1st-try independent credit and unseen items still remain */
  requiresFreshVariantForIndependent?: boolean;
  /** True when all transfer items in the pool have now been attempted without independent mastery */
  bankExhausted?: boolean;
  /** True when this submission was on a previously attempted or legacy-unreconstructible transfer item */
  isPracticeReview?: boolean;
}

export interface GameProgressState {
  schemaVersion: 4;
  /**
   * Challenges carrying verified independent/transfer evidence or preserved legacy mastery.
   * Assisted-only and practice-only completions are NOT added here.
   */
  completedChallenges: string[];
  /** Per-challenge telemetry & per-transfer-item evidence provenance surviving reload */
  challengeRecords: Record<string, ChallengeEvidenceRecord>;
  /** Solved cross-grade synthesis Bridge Quests */
  completedBridgeQuests: string[];
  /** Distinct exploratory lab participation tokens (`${nodeId}:3d` | `${nodeId}:2d`) — never grants stars */
  exploredLabs: string[];
  insightShards: number;
  streak: number;
  bestStreak: number;
  sandboxUnlockAll: boolean;
  cognitiveSetting: CognitiveModeSetting;
}

export function createEmptyEvidenceRecord(): ChallengeEvidenceRecord {
  return {
    evidence: 'unattempted',
    hintUsed: false,
    hintHistoryAvailable: true,
    firstSubmittedAnswer: null,
    assistedCompleted: false,
    shardsClaimed: 0,
    activeTransferItemId: null,
    transferItemRecords: {},
  };
}

export const DEFAULT_STATE: GameProgressState = {
  schemaVersion: 4,
  completedChallenges: [],
  challengeRecords: {},
  completedBridgeQuests: [],
  exploredLabs: [],
  insightShards: 120,
  streak: 0,
  bestStreak: 0,
  sandboxUnlockAll: true,
  cognitiveSetting: 'auto',
};

const VALID_COGNITIVE_SETTINGS: ReadonlySet<string> = new Set([
  'auto',
  'explorer',
  'builder',
  'architect',
  'theorist',
]);

const VALID_EVIDENCE_ORIGINS: ReadonlySet<string> = new Set([
  'unattempted',
  'assisted',
  'independent',
  'independent-transfer',
  'legacy-unverified-hint',
]);

const MASTERED_EVIDENCE_ORIGINS: ReadonlySet<EvidenceOrigin> = new Set([
  'independent',
  'independent-transfer',
  'legacy-unverified-hint',
]);

/**
 * Returns true strictly when `itemId` has zero recorded attempts, did not open its item hint,
 * AND its item history is available.
 */
export function isTransferItemUnseen(
  record: ChallengeEvidenceRecord | undefined,
  itemId: string
): boolean {
  const itemRec = record?.transferItemRecords?.[itemId];
  if (!itemRec) return true;
  return (
    itemRec.attemptCount === 0 &&
    !itemRec.hintUsed &&
    itemRec.itemHistoryAvailable !== false
  );
}

/**
 * Returns the next genuinely unseen transfer item ID in `challengeId`'s pool, or `null` if all items are used.
 * Never wraps back to an attempted or legacy-ambiguous item.
 */
export function getNextUnseenTransferItemId(
  challengeId: string,
  record: ChallengeEvidenceRecord | undefined,
  afterItemId?: string | null
): string | null {
  const variants = CHALLENGE_MAP.get(challengeId)?.freshTransferVariants ?? [];
  if (variants.length === 0) return null;

  const unseen = variants.filter((v) => isTransferItemUnseen(record, v.id));
  if (unseen.length === 0) return null;

  if (afterItemId) {
    const afterIdx = variants.findIndex((v) => v.id === afterItemId);
    if (afterIdx >= 0) {
      for (let offset = 1; offset <= variants.length; offset++) {
        const candidate = variants[(afterIdx + offset) % variants.length];
        if (
          candidate.id !== afterItemId &&
          isTransferItemUnseen(record, candidate.id)
        ) {
          return candidate.id;
        }
      }
    }
  }

  return unseen[0].id;
}

function isValidLabToken(token: unknown): token is string {
  if (typeof token !== 'string') return false;
  const parts = token.split(':');
  if (parts.length !== 2) return false;
  const [nodeId, kind] = parts;
  return CONCEPT_MAP.has(nodeId) && (kind === '3d' || kind === '2d');
}

function uniqueStrings(
  items: unknown,
  predicate: (val: string) => boolean
): string[] {
  if (!Array.isArray(items)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (typeof item === 'string' && !seen.has(item) && predicate(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function sanitizeTransferItemRecords(
  challengeId: string,
  rawMap: unknown
): Record<string, TransferItemAttemptRecord> {
  if (!rawMap || typeof rawMap !== 'object') return {};
  const validVariantIds = new Set(
    (CHALLENGE_MAP.get(challengeId)?.freshTransferVariants ?? []).map(
      (v) => v.id
    )
  );
  if (validVariantIds.size === 0) return {};

  const out: Record<string, TransferItemAttemptRecord> = {};
  for (const [itemId, rawVal] of Object.entries(
    rawMap as Record<string, unknown>
  )) {
    if (!validVariantIds.has(itemId) || !rawVal || typeof rawVal !== 'object') {
      continue;
    }
    const ir = rawVal as Record<string, unknown>;
    out[itemId] = {
      firstSubmittedAnswer:
        typeof ir.firstSubmittedAnswer === 'string'
          ? ir.firstSubmittedAnswer
          : null,
      attemptCount:
        typeof ir.attemptCount === 'number' &&
        Number.isFinite(ir.attemptCount) &&
        ir.attemptCount >= 0
          ? Math.floor(ir.attemptCount)
          : 0,
      firstAttemptCorrect: Boolean(ir.firstAttemptCorrect),
      practiceCompleted: Boolean(ir.practiceCompleted),
      ...(ir.hintUsed ? { hintUsed: true } : {}),
      itemHistoryAvailable:
        typeof ir.itemHistoryAvailable === 'boolean'
          ? ir.itemHistoryAvailable
          : true,
    };
  }
  return out;
}

function sanitizeEvidenceRecord(
  challengeId: string,
  raw: unknown,
  isLegacyV3WithoutItemMap: boolean
): ChallengeEvidenceRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const evidence: EvidenceOrigin =
    typeof r.evidence === 'string' && VALID_EVIDENCE_ORIGINS.has(r.evidence)
      ? (r.evidence as EvidenceOrigin)
      : 'unattempted';

  const validVariants =
    CHALLENGE_MAP.get(challengeId)?.freshTransferVariants ?? [];
  const validVariantIds = new Set(validVariants.map((v) => v.id));

  const transferItemRecords = sanitizeTransferItemRecords(
    challengeId,
    r.transferItemRecords
  );

  let activeTransferItemId: string | null =
    typeof r.activeTransferItemId === 'string' &&
    validVariantIds.has(r.activeTransferItemId)
      ? r.activeTransferItemId
      : null;

  let legacyTransferHistoryIncomplete = Boolean(
    r.legacyTransferHistoryIncomplete
  );

  let transferVerifiedItemId =
    typeof r.transferVerifiedItemId === 'string' &&
    validVariantIds.has(r.transferVerifiedItemId)
      ? r.transferVerifiedItemId
      : undefined;

  const transferVerifiedTitle =
    typeof r.transferVerifiedTitle === 'string'
      ? r.transferVerifiedTitle
      : undefined;

  // Distinguish older v3 saves whose cursor-only state (`transferVariantIndex` / `transferAttemptsOnCurrent`)
  // could wrap and cannot reconstruct per-item eligibility across the original 3 pool items.
  if (isLegacyV3WithoutItemMap) {
    const originalV3Ids = ORIGINAL_V3_TRANSFER_IDS_BY_CHALLENGE[challengeId];
    const v3Index =
      typeof r.transferVariantIndex === 'number' &&
      Number.isFinite(r.transferVariantIndex)
        ? r.transferVariantIndex
        : 0;
    const v3Attempts =
      typeof r.transferAttemptsOnCurrent === 'number' &&
      Number.isFinite(r.transferAttemptsOnCurrent)
        ? r.transferAttemptsOnCurrent
        : 0;
    const hadV3TransferOrHintActivity =
      Boolean(r.hintUsed) ||
      v3Index > 0 ||
      v3Attempts > 0 ||
      evidence === 'assisted' ||
      evidence === 'independent-transfer';

    if (originalV3Ids && hadV3TransferOrHintActivity) {
      legacyTransferHistoryIncomplete = true;
      if (!MASTERED_EVIDENCE_ORIGINS.has(evidence)) {
        for (const oldItemId of originalV3Ids) {
          if (validVariantIds.has(oldItemId) && !transferItemRecords[oldItemId]) {
            transferItemRecords[oldItemId] = {
              firstSubmittedAnswer: null,
              attemptCount: 0,
              firstAttemptCorrect: false,
              practiceCompleted: false,
              itemHistoryAvailable: false,
            };
          }
        }
      } else if (evidence === 'independent-transfer' && transferVerifiedTitle) {
        const matched = validVariants.find(
          (v) => v.title === transferVerifiedTitle
        );
        if (matched) {
          transferVerifiedItemId = matched.id;
          transferItemRecords[matched.id] = {
            firstSubmittedAnswer: null,
            attemptCount: 1,
            firstAttemptCorrect: true,
            practiceCompleted: true,
            itemHistoryAvailable: false,
          };
        }
      }
    }
  }

  const baseRecord: ChallengeEvidenceRecord = {
    evidence,
    hintUsed: Boolean(r.hintUsed),
    hintHistoryAvailable:
      typeof r.hintHistoryAvailable === 'boolean'
        ? r.hintHistoryAvailable
        : evidence !== 'legacy-unverified-hint',
    firstSubmittedAnswer:
      typeof r.firstSubmittedAnswer === 'string'
        ? r.firstSubmittedAnswer
        : null,
    assistedCompleted: Boolean(r.assistedCompleted),
    shardsClaimed:
      typeof r.shardsClaimed === 'number' &&
      Number.isFinite(r.shardsClaimed) &&
      r.shardsClaimed >= 0
        ? Math.min(FULL_ASSESSMENT_SHARDS, Math.floor(r.shardsClaimed))
        : 0,
    activeTransferItemId,
    transferItemRecords,
    ...(legacyTransferHistoryIncomplete
      ? { legacyTransferHistoryIncomplete: true }
      : {}),
    ...(transferVerifiedItemId ? { transferVerifiedItemId } : {}),
    ...(transferVerifiedTitle ? { transferVerifiedTitle } : {}),
  };

  if (
    !baseRecord.activeTransferItemId &&
    baseRecord.hintUsed &&
    !MASTERED_EVIDENCE_ORIGINS.has(baseRecord.evidence) &&
    validVariants.length > 0
  ) {
    baseRecord.activeTransferItemId = getNextUnseenTransferItemId(
      challengeId,
      baseRecord
    );
  }

  return baseRecord;
}

/**
 * Upgrades legacy v1/v2/v3 saves or normalizes v4 saves:
 * - Preserves exploratory lab participation (`exploredLabs` / `participationLabs`)
 * - Preserves acknowledged legacy `completedChallenges` accomplishments, stars, shards & Campaign access
 * - Labels older v1/v2 completed records lacking hint history as `'legacy-unverified-hint'`
 * - Marks older v3 transfer records lacking per-item IDs as `itemHistoryAvailable: false` on the original 3 items
 *   while leaving new unseen replacement items (`tx4`) eligible
 */
export function migrateSaveState(rawParsed: unknown): GameProgressState {
  if (!rawParsed || typeof rawParsed !== 'object') {
    return { ...DEFAULT_STATE };
  }
  const rec = rawParsed as Record<string, unknown>;
  const rawVersion =
    typeof rec.schemaVersion === 'number' ? rec.schemaVersion : 1;
  const hasRecordMap = Boolean(
    rec.challengeRecords && typeof rec.challengeRecords === 'object'
  );
  const isV3OrNewer = rawVersion >= 3 && hasRecordMap;

  const rawChallenges = Array.isArray(rec.assessedChallenges)
    ? rec.assessedChallenges
    : rec.completedChallenges;
  const legacyCompletedList = uniqueStrings(rawChallenges, (id) =>
    VALID_CHALLENGE_IDS.has(id)
  );

  const challengeRecords: Record<string, ChallengeEvidenceRecord> = {};
  if (rec.challengeRecords && typeof rec.challengeRecords === 'object') {
    for (const [cid, val] of Object.entries(
      rec.challengeRecords as Record<string, unknown>
    )) {
      if (!VALID_CHALLENGE_IDS.has(cid)) continue;
      const valObj =
        val && typeof val === 'object'
          ? (val as Record<string, unknown>)
          : null;
      const isLegacyV3WithoutItemMap = Boolean(
        rawVersion < 4 &&
          (!valObj?.transferItemRecords ||
            typeof valObj.transferItemRecords !== 'object')
      );
      const sanitized = sanitizeEvidenceRecord(
        cid,
        val,
        isLegacyV3WithoutItemMap
      );
      if (sanitized) {
        challengeRecords[cid] = sanitized;
      }
    }
  }

  const completedSet = new Set<string>();

  for (const cid of legacyCompletedList) {
    const existing = challengeRecords[cid];
    if (isV3OrNewer && existing) {
      if (MASTERED_EVIDENCE_ORIGINS.has(existing.evidence)) {
        completedSet.add(cid);
        challengeRecords[cid] = {
          ...existing,
          shardsClaimed: Math.max(
            existing.shardsClaimed,
            FULL_ASSESSMENT_SHARDS
          ),
        };
      }
    } else {
      // Legacy v1/v2 accomplishment: preserve mastery & access, label missing hint/item history!
      completedSet.add(cid);
      const hasTransferPool = Boolean(ORIGINAL_V3_TRANSFER_IDS_BY_CHALLENGE[cid]);
      challengeRecords[cid] = {
        evidence: 'legacy-unverified-hint',
        hintUsed: false,
        hintHistoryAvailable: false,
        firstSubmittedAnswer: existing?.firstSubmittedAnswer ?? null,
        assistedCompleted: false,
        shardsClaimed: FULL_ASSESSMENT_SHARDS,
        activeTransferItemId: null,
        transferItemRecords: {},
        ...(hasTransferPool ? { legacyTransferHistoryIncomplete: true } : {}),
      };
    }
  }

  // Also ensure any v3/v4 record with mastered evidence is reflected in completedSet
  for (const [cid, cRec] of Object.entries(challengeRecords)) {
    if (MASTERED_EVIDENCE_ORIGINS.has(cRec.evidence)) {
      completedSet.add(cid);
    }
  }

  const rawLabs = Array.isArray(rec.participationLabs)
    ? rec.participationLabs
    : rec.exploredLabs;
  const exploredLabs = uniqueStrings(rawLabs, (tok) => isValidLabToken(tok));

  const completedBridgeQuests = uniqueStrings(
    rec.completedBridgeQuests,
    (qid) => VALID_BRIDGE_QUEST_IDS.has(qid)
  );

  const insightShards =
    typeof rec.insightShards === 'number' &&
    Number.isFinite(rec.insightShards) &&
    rec.insightShards >= 0
      ? Math.floor(rec.insightShards)
      : DEFAULT_STATE.insightShards;

  const streak =
    typeof rec.streak === 'number' &&
    Number.isFinite(rec.streak) &&
    rec.streak >= 0
      ? Math.floor(rec.streak)
      : 0;

  const bestStreak =
    typeof rec.bestStreak === 'number' &&
    Number.isFinite(rec.bestStreak) &&
    rec.bestStreak >= 0
      ? Math.max(streak, Math.floor(rec.bestStreak))
      : streak;

  const sandboxUnlockAll =
    typeof rec.sandboxUnlockAll === 'boolean'
      ? rec.sandboxUnlockAll
      : DEFAULT_STATE.sandboxUnlockAll;

  const cognitiveSetting: CognitiveModeSetting =
    typeof rec.cognitiveSetting === 'string' &&
    VALID_COGNITIVE_SETTINGS.has(rec.cognitiveSetting)
      ? (rec.cognitiveSetting as CognitiveModeSetting)
      : 'auto';

  return {
    schemaVersion: 4,
    completedChallenges: [...completedSet],
    challengeRecords,
    completedBridgeQuests,
    exploredLabs,
    insightShards,
    streak,
    bestStreak,
    sandboxUnlockAll,
    cognitiveSetting,
  };
}

/**
 * Computes 0–3 Mastery Stars strictly from independent, transfer-verified, or preserved legacy completions.
 * Exploratory 3D/2D lab visits and assisted/practice-only completions never award stars.
 */
export function computeAssessedStars(
  challengeIds: readonly string[],
  completedChallenges: ReadonlySet<string> | readonly string[]
): number {
  if (challengeIds.length === 0) return 0;
  const completedSet =
    completedChallenges instanceof Set
      ? completedChallenges
      : new Set(completedChallenges);
  const solvedCount = challengeIds.filter((id) => completedSet.has(id)).length;
  if (solvedCount === 0) return 0;
  if (solvedCount >= challengeIds.length) return 3;
  return Math.min(2, solvedCount);
}

/**
 * Pure reducer recording that a learner opened the scaffold hint on a challenge.
 * If the challenge is not yet independently/legacy mastered, `hintUsed` is persisted.
 */
export function applyHintOpened(
  prev: GameProgressState,
  challengeId: string
): GameProgressState {
  if (!VALID_CHALLENGE_IDS.has(challengeId)) return prev;
  const existing =
    prev.challengeRecords[challengeId] ?? createEmptyEvidenceRecord();
  if (MASTERED_EVIDENCE_ORIGINS.has(existing.evidence)) {
    return prev;
  }
  if (existing.hintUsed) return prev;
  const nextActiveId =
    existing.activeTransferItemId ??
    getNextUnseenTransferItemId(challengeId, existing);
  return {
    ...prev,
    challengeRecords: {
      ...prev.challengeRecords,
      [challengeId]: {
        ...existing,
        hintUsed: true,
        hintHistoryAvailable: true,
        activeTransferItemId: nextActiveId,
      },
    },
  };
}

export interface ChallengeAttemptInput {
  nodeId: string;
  nodeChallengeIds: readonly string[];
  challengeId: string;
  correct: boolean;
  submittedAnswer: string;
  isFreshTransfer?: boolean;
  /** Stable transfer item ID (`variant.id`); required for transfer/practice bank submissions */
  transferItemId?: string;
  transferVariantTitle?: string;
}

/**
 * Pure deterministic scoring transaction reducer returning `{ nextState, outcome }`.
 * Transfer eligibility is determined exclusively from `record.transferItemRecords[variant.id]`.
 */
export function applyChallengeTransaction(
  prev: GameProgressState,
  input: ChallengeAttemptInput
): { nextState: GameProgressState; outcome: ChallengeTransactionOutcome } {
  const {
    nodeChallengeIds,
    challengeId,
    correct,
    submittedAnswer,
    isFreshTransfer = false,
    transferItemId,
    transferVariantTitle,
  } = input;

  const existing =
    prev.challengeRecords[challengeId] ?? createEmptyEvidenceRecord();

  if (!VALID_CHALLENGE_IDS.has(challengeId)) {
    return {
      nextState: prev,
      outcome: {
        kind: 'incorrect',
        evidence: existing.evidence,
        starsDelta: 0,
        shardsDelta: 0,
        record: existing,
      },
    };
  }

  const prevNodeStars = computeAssessedStars(
    nodeChallengeIds,
    prev.completedChallenges
  );
  const alreadyMastered = prev.completedChallenges.includes(challengeId);

  // Branch 1: Transfer / Calibration Bank Attempt (tracked strictly by stable `variant.id`)
  if (isFreshTransfer || transferItemId) {
    const variants =
      CHALLENGE_MAP.get(challengeId)?.freshTransferVariants ?? [];
    const resolvedId =
      transferItemId ??
      existing.activeTransferItemId ??
      variants.find((v) => v.title === transferVariantTitle)?.id ??
      variants[0]?.id;
    const variant = variants.find((v) => v.id === resolvedId);

    if (!variant) {
      return {
        nextState: prev,
        outcome: {
          kind: 'incorrect',
          evidence: existing.evidence,
          starsDelta: 0,
          shardsDelta: 0,
          record: existing,
        },
      };
    }

    const prevItemRec = existing.transferItemRecords[variant.id];
    const wasUnseenEligible = isTransferItemUnseen(existing, variant.id);
    const firstItemAnswer =
      prevItemRec && prevItemRec.attemptCount > 0
        ? prevItemRec.firstSubmittedAnswer
        : submittedAnswer;
    const nextAttemptCount = (prevItemRec?.attemptCount ?? 0) + 1;

    const buildRemainingFlags = (
      updatedRecords: Record<string, TransferItemAttemptRecord>,
      masteredAfter: boolean
    ) => {
      const hasRemainingUnseen = variants.some((v) => {
        const rec = updatedRecords[v.id];
        return (
          !rec ||
          (rec.attemptCount === 0 &&
            !rec.hintUsed &&
            rec.itemHistoryAvailable !== false)
        );
      });
      return {
        hasRemainingUnseen,
        bankExhausted: !masteredAfter && !hasRemainingUnseen,
      };
    };

    const preservedHintFlag = prevItemRec?.hintUsed ? { hintUsed: true } : {};

    if (!correct) {
      const nextItemRec: TransferItemAttemptRecord = {
        firstSubmittedAnswer: firstItemAnswer,
        attemptCount: nextAttemptCount,
        firstAttemptCorrect: prevItemRec?.firstAttemptCorrect ?? false,
        practiceCompleted: prevItemRec?.practiceCompleted ?? false,
        ...preservedHintFlag,
        itemHistoryAvailable: prevItemRec?.itemHistoryAvailable ?? true,
      };
      const nextTransferRecords = {
        ...existing.transferItemRecords,
        [variant.id]: nextItemRec,
      };
      const { hasRemainingUnseen, bankExhausted } = buildRemainingFlags(
        nextTransferRecords,
        alreadyMastered
      );
      const nextRec: ChallengeEvidenceRecord = {
        ...existing,
        activeTransferItemId: variant.id,
        transferItemRecords: nextTransferRecords,
      };
      return {
        nextState: {
          ...prev,
          streak: 0,
          challengeRecords: {
            ...prev.challengeRecords,
            [challengeId]: nextRec,
          },
        },
        outcome: {
          kind: 'incorrect',
          evidence: nextRec.evidence,
          starsDelta: 0,
          shardsDelta: 0,
          record: nextRec,
          requiresFreshVariantForIndependent: !alreadyMastered && hasRemainingUnseen,
          bankExhausted,
          isPracticeReview: !wasUnseenEligible || alreadyMastered,
        },
      };
    }

    if (alreadyMastered) {
      const nextItemRec: TransferItemAttemptRecord = {
        firstSubmittedAnswer: firstItemAnswer,
        attemptCount: nextAttemptCount,
        firstAttemptCorrect: prevItemRec?.firstAttemptCorrect ?? false,
        practiceCompleted: true,
        ...preservedHintFlag,
        itemHistoryAvailable: prevItemRec?.itemHistoryAvailable ?? true,
      };
      const nextRec: ChallengeEvidenceRecord = {
        ...existing,
        activeTransferItemId: variant.id,
        transferItemRecords: {
          ...existing.transferItemRecords,
          [variant.id]: nextItemRec,
        },
      };
      return {
        nextState: {
          ...prev,
          challengeRecords: {
            ...prev.challengeRecords,
            [challengeId]: nextRec,
          },
        },
        outcome: {
          kind: 'previously-awarded',
          evidence: existing.evidence,
          starsDelta: 0,
          shardsDelta: 0,
          record: nextRec,
          isPracticeReview: true,
        },
      };
    }

    // Correct FIRST unaided response on a genuinely unseen transfer item -> Independent Evidence!
    if (wasUnseenEligible) {
      const shardsDelta = Math.max(
        0,
        FULL_ASSESSMENT_SHARDS - existing.shardsClaimed
      );
      const nextCompleted = [...prev.completedChallenges, challengeId];
      const newNodeStars = computeAssessedStars(nodeChallengeIds, nextCompleted);
      const starsDelta = Math.max(0, newNodeStars - prevNodeStars);
      const nextStreak = prev.streak + 1;
      const nextItemRec: TransferItemAttemptRecord = {
        firstSubmittedAnswer: submittedAnswer,
        attemptCount: 1,
        firstAttemptCorrect: true,
        practiceCompleted: true,
        itemHistoryAvailable: true,
      };
      const nextRec: ChallengeEvidenceRecord = {
        ...existing,
        evidence: 'independent-transfer',
        hintHistoryAvailable: true,
        shardsClaimed: existing.shardsClaimed + shardsDelta,
        activeTransferItemId: variant.id,
        transferItemRecords: {
          ...existing.transferItemRecords,
          [variant.id]: nextItemRec,
        },
        transferVerifiedItemId: variant.id,
        transferVerifiedTitle: variant.title,
      };
      return {
        nextState: {
          ...prev,
          completedChallenges: nextCompleted,
          challengeRecords: {
            ...prev.challengeRecords,
            [challengeId]: nextRec,
          },
          insightShards: prev.insightShards + shardsDelta,
          streak: nextStreak,
          bestStreak: Math.max(prev.bestStreak, nextStreak),
        },
        outcome: {
          kind: 'first-award',
          evidence: 'independent-transfer',
          starsDelta,
          shardsDelta,
          record: nextRec,
        },
      };
    }

    // Previously attempted or legacy-ambiguous transfer item -> Practice Only (0 independent stars)!
    const nextItemRec: TransferItemAttemptRecord = {
      firstSubmittedAnswer: firstItemAnswer,
      attemptCount: nextAttemptCount,
      firstAttemptCorrect: prevItemRec?.firstAttemptCorrect ?? false,
      practiceCompleted: true,
      ...preservedHintFlag,
      itemHistoryAvailable: prevItemRec?.itemHistoryAvailable ?? true,
    };
    const nextTransferRecords = {
      ...existing.transferItemRecords,
      [variant.id]: nextItemRec,
    };
    const { hasRemainingUnseen, bankExhausted } = buildRemainingFlags(
      nextTransferRecords,
      false
    );

    if (prevItemRec?.practiceCompleted) {
      const nextRec: ChallengeEvidenceRecord = {
        ...existing,
        activeTransferItemId: variant.id,
        transferItemRecords: nextTransferRecords,
      };
      return {
        nextState: {
          ...prev,
          challengeRecords: {
            ...prev.challengeRecords,
            [challengeId]: nextRec,
          },
        },
        outcome: {
          kind: 'previously-awarded',
          evidence: 'assisted',
          starsDelta: 0,
          shardsDelta: 0,
          record: nextRec,
          requiresFreshVariantForIndependent: hasRemainingUnseen,
          bankExhausted,
          isPracticeReview: true,
        },
      };
    }

    const shardsDelta = Math.max(
      0,
      ASSISTED_PRACTICE_SHARDS - existing.shardsClaimed
    );
    const nextRec: ChallengeEvidenceRecord = {
      ...existing,
      evidence: 'assisted',
      assistedCompleted: true,
      shardsClaimed: existing.shardsClaimed + shardsDelta,
      activeTransferItemId: variant.id,
      transferItemRecords: nextTransferRecords,
    };
    return {
      nextState: {
        ...prev,
        challengeRecords: {
          ...prev.challengeRecords,
          [challengeId]: nextRec,
        },
        insightShards: prev.insightShards + shardsDelta,
      },
      outcome: {
        kind: 'assisted-practice',
        evidence: 'assisted',
        starsDelta: 0,
        shardsDelta,
        record: nextRec,
        requiresFreshVariantForIndependent: hasRemainingUnseen,
        bankExhausted,
        isPracticeReview: true,
      },
    };
  }

  // Branch 2: Base Challenge Attempt
  const firstSubmittedAnswer =
    existing.firstSubmittedAnswer ?? submittedAnswer;

  if (!correct) {
    const nextRec: ChallengeEvidenceRecord = alreadyMastered
      ? existing
      : {
          ...existing,
          firstSubmittedAnswer,
          hintHistoryAvailable: true,
        };
    return {
      nextState: {
        ...prev,
        streak: 0,
        challengeRecords: {
          ...prev.challengeRecords,
          [challengeId]: nextRec,
        },
      },
      outcome: {
        kind: 'incorrect',
        evidence: nextRec.evidence,
        starsDelta: 0,
        shardsDelta: 0,
        record: nextRec,
      },
    };
  }

  // Correct on Base Challenge:
  if (alreadyMastered) {
    return {
      nextState: prev,
      outcome: {
        kind: 'previously-awarded',
        evidence: existing.evidence,
        starsDelta: 0,
        shardsDelta: 0,
        record: existing,
      },
    };
  }

  // Hint was used before solving -> Assisted Practice (no stars, one-time practice shards)
  if (existing.hintUsed) {
    if (existing.assistedCompleted) {
      return {
        nextState: prev,
        outcome: {
          kind: 'previously-awarded',
          evidence: 'assisted',
          starsDelta: 0,
          shardsDelta: 0,
          record: existing,
        },
      };
    }

    const shardsDelta = Math.max(
      0,
      ASSISTED_PRACTICE_SHARDS - existing.shardsClaimed
    );
    const nextActiveId =
      existing.activeTransferItemId ??
      getNextUnseenTransferItemId(challengeId, existing);
    const nextRec: ChallengeEvidenceRecord = {
      ...existing,
      evidence: 'assisted',
      hintHistoryAvailable: true,
      firstSubmittedAnswer,
      assistedCompleted: true,
      shardsClaimed: existing.shardsClaimed + shardsDelta,
      activeTransferItemId: nextActiveId,
    };
    return {
      nextState: {
        ...prev,
        challengeRecords: {
          ...prev.challengeRecords,
          [challengeId]: nextRec,
        },
        insightShards: prev.insightShards + shardsDelta,
      },
      outcome: {
        kind: 'assisted-practice',
        evidence: 'assisted',
        starsDelta: 0,
        shardsDelta,
        record: nextRec,
      },
    };
  }

  // Genuine Unaided First Award -> Independent Mastery!
  const shardsDelta = Math.max(
    0,
    FULL_ASSESSMENT_SHARDS - existing.shardsClaimed
  );
  const nextCompleted = [...prev.completedChallenges, challengeId];
  const newNodeStars = computeAssessedStars(nodeChallengeIds, nextCompleted);
  const starsDelta = Math.max(0, newNodeStars - prevNodeStars);
  const nextStreak = prev.streak + 1;
  const nextRec: ChallengeEvidenceRecord = {
    ...existing,
    evidence: 'independent',
    hintUsed: false,
    hintHistoryAvailable: true,
    firstSubmittedAnswer,
    shardsClaimed: existing.shardsClaimed + shardsDelta,
  };

  return {
    nextState: {
      ...prev,
      completedChallenges: nextCompleted,
      challengeRecords: {
        ...prev.challengeRecords,
        [challengeId]: nextRec,
      },
      insightShards: prev.insightShards + shardsDelta,
      streak: nextStreak,
      bestStreak: Math.max(prev.bestStreak, nextStreak),
    },
    outcome: {
      kind: 'first-award',
      evidence: 'independent',
      starsDelta,
      shardsDelta,
      record: nextRec,
    },
  };
}

/**
 * Marks a specific transfer item (e.g. a number-line transfer item) as having opened its item hint,
 * turning that item into Practice Mode while keeping all genuinely unused items eligible.
 */
export function applyTransferItemHintOpened(
  prev: GameProgressState,
  challengeId: string,
  itemId: string
): GameProgressState {
  const variants = CHALLENGE_MAP.get(challengeId)?.freshTransferVariants ?? [];
  if (!variants.some((v) => v.id === itemId)) return prev;
  const existing =
    prev.challengeRecords[challengeId] ?? createEmptyEvidenceRecord();
  const prevItemRec = existing.transferItemRecords[itemId];
  if (prevItemRec?.hintUsed) return prev;

  const nextItemRec: TransferItemAttemptRecord = {
    firstSubmittedAnswer: prevItemRec?.firstSubmittedAnswer ?? null,
    attemptCount: prevItemRec?.attemptCount ?? 0,
    firstAttemptCorrect: prevItemRec?.firstAttemptCorrect ?? false,
    practiceCompleted: prevItemRec?.practiceCompleted ?? false,
    hintUsed: true,
    itemHistoryAvailable: prevItemRec?.itemHistoryAvailable ?? true,
  };

  return {
    ...prev,
    challengeRecords: {
      ...prev.challengeRecords,
      [challengeId]: {
        ...existing,
        activeTransferItemId: itemId,
        transferItemRecords: {
          ...existing.transferItemRecords,
          [itemId]: nextItemRec,
        },
      },
    },
  };
}

/**
 * Selects a specific transfer item by stable ID without ever clearing `transferItemRecords`.
 */
export function applySelectTransferItem(
  prev: GameProgressState,
  challengeId: string,
  itemId: string
): GameProgressState {
  const variants = CHALLENGE_MAP.get(challengeId)?.freshTransferVariants ?? [];
  if (!variants.some((v) => v.id === itemId)) return prev;
  const existing =
    prev.challengeRecords[challengeId] ?? createEmptyEvidenceRecord();
  if (existing.activeTransferItemId === itemId) return prev;
  return {
    ...prev,
    challengeRecords: {
      ...prev.challengeRecords,
      [challengeId]: {
        ...existing,
        activeTransferItemId: itemId,
      },
    },
  };
}

/**
 * Advances `activeTransferItemId` strictly to the next genuinely unseen item in the pool.
 * If all items in the pool have been attempted, sets `activeTransferItemId` to `null` (end of bank)
 * and NEVER wraps or clears any item's attempt record.
 */
export function applyAdvanceTransferVariant(
  prev: GameProgressState,
  challengeId: string,
  _legacyVariantCount?: number
): GameProgressState {
  const variants = CHALLENGE_MAP.get(challengeId)?.freshTransferVariants ?? [];
  if (!VALID_CHALLENGE_IDS.has(challengeId) || variants.length === 0) {
    return prev;
  }
  const existing =
    prev.challengeRecords[challengeId] ?? createEmptyEvidenceRecord();
  const nextUnseenId = getNextUnseenTransferItemId(
    challengeId,
    existing,
    existing.activeTransferItemId
  );
  if (existing.activeTransferItemId === nextUnseenId) return prev;
  return {
    ...prev,
    challengeRecords: {
      ...prev.challengeRecords,
      [challengeId]: {
        ...existing,
        activeTransferItemId: nextUnseenId,
      },
    },
  };
}

function loadInitialState(): GameProgressState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    return migrateSaveState(JSON.parse(raw));
  } catch {
    return DEFAULT_STATE;
  }
}

export function useGameState() {
  const [state, setState] = useState<GameProgressState>(loadInitialState);
  const stateRef = useRef<GameProgressState>(state);
  stateRef.current = state;

  const commitState = useCallback((next: GameProgressState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  const markLabExplored = useCallback(
    (nodeId: string, kind: '3d' | '2d') => {
      if (!CONCEPT_MAP.has(nodeId)) return;
      const token = `${nodeId}:${kind}`;
      const prev = stateRef.current;
      if (prev.exploredLabs.includes(token)) return;
      commitState({
        ...prev,
        exploredLabs: [...prev.exploredLabs, token],
        insightShards: prev.insightShards + 15,
      });
    },
    [commitState]
  );

  const markChallengeHintOpened = useCallback(
    (challengeId: string) => {
      const prev = stateRef.current;
      const next = applyHintOpened(prev, challengeId);
      if (next !== prev) {
        commitState(next);
      }
    },
    [commitState]
  );

  const markTransferItemHintOpened = useCallback(
    (challengeId: string, itemId: string) => {
      const prev = stateRef.current;
      const next = applyTransferItemHintOpened(prev, challengeId, itemId);
      if (next !== prev) {
        commitState(next);
      }
    },
    [commitState]
  );

  const submitChallengeAttempt = useCallback(
    (input: ChallengeAttemptInput): ChallengeTransactionOutcome => {
      const prev = stateRef.current;
      const { nextState, outcome } = applyChallengeTransaction(prev, input);
      if (nextState !== prev) {
        commitState(nextState);
      }
      if (outcome.kind === 'incorrect') {
        soundEngine.playGentleNudge();
      } else {
        soundEngine.playSuccess();
      }
      return outcome;
    },
    [commitState]
  );

  const selectTransferItem = useCallback(
    (challengeId: string, itemId: string): ChallengeEvidenceRecord => {
      const prev = stateRef.current;
      const next = applySelectTransferItem(prev, challengeId, itemId);
      if (next !== prev) {
        commitState(next);
      }
      return next.challengeRecords[challengeId] ?? createEmptyEvidenceRecord();
    },
    [commitState]
  );

  const advanceTransferVariant = useCallback(
    (
      challengeId: string,
      legacyVariantCount?: number
    ): string | null => {
      const prev = stateRef.current;
      const next = applyAdvanceTransferVariant(
        prev,
        challengeId,
        legacyVariantCount
      );
      if (next !== prev) {
        commitState(next);
      }
      return next.challengeRecords[challengeId]?.activeTransferItemId ?? null;
    },
    [commitState]
  );

  const recordBridgeQuestSolved = useCallback(
    (questId: string, reward: number) => {
      if (!VALID_BRIDGE_QUEST_IDS.has(questId)) return;
      soundEngine.playSuccess();
      const prev = stateRef.current;
      if (prev.completedBridgeQuests.includes(questId)) return;
      commitState({
        ...prev,
        completedBridgeQuests: [...prev.completedBridgeQuests, questId],
        insightShards: prev.insightShards + reward,
        streak: prev.streak + 1,
        bestStreak: Math.max(prev.bestStreak, prev.streak + 1),
      });
    },
    [commitState]
  );

  const setCognitiveSetting = useCallback(
    (cognitiveSetting: CognitiveModeSetting) => {
      soundEngine.playClick(1.1);
      commitState({ ...stateRef.current, cognitiveSetting });
    },
    [commitState]
  );

  const toggleSandboxMode = useCallback(() => {
    soundEngine.playClick(0.95);
    const prev = stateRef.current;
    commitState({ ...prev, sandboxUnlockAll: !prev.sandboxUnlockAll });
  }, [commitState]);

  const getNodeStars = useCallback(
    (_nodeId: string, challengeIds: string[]): number => {
      return computeAssessedStars(challengeIds, state.completedChallenges);
    },
    [state.completedChallenges]
  );

  const getNodeParticipationCount = useCallback(
    (nodeId: string): number => {
      let count = 0;
      if (state.exploredLabs.includes(`${nodeId}:3d`)) count++;
      if (state.exploredLabs.includes(`${nodeId}:2d`)) count++;
      return count;
    },
    [state.exploredLabs]
  );

  const resetProgress = useCallback(() => {
    commitState(DEFAULT_STATE);
  }, [commitState]);

  return {
    state,
    markLabExplored,
    markChallengeHintOpened,
    markTransferItemHintOpened,
    submitChallengeAttempt,
    selectTransferItem,
    advanceTransferVariant,
    recordBridgeQuestSolved,
    setCognitiveSetting,
    toggleSandboxMode,
    getNodeStars,
    getNodeParticipationCount,
    resetProgress,
  };
}
