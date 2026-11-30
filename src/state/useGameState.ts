import { useState, useCallback, useEffect } from 'react';
import { CognitiveStageId } from '../types/curriculum';
import {
  CONCEPT_MAP,
  VALID_BRIDGE_QUEST_IDS,
  VALID_CHALLENGE_IDS,
} from '../data/dependencyGraph';
import { soundEngine } from '../audio/soundEngine';

export const STORAGE_KEY = 'prismia_k12_odyssey_v1';

export type CognitiveModeSetting = 'auto' | CognitiveStageId;

export interface GameProgressState {
  schemaVersion: 2;
  /** Assessed challenge completions (the ONLY source of Mastery Stars & Campaign unlocks) */
  completedChallenges: string[];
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

export const DEFAULT_STATE: GameProgressState = {
  schemaVersion: 2,
  completedChallenges: [],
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

/**
 * Upgrades legacy v1 saves or normalizes v2 saves:
 * - Preserves prior exploratory lab participation (`exploredLabs` / `participationLabs`)
 * - Preserves genuine solved challenges verified against `VALID_CHALLENGE_IDS`
 * - Discards any unverified legacy mastery/star claims without retained assessment evidence
 */
export function migrateSaveState(rawParsed: unknown): GameProgressState {
  if (!rawParsed || typeof rawParsed !== 'object') {
    return { ...DEFAULT_STATE };
  }
  const rec = rawParsed as Record<string, unknown>;

  const rawChallenges = Array.isArray(rec.assessedChallenges)
    ? rec.assessedChallenges
    : rec.completedChallenges;
  const completedChallenges = uniqueStrings(rawChallenges, (id) =>
    VALID_CHALLENGE_IDS.has(id)
  );

  const rawLabs = Array.isArray(rec.participationLabs)
    ? rec.participationLabs
    : rec.exploredLabs;
  const exploredLabs = uniqueStrings(rawLabs, (tok) => isValidLabToken(tok));

  const completedBridgeQuests = uniqueStrings(rec.completedBridgeQuests, (qid) =>
    VALID_BRIDGE_QUEST_IDS.has(qid)
  );

  const insightShards =
    typeof rec.insightShards === 'number' && Number.isFinite(rec.insightShards) && rec.insightShards >= 0
      ? Math.floor(rec.insightShards)
      : DEFAULT_STATE.insightShards;

  const streak =
    typeof rec.streak === 'number' && Number.isFinite(rec.streak) && rec.streak >= 0
      ? Math.floor(rec.streak)
      : 0;

  const bestStreak =
    typeof rec.bestStreak === 'number' && Number.isFinite(rec.bestStreak) && rec.bestStreak >= 0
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
    schemaVersion: 2,
    completedChallenges,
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
 * Computes 0–3 Mastery Stars strictly from assessed challenge completions.
 * Exploratory 3D/2D lab visits earn participation only and never award stars.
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

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  /**
   * Records exploratory lab participation only (one-time +15 shard participation bonus).
   * Re-opening or re-manipulating the same lab leaves participation and shards unchanged.
   */
  const markLabExplored = useCallback((nodeId: string, kind: '3d' | '2d') => {
    if (!CONCEPT_MAP.has(nodeId)) return;
    const token = `${nodeId}:${kind}`;
    setState((prev) => {
      if (prev.exploredLabs.includes(token)) return prev;
      return {
        ...prev,
        exploredLabs: [...prev.exploredLabs, token],
        insightShards: prev.insightShards + 15,
      };
    });
  }, []);

  /**
   * Records an assessed challenge result.
   * Retrying an already-completed challenge is idempotent: one-time shard and star totals stay unchanged.
   */
  const recordChallengeResult = useCallback((challengeId: string, correct: boolean) => {
    if (!VALID_CHALLENGE_IDS.has(challengeId)) return;
    if (correct) {
      soundEngine.playSuccess();
      setState((prev) => {
        if (prev.completedChallenges.includes(challengeId)) {
          return prev;
        }
        const nextStreak = prev.streak + 1;
        const bonus = 50 + Math.min(nextStreak * 10, 50);
        return {
          ...prev,
          completedChallenges: [...prev.completedChallenges, challengeId],
          insightShards: prev.insightShards + bonus,
          streak: nextStreak,
          bestStreak: Math.max(prev.bestStreak, nextStreak),
        };
      });
    } else {
      soundEngine.playGentleNudge();
      setState((prev) => (prev.streak === 0 ? prev : { ...prev, streak: 0 }));
    }
  }, []);

  const recordBridgeQuestSolved = useCallback((questId: string, reward: number) => {
    if (!VALID_BRIDGE_QUEST_IDS.has(questId)) return;
    soundEngine.playSuccess();
    setState((prev) => {
      if (prev.completedBridgeQuests.includes(questId)) return prev;
      return {
        ...prev,
        completedBridgeQuests: [...prev.completedBridgeQuests, questId],
        insightShards: prev.insightShards + reward,
        streak: prev.streak + 1,
        bestStreak: Math.max(prev.bestStreak, prev.streak + 1),
      };
    });
  }, []);

  const setCognitiveSetting = useCallback((cognitiveSetting: CognitiveModeSetting) => {
    soundEngine.playClick(1.1);
    setState((prev) => ({ ...prev, cognitiveSetting }));
  }, []);

  const toggleSandboxMode = useCallback(() => {
    soundEngine.playClick(0.95);
    setState((prev) => ({ ...prev, sandboxUnlockAll: !prev.sandboxUnlockAll }));
  }, []);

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
    setState(DEFAULT_STATE);
  }, []);

  return {
    state,
    markLabExplored,
    recordChallengeResult,
    recordBridgeQuestSolved,
    setCognitiveSetting,
    toggleSandboxMode,
    getNodeStars,
    getNodeParticipationCount,
    resetProgress,
  };
}
