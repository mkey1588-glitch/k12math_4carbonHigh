import { useState, useCallback, useEffect, useRef } from 'react';
import { CognitiveStageId } from '../types/curriculum';
import {
  CONCEPT_MAP,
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

export interface ChallengeEvidenceRecord {
  evidence: EvidenceOrigin;
  hintUsed: boolean;
  hintHistoryAvailable: boolean;
  firstSubmittedAnswer: string | null;
  assistedCompleted: boolean;
  shardsClaimed: number;
  transferVariantIndex: number;
  transferAttemptsOnCurrent: number;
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
  /** True when fresh transfer failed its 1st-try unaided requirement and solved on 2nd+ try */
  requiresFreshVariantForIndependent?: boolean;
}

export interface GameProgressState {
  schemaVersion: 3;
  /**
   * Challenges carrying verified independent/transfer evidence or preserved legacy mastery.
   * Assisted-only completions are NOT added here until a fresh unaided transfer succeeds.
   */
  completedChallenges: string[];
  /** Per-challenge telemetry & evidence provenance surviving reload */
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
    transferVariantIndex: 0,
    transferAttemptsOnCurrent: 0,
  };
}

export const DEFAULT_STATE: GameProgressState = {
  schemaVersion: 3,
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

function isValidLabToken(token: unknown): token is string {
  if (typeof token !== 'string') return false;
  const parts = token.split(':');
  if (parts.length !== 2) return false;
  const [nodeId, kind] = parts;
  return CONCEPT_MAP.has(nodeId) && (kind === '3d' || kind === '2d');
}

function uniqueStrings(items: unknown, predicate: (val: string) => boolean): string[] {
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

function sanitizeEvidenceRecord(raw: unknown): ChallengeEvidenceRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const evidence: EvidenceOrigin =
    typeof r.evidence === 'string' && VALID_EVIDENCE_ORIGINS.has(r.evidence)
      ? (r.evidence as EvidenceOrigin)
      : 'unattempted';
  return {
    evidence,
    hintUsed: Boolean(r.hintUsed),
    hintHistoryAvailable:
      typeof r.hintHistoryAvailable === 'boolean'
        ? r.hintHistoryAvailable
        : evidence !== 'legacy-unverified-hint',
    firstSubmittedAnswer:
      typeof r.firstSubmittedAnswer === 'string' ? r.firstSubmittedAnswer : null,
    assistedCompleted: Boolean(r.assistedCompleted),
    shardsClaimed:
      typeof r.shardsClaimed === 'number' &&
      Number.isFinite(r.shardsClaimed) &&
      r.shardsClaimed >= 0
        ? Math.min(FULL_ASSESSMENT_SHARDS, Math.floor(r.shardsClaimed))
        : 0,
    transferVariantIndex:
      typeof r.transferVariantIndex === 'number' &&
      Number.isFinite(r.transferVariantIndex) &&
      r.transferVariantIndex >= 0
        ? Math.floor(r.transferVariantIndex)
        : 0,
    transferAttemptsOnCurrent:
      typeof r.transferAttemptsOnCurrent === 'number' &&
      Number.isFinite(r.transferAttemptsOnCurrent) &&
      r.transferAttemptsOnCurrent >= 0
        ? Math.floor(r.transferAttemptsOnCurrent)
        : 0,
    transferVerifiedTitle:
      typeof r.transferVerifiedTitle === 'string'
        ? r.transferVerifiedTitle
        : undefined,
  };
}

/**
 * Upgrades legacy v1/v2 saves or normalizes v3 saves:
 * - Preserves exploratory lab participation (`exploredLabs` / `participationLabs`)
 * - Preserves acknowledged legacy `completedChallenges` accomplishments & Campaign access
 * - Labels older completed records lacking hint history as `'legacy-unverified-hint'`
 * - Retains v3 `challengeRecords` (assisted vs independent vs transfer, hint use, first answer)
 */
export function migrateSaveState(rawParsed: unknown): GameProgressState {
  if (!rawParsed || typeof rawParsed !== 'object') {
    return { ...DEFAULT_STATE };
  }
  const rec = rawParsed as Record<string, unknown>;
  const isV3 = rec.schemaVersion === 3 && rec.challengeRecords && typeof rec.challengeRecords === 'object';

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
      const sanitized = sanitizeEvidenceRecord(val);
      if (sanitized) {
        challengeRecords[cid] = sanitized;
      }
    }
  }

  const completedSet = new Set<string>();

  for (const cid of legacyCompletedList) {
    const existing = challengeRecords[cid];
    if (isV3 && existing) {
      if (MASTERED_EVIDENCE_ORIGINS.has(existing.evidence)) {
        completedSet.add(cid);
        challengeRecords[cid] = {
          ...existing,
          shardsClaimed: Math.max(existing.shardsClaimed, FULL_ASSESSMENT_SHARDS),
        };
      }
    } else {
      // Legacy v1/v2 accomplishment: preserve mastery & access, label missing hint history!
      completedSet.add(cid);
      challengeRecords[cid] = {
        evidence: 'legacy-unverified-hint',
        hintUsed: false,
        hintHistoryAvailable: false,
        firstSubmittedAnswer: existing?.firstSubmittedAnswer ?? null,
        assistedCompleted: false,
        shardsClaimed: FULL_ASSESSMENT_SHARDS,
        transferVariantIndex: 0,
        transferAttemptsOnCurrent: 0,
      };
    }
  }

  // Also ensure any v3 record with mastered evidence is reflected in completedSet
  for (const [cid, cRec] of Object.entries(challengeRecords)) {
    if (MASTERED_EVIDENCE_ORIGINS.has(cRec.evidence)) {
      completedSet.add(cid);
    }
  }

  const rawLabs = Array.isArray(rec.participationLabs)
    ? rec.participationLabs
    : rec.exploredLabs;
  const exploredLabs = uniqueStrings(rawLabs, (tok) => isValidLabToken(tok));

  const completedBridgeQuests = uniqueStrings(rec.completedBridgeQuests, (qid) =>
    VALID_BRIDGE_QUEST_IDS.has(qid)
  );

  const insightShards =
    typeof rec.insightShards === 'number' &&
    Number.isFinite(rec.insightShards) &&
    rec.insightShards >= 0
      ? Math.floor(rec.insightShards)
      : DEFAULT_STATE.insightShards;

  const streak =
    typeof rec.streak === 'number' && Number.isFinite(rec.streak) && rec.streak >= 0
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
    schemaVersion: 3,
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
 * Exploratory 3D/2D lab visits and assisted-only completions never award stars.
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
  return {
    ...prev,
    challengeRecords: {
      ...prev.challengeRecords,
      [challengeId]: {
        ...existing,
        hintUsed: true,
        hintHistoryAvailable: true,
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
  transferVariantTitle?: string;
}

/**
 * Pure deterministic scoring transaction reducer returning `{ nextState, outcome }`.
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

  // Branch 1: Fresh Equivalent-Fraction Transfer Attempt
  if (isFreshTransfer) {
    if (!correct) {
      const nextRec: ChallengeEvidenceRecord = {
        ...existing,
        transferAttemptsOnCurrent: existing.transferAttemptsOnCurrent + 1,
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

    // Correct FIRST unaided response on this fresh calibration -> Independent Evidence!
    if (existing.transferAttemptsOnCurrent === 0) {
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
        evidence: 'independent-transfer',
        hintHistoryAvailable: true,
        shardsClaimed: existing.shardsClaimed + shardsDelta,
        transferAttemptsOnCurrent: 1,
        transferVerifiedTitle: transferVariantTitle,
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

    // Solved on 2nd+ try of the same transfer item -> practice credit only, prompt next fresh item
    const shardsDelta = Math.max(
      0,
      ASSISTED_PRACTICE_SHARDS - existing.shardsClaimed
    );
    const nextRec: ChallengeEvidenceRecord = {
      ...existing,
      evidence: 'assisted',
      assistedCompleted: true,
      shardsClaimed: existing.shardsClaimed + shardsDelta,
      transferAttemptsOnCurrent: existing.transferAttemptsOnCurrent + 1,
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
        requiresFreshVariantForIndependent: true,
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
    const nextRec: ChallengeEvidenceRecord = {
      ...existing,
      evidence: 'assisted',
      hintHistoryAvailable: true,
      firstSubmittedAnswer,
      assistedCompleted: true,
      shardsClaimed: existing.shardsClaimed + shardsDelta,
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

export function applyAdvanceTransferVariant(
  prev: GameProgressState,
  challengeId: string,
  variantCount: number
): GameProgressState {
  if (!VALID_CHALLENGE_IDS.has(challengeId) || variantCount <= 0) return prev;
  const existing =
    prev.challengeRecords[challengeId] ?? createEmptyEvidenceRecord();
  return {
    ...prev,
    challengeRecords: {
      ...prev.challengeRecords,
      [challengeId]: {
        ...existing,
        transferVariantIndex: (existing.transferVariantIndex + 1) % variantCount,
        transferAttemptsOnCurrent: 0,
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

  const advanceTransferVariant = useCallback(
    (challengeId: string, variantCount: number) => {
      const prev = stateRef.current;
      const next = applyAdvanceTransferVariant(prev, challengeId, variantCount);
      if (next !== prev) {
        commitState(next);
      }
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
    submitChallengeAttempt,
    advanceTransferVariant,
    recordBridgeQuestSolved,
    setCognitiveSetting,
    toggleSandboxMode,
    getNodeStars,
    getNodeParticipationCount,
    resetProgress,
  };
}
