import { useState, useCallback, useEffect } from 'react';
import { CognitiveStageId } from '../types/curriculum';
import { soundEngine } from '../audio/soundEngine';

const STORAGE_KEY = 'prismia_k12_odyssey_v1';

export type CognitiveModeSetting = 'auto' | CognitiveStageId;

export interface GameProgressState {
  completedChallenges: string[];
  completedBridgeQuests: string[];
  exploredLabs: string[]; // format: `${nodeId}:3d` or `${nodeId}:2d`
  insightShards: number;
  streak: number;
  bestStreak: number;
  sandboxUnlockAll: boolean;
  cognitiveSetting: CognitiveModeSetting;
}

const DEFAULT_STATE: GameProgressState = {
  completedChallenges: [],
  completedBridgeQuests: [],
  exploredLabs: [],
  insightShards: 120,
  streak: 0,
  bestStreak: 0,
  sandboxUnlockAll: true,
  cognitiveSetting: 'auto',
};

function loadInitialState(): GameProgressState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_STATE, ...parsed };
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

  const markLabExplored = useCallback((nodeId: string, kind: '3d' | '2d') => {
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

  const recordChallengeResult = useCallback((challengeId: string, correct: boolean) => {
    if (correct) {
      soundEngine.playSuccess();
      setState((prev) => {
        const alreadyDone = prev.completedChallenges.includes(challengeId);
        const nextStreak = prev.streak + 1;
        const bonus = alreadyDone ? 10 : 50 + Math.min(nextStreak * 10, 50);
        return {
          ...prev,
          completedChallenges: alreadyDone
            ? prev.completedChallenges
            : [...prev.completedChallenges, challengeId],
          insightShards: prev.insightShards + bonus,
          streak: nextStreak,
          bestStreak: Math.max(prev.bestStreak, nextStreak),
        };
      });
    } else {
      soundEngine.playGentleNudge();
      setState((prev) => ({
        ...prev,
        streak: 0,
      }));
    }
  }, []);

  const recordBridgeQuestSolved = useCallback((questId: string, reward: number) => {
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
    (nodeId: string, challengeIds: string[]): number => {
      let stars = 0;
      const solvedCount = challengeIds.filter((id) =>
        state.completedChallenges.includes(id)
      ).length;
      stars += Math.min(2, solvedCount);
      const hasExploredLab =
        state.exploredLabs.includes(`${nodeId}:3d`) ||
        state.exploredLabs.includes(`${nodeId}:2d`);
      if (hasExploredLab || solvedCount === challengeIds.length) {
        if (solvedCount >= 1 || hasExploredLab) {
          stars = Math.min(3, solvedCount + (hasExploredLab ? 1 : 0));
        }
      }
      return stars;
    },
    [state.completedChallenges, state.exploredLabs]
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
    resetProgress,
  };
}
