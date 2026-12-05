import { describe, expect, it } from 'vitest';
import {
  ALL_CONCEPTS,
  BRIDGE_QUESTS,
  CHALLENGE_MAP,
  CONCEPT_MAP,
  DEPENDENCY_EDGES,
  getStrictPrerequisites,
  getUnmetPrerequisites,
  isNodeUnlocked,
} from '../data/dependencyGraph';
import {
  areFractionsEqualExact,
  compareFractionsExact,
  computeNumberLineAlignment,
  evaluateNumberLineSubmission,
} from '../data/numberLineMath';
import { validateCurriculumGraph } from '../data/validateCurriculum';
import {
  ASSISTED_PRACTICE_SHARDS,
  DEFAULT_STATE,
  FULL_ASSESSMENT_SHARDS,
  applyAdvanceTransferVariant,
  applyChallengeTransaction,
  applyHintOpened,
  applySelectTransferItem,
  applyTransferItemHintOpened,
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
// @ts-expect-error ESM build helper script
import { buildPkReleaseMarker } from '../../scripts/write-pk-release.mjs';

describe('PRISMIA Curriculum Graph Validator & Campaign Prerequisites', () => {
  it('validates the production K-12 curriculum graph, slider pools, and number-line transfer items with zero errors', () => {
    const res = validateCurriculumGraph();
    expect(res.errors).toEqual([]);
    expect(res.valid).toBe(true);
    expect(res.stats.conceptCount).toBe(24);
    expect(res.stats.reachableInCampaignCount).toBe(24);
    expect(res.stats.capstoneIds).toContain('g12-integrals-ftc');

    const ch1 = CHALLENGE_MAP.get('g3f-ch-1')!;
    const ch3 = CHALLENGE_MAP.get('g3f-ch-3')!;
    expect(
      ch1.freshTransferVariants?.filter((v) => v.kind !== 'number-line').length
    ).toBe(4);
    expect(
      ch1.freshTransferVariants?.filter((v) => v.kind === 'number-line').length
    ).toBe(1);
    expect(
      ch3.freshTransferVariants?.filter((v) => v.kind !== 'number-line').length
    ).toBe(4);
    expect(
      ch3.freshTransferVariants?.filter((v) => v.kind === 'number-line').length
    ).toBe(1);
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

    const allDeclared = new Set<string>([
      'g10-circles-proofs-3d',
      'g12-limits-derivatives',
    ]);
    expect(isNodeUnlocked('g12-integrals-ftc', allDeclared, false)).toBe(true);
  });
});

describe('Number-Line Equivalent-Fraction Math & Diagnostics', () => {
  it('identifies 3/4 on 12 equal intervals as 9/12, distinguishes wrong-unit equivalents (3/4, 6/8, 12/16), and reports lower/higher directions', () => {
    const ch3 = CHALLENGE_MAP.get('g3f-ch-3')!;
    const lineItem = ch3.freshTransferVariants!.find(
      (v) => v.id === 'g3f-ch-3-nl1'
    )!;
    const cfg = lineItem.numberLineConfig!;

    // Exact 9/12 in requested twelfths (/ 12)
    const exact = evaluateNumberLineSubmission(cfg, 9, 12);
    expect(exact.ok).toBe(true);
    expect(exact.reason).toBe('exact');
    expect(exact.submittedFraction).toBe('9/12');

    // Equivalent value in wrong requested unit (3/4, 6/8, 12/16) -> rejected with explicit unit distinction
    for (const [tick, denom] of [
      [3, 4],
      [6, 8],
      [12, 16],
    ] as const) {
      const wrongUnit = evaluateNumberLineSubmission(cfg, tick, denom);
      expect(wrongUnit.ok).toBe(false);
      expect(wrongUnit.reason).toBe('wrong-unit-equivalent');
      expect(wrongUnit.diagnosticMessage).toContain('wrong requested unit');
      expect(wrongUnit.diagnosticMessage).toContain('twelfths');
    }

    // Lower point (5/12) -> reports too low / move rightward
    const low = evaluateNumberLineSubmission(cfg, 5, 12);
    expect(low.ok).toBe(false);
    expect(low.reason).toBe('too-low');
    expect(low.diagnosticMessage).toContain('too low');
    expect(low.diagnosticMessage).toContain('move rightward');

    // Higher point (11/12) -> reports too high / move leftward
    const high = evaluateNumberLineSubmission(cfg, 11, 12);
    expect(high.ok).toBe(false);
    expect(high.reason).toBe('too-high');
    expect(high.diagnosticMessage).toContain('too high');
    expect(high.diagnosticMessage).toContain('move leftward');

    // Pool 1 line item (g3f-ch-1-nl1: 2/3 on 9 equal intervals -> 6/9 vs wrong-unit 8/12)
    const ch1Line = CHALLENGE_MAP.get('g3f-ch-1')!.freshTransferVariants!.find(
      (v) => v.id === 'g3f-ch-1-nl1'
    )!.numberLineConfig!;
    expect(evaluateNumberLineSubmission(ch1Line, 6, 9).ok).toBe(true);
    expect(evaluateNumberLineSubmission(ch1Line, 8, 12).reason).toBe(
      'wrong-unit-equivalent'
    );
  });

  it('preserves exact fraction positions across partition switches (5/12 -> fourths -> twelfths, 4/9 -> sixths -> ninths, deliberate 2/4 -> 6/12, and aligned 9/12 <-> 3/4 <-> 6/8 <-> 12/16)', () => {
    // 1. 5/12 -> fourths (between 1/4 and 2/4) -> twelfths (exact tick 5 -> 5/12)
    const pos5Twelfths = { numerator: 5, denominator: 12 };
    const onFourths = computeNumberLineAlignment(pos5Twelfths, 4);
    expect(onFourths.isAligned).toBe(false);
    if (!onFourths.isAligned) {
      expect(onFourths.displayFraction).toBe('5/12');
      expect(onFourths.lowerLabel).toBe('1/4');
      expect(onFourths.upperLabel).toBe('2/4');
      expect(
        compareFractionsExact({ numerator: 1, denominator: 4 }, pos5Twelfths)
      ).toBe(-1);
      expect(
        compareFractionsExact(pos5Twelfths, { numerator: 2, denominator: 4 })
      ).toBe(-1);
    }

    const backOnTwelfths = computeNumberLineAlignment(pos5Twelfths, 12);
    expect(backOnTwelfths.isAligned).toBe(true);
    if (backOnTwelfths.isAligned) {
      expect(backOnTwelfths.exactTick).toBe(5);
      expect(backOnTwelfths.displayFraction).toBe('5/12');
    }

    // Deliberately choosing 2/4 on fourths then switching to twelfths gives 6/12
    const deliberate2Fourths = { numerator: 2, denominator: 4 };
    expect(
      areFractionsEqualExact(deliberate2Fourths, {
        numerator: 6,
        denominator: 12,
      })
    ).toBe(true);
    const twoFourthsOnTwelfths = computeNumberLineAlignment(
      deliberate2Fourths,
      12
    );
    expect(twoFourthsOnTwelfths).toMatchObject({
      isAligned: true,
      exactTick: 6,
      displayFraction: '6/12',
    });

    // 2. 4/9 on ninths -> sixths (between 2/6 and 3/6) -> back to ninths (exact tick 4 -> 4/9)
    const pos4Ninths = { numerator: 4, denominator: 9 };
    const onSixths = computeNumberLineAlignment(pos4Ninths, 6);
    expect(onSixths.isAligned).toBe(false);
    if (!onSixths.isAligned) {
      expect(onSixths.displayFraction).toBe('4/9');
      expect(onSixths.lowerLabel).toBe('2/6');
      expect(onSixths.upperLabel).toBe('3/6');
      expect(
        compareFractionsExact({ numerator: 2, denominator: 6 }, pos4Ninths)
      ).toBe(-1);
      expect(
        compareFractionsExact(pos4Ninths, { numerator: 3, denominator: 6 })
      ).toBe(-1);
    }

    const backOnNinths = computeNumberLineAlignment(pos4Ninths, 9);
    expect(backOnNinths).toMatchObject({
      isAligned: true,
      exactTick: 4,
      displayFraction: '4/9',
    });

    // 3. Aligned sequence 9/12 -> 3/4 -> 6/8 -> 12/16 -> 9/12
    const pos9Twelfths = { numerator: 9, denominator: 12 };
    const alignedLabels = [12, 4, 8, 16, 12].map((intervals) => {
      const aligned = computeNumberLineAlignment(pos9Twelfths, intervals);
      expect(aligned.isAligned).toBe(true);
      if (aligned.isAligned) {
        expect(
          areFractionsEqualExact(pos9Twelfths, {
            numerator: aligned.exactTick,
            denominator: intervals,
          })
        ).toBe(true);
      }
      return aligned.displayFraction;
    });
    expect(alignedLabels).toEqual(['9/12', '3/4', '6/8', '12/16', '9/12']);
  });
});

describe('Per-Item Transfer Bank, Number-Line Ledger, Boundary Regression & Legacy Saves', () => {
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

  it('preserves baseline check: failing original 3 Trial 2 items keeps revisited 6/15 as practice while unseen 4th item awards +1 star & +40 shards once', () => {
    let state = applyHintOpened(DEFAULT_STATE, 'g3f-ch-3');
    state = applyChallengeTransaction(state, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '12 / 16',
    }).nextState;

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
      state = applyAdvanceTransferVariant(miss.nextState, 'g3f-ch-3');
    }

    expect(state.challengeRecords['g3f-ch-3'].activeTransferItemId).toBe(
      'g3f-ch-3-tx4'
    );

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
    expect(retry6Over15.outcome.kind).toBe('assisted-practice');
    expect(retry6Over15.outcome.starsDelta).toBe(0);
    expect(retry6Over15.outcome.shardsDelta).toBe(0);

    const unseenFourth = applyChallengeTransaction(retry6Over15.nextState, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '15 / 24',
      isFreshTransfer: true,
      transferItemId: 'g3f-ch-3-tx4',
    });
    expect(unseenFourth.outcome.kind).toBe('first-award');
    expect(unseenFourth.outcome.starsDelta).toBe(1);
    expect(unseenFourth.outcome.shardsDelta).toBe(
      FULL_ASSESSMENT_SHARDS - ASSISTED_PRACTICE_SHARDS
    );
  });

  it('awards independent evidence on first unaided number-line solve, adds 0 duplicates on reload/reopen/alternate, and downgrades line-hinted items to practice while keeping unused items eligible', () => {
    // Path A: Unaided first submission on g3f-ch-3-nl1 (9/12) -> independent-transfer (+1 star, +40 remaining shards)
    let stateA = applyHintOpened(DEFAULT_STATE, 'g3f-ch-3');
    stateA = applyChallengeTransaction(stateA, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '12 / 16',
    }).nextState;

    const lineFirst = applyChallengeTransaction(stateA, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '9/12',
      isFreshTransfer: true,
      transferItemId: 'g3f-ch-3-nl1',
    });
    expect(lineFirst.outcome.kind).toBe('first-award');
    expect(lineFirst.outcome.evidence).toBe('independent-transfer');
    expect(lineFirst.outcome.starsDelta).toBe(1);
    expect(lineFirst.outcome.shardsDelta).toBe(40);
    expect(lineFirst.nextState.insightShards).toBe(180);

    // Reload + reopen same line item + solve alternate slider item -> 0 duplicate stars/shards
    const reloadedA = migrateSaveState(
      JSON.parse(JSON.stringify(lineFirst.nextState))
    );
    const reopenLine = applyChallengeTransaction(reloadedA, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '9/12',
      isFreshTransfer: true,
      transferItemId: 'g3f-ch-3-nl1',
    });
    expect(reopenLine.outcome.kind).toBe('previously-awarded');
    expect(reopenLine.outcome.starsDelta).toBe(0);
    expect(reopenLine.outcome.shardsDelta).toBe(0);

    const alternateAfterAward = applyChallengeTransaction(
      reopenLine.nextState,
      {
        nodeId: fractionNode.id,
        nodeChallengeIds: fractionIds,
        challengeId: 'g3f-ch-3',
        correct: true,
        submittedAnswer: '6 / 15',
        isFreshTransfer: true,
        transferItemId: 'g3f-ch-3-tx1',
      }
    );
    expect(alternateAfterAward.outcome.kind).toBe('previously-awarded');
    expect(alternateAfterAward.outcome.starsDelta).toBe(0);
    expect(alternateAfterAward.outcome.shardsDelta).toBe(0);
    expect(alternateAfterAward.nextState.insightShards).toBe(180);

    // Path B: Learner opens the line item's own hint -> line item becomes practice-only, unused item still awards star!
    let stateB = applyHintOpened(DEFAULT_STATE, 'g3f-ch-3');
    stateB = applyTransferItemHintOpened(stateB, 'g3f-ch-3', 'g3f-ch-3-nl1');
    expect(
      isTransferItemUnseen(stateB.challengeRecords['g3f-ch-3'], 'g3f-ch-3-nl1')
    ).toBe(false);
    expect(
      isTransferItemUnseen(stateB.challengeRecords['g3f-ch-3'], 'g3f-ch-3-tx1')
    ).toBe(true);

    const hintedLineSolve = applyChallengeTransaction(stateB, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '9/12',
      isFreshTransfer: true,
      transferItemId: 'g3f-ch-3-nl1',
    });
    expect(hintedLineSolve.outcome.kind).toBe('assisted-practice');
    expect(hintedLineSolve.outcome.starsDelta).toBe(0);
    expect(hintedLineSolve.outcome.shardsDelta).toBe(ASSISTED_PRACTICE_SHARDS);

    // Genuinely unused item (g3f-ch-3-tx1) remains eligible and awards the independent star + remaining 40 shards!
    const unusedSolve = applyChallengeTransaction(hintedLineSolve.nextState, {
      nodeId: fractionNode.id,
      nodeChallengeIds: fractionIds,
      challengeId: 'g3f-ch-3',
      correct: true,
      submittedAnswer: '6 / 15',
      isFreshTransfer: true,
      transferItemId: 'g3f-ch-3-tx1',
    });
    expect(unusedSolve.outcome.kind).toBe('first-award');
    expect(unusedSolve.outcome.starsDelta).toBe(1);
    expect(unusedSolve.outcome.shardsDelta).toBe(40);
  });

  it('reaches honest bankExhausted state when all 5 items in Trial 1 (g3f-ch-1) are used, and preserves legacy v2/v3 saves', () => {
    let state = applyHintOpened(DEFAULT_STATE, 'g3f-ch-1');
    const poolIds = [
      'g3f-ch-1-tx1',
      'g3f-ch-1-tx2',
      'g3f-ch-1-tx3',
      'g3f-ch-1-tx4',
      'g3f-ch-1-nl1',
    ];

    for (let i = 0; i < poolIds.length; i++) {
      const res = applyChallengeTransaction(state, {
        nodeId: fractionNode.id,
        nodeChallengeIds: fractionIds,
        challengeId: 'g3f-ch-1',
        correct: false,
        submittedAnswer: '1/9',
        isFreshTransfer: true,
        transferItemId: poolIds[i],
      });
      expect(res.outcome.bankExhausted).toBe(i === poolIds.length - 1);
      state = applyAdvanceTransferVariant(res.nextState, 'g3f-ch-1');
    }

    expect(
      getNextUnseenTransferItemId('g3f-ch-1', state.challengeRecords['g3f-ch-1'])
    ).toBeNull();

    // Legacy wrapped v3 save keeps original 3 items in practice while leaving tx4 and nl1 unseen eligible
    const migratedV3 = migrateSaveState({
      schemaVersion: 3,
      completedChallenges: ['g10s-ch-1'],
      challengeRecords: {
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
      insightShards: 200,
    });
    const ch3Rec = migratedV3.challengeRecords['g3f-ch-3'];
    expect(isTransferItemUnseen(ch3Rec, 'g3f-ch-3-tx1')).toBe(false);
    expect(isTransferItemUnseen(ch3Rec, 'g3f-ch-3-tx4')).toBe(true);
    expect(isTransferItemUnseen(ch3Rec, 'g3f-ch-3-nl1')).toBe(true);
  });
});

