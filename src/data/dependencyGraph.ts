import {
  BridgeQuest,
  ConceptNode,
  DependencyEdge,
  InteractiveChallengeQuestion,
} from '../types/curriculum';
import { ELEMENTARY_CONCEPTS } from './conceptsElementary';
import { MIDDLE_CONCEPTS } from './conceptsMiddle';
import { HIGH_CONCEPTS_PART1 } from './conceptsHighPart1';
import { HIGH_CONCEPTS_PART2 } from './conceptsHighPart2';

export const ALL_CONCEPTS: ConceptNode[] = [
  ...ELEMENTARY_CONCEPTS,
  ...MIDDLE_CONCEPTS,
  ...HIGH_CONCEPTS_PART1,
  ...HIGH_CONCEPTS_PART2,
];

export const CONCEPT_MAP: Map<string, ConceptNode> = new Map(
  ALL_CONCEPTS.map((c) => [c.id, c])
);

export const CHALLENGE_MAP: ReadonlyMap<string, InteractiveChallengeQuestion> =
  new Map(
    ALL_CONCEPTS.flatMap((c) =>
      c.challenges.map((ch) => [ch.id, ch] as const)
    )
  );

/**
 * Stable IDs of the original 3 transfer variants present in schemaVersion 3 (`0112b33`),
 * whose per-item attempt histories could not be reconstructed from cursor-only v3 saves.
 */
export const ORIGINAL_V3_TRANSFER_IDS_BY_CHALLENGE: Readonly<
  Record<string, readonly string[]>
> = {
  'g3f-ch-1': ['g3f-ch-1-tx1', 'g3f-ch-1-tx2', 'g3f-ch-1-tx3'],
  'g3f-ch-3': ['g3f-ch-3-tx1', 'g3f-ch-3-tx2', 'g3f-ch-3-tx3'],
};

/**
 * Only explicit Kindergarten entry points start unlocked without prerequisites in Campaign mode.
 * Every Grade 1–12 node—including all capstones—must declare at least one strict `prerequisite` edge.
 */
export const ROOT_CONCEPT_IDS: ReadonlySet<string> = new Set([
  'k-counting-subitizing',
]);

export const VALID_CHALLENGE_IDS: ReadonlySet<string> = new Set(
  ALL_CONCEPTS.flatMap((c) => c.challenges.map((ch) => ch.id))
);

