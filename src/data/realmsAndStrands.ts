import { CognitiveStageId, MathStrandId, RealmId } from '../types/curriculum';

export interface RealmMeta {
  id: RealmId;
  name: string;
  gradeSpan: string;
  ageSpan: string;
  piagetStage: string;
  tagline: string;
  lore: string;
  color: string;
  ringRadius: number;
}

export const REALMS: Record<RealmId, RealmMeta> = {
  'k-2': {
    id: 'k-2',
    name: 'I. The Tactile Meadow',
    gradeSpan: 'Grades K–2',
    ageSpan: 'Ages 5–8',
    piagetStage: 'Pre-Operational → Early Concrete',
    tagline: 'Touch, group, bundle, and see quantities come alive.',
    lore: 'Where numbers first condense out of fireflies, orchard crates, and garden tiles. Every symbol starts as something your hands can hold and rearrange.',
    color: '#34d399',
    ringRadius: 7.5,
  },
  '3-5': {
    id: '3-5',
    name: 'II. The Clockwork Archipelago',
    gradeSpan: 'Grades 3–5',
    ageSpan: 'Ages 8–11',
    piagetStage: 'Concrete Operational',
    tagline: 'Scale dimensions, slice wholes into equal parts, and chart space.',
    lore: 'Floating Brass Islands linked by solar sails, harmonic potion vials, and submersible cargo bays—where addition evolves into area, fractions, and 3D volume.',
    color: '#38bdf8',
    ringRadius: 13.5,
  },
  '6-8': {
    id: '6-8',
    name: 'III. The Alchemical Citadel',
    gradeSpan: 'Grades 6–8',
    ageSpan: 'Ages 11–14',
    piagetStage: 'Concrete → Formal Transition',
    tagline: 'Balance unknowns, descend below zero, and command rates of change.',
    lore: 'An observatory of equilibrium scales, deep-sea bathyspheres, and dual maglev tracks where arithmetic generalizes into proportional reasoning and algebra.',
    color: '#c084fc',
    ringRadius: 19.5,
  },
  '9-12': {
    id: '9-12',
    name: 'IV. The Astral Spire',
    gradeSpan: 'Grades 9–12',
    ageSpan: 'Ages 14–18',
    piagetStage: 'Formal Operational & Systems',
    tagline: 'Sculpt curves, warp 3D space with matrices, and tame infinity.',
    lore: 'The apex of Prismia—where parabolas, waves, complex rotations, Bayesian inference, derivatives, and solids of revolution unify geometry and algebra.',
    color: '#fbbf24',
    ringRadius: 26.0,
  },
};

export interface CognitiveStageMeta {
  id: CognitiveStageId;
  label: string;
  ageRange: string;
  pedagogy: string;
  description: string;
  badgeColor: string;
}

export const COGNITIVE_STAGES: Record<CognitiveStageId, CognitiveStageMeta> = {
  explorer: {
    id: 'explorer',
    label: 'Explorer Lens (Ages 5–8)',
    ageRange: 'K–2 Friendly',
    pedagogy: 'Embodied & Story-First (Bruner Enactive)',
    description: 'Uses everyday objects, physical grouping, playful stories, and zero jargon.',
    badgeColor: '#34d399',
  },
  builder: {
    id: 'builder',
    label: 'Builder Lens (Ages 8–11)',
    ageRange: '3–5 Concrete',
    pedagogy: 'Visual Models & Conservation (Bruner Iconic)',
    description: 'Connects blocks, area grids, number lines, and tangible measurements.',
    badgeColor: '#38bdf8',
  },
  architect: {
    id: 'architect',
    label: 'Architect Lens (Ages 11–14)',
    ageRange: '6–8 Relational',
    pedagogy: 'Proportional & Balance Reasoning',
    description: 'Bridges visual geometry to variables, rates, invariants, and equations.',
    badgeColor: '#c084fc',
  },
  theorist: {
    id: 'theorist',
    label: 'Theorist Lens (Ages 14–18)',
    ageRange: '9–12 Formal',
    pedagogy: 'Structural, Deductive & Limit Systems',
    description: 'Reveals formal notation, generalized proofs, transformations, and calculus links.',
    badgeColor: '#fbbf24',
  },
};

export interface StrandMeta {
  id: MathStrandId;
  name: string;
  shortName: string;
  color: string;
  angleDeg: number;
  description: string;
}

export const STRANDS: Record<MathStrandId, StrandMeta> = {
  number: {
    id: 'number',
    name: 'Number Sense & Quantity',
    shortName: 'Number',
    color: '#34d399',
    angleDeg: 0,
    description: 'From counting fireflies and base-10 bundling to negative integers, irrationals, and the complex plane.',
  },
  algebra: {
    id: 'algebra',
    name: 'Operations & Algebraic Thinking',
    shortName: 'Algebra',
    color: '#fbbf24',
    angleDeg: 60,
    description: 'From equal groups and area rectangles to linear balance, quadratics, and exponential functions.',
  },
  ratios: {
    id: 'ratios',
    name: 'Fractions, Ratios & Proportions',
    shortName: 'Ratios',
    color: '#f472b6',
    angleDeg: 120,
    description: 'From slicing unit fractions to gear ratios, unit rates, slopes, and trigonometric ratios.',
  },
  geometry: {
    id: 'geometry',
    name: 'Geometry, Spatial & Trig',
    shortName: 'Geometry',
    color: '#38bdf8',
    angleDeg: 180,
    description: 'From shapes, angles, and 3D volume to Pythagoras, similarity, conic sections, and vectors.',
  },
  data: {
    id: 'data',
    name: 'Measurement, Data & Probability',
    shortName: 'Data & Prob',
    color: '#a78bfa',
    angleDeg: 240,
    description: 'From standard rulers and coordinates to circles, experimental chance, Bayes, and normal curves.',
  },
  calculus: {
    id: 'calculus',
    name: 'Functions, Waves & Calculus',
    shortName: 'Calculus',
    color: '#fb7185',
    angleDeg: 300,
    description: 'From patterns and linear change to sinusoidal waves, instantaneous derivatives, and 3D integrals.',
  },
};
