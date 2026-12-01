import { validateCurriculumGraph } from '../src/data/validateCurriculum';
import {
  CONCEPT_MAP,
  getStrictPrerequisites,
} from '../src/data/dependencyGraph';
import {
  computeMidpointRiemann3x2On0To2,
  RIEMANN_MAX_RECTANGLES,
} from '../src/components/Interactive2DAnimationStudio';

const result = validateCurriculumGraph();

if (!result.valid) {
  console.error('❌ PRISMIA Curriculum Validation FAILED:');
  for (const err of result.errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

// Explicit check on Grade 12 Integral Capstone prerequisites & numerical invariants
const integralPrereqs = getStrictPrerequisites('g12-integrals-ftc').map((e) => e.from);
const expectedIntegralPrereqs = ['g10-circles-proofs-3d', 'g12-limits-derivatives'];
for (const reqId of expectedIntegralPrereqs) {
  if (!integralPrereqs.includes(reqId)) {
    console.error(
      `❌ Integral capstone "g12-integrals-ftc" missing declared prerequisite "${reqId}".`
    );
    process.exit(1);
  }
}

const fractionNode = CONCEPT_MAP.get('g3-unit-fractions');
const fractionSliderTrials =
  fractionNode?.challenges.filter((c) => c.mode === 'slider-target') ?? [];
if (fractionSliderTrials.length < 2) {
  console.error(
    `❌ Expected at least 2 fraction calibration slider trials on "g3-unit-fractions", found ${fractionSliderTrials.length}.`
  );
  process.exit(1);
}
for (const trial of fractionSliderTrials) {
  if (!trial.freshTransferVariants || trial.freshTransferVariants.length < 4) {
    console.error(
      `❌ Fraction calibration "${trial.id}" must provide at least 4 distinct transfer calibrations (3 original + >= 1 unseen replacement); found ${trial.freshTransferVariants?.length ?? 0}.`
    );
    process.exit(1);
  }
}

const riemann40 = computeMidpointRiemann3x2On0To2(40);
if (riemann40.approximationFormatted !== '7.9988' || riemann40.exactValue !== 8) {
  console.error(
    `❌ Unexpected Midpoint Riemann Sum at N=40: got ${riemann40.approximationFormatted}, expected 7.9988.`
  );
  process.exit(1);
}

console.log('✅ PRISMIA Curriculum & Pedagogical Invariants Check PASSED');
console.log(`   • Concepts validated:            ${result.stats.conceptCount}`);
console.log(`   • Intentional roots:             ${result.stats.rootCount} (k-counting-subitizing)`);
console.log(`   • Total dependency edges:        ${result.stats.edgeCount}`);
console.log(`   • Strict prerequisite edges:     ${result.stats.strictPrerequisiteEdgeCount}`);
console.log(`   • Capstones verified gated:      ${result.stats.capstoneIds.join(', ')}`);
console.log(`   • Integral capstone prereqs:     ${integralPrereqs.join(', ')}`);
console.log(`   • Campaign reachable concepts:   ${result.stats.reachableInCampaignCount}/${result.stats.conceptCount}`);
console.log(`   • Assessed challenges verified:  ${result.stats.challengeCount}`);
console.log(
  `   • Riemann 3x² on [0,2] check:    N=40 -> ${riemann40.approximationFormatted}, exact=${riemann40.exactValue}, maxN=${RIEMANN_MAX_RECTANGLES}`
);