export const DEPENDENCY_EDGES: DependencyEdge[] = [
  // K-2 Foundations
  {
    from: 'k-counting-subitizing',
    to: 'g1-addition-place-value',
    type: 'prerequisite',
    sharedInvariant: 'Conservation of Quantity & 10-Bonds',
    bridgeInsight: 'Subitizing 10-frames in Kindergarten directly powers bundling 10 ones into 1 Ten-Rod and Make-a-Ten addition in Grade 1.',
  },
  {
    from: 'k-counting-subitizing',
    to: 'g2-arrays-measurement',
    type: 'prerequisite',
    sharedInvariant: 'Equal Unit Iteration',
    bridgeInsight: 'One-to-one counting evolves into iterating identical gap-free ruler intervals and organizing items into equal rows.',
  },
  {
    from: 'g1-addition-place-value',
    to: 'g3-multiplication-area',
    type: 'generalization',
    sharedInvariant: 'Base-10 Decomposition',
    bridgeInsight: 'Splitting 14 into 10 + 4 from Place Value turns 14 × 6 into two easy Grade 3 partial-product rectangles: (10×6) + (4×6).',
  },
  {
    from: 'g2-arrays-measurement',
    to: 'g3-multiplication-area',
    type: 'prerequisite',
    sharedInvariant: 'Row × Column Grid Conservation',
    bridgeInsight: 'Pushing discrete Grade 2 tile rows together with zero gaps creates continuous 2D Rectangular Area (Length × Width).',
  },
  {
    from: 'g2-arrays-measurement',
    to: 'g3-unit-fractions',
    type: 'prerequisite',
    sharedInvariant: 'Equal Partitioning of a Unit Interval',
    bridgeInsight: 'Just as rulers iterate 1-unit hops forward, fractions subdivide a single [0, 1] ruler unit into b equal unit-fraction hops (1/b).',
  },
  {
    from: 'g2-arrays-measurement',
    to: 'g4-angles-symmetry',
    type: 'prerequisite',
    sharedInvariant: 'Unit Iteration Around a Circle',
    bridgeInsight: 'Angle measurement wraps ruler unit-iteration around a vertex corner into 360 equal 1° turn units.',
  },
  // 3-5 Connections
  {
    from: 'g1-addition-place-value',
    to: 'g5-decimals-volume',
    type: 'generalization',
    sharedInvariant: '10× Positional Scaling Symmetry',
    bridgeInsight: 'Zooming inward inside 1 unit cube by ÷10 creates tenths (0.1), hundredths (0.01), and thousandths—mirroring tens and hundreds!',
  },
  {
    from: 'g3-multiplication-area',
    to: 'g5-decimals-volume',
    type: 'prerequisite',
    sharedInvariant: 'Dimensional Extrusion (2D → 3D)',
    bridgeInsight: 'Stacking h layers of a 2D Grade 3 Base Area (ℓ × w) extrudes flat area into 3D Volume V = (ℓ × w) × h.',
  },
  {
    from: 'g3-unit-fractions',
    to: 'g5-decimals-volume',
    type: 'prerequisite',
    sharedInvariant: 'Rational Powers-of-10 Equivalence',
    bridgeInsight: 'Decimals ARE special fractions whose denominators are powers of 10: 0.3 = 3/10 = 30/100 = 0.30.',
  },
  {
    from: 'g2-arrays-measurement',
    to: 'g5-coordinate-patterns',
    type: 'prerequisite',
    sharedInvariant: 'Orthogonal Number Lines',
    bridgeInsight: 'Crossing two perpendicular Grade 2 ruler number lines at (0, 0) gives every point in 2D space an ordered (x, y) address.',
  },
  // 5 -> 6-8 Bridges
  {
    from: 'g3-unit-fractions',
    to: 'g6-ratios-rates',
    type: 'prerequisite',
    sharedInvariant: 'Multiplicative Scale Invariance',
    bridgeInsight: 'Equivalent fractions (2/3 = 8/12) expand into Part:Part ratios, Unit Rates, and Proportional Percentages.',
  },
  {
    from: 'g5-coordinate-patterns',
    to: 'g6-ratios-rates',
    type: 'geometric-algebraic-bridge',
    sharedInvariant: 'Constant Step Ratio Through Origin',
    bridgeInsight: 'Plotting proportional ratio tables on a Grade 5 coordinate grid always draws a straight ray starting at (0, 0).',
  },
  {
    from: 'g1-addition-place-value',
    to: 'g6-integers-numberline',
    type: 'prerequisite',
    sharedInvariant: 'Additive Inverse & Zero-Pairs',
    bridgeInsight: 'Reflecting the whole-number line across 0 creates negative opposites (-a) where a + (-a) = 0, unifying subtraction into addition!',
  },
  {
    from: 'g6-integers-numberline',
    to: 'g7-linear-equations',
    type: 'prerequisite',
    sharedInvariant: 'Symmetric Inverse Cancellation',
    bridgeInsight: 'Signed numbers and zero-pairs allow us to undo any term on both pans of an algebraic balance equation without getting stuck below zero.',
  },
  {
    from: 'g3-multiplication-area',
    to: 'g7-linear-equations',
    type: 'generalization',
    sharedInvariant: 'Distributive Law a(b + c) = ab + ac',
    bridgeInsight: 'Grade 3’s split-rectangle Distributive Property becomes expanding 3(x + 4) = 3x + 12 and combining like terms 3x + 5x = 8x!',
  },
  {
    from: 'g3-multiplication-area',
    to: 'g7-circles-pi-prob',
    type: 'geometric-algebraic-bridge',
    sharedInvariant: 'Area Rearrangement Conservation',
    bridgeInsight: 'Slicing a circle into thin wedges and zipping them together forms a Grade 3 rectangle of base (πr) and height r → Area = πr²!',
  },
  {
    from: 'g6-ratios-rates',
    to: 'g7-circles-pi-prob',
    type: 'prerequisite',
    sharedInvariant: 'Universal Constant of Proportionality (π)',
    bridgeInsight: 'π = C / d is the universal constant ratio of Circumference to Diameter across every circle in the cosmos, and probabilities are part-to-whole ratios.',
  },
  {
    from: 'g5-coordinate-patterns',
    to: 'g8-linear-functions',
    type: 'prerequisite',
    sharedInvariant: 'Coordinate Locus of a Rule',
    bridgeInsight: 'Coordinate pattern staircases become continuous linear functions y = mx + b across all four quadrants.',
  },
  {
    from: 'g6-ratios-rates',
    to: 'g8-linear-functions',
    type: 'generalization',
    sharedInvariant: 'Constant Rate of Change m = Δy/Δx',
    bridgeInsight: 'Grade 6 Unit Rate k (y = kx) shifts vertically by starting intercept b to become Slope-Intercept form y = mx + b.',
  },
  {
    from: 'g7-linear-equations',
    to: 'g8-linear-functions',
    type: 'prerequisite',
    sharedInvariant: 'Algebraic Solution = Geometric Intersection',
    bridgeInsight: 'Solving 2x + 6 = 5x on a Grade 7 balance scale pinpoints the exact (x, y) coordinate where two Grade 8 lines cross!',
  },
  {
    from: 'g4-angles-symmetry',
    to: 'g8-pythagoras-transforms',
    type: 'prerequisite',
    sharedInvariant: 'Rigid Isometries & 90° Right Angles',
    bridgeInsight: 'Grade 4 mirror reflections and rotations become rigid transformations proving congruence and rearranging triangles to prove a² + b² = c².',
  },
  {
    from: 'g3-multiplication-area',
    to: 'g8-pythagoras-transforms',
    type: 'geometric-algebraic-bridge',
    sharedInvariant: 'Squared Lengths as Literal 2D Squares',
    bridgeInsight: 'a², b², and c² in the Pythagorean Theorem are literal Grade 3 square areas glued to the three sides of a right triangle!',
  },
  // 8 -> 9-12 Bridges
  {
    from: 'g3-multiplication-area',
    to: 'g9-quadratics-parabolas',
    type: 'geometric-algebraic-bridge',
    sharedInvariant: '2×2 Binomial Area Model & Completing the Square',
    bridgeInsight: 'Multiplying (x + 3)(x + 5) and "Completing the Square" use the EXACT same split-rectangle picture as Grade 3’s 13 × 15!',
  },
  {
    from: 'g7-linear-equations',
    to: 'g9-quadratics-parabolas',
    type: 'prerequisite',
    sharedInvariant: 'Zero-Product & Balance Solving',
    bridgeInsight: 'Solving factored and vertex-form quadratic equations builds directly on symmetric algebraic equation balancing.',
  },
  {
    from: 'g8-linear-functions',
    to: 'g9-quadratics-parabolas',
    type: 'prerequisite',
    sharedInvariant: 'Linearly Changing Rate → Quadratic Curve',
    bridgeInsight: 'Multiplying two linear factors (x - r₁)(x - r₂) or accumulating linearly changing gravity speed upgrades straight lines to symmetric parabolas.',
  },
  {
    from: 'g6-ratios-rates',
    to: 'g9-exponentials-logs',
    type: 'prerequisite',
    sharedInvariant: 'Repeated Multiplicative Scaling (×b^x)',
    bridgeInsight: 'Applying a Grade 6 percent scale factor repeatedly step after step births Exponential Growth/Decay y = a · b^x and its inverse, Logarithms!',
  },
  {
    from: 'g8-linear-functions',
    to: 'g9-exponentials-logs',
    type: 'prerequisite',
    sharedInvariant: 'Additive vs. Multiplicative Rate Contrast',
    bridgeInsight: 'Comparing constant additive slope (y = mx + b) against constant multiplicative ratio (y = a·b^x) anchors exponential modeling.',
  },
  {
    from: 'g6-ratios-rates',
    to: 'g10-similarity-trig-right',
    type: 'prerequisite',
    sharedInvariant: 'Scale-Invariant Triangle Side Ratios',
    bridgeInsight: 'Similar triangles preserve side ratios under zooming—and sin, cos, tan are simply the permanent dictionary of those Grade 6 ratios!',
  },
  {
    from: 'g8-pythagoras-transforms',
    to: 'g10-similarity-trig-right',
    type: 'prerequisite',
    sharedInvariant: 'Right-Triangle Metric & Special Ratios',
    bridgeInsight: 'Pythagoras unlocks 45°-45°-90° (1:1:√2) and 30°-60°-90° (1:√3:2) triangles and guarantees sin²θ + cos²θ = 1.',
  },
  {
    from: 'g5-decimals-volume',
    to: 'g10-circles-proofs-3d',
    type: 'prerequisite',
    sharedInvariant: 'Cross-Sectional Layer Stacking (V = B·h)',
    bridgeInsight: 'Grade 5’s stacked cargo layers combine with Grade 7’s πr² to give Cylinder Volume πr²h, Cavalieri shearing, and 1/3 Cone Volume!',
  },
  {
    from: 'g7-circles-pi-prob',
    to: 'g10-circles-proofs-3d',
    type: 'prerequisite',
    sharedInvariant: 'Circular Cross-Sections in 3D',
    bridgeInsight: 'Every horizontal slice of a cylinder, cone, or sphere is a Grade 7 circle of area πr(z)².',
  },
  {
    from: 'g9-quadratics-parabolas',
    to: 'g10-circles-proofs-3d',
    type: 'geometric-algebraic-bridge',
    sharedInvariant: 'Conic Unification',
    bridgeInsight: 'Grade 9’s algebra parabola y = ax² emerges in 3D when a tilted plane slices a double cone parallel to its slant edge!',
  },
  // Upper High School Synthesis
  {
    from: 'g10-similarity-trig-right',
    to: 'g11-unit-circle-waves',
    type: 'prerequisite',
    sharedInvariant: 'Right-Triangle Trig Extended to All Real Angles',
    bridgeInsight: 'Embedding right triangles inside a radius-1 coordinate circle extends sin & cos from 0°–90° to periodic waves across (-∞, +∞)!',
  },
  {
    from: 'g7-circles-pi-prob',
    to: 'g11-unit-circle-waves',
    type: 'prerequisite',
    sharedInvariant: 'Circumference 2πr → 2π Radians',
    bridgeInsight: 'Because a radius-1 circle has circumference 2π, radian measure measures angles directly by rim arc length!',
  },
  {
    from: 'g6-integers-numberline',
    to: 'g11-polynomials-complex',
    type: 'prerequisite',
    sharedInvariant: 'Multiplicative Rotation (×(-1) = 180° → ×i = 90°)',
    bridgeInsight: 'Grade 6’s 180° flip when multiplying by (-1) splits into two 90° quarter-turns when multiplying by i (i² = -1)!',
  },
  {
    from: 'g1-addition-place-value',
    to: 'g11-polynomials-complex',
    type: 'generalization',
    sharedInvariant: 'Positional Powers 10^k → Polynomial Powers x^k',
    bridgeInsight: 'Polynomial arithmetic in R[x] (like 3x² + 4x + 7) is Grade 1 base-10 place value liberated from base 10 to any variable x!',
  },
  {
    from: 'g9-quadratics-parabolas',
    to: 'g11-polynomials-complex',
    type: 'prerequisite',
    sharedInvariant: 'Algebraic Closure (Fundamental Theorem of Algebra)',
    bridgeInsight: 'Parabolas with Δ = b² - 4ac < 0 that missed the real x-axis find their missing conjugate roots a ± bi in the Complex Plane!',
  },
  {
    from: 'g11-unit-circle-waves',
    to: 'g11-polynomials-complex',
    type: 'geometric-algebraic-bridge',
    sharedInvariant: 'Euler’s Bridge e^(iθ) = cos θ + i sin θ',
    bridgeInsight: 'Unit-circle waves and Grade 9 exponentials fuse inside the Complex Plane via Euler’s Formula e^(iθ) = cos θ + i sin θ!',
  },
  {
    from: 'g5-coordinate-patterns',
    to: 'g11-vectors-matrices',
    type: 'generalization',
    sharedInvariant: 'Basis Decomposition x·î + y·ĵ',
    bridgeInsight: 'Grade 5’s "walk x East, climb y North" becomes linear combinations of basis vectors î and ĵ warped by matrices!',
  },
  {
    from: 'g8-linear-functions',
    to: 'g11-vectors-matrices',
    type: 'prerequisite',
    sharedInvariant: 'Systems of Linear Equations as Matrix Ax = b',
    bridgeInsight: 'Every Grade 8 two-line intersection system packages into a single matrix equation Ax = b solvable whenever det(A) ≠ 0!',
  },
  {
    from: 'g10-similarity-trig-right',
    to: 'g11-vectors-matrices',
    type: 'prerequisite',
    sharedInvariant: 'Orthogonal Vector Projections & Dot Product',
    bridgeInsight: 'Decomposing vectors into (||v||cos θ, ||v||sin θ) and testing orthogonality u·v = ||u||||v||cos θ requires right-triangle trigonometry.',
  },
  {
    from: 'g10-circles-proofs-3d',
    to: 'g11-vectors-matrices',
    type: 'geometric-algebraic-bridge',
    sharedInvariant: 'Cavalieri Shear = Unit Determinant',
    bridgeInsight: 'Cavalieri’s coin-stack shear IS the shear matrix [[1, k], [0, 1]] whose determinant 1·1 - k·0 = 1 proves volume stays unchanged!',
  },
  {
    from: 'g7-circles-pi-prob',
    to: 'g12-probability-normal',
    type: 'prerequisite',
    sharedInvariant: 'Experimental Frequency → Continuous Gaussian Density',
    bridgeInsight: 'Grade 7 Plinko/coin experiments converge via the Central Limit Theorem to the smooth Normal Bell Curve (which mysteriously contains √(2π)!).',
  },
  {
    from: 'g9-exponentials-logs',
    to: 'g12-probability-normal',
    type: 'prerequisite',
    sharedInvariant: 'Gaussian Decay e^(-z²/2)',
    bridgeInsight: 'Composing Grade 9’s negative quadratic -z² inside Euler’s exponential e^x sculpts the iconic Bell Curve!',
  },
  {
    from: 'g8-linear-functions',
    to: 'g12-limits-derivatives',
    type: 'prerequisite',
    sharedInvariant: 'Secant Δy/Δx → Instantaneous Tangent dy/dx',
    bridgeInsight: 'Zooming in 1,000× on any smooth curve makes it locally straight—turning Grade 8 Slope Δy/Δx into the Calculus Derivative f′(x)!',
  },
  {
    from: 'g9-quadratics-parabolas',
    to: 'g12-limits-derivatives',
    type: 'prerequisite',
    sharedInvariant: 'Peak Optimization via Horizontal Tangent f′(x) = 0',
    bridgeInsight: 'Grade 9’s parabola vertex h = -b/(2a) comes straight from setting the derivative of ax² + bx + c equal to zero: 2ax + b = 0!',
  },
  // Grade 12 Integral Capstone:
  // - Descriptive bridge from Grade 3 Area Models (generalization)
  // - Strict curriculum prerequisites: Grade 10 3D Solids/Cavalieri AND Grade 12 Differential Calculus
  {
    from: 'g3-multiplication-area',
    to: 'g12-integrals-ftc',
    type: 'generalization',
    sharedInvariant: 'Infinite Sum of Thin Grade 3 Rectangles ∑ f(x)·Δx',
    bridgeInsight: 'Riemann Integrals tile curved regions with thin Grade 3 rectangles (Height f(x) × Width dx) and take the limit as slices become infinitely thin!',
  },
  {
    from: 'g10-circles-proofs-3d',
    to: 'g12-integrals-ftc',
    type: 'prerequisite',
    sharedInvariant: '3D Cavalieri Slicing → Solids of Revolution ∫ πf(x)² dx',
    bridgeInsight: 'Integrating circular disks π[f(x)]² dx requires Grade 10 cross-sectional Cavalieri slicing to prove Cone (⅓πr²h), Sphere (⁴⁄₃πr³), and general spun volumes!',
  },
  {
    from: 'g12-limits-derivatives',
    to: 'g12-integrals-ftc',
    type: 'prerequisite',
    sharedInvariant: 'Fundamental Theorem of Calculus (Rate ↔ Accumulation)',
    bridgeInsight: 'Evaluating ∫_a^b f(x) dx = F(b) − F(a) requires limits and antiderivatives from Differential Calculus—uniting instantaneous rate and accumulated area!',
  },
];