describe('Calculus Midpoint Riemann Sum & PK Production Provenance Marker', () => {
  it('evaluates 3x² on [0,2] with exact value 8, N=40 -> 7.9988, and synchronized range [2, 60]', () => {
    expect(RIEMANN_MIN_RECTANGLES).toBe(2);
    expect(RIEMANN_MAX_RECTANGLES).toBe(60);

    const r40 = computeMidpointRiemann3x2On0To2(40);
    expect(r40.exactValue).toBe(8);
    expect(r40.approximationFormatted).toBe('7.9988');
  });

  it('generates /.well-known/pk-release.json exclusively for Vercel production builds', () => {
    expect(buildPkReleaseMarker({})).toBeNull();
    expect(
      buildPkReleaseMarker({
        VERCEL_ENV: 'preview',
        VERCEL_GIT_COMMIT_SHA: 'abc',
        VERCEL_DEPLOYMENT_ID: 'dpl_123',
        VERCEL_URL: 'preview.vercel.app',
      })
    ).toBeNull();

    const prodMarker = buildPkReleaseMarker({
      VERCEL_ENV: 'production',
      VERCEL_GIT_COMMIT_SHA: '057c5bb7983a33aa3a6353373044d8f08e6093b8',
      VERCEL_DEPLOYMENT_ID: 'dpl_CwTgasjaJP4nWqyK8JNaPFhqfaBu',
      VERCEL_URL: 'k12math-4carbonhigh-xyz.vercel.app',
    });
    expect(prodMarker).toEqual({
      schemaVersion: 1,
      repositoryUrl: 'https://github.com/mkey1588-glitch/k12math_4carbonHigh',
      productionUrl: 'https://k12math-4carbonhigh.vercel.app/',
      sourceCommit: '057c5bb7983a33aa3a6353373044d8f08e6093b8',
      deploymentId: 'dpl_CwTgasjaJP4nWqyK8JNaPFhqfaBu',
      deploymentUrl: 'https://k12math-4carbonhigh-xyz.vercel.app',
    });
  });
});
