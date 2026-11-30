# PRISMIA — The Living K–12 Mathematical Odyssey

A 3D/2D multi-dimensional mathematics exploration game covering the complete **Kindergarten through Grade 12** curriculum.

- **Production**: https://k12math-4carbonhigh.vercel.app/
- **Repository**: https://github.com/mkey1588-glitch/k12math_4carbonHigh

## Core Highlights

- **4 Developmental Realms & 24 K–12 Concept Sanctuaries** spanning Grades K–12 across 6 strands (*Number & Quantity*, *Operations & Algebra*, *Fractions & Ratios*, *Geometry & Spatial*, *Measurement, Data & Probability*, and *Functions, Waves & Calculus*).
- **Distinct Exploration Participation vs. Assessed Mastery**:
  - Exploring 3D/2D laboratories records **participation** (`Labs Participated: X/2`) and awards a one-time shard participation bonus without granting Mastery Stars or unlocking Campaign gates.
  - **Mastery Stars (0–3 per topic)** and **Campaign (`Strict Tree`) unlocks** are earned exclusively by solving assessed challenges in the Challenge Arena.
  - Legacy v1 saves are automatically migrated (`schemaVersion: 2`), preserving lab participation and genuine solved challenges while deriving mastery strictly from retained assessment evidence.
- **Strict Curriculum Prerequisite Graph & Grade 12 Integral Capstone**:
  - Every non-root topic (`Grades 1–12`) declares explicit `prerequisite` edges enforced identically across the **3D Celestial Atlas**, **Topic Directory**, **Dependency Matrix**, **Bridge Quests**, and intra-chamber topic links.
  - **Grade 12 Integral Capstone (`g12-integrals-ftc` — *Integrals, FTC & Solids of Revolution*)** requires assessed mastery of both:
    1. **`g10-circles-proofs-3d`** (*Grade 10 Geometry: 3D Solids, Cavalieri & Conics*) — cross-sectional circular slicing for Solids of Revolution ($\pi \int_a^b [f(x)]^2\,dx$).
    2. **`g12-limits-derivatives`** (*Grade 12 Differential Calculus: Limits, Derivatives & Optimization*) — limits and antiderivatives for the Fundamental Theorem of Calculus ($\int_a^b f(x)\,dx = F(b) - F(a)$).
    *(Note: `g3-multiplication-area` connects to `g12-integrals-ftc` as a conceptual `generalization` bridge and does not bypass strict prerequisites in Campaign mode.)*
- **Searchable, Keyboard-Accessible Topic Directory & WCAG Modal Controls**:
  - Deterministic K–12 Topic Directory alongside the 3D Atlas supports search, grade selection (`K`–`12`), realm filters, and strand filters regardless of 3D camera orientation or WebGL support.
  - Responsive header and audio controls fit cleanly down to `390×844` with accessible names, `Escape` support, focus trapping, and focus return to the originating trigger button.

## Development, Portable Curriculum Check & Regression Tests

```bash
# 1. Lockfile install
pnpm install --frozen-lockfile

# 2. Portable curriculum & DAG invariant check (validates 24 nodes, acyclic prerequisites, capstones, challenges, and Riemann math)
pnpm run check:curriculum

# 3. Unit & graph validator regression tests (Vitest)
pnpm run test:unit

# 4. Targeted headless browser E2E tests (Playwright — auto-starts/reuses Vite on :5173)
pnpm exec playwright install chromium # first-time setup if Chromium is not cached
pnpm run test:e2e

# 5. Production TypeScript + Vite build
pnpm run build
```
