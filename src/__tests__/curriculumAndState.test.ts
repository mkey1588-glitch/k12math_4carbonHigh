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
  computeAssessedStars,
  migrateSaveState,
} from '../state/useGameState';
import {
  computeMidpointRiemann3x2On0To2,
  RIEMANN_MAX_RECTANGLES,
  RIEMANN_MIN_RECTANGLES,
} from '../components/Interactive2DAnimationStudio';

describe('PRISMIA Curriculum Graph Validator & Campaign Prerequisites', () => {
  it('validates the production K-12 curriculum graph with zero errors and full Campaign reachability', () => {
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

    // Fresh Campaign profile
    const emptyAssessed = new Set<string>();
    expect(isNodeUnlocked('k-counting-subitizing', emptyAssessed, false)).toBe(true);
    expect(isNodeUnlocked('g12-integrals-ftc', emptyAssessed, false)).toBe(false);
    expect(
      getUnmetPrerequisites('g12-integrals-ftc', emptyAssessed).map((n) => n.id)
    ).toEqual(['g10-circles-proofs-3d', 'g12-limits-derivatives']);

    // Completing only the Grade 3 generalization bridge leaves the capstone locked
    const bridgeOnly = new Set<string>(['g3-multiplication-area']);
    expect(isNodeUnlocked('g12-integrals-ftc', bridgeOnly, false)).toBe(false);

    // Completing only one of the two strict prerequisites leaves the capstone locked
    const partial = new Set<string>(['g10-circles-proofs-3d']);
    expect(isNodeUnlocked('g12-integrals-ftc', partial, false)).toBe(false);
    expect(
      getUnmetPrerequisites('g12-integrals-ftc', partial).map((n) => n.id)
    ).toEqual(['g12-limits-derivatives']);

    // Demonstrating EVERY declared prerequisite unlocks the capstone
    const allDeclared = new Set<string>([
      'g10-circles-proofs-3d',
      'g12-limits-derivatives',
    ]);
    expect(isNodeUnlocked('g12-integrals-ftc', allDeclared, false)).toBe(true);
    expect(getUnmetPrerequisites('g12-integrals-ftc', allDeclared)).toEqual([]);
  });
});

describe('Exploration Participation vs Assessed Mastery & Save Migration', () => {
  it('grants zero stars for lab exploration alone and computes stars strictly from assessed challenges', () => {
    const fractionChallenges =
      CONCEPT_MAP.get('g3-unit-fractions')!.challenges.map((c) => c.id);
    expect(fractionChallenges).toEqual(['g3f-ch-1', 'g3f-ch-3', 'g3f-ch-2']);

    expect(computeAssessedStars(fractionChallenges, [])).toBe(0);
    expect(computeAssessedStars(fractionChallenges, ['g3f-ch-1'])).toBe(1);
    expect(
      computeAssessedStars(fractionChallenges, ['g3f-ch-1', 'g3f-ch-3'])
    ).toBe(2);
    expect(
      computeAssessedStars(fractionChallenges, [
        'g3f-ch-1',
        'g3f-ch-3',
        'g3f-ch-2',
      ])
    ).toBe(3);
  });

  it('migrates legacy v1 saves while preserving participation, keeping genuine solved challenges, and dropping unverified mastery', () => {
    const legacyV1Save = {
      completedChallenges: ['g3f-ch-1', 'nonexistent-challenge-id', 'g3f-ch-1'],
      exploredLabs: [
        'k-counting-subitizing:2d',
        'g12-integrals-ftc:3d',
        'invalid-node:2d',
      ],
      completedBridgeQuests: ['bq-area-thread', 'fake-quest'],
      starsByNode: {
        'k-counting-subitizing': 3,
        'g12-integrals-ftc': 3,
      },
      insightShards: 265,
      streak: 2,
      bestStreak: 4,
      sandboxUnlockAll: false,
      cognitiveSetting: 'architect',
    };

    const migrated = migrateSaveState(legacyV1Save);
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.exploredLabs).toEqual([
      'k-counting-subitizing:2d',
      'g12-integrals-ftc:3d',
    ]);
    expect(migrated.completedChallenges).toEqual(['g3f-ch-1']);
    expect(migrated.completedBridgeQuests).toEqual(['bq-area-thread']);
    expect(migrated.insightShards).toBe(265);
    expect(migrated.sandboxUnlockAll).toBe(false);

    // Untouched-by-assessment nodes must yield 0 stars despite v1 lab exploration
    const kChallenges =
      CONCEPT_MAP.get('k-counting-subitizing')!.challenges.map((c) => c.id);
    const integralChallenges =
      CONCEPT_MAP.get('g12-integrals-ftc')!.challenges.map((c) => c.id);
    const fractionChallenges =
      CONCEPT_MAP.get('g3-unit-fractions')!.challenges.map((c) => c.id);

    expect(computeAssessedStars(kChallenges, migrated.completedChallenges)).toBe(0);
    expect(
      computeAssessedStars(integralChallenges, migrated.completedChallenges)
    ).toBe(0);
    expect(
      computeAssessedStars(fractionChallenges, migrated.completedChallenges)
    ).toBe(1);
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
