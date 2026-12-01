import { describe, expect, it } from 'vitest';
import {
  ALL_CONCEPTS,
  BRIDGE_QUESTS,
  CONCEPT_MAP,
  DEPENDENCY_EDGES,
  getStrictPrerequisites,
  getUnmetPrerequisites,
  isNodeUnlocked,
} from '../data/dependencyGraph';
import { validateCurriculumGraph } from '../data/validateCurriculum';
import {
  ASSISTED_PRACTICE_SHARDS,
  DEFAULT_STATE,
  FULL_ASSESSMENT_SHARDS,
  applyAdvanceTransferVariant,
  applyChallengeTransaction,
  applyHintOpened,
  applySelectTransferItem,
  computeAssessedStars,
  getNextUnseenTransferItemId,
  isTransferItemUnseen,
  migrateSaveState,
} from '../state/useGameState';
import {
  computeMidpointRiemann3x2On0To2,
  RIEMANN_MAX_RECTANGLES,
  RIEMANN_MIN_RECTANGLES,
} from '../components/Interactive2DAnimationStudio';

describe('PRISMIA Curriculum Graph Validator & Campaign Prerequisites', () => {
  it('validates the production K-12 curriculum graph and expanded transfer pools with zero errors', () => {
    const res = validateCurriculumGraph();
    expect(res.errors).toEqual([]);
    expect(res.valid).toBe(true);
    expect(res.stats.conceptCount).toBe(24);
    expect(res.stats.reachableInCampaignCount).toBe(24);
    expect(res.stats.capstoneIds).toContain('g12-integrals-ftc');

    const fractionNode = CONCEPT_MAP.get('g3-unit-fractions')!;
    const ch1 = fractionNode.challenges.find((c) => c.id === 'g3f-ch-1')!;
    const ch3 = fractionNode.challenges.find((c) => c.id === 'g3f-ch-3')!;
    expect(ch1.freshTransferVariants?.length).toBeGreaterThanOrEqual(4);
    expect(ch3.freshTransferVariants?.length).toBeGreaterThanOrEqual(4);
  });

  it('rejects broken references in dependency edges and Bridge Quests', () => {
    const brokenEdges = [
      ...DEPENDENCY_EDGES,
      {
        from: 'nonexistent-topic',
        to: 'g12-integrals-ftc',
        type: 'prerequisite' as const,
        sharedInvariant: 'Broken',
        bridgeInsight: 'Broken ref test',
      },
    ];
    const brokenQuests = [
      ...BRIDGE_QUESTS,
      {
        ...BRIDGE_QUESTS[0],
        id: 'bq-broken',
        connectedNodeIds: ['g3-multiplication-area', 'missing-node-id'],
      },
    ];

    const res = validateCurriculumGraph(ALL_CONCEPTS, brokenEdges, brokenQuests);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('nonexistent-topic'))).toBe(true);
    expect(res.errors.some((e) => e.includes('missing-node-id'))).toBe(true);
  });

  it('rejects prerequisite cycles', () => {
    const cyclicEdges = [
      ...DEPENDENCY_EDGES,
      {
        from: 'g12-integrals-ftc',
        to: 'g12-limits-derivatives',
        type: 'prerequisite' as const,
        sharedInvariant: 'Cycle',
        bridgeInsight: 'Creates cycle between derivatives and integrals',
      },
    ];
    const res = validateCurriculumGraph(ALL_CONCEPTS, cyclicEdges, BRIDGE_QUESTS);
    expect(res.valid).toBe(false);
    expect(
      res.errors.some((e) => e.includes('Cycle detected in prerequisite graph'))
    ).toBe(true);
  });

  it('rejects unintended prerequisite-free capstones when incoming links are only bridges', () => {
    const bridgeOnlyCapstoneEdges = DEPENDENCY_EDGES.map((e) =>
      e.to === 'g12-integrals-ftc'
        ? { ...e, type: 'generalization' as const }
        : e
    );
    const res = validateCurriculumGraph(
      ALL_CONCEPTS,
      bridgeOnlyCapstoneEdges,
      BRIDGE_QUESTS
    );
    expect(res.valid).toBe(false);
    expect(
      res.errors.some((e) =>
        e.includes('Unintended prerequisite-free capstone "g12-integrals-ftc"')
      )
    ).toBe(true);
  });

  it('enforces strict prerequisites for the Grade 12 integral capstone and ignores bridge-only completion', () => {
    const declaredPrereqs = getStrictPrerequisites('g12-integrals-ftc').map(
      (e) => e.from
    );
    expect(declaredPrereqs).toEqual([
      'g10-circles-proofs-3d',
      'g12-limits-derivatives',
    ]);

    const emptyAssessed = new Set<string>();
    expect(isNodeUnlocked('k-counting-subitizing', emptyAssessed, false)).toBe(
      true
    );
    expect(isNodeUnlocked('g12-integrals-ftc', emptyAssessed, false)).toBe(
      false
    );
    expect(
      getUnmetPrerequisites('g12-integrals-ftc', emptyAssessed).map((n) => n.id)
    ).toEqual(['g10-circles-proofs-3d', 'g12-limits-derivatives']);

    const bridgeOnly = new Set<string>(['g3-multiplication-area']);
    expect(isNodeUnlocked('g12-integrals-ftc', bridgeOnly, false)).toBe(false);

    const partial = new Set<string>(['g10-circles-proofs-3d']);
    expect(isNodeUnlocked('g12-integrals-ftc', partial, false)).toBe(false);
    expect(
      getUnmetPrerequisites('g12-integrals-ftc', partial).map((n) => n.id)
    ).toEqual(['g12-limits-derivatives']);

    const allDeclared = new Set<string>([
      'g10-circles-proofs-3d',
      'g12-limits-derivatives',
    ]);
    expect(isNodeUnlocked('g12-integrals-ftc', allDeclared, false)).toBe(true);
    expect(getUnmetPrerequisites('g12-integrals-ftc', allDeclared)).toEqual([]);
  });
});

