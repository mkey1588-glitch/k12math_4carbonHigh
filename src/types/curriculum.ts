export type RealmId = 'k-2' | '3-5' | '6-8' | '9-12';

export type CognitiveStageId =
  | 'explorer'   // Ages 5-8: Pre-operational to Early Concrete (Tactile, Story, Embodied)
  | 'builder'    // Ages 8-11: Concrete Operational (Visual Models, Conservation, Grouping)
  | 'architect'  // Ages 11-14: Transitional Formal (Proportional, Relational, Symbolic Balance)
  | 'theorist';  // Ages 14-18: Formal Operational (Abstract Systems, Invariants, Proofs, Limits)

export type MathStrandId =
  | 'number'     // Number Sense & Quantity
  | 'algebra'    // Operations, Patterns & Algebraic Structure
  | 'ratios'     // Fractions, Ratios & Proportional Reasoning
  | 'geometry'   // Geometry, Spatial & Trigonometry
  | 'data'       // Measurement, Probability & Statistics
  | 'calculus';  // Functions, Modeling, Vectors & Calculus

export type DependencyRelationType =
  | 'prerequisite'
  | 'generalization'
  | 'geometric-algebraic-bridge'
  | 'inverse-duality';

export interface DependencyEdge {
  from: string;
  to: string;
  type: DependencyRelationType;
  bridgeInsight: string;
  sharedInvariant: string;
}

export interface ExplanatoryLens {
  id: 'concrete' | 'visual' | 'symbolic' | 'realworld';
  title: string;
  subtitle: string;
  headline: string;
  explanation: string;
  formulaLatex?: string;
  mentalModelTip: string;
  /** Tailored phrasing per cognitive scaffolding stage */
  stageAdaptations: Record<CognitiveStageId, string>;
}

export interface RealWorldScenario {
  domain: string;
  roleTitle: string;
  hook: string;
  practicalExample: string;
  interactivePrompt: string;
  takeaway: string;
}

export type Lab3DArchetype =
  | 'base10-orchard'      // K-2: 3D Counting Clusters, Tens-Rods, Rectangular Arrays
  | 'fraction-volume'     // 3-5: 3D Harmonic Fraction Cylinder/Pie & 3D Unit-Cube Cargo Volume & Symmetry Polyhedra
  | 'coordinate-drone'    // 5-6: 3D Sky-Island Coordinate Grid & Bathysphere Signed-Depth Column
  | 'equilibrium-gears'   // 6-7: 3D Physics Torque Balance Scale & Coupled Gear Ratios
  | 'pythagoras-solids'   // 7-10: 3D Hinged Pythagorean Area Squares, Cone-in-Cylinder 3:1 & Double-Cone Conic Slicer
  | 'trajectory-waves'    // 8-11: 3D Parabolic Launcher, Maglev Dual-Track, Rotating Unit Circle 3D Helix Phasor & Complex Rotor
  | 'matrix-hologram'     // 11-12: 3D Basis Vectors i,j,k Linear Transformation & Determinant Volume Cube
  | 'calculus-lathe';     // 12: 3D Secant-to-Tangent Surface, 3D Galton Normal Bell, & 3D Solids of Revolution Lathe

export type Animation2DMode =
  | 'number-bonds'
  | 'place-value-blocks'
  | 'array-builder'
  | 'area-multiplication'
  | 'fraction-numberline'
  | 'angle-symmetry'
  | 'decimal-volume-net'
  | 'coordinate-path'
  | 'ratio-double-line'
  | 'integer-elevator'
  | 'balance-scale-2d'
  | 'pi-unroll-wheel'
  | 'slope-maglev'
  | 'pythagoras-rearrange'
  | 'parabola-fountain'
  | 'exponential-tree'
  | 'right-trig-theodolite'
  | 'cavalieri-slices'
  | 'unit-circle-synth'
  | 'complex-rotor-2d'
  | 'matrix-grid-warp'
  | 'bayes-population'
  | 'tangent-zoom'
  | 'riemann-accumulator';