export const BRIDGE_QUESTS: BridgeQuest[] = [
  {
    id: 'bq-area-thread',
    title: 'The Golden Thread of Area (Grades 3 → 9 → 12)',
    subtitle: 'From Solar Sails to Algebra Boxes to Riemann Integrals',
    connectedNodeIds: ['g3-multiplication-area', 'g9-quadratics-parabolas', 'g12-integrals-ftc'],
    synthesisTheme: 'Area Decomposition Across Three Realms',
    storyBrief: 'In Grade 3, you split 13 × 12 into four sub-rectangles (10+3)(10+2) = 100 + 20 + 30 + 6 = 156. In Grade 9, that EXACT 2×2 area box became (x+3)(x+2) = x² + 5x + 6! Now in Grade 12, you integrate ∫₀¹ (x+3)(x+2) dx to find the curved area under that quadratic!',
    equationLatex: '\\int_0^1 (x+3)(x+2)\\,dx = \\int_0^1 (x^2 + 5x + 6)\\,dx',
    question: 'Compute the exact area ∫₀¹ (x² + 5x + 6) dx using antiderivatives [x³/3 + 5x²/2 + 6x]₀¹!',
    options: [
      {
        label: '53/6 (which is 8 and 5/6 square units)',
        isCorrect: true,
        explanation: '1/3 + 5/2 + 6 = 2/6 + 15/6 + 36/6 = 53/6! Notice Grade 3 Area Expansion, Grade 3 Common-Denominator Sixths, Grade 9 Quadratics, and Grade 12 FTC all teamed up in one problem!',
      },
      {
        label: '12 square units (plugging x = 1 into x² + 5x + 6 without integrating)',
        isCorrect: false,
        explanation: '12 is the height f(1) at the right edge! Because the curve rises from f(0)=6 to f(1)=12, its area lies strictly between 6 and 12 (at 53/6 ≈ 8.83).',
      },
      {
        label: '7 square units (2(1) + 5 at x = 1)',
        isCorrect: false,
        explanation: '2x + 5 is the derivative f′(x) (slope!), whereas area uses the antiderivative x³/3 + 5x²/2 + 6x!',
      },
    ],
    rewardShards: 150,
  },
  {
    id: 'bq-pythagoras-cosmos',
    title: 'The Pythagorean Crown (Grades 8 → 10 → 11)',
    subtitle: 'Bridge Cables, Unit Circle Waves & Vector Norms',
    connectedNodeIds: ['g8-pythagoras-transforms', 'g10-similarity-trig-right', 'g11-unit-circle-waves', 'g11-vectors-matrices'],
    synthesisTheme: 'Orthogonal Distance Across Geometry, Waves & Linear Algebra',
    storyBrief: 'Grade 8 proved a² + b² = c². Dividing by c² in Grade 10/11 gave cos²θ + sin²θ = 1 on the Unit Circle. Now apply Grade 11’s 2×2 Rotation Matrix R(θ) = [[cos θ, -sin θ], [sin θ, cos θ]] to ANY shape!',
    equationLatex: '\\det\\begin{bmatrix} \\cos\\theta & -\\sin\\theta \\\\ \\sin\\theta & \\cos\\theta \\end{bmatrix} = \\cos^2\\theta - (-\\sin^2\\theta)',
    question: 'What is the Determinant of R(θ) for EVERY angle θ in the universe, and what does it mean physically?',
    options: [
      {
        label: 'det = cos²θ + sin²θ = +1 — proving pure rotations NEVER stretch or shrink area at any angle!',
        isCorrect: true,
        explanation: 'Grade 6’s (-)(-) = (+), Grade 8’s Pythagoras, Grade 11’s Unit Circle, and Grade 11’s Matrix Determinant unite to prove rigid rotations preserve 100% of area!',
      },
      {
        label: 'det = cos²θ - sin²θ = cos(2θ), so area oscillates as you spin.',
        isCorrect: false,
        explanation: 'Check the sign in ad - bc: cos(θ)cos(θ) MINUS (-sin θ)(sin θ) = cos²θ + sin²θ = +1!',
      },
      {
        label: 'det = 0, squashing the shape onto the Unit Circle.',
        isCorrect: false,
        explanation: 'det = +1 means full-rank, reversible rigid rotation with zero area distortion!',
      },
    ],
    rewardShards: 150,
  },
  {
    id: 'bq-rotations-euler',
    title: 'The Secret of Turns (Grades 4 → 6 → 11)',
    subtitle: 'Protractors, Negative Sign Flips & Quantum Complex Phase',
    connectedNodeIds: ['g4-angles-symmetry', 'g6-integers-numberline', 'g11-unit-circle-waves', 'g11-polynomials-complex'],
    synthesisTheme: 'Rotational Unification of Arithmetic & Trigonometry',
    storyBrief: 'In Grade 4, a half-turn was 180°. In Grade 6, multiplying by (-1) flipped the number line 180°. In Grade 11, radians measured a half-turn as π, and multiplying by i turned 90°!',
    equationLatex: 'e^{i\\pi} + 1 = (\\cos\\pi + i\\sin\\pi) + 1',
    question: 'Evaluate Euler’s famous bridge equation e^(iπ) + 1 and interpret why it equals what it does!',
    options: [
      {
        label: '0 — because e^(iπ) rotates +1 halfway around the Unit Circle (π rad = 180°) to -1, and -1 + 1 = 0!',
        isCorrect: true,
        explanation: 'Spectacular! Grade 6’s Zero-Pair (-1 + 1 = 0) and Grade 11’s Complex Exponential Rotation e^(iπ) = -1 fuse into Euler’s Identity!',
      },
      {
        label: '2 — because cos(π) = +1 and +1 + 1 = 2.',
        isCorrect: false,
        explanation: 'cos(0) = +1, whereas halfway around the circle at π radians (180°), cos(π) = -1!',
      },
      {
        label: '1 + i — because sin(π) = 1.',
        isCorrect: false,
        explanation: 'sin(π/2) = 1 at 90°; at 180° (π radians) the point sits flat on the real axis at (-1, 0), so sin(π) = 0!',
      },
    ],
    rewardShards: 150,
  },
  {
    id: 'bq-cavalieri-revolution',
    title: 'Archimedes Meets Calculus (Grades 5 → 7 → 10 → 12)',
    subtitle: 'From Unit Cubes to Circle Slices to Solids of Revolution',
    connectedNodeIds: ['g5-decimals-volume', 'g7-circles-pi-prob', 'g10-circles-proofs-3d', 'g12-integrals-ftc'],
    synthesisTheme: 'Cross-Sectional Volume Across 2,200 Years',
    storyBrief: 'Archimedes discovered that a Cone, Sphere, and Cylinder of radius r and height 2r stand in volume ratio 1 : 2 : 3. In Grade 12, spinning y = √(r² - x²) from -r to +r integrates π(r² - x²) dx to prove Sphere Volume!',
    equationLatex: 'V_{\\text{sphere}} = \\pi \\int_{-r}^{r} (r^2 - x^2)\\,dx',
    question: 'Evaluate π ∫_{-r}^{r} (r² - x²) dx for radius r = 3 meters!',
    options: [
      {
        label: '36π m³ — matching Archimedes’ ⁴⁄₃π(3³) = ⁴⁄₃π(27) = 36π m³!',
        isCorrect: true,
        explanation: 'π [r²x - x³/3]_{-3}^{3} = π [(27 - 9) - (-27 + 9)] = 36π m³! Ancient geometry and modern Integral Calculus shake hands across 22 centuries!',
      },
      {
        label: '54π m³ — the volume of the bounding height-6 cylinder π(3²)(6).',
        isCorrect: false,
        explanation: '54π m³ IS the circumscribing cylinder—and Archimedes proved the sphere fills 2/3 of that cylinder: (2/3)(54π) = 36π m³!',
      },
      {
        label: '12π m³ — forgetting to cube r = 3.',
        isCorrect: false,
        explanation: '4πr² = 36π happens to match numerically at r = 3 for surface area, while 12π only squared r instead of cubing 3³ = 27 in (4/3)πr³!',
      },
    ],
    rewardShards: 200,
  },
];

