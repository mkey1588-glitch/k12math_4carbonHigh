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
  computeAssessedStars,
  migrateSaveState,
} from '../state/useGameState';
import {
  computeMidpointRiemann3x2On0To2,
  RIEMANN_MAX_RECTANGLES,
  RIEMANN_MIN_RECTANGLES,
} from '../components/Interactive2DAnimationStudio';

describe('PRISMIA Curriculum Graph Validator & Campaign Prerequisites', () => {
  it('validates the production K-12 curriculum graph and transfer variants with zero errors', () => {
    const res = validateCurriculumGraph();
    expect(res.errors).toEqual([]);
    expect(res.valid).toBe(true);
    expect(res.stats.conceptCount).toBe(24);
    expect(res.stats.reachableInCampaignCount).toBe(24);
    expect(res.stats.capstoneIds).toContain('g12-integrals-ftc');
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
    expect(isNodeUnlocked('k-counting-subitizing', emptyAssessed, false)).toBe(true);
    expect(isNodeUnlocked('g12-integrals-ftc', emptyAssessed, false)).toBe(false);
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

describe('Scoring Transactions, Hinted Practice, Fresh Unaided Transfer & Legacy Saves', () => {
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

    // Exact same valid answer on replay -> previously-awarded with 0 stars / 0 shards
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

    // Subsequent wrong attempt returns incorrect diagnostic while preserving mastery star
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

  it('records hinted assisted correction with practice shards only (0 stars) and awards independent mastery on first unaided fresh transfer without duplicating shards', () => {
    // 1. Open Builder hint on Trial 2 (g3f-ch-3)
    const hintedState = applyHintOpened(DEFAULT_STATE, 'g3f-ch-3');
    expect(hintedState.challengeRecords['g3f-ch-3'].hintUsed).toBe(true);

    // 2. Submit 12/16 after reading hint -> assisted-practice, 0 stars, +20 practice shards
    const assisted = applyChallengeTransaction(hintedState, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '12 / 16',
    });
    expect(assisted.outcome.kind).toBe('assisted-practice');
    expect(assisted.outcome.evidence).toBe('assisted');
    expect(assisted.outcome.starsDelta).toBe(0);
    expect(assisted.outcome.shardsDelta).toBe(ASSISTED_PRACTICE_SHARDS);
    expect(assisted.outcome.record.firstSubmittedAnswer).toBe('12 / 16');
    expect(assisted.outcome.record.assistedCompleted).toBe(true);
    expect(assisted.nextState.completedChallenges).toEqual([]);
    expect(
      computeAssessedStars(fractionIds, assisted.nextState.completedChallenges)
    ).toBe(0);

    // 3. Replaying hinted 12/16 adds 0 shards and 0 stars
    const assistedReplay = applyChallengeTransaction(assisted.nextState, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '12 / 16',
    });
    expect(assistedReplay.outcome.kind).toBe('previously-awarded');
    expect(assistedReplay.outcome.shardsDelta).toBe(0);

    // 4. Miss 1st try on Transfer Variant 0 -> solving Variant 0 on 2nd try is NOT eligible for independent evidence
    const missedTransfer = applyChallengeTransaction(assistedReplay.nextState, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: false,
      submittedAnswer: '3 / 15',
      isFreshTransfer: true,
      transferVariantTitle: 'Stained-Glass Rose Window',
    });
    expect(missedTransfer.outcome.kind).toBe('incorrect');

    const secondTrySameVariant = applyChallengeTransaction(
      missedTransfer.nextState,
      {
        nodeId: fractionNode.id,
        nodeChallengeIds: fractionIds,
        challengeId: 'g3f-ch-3',
        correct: true,
        submittedAnswer: '6 / 15',
        isFreshTransfer: true,
        transferVariantTitle: 'Stained-Glass Rose Window',
      }
    );
    expect(secondTrySameVariant.outcome.kind).toBe('assisted-practice');
    expect(secondTrySameVariant.outcome.requiresFreshVariantForIndependent).toBe(
      true
    );
    expect(secondTrySameVariant.nextState.completedChallenges).toEqual([]);

    // 5. Advance to Fresh Variant 1 -> first unaided correct response earns independent-transfer & remaining 40 shards!
    const nextVariantState = applyAdvanceTransferVariant(
      secondTrySameVariant.nextState,
      'g3f-ch-3',
      3
    );
    const freshSuccess = applyChallengeTransaction(nextVariantState, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '10 / 14',
      isFreshTransfer: true,
      transferVariantTitle: 'Solar Capacitor Rack',
    });
    expect(freshSuccess.outcome.kind).toBe('first-award');
    expect(freshSuccess.outcome.evidence).toBe('independent-transfer');
    expect(freshSuccess.outcome.starsDelta).toBe(1);
    expect(freshSuccess.outcome.shardsDelta).toBe(
      FULL_ASSESSMENT_SHARDS - ASSISTED_PRACTICE_SHARDS
    );
    expect(freshSuccess.nextState.insightShards).toBe(
      DEFAULT_STATE.insightShards + FULL_ASSESSMENT_SHARDS
    );
    expect(freshSuccess.nextState.completedChallenges).toEqual(['g3f-ch-3']);
  });

  it('preserves acknowledged legacy v1/v2 accomplishments & Campaign access while labeling missing hint history', () => {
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

    const migrated = migrateSaveState(olderV2Save);
    expect(migrated.schemaVersion).toBe(3);
    expect(migrated.completedChallenges).toEqual([
      'g3f-ch-1',
      'g10s-ch-1',
      'g12d-ch-1',
    ]);
    expect(migrated.challengeRecords['g3f-ch-1'].evidence).toBe(
      'legacy-unverified-hint'
    );
    expect(migrated.challengeRecords['g3f-ch-1'].hintHistoryAvailable).toBe(
      false
    );
    expect(migrated.exploredLabs).toEqual(['k-counting-subitizing:2d']);

    // Preserved legacy accomplishments keep the Grade 12 integral capstone unlocked in Campaign mode
    const assessedNodes = new Set(['g3-unit-fractions', 'g10-circles-proofs-3d', 'g12-limits-derivatives']);
    expect(isNodeUnlocked('g12-integrals-ftc', assessedNodes, false)).toBe(true);

    // Replaying a legacy accomplishment does not duplicate stars or shards
    const replayLegacy = applyChallengeTransaction(migrated, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-1',
      correct: true,
      submittedAnswer: '8 / 12',
    });
    expect(replayLegacy.outcome.kind).toBe('previously-awarded');
    expect(replayLegacy.outcome.starsDelta).toBe(0);
    expect(replayLegacy.outcome.shardsDelta).toBe(0);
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