describe('Per-Item Transfer Bank Eligibility, Boundary Regression & Legacy Saves', () => {
  const fractionNode = CONCEPT_MAP.get('g3-unit-fractions')!;
  const fractionIds = fractionNode.challenges.map((c) => c.id);

  it('awards newly earned stars & shards on initial unaided solve, reports previously-awarded on replay, and preserves stars on wrong replay', () => {
    const first = applyChallengeTransaction(DEFAULT_STATE, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-1',
      correct: true,
      submittedAnswer: '8 / 12',
    });

    expect(first.outcome.kind).toBe('first-award');
    expect(first.outcome.evidence).toBe('independent');
    expect(first.outcome.starsDelta).toBe(1);
    expect(first.outcome.shardsDelta).toBe(FULL_ASSESSMENT_SHARDS);
    expect(first.nextState.completedChallenges).toEqual(['g3f-ch-1']);
    expect(first.outcome.record.firstSubmittedAnswer).toBe('8 / 12');

    const replay = applyChallengeTransaction(first.nextState, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-1',
      correct: true,
      submittedAnswer: '8 / 12',
    });
    expect(replay.outcome.kind).toBe('previously-awarded');
    expect(replay.outcome.starsDelta).toBe(0);
    expect(replay.outcome.shardsDelta).toBe(0);
    expect(replay.nextState.insightShards).toBe(first.nextState.insightShards);

    const wrongAfter = applyChallengeTransaction(replay.nextState, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-1',
      correct: false,
      submittedAnswer: '4 / 12',
    });
    expect(wrongAfter.outcome.kind).toBe('incorrect');
    expect(
      computeAssessedStars(fractionIds, wrongAfter.nextState.completedChallenges)
    ).toBe(1);
  });

  it('never resets attempted transfer items across bank boundary, navigation, or reload on Trial 2 (g3f-ch-3), while allowing unseen tx4 to earn the remaining 40 shards once', () => {
    // 1. Open Builder hint on Trial 2 and submit 12/16 -> Assisted Practice (+20 shards, 0 stars)
    let state = applyHintOpened(DEFAULT_STATE, 'g3f-ch-3');
    const assisted = applyChallengeTransaction(state, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '12 / 16',
    });
    state = assisted.nextState;
    expect(assisted.outcome.kind).toBe('assisted-practice');
    expect(assisted.outcome.starsDelta).toBe(0);
    expect(assisted.outcome.shardsDelta).toBe(ASSISTED_PRACTICE_SHARDS);

    // 2. Deliberately fail all 3 original variants (tx1, tx2, tx3)
    for (const [itemId, wrongAns] of [
      ['g3f-ch-3-tx1', '3 / 15'],
      ['g3f-ch-3-tx2', '5 / 14'],
      ['g3f-ch-3-tx3', '5 / 18'],
    ] as const) {
      const miss = applyChallengeTransaction(state, {
        nodeId: fractionNode.id,
        nodeChallengeIds: fractionIds,
        challengeId: 'g3f-ch-3',
        correct: false,
        submittedAnswer: wrongAns,
        isFreshTransfer: true,
        transferItemId: itemId,
      });
      expect(miss.outcome.kind).toBe('incorrect');
      expect(miss.outcome.bankExhausted).toBe(false);
      state = applyAdvanceTransferVariant(miss.nextState, 'g3f-ch-3');
    }

    // Active unseen item is now the 4th item (g3f-ch-3-tx4), while tx1..tx3 are permanently attempted
    expect(state.challengeRecords['g3f-ch-3'].activeTransferItemId).toBe(
      'g3f-ch-3-tx4'
    );
    expect(
      isTransferItemUnseen(state.challengeRecords['g3f-ch-3'], 'g3f-ch-3-tx1')
    ).toBe(false);
    expect(
      isTransferItemUnseen(state.challengeRecords['g3f-ch-3'], 'g3f-ch-3-tx4')
    ).toBe(true);

    // 3. Simulate reload (JSON serialize -> migrateSaveState) + re-selecting tx1 and submitting 6/15
    const reloaded = migrateSaveState(JSON.parse(JSON.stringify(state)));
    const selectedTx1 = applySelectTransferItem(
      reloaded,
      'g3f-ch-3',
      'g3f-ch-3-tx1'
    );
    const retry6Over15 = applyChallengeTransaction(selectedTx1, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '6 / 15',
      isFreshTransfer: true,
      transferItemId: 'g3f-ch-3-tx1',
    });

    // Must remain practice only: 0 independent stars, 0 extra shards!
    expect(retry6Over15.outcome.kind).toBe('assisted-practice');
    expect(retry6Over15.outcome.isPracticeReview).toBe(true);
    expect(retry6Over15.outcome.starsDelta).toBe(0);
    expect(retry6Over15.outcome.shardsDelta).toBe(0);
    expect(retry6Over15.nextState.completedChallenges).toEqual([]);
    expect(retry6Over15.nextState.insightShards).toBe(
      DEFAULT_STATE.insightShards + ASSISTED_PRACTICE_SHARDS
    );

    // First submission on tx1 is preserved as '3 / 15' (never overwritten by '6 / 15')
    expect(
      retry6Over15.nextState.challengeRecords['g3f-ch-3'].transferItemRecords[
        'g3f-ch-3-tx1'
      ].firstSubmittedAnswer
    ).toBe('3 / 15');

    // 4. Unseen 4th replacement (g3f-ch-3-tx4: 5/8 = 15/24) earns the one-time star and remaining 40 shards!
    const unseenSolve = applyChallengeTransaction(retry6Over15.nextState, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '15 / 24',
      isFreshTransfer: true,
      transferItemId: 'g3f-ch-3-tx4',
    });
    expect(unseenSolve.outcome.kind).toBe('first-award');
    expect(unseenSolve.outcome.evidence).toBe('independent-transfer');
    expect(unseenSolve.outcome.starsDelta).toBe(1);
    expect(unseenSolve.outcome.shardsDelta).toBe(
      FULL_ASSESSMENT_SHARDS - ASSISTED_PRACTICE_SHARDS
    );
    expect(unseenSolve.nextState.completedChallenges).toEqual(['g3f-ch-3']);
    expect(unseenSolve.nextState.insightShards).toBe(
      DEFAULT_STATE.insightShards + FULL_ASSESSMENT_SHARDS
    );

    // Replay / concurrent repeat on tx4 adds 0 duplicate stars or shards
    const duplicate = applyChallengeTransaction(unseenSolve.nextState, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '15 / 24',
      isFreshTransfer: true,
      transferItemId: 'g3f-ch-3-tx4',
    });
    expect(duplicate.outcome.kind).toBe('previously-awarded');
    expect(duplicate.outcome.starsDelta).toBe(0);
    expect(duplicate.outcome.shardsDelta).toBe(0);
  });

  it('reaches honest bankExhausted state when all 4 items in Trial 1 (g3f-ch-1) fail, and never wraps to grant stars on reused items', () => {
    let state = applyHintOpened(DEFAULT_STATE, 'g3f-ch-1');
    const poolIds = [
      'g3f-ch-1-tx1',
      'g3f-ch-1-tx2',
      'g3f-ch-1-tx3',
      'g3f-ch-1-tx4',
    ];

    for (let i = 0; i < poolIds.length; i++) {
      const res = applyChallengeTransaction(state, {
        nodeId: fractionNode.id,
        nodeChallengeIds: fractionIds,
        challengeId: 'g3f-ch-1',
        correct: false,
        submittedAnswer: '1 / 15',
        isFreshTransfer: true,
        transferItemId: poolIds[i],
      });
      expect(res.outcome.bankExhausted).toBe(i === poolIds.length - 1);
      state = applyAdvanceTransferVariant(res.nextState, 'g3f-ch-1');
    }

    // Bank is exhausted: next unseen ID is null, and advancing repeatedly never clears item records
    expect(
      getNextUnseenTransferItemId('g3f-ch-1', state.challengeRecords['g3f-ch-1'])
    ).toBeNull();
    expect(state.challengeRecords['g3f-ch-1'].activeTransferItemId).toBeNull();

    state = applyAdvanceTransferVariant(state, 'g3f-ch-1');
    const practiceSolve = applyChallengeTransaction(state, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-1',
      correct: true,
      submittedAnswer: '9 / 15',
      isFreshTransfer: true,
      transferItemId: 'g3f-ch-1-tx1',
    });
    expect(practiceSolve.outcome.kind).toBe('assisted-practice');
    expect(practiceSolve.outcome.bankExhausted).toBe(true);
    expect(practiceSolve.outcome.starsDelta).toBe(0);
    expect(practiceSolve.nextState.completedChallenges).toEqual([]);

    // Unseen control on a fresh profile for Trial 1 replacement tx4 (4/5 = 16/20) earns independent star
    const freshHinted = applyHintOpened(DEFAULT_STATE, 'g3f-ch-1');
    const tx4Control = applyChallengeTransaction(freshHinted, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-1',
      correct: true,
      submittedAnswer: '16 / 20',
      isFreshTransfer: true,
      transferItemId: 'g3f-ch-1-tx4',
    });
    expect(tx4Control.outcome.kind).toBe('first-award');
    expect(tx4Control.outcome.evidence).toBe('independent-transfer');
    expect(tx4Control.outcome.starsDelta).toBe(1);
    expect(tx4Control.outcome.shardsDelta).toBe(FULL_ASSESSMENT_SHARDS);
  });

  it('preserves legacy v1/v2 and wrapped v3 saves while distinguishing older item histories that cannot be reconstructed', () => {
    // Case A: Legacy v2 save without challengeRecords
    const olderV2Save = {
      schemaVersion: 2,
      completedChallenges: [
        'g3f-ch-1',
        'g10s-ch-1',
        'g12d-ch-1',
        'nonexistent-id',
      ],
      exploredLabs: ['k-counting-subitizing:2d'],
      completedBridgeQuests: ['bq-area-thread'],
      insightShards: 310,
      streak: 3,
      bestStreak: 3,
      sandboxUnlockAll: false,
      cognitiveSetting: 'architect',
    };

    const migratedV2 = migrateSaveState(olderV2Save);
    expect(migratedV2.schemaVersion).toBe(4);
    expect(migratedV2.completedChallenges).toEqual([
      'g3f-ch-1',
      'g10s-ch-1',
      'g12d-ch-1',
    ]);
    expect(migratedV2.challengeRecords['g3f-ch-1'].evidence).toBe(
      'legacy-unverified-hint'
    );
    expect(migratedV2.challengeRecords['g3f-ch-1'].hintHistoryAvailable).toBe(
      false
    );
    expect(migratedV2.insightShards).toBe(310);

    // Case B: Wrapped v3 save from baseline 0112b33 (cursor wrapped to 0, transferAttemptsOnCurrent: 0)
    const wrappedV3Save = {
      schemaVersion: 3,
      completedChallenges: ['g10s-ch-1'],
      challengeRecords: {
        'g10s-ch-1': {
          evidence: 'independent',
          hintUsed: false,
          hintHistoryAvailable: true,
          firstSubmittedAnswer: '120 cm³',
          assistedCompleted: false,
          shardsClaimed: 60,
          transferVariantIndex: 0,
          transferAttemptsOnCurrent: 0,
        },
        'g3f-ch-3': {
          evidence: 'assisted',
          hintUsed: true,
          hintHistoryAvailable: true,
          firstSubmittedAnswer: '12 / 16',
          assistedCompleted: true,
          shardsClaimed: 20,
          transferVariantIndex: 0,
          transferAttemptsOnCurrent: 0,
        },
      },
      exploredLabs: [],
      completedBridgeQuests: [],
      insightShards: 200,
      streak: 1,
      bestStreak: 1,
      sandboxUnlockAll: true,
      cognitiveSetting: 'auto',
    };

    const migratedV3 = migrateSaveState(wrappedV3Save);
    expect(migratedV3.completedChallenges).toEqual(['g10s-ch-1']);
    expect(migratedV3.insightShards).toBe(200);

    const ch3Rec = migratedV3.challengeRecords['g3f-ch-3'];
    expect(ch3Rec.legacyTransferHistoryIncomplete).toBe(true);
    // Original 3 items from v3 have itemHistoryAvailable: false (cannot grant independent stars)
    expect(isTransferItemUnseen(ch3Rec, 'g3f-ch-3-tx1')).toBe(false);
    expect(isTransferItemUnseen(ch3Rec, 'g3f-ch-3-tx2')).toBe(false);
    expect(isTransferItemUnseen(ch3Rec, 'g3f-ch-3-tx3')).toBe(false);
    // New 4th item beyond the original 3 is unseen and selected!
    expect(isTransferItemUnseen(ch3Rec, 'g3f-ch-3-tx4')).toBe(true);
    expect(ch3Rec.activeTransferItemId).toBe('g3f-ch-3-tx4');

    // Attempting 6/15 on tx1 from that migrated v3 save remains practice only (0 stars)
    const v3AttemptTx1 = applyChallengeTransaction(migratedV3, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '6 / 15',
      isFreshTransfer: true,
      transferItemId: 'g3f-ch-3-tx1',
    });
    expect(v3AttemptTx1.outcome.starsDelta).toBe(0);
    expect(v3AttemptTx1.nextState.completedChallenges).toEqual(['g10s-ch-1']);
  });
});

describe('Calculus Midpoint Riemann Sum Numerical Agreement', () => {
  it('evaluates 3x² on [0,2] with exact value 8, N=40 -> 7.9988, and synchronized range [2, 60]', () => {
    expect(RIEMANN_MIN_RECTANGLES).toBe(2);
    expect(RIEMANN_MAX_RECTANGLES).toBe(60);

    const r40 = computeMidpointRiemann3x2On0To2(40);
    expect(r40.functionLabel).toBe('f(x) = 3x²');
    expect(r40.intervalLabel).toBe('[0, 2]');
    expect(r40.method).toBe('Midpoint Riemann Sum');
    expect(r40.count).toBe(40);
    expect(r40.exactValue).toBe(8);
    expect(r40.approximationFormatted).toBe('7.9988');

    const r60 = computeMidpointRiemann3x2On0To2(60);
    expect(r60.count).toBe(60);
    expect(r60.approximationFormatted).toBe('7.9994');
  });
});