export const VALID_BRIDGE_QUEST_IDS: ReadonlySet<string> = new Set(
  BRIDGE_QUESTS.map((q) => q.id)
);

/** All incoming edges (both strict prerequisites and conceptual bridges). */
export function getDirectPrerequisites(nodeId: string): DependencyEdge[] {
  return DEPENDENCY_EDGES.filter((e) => e.to === nodeId);
}

/** Only strict curriculum prerequisites required to unlock `nodeId` in Campaign mode. */
export function getStrictPrerequisites(nodeId: string): DependencyEdge[] {
  return DEPENDENCY_EDGES.filter((e) => e.to === nodeId && e.type === 'prerequisite');
}

/** Returns the declared strict prerequisite ConceptNodes that have not yet been assessed. */
export function getUnmetPrerequisites(
  nodeId: string,
  assessedNodeIds: ReadonlySet<string>
): ConceptNode[] {
  if (ROOT_CONCEPT_IDS.has(nodeId)) return [];
  const strictEdges = getStrictPrerequisites(nodeId);
  const unmet: ConceptNode[] = [];
  for (const edge of strictEdges) {
    if (!assessedNodeIds.has(edge.from)) {
      const prereqNode = CONCEPT_MAP.get(edge.from);
      if (prereqNode) unmet.push(prereqNode);
    }
  }
  return unmet;
}