export interface SliderCalibrationConfig {
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  initial: number;
  target: number;
  tolerance: number;
  secondaryLabel?: string;
  secondaryMin?: number;
  secondaryMax?: number;
  secondaryStep?: number;
  secondaryInitial?: number;
  secondaryTarget?: number;
  secondaryTolerance?: number;
  livePreviewFormula: string;
  lowDiagnostic?: string;
  highDiagnostic?: string;
}

export interface NumberLineUnitOption {
  /** Number of equal intervals partitioning [0, 1], e.g. 4, 8, 12, 16 */
  intervals: number;
  /** Readable unit label, e.g. "twelfths (/ 12)" */
  unitName: string;
}

export interface NumberLineTransferConfig {
  /** Target fraction numerator & denominator, e.g. 3/4 */
  targetNumerator: number;
  targetDenominator: number;
  targetLabel: string;
  /** Explicit requested equal-interval unit, e.g. 12 ("twelfths") */
  requestedIntervals: number;
  requestedUnitName: string;
  /** Expected numerator tick on `requestedIntervals`, e.g. 9 for 9/12 */
  targetTick: number;
  /** Non-solved starting tick on `requestedIntervals`, e.g. 5 for 5/12 */
  initialTick: number;
  /** Starting partition count (matching `requestedIntervals` by default) */
  initialIntervals: number;
  /** Selectable equal-partition units so wrong-unit responses can be distinguished */
  unitOptions: NumberLineUnitOption[];
  /** Item-level scaffold hints; opening a line hint marks that line item as practice-only */
  scaffoldHints: Record<CognitiveStageId, string>;
}

export interface FreshTransferVariant {
  id: string;
  kind?: 'slider' | 'number-line';
  title: string;
  storyContext: string;
  prompt: string;
  formulaHintLatex: string;
  sliderConfig?: SliderCalibrationConfig;
  numberLineConfig?: NumberLineTransferConfig;
  deepWhyExplanation: string;
}

export interface InteractiveChallengeQuestion {
  id: string;
  title: string;
  storyContext: string;
  prompt: string;
  formulaHintLatex?: string;
  /** Interactive parameter dial challenge OR precision answer with diagnostic feedback */
  mode: 'slider-target' | 'multi-choice-diagnostic';
  sliderConfig?: SliderCalibrationConfig;
  /** Fresh unaided transfer items offered when a learner needed the full-solution hint */
  freshTransferVariants?: FreshTransferVariant[];
  options?: {
    label: string;
    latex?: string;
    isCorrect: boolean;
    diagnosticFeedback: string;
  }[];
  /** Cognitive-stage adaptive hint */
  scaffoldHints: Record<CognitiveStageId, string>;
  deepWhyExplanation: string;
}

export interface ConceptNode {
  id: string;
  code: string; // e.g., "K.OA.1", "3.NF.1", "8.EE.8", "HSF.DER"
  title: string;
  subtitle: string;
  realm: RealmId;
  gradeLabel: string;
  gradeOrder: number; // 0 (K) to 12
  nativeStage: CognitiveStageId;
  strand: MathStrandId;
  accentColor: string;
  /** 3D Constellation coordinates (orbital ring layout) */
  orbitRadius: number;
  orbitAngle: number;
  orbitElevation: number;
  keyEquationLatex: string;
  coreQuestion: string;
  lenses: ExplanatoryLens[];
  scenarios: RealWorldScenario[];
  lab3D: {
    archetype: Lab3DArchetype;
    variant: string;
    title: string;
    instructions: string;
    defaultParamA: number;
    defaultParamB: number;
    defaultParamC: number;
    paramALabel: string;
    paramAMin: number;
    paramAMax: number;
    paramAStep: number;
    paramBLabel: string;
    paramBMin: number;
    paramBMax: number;
    paramBStep: number;
    paramCLabel?: string;
    paramCMin?: number;
    paramCMax?: number;
    paramCStep?: number;
  };
  anim2D: {
    mode: Animation2DMode;
    title: string;
    caption: string;
  };
  challenges: InteractiveChallengeQuestion[];
}

export interface BridgeQuest {
  id: string;
  title: string;
  subtitle: string;
  connectedNodeIds: string[];
  synthesisTheme: string;
  storyBrief: string;
  equationLatex: string;
  question: string;
  options: {
    label: string;
    isCorrect: boolean;
    explanation: string;
  }[];
  rewardShards: number;
}