export function getDirectUnlocks(nodeId: string): DependencyEdge[] {
  return DEPENDENCY_EDGES.filter((e) => e.from === nodeId);
}

export function getFullAncestry(nodeId: string): Set<string> {
  const visited = new Set<string>();
  const queue = [nodeId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const edge of DEPENDENCY_EDGES) {
      if (edge.to === curr && !visited.has(edge.from)) {
        visited.add(edge.from);
        queue.push(edge.from);
      }
    }
  }
  return visited;
}

export function getFullDescendants(nodeId: string): Set<string> {
  const visited = new Set<string>();
  const queue = [nodeId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const edge of DEPENDENCY_EDGES) {
      if (edge.from === curr && !visited.has(edge.to)) {
        visited.add(edge.to);
        queue.push(edge.to);
      }
    }
  }
  return visited;
}

/**
 * Single strict prerequisite predicate shared across 3D Atlas, Topic Directory,
 * Dependency Matrix, Bridge Quests, and direct Chamber topic jumps.
 * Never falls back to non-prerequisite bridge edges.
 */
export function isNodeUnlocked(
  nodeId: string,
  assessedNodeIds: ReadonlySet<string>,
  sandboxUnlockAll: boolean
): boolean {
  const node = CONCEPT_MAP.get(nodeId);
  if (!node) return false;
  if (sandboxUnlockAll) return true;
  if (ROOT_CONCEPT_IDS.has(nodeId)) return true;

  const strictPrereqs = getStrictPrerequisites(nodeId);
  if (strictPrereqs.length === 0) {
    return false;
  }
  return strictPrereqs.every((e) => assessedNodeIds.has(e.from));
}
