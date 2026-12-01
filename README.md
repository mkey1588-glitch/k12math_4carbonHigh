# PRISMIA — The Living K–12 Mathematical Odyssey

A 3D/2D multi-dimensional mathematics exploration game covering the complete **Kindergarten through Grade 12** curriculum.

- **Production**: https://k12math-4carbonhigh.vercel.app/
- **Repository**: https://github.com/mkey1588-glitch/k12math_4carbonHigh

## Core Highlights

- **4 Developmental Realms & 24 K–12 Concept Sanctuaries** spanning Grades K–12 across 6 strands (*Number & Quantity*, *Operations & Algebra*, *Fractions & Ratios*, *Geometry & Spatial*, *Measurement, Data & Probability*, and *Functions, Waves & Calculus*).
- **Distinct Exploration Participation, Assisted Practice & Independent Mastery (`schemaVersion: 3`)**:
  - Exploring 3D/2D laboratories records **participation** (`Labs Participated: X/2`) and awards a one-time shard participation bonus without granting Mastery Stars or unlocking Campaign gates.
  - **Transaction-Driven Scoring Outcomes**: Every challenge submission returns a synchronous transaction outcome (`first-award`, `assisted-practice`, `previously-awarded`, or `incorrect`) so first solves report exact newly earned rewards, repeated valid answers state they were recorded earlier (`+0` stars / `+0` one-time shards), and wrong attempts always explain the exact misconception without revoking earned mastery.
  - **Hint Tracking & Fresh Equivalent-Fraction Transfer**: In *Unit Fractions & Equivalence* (`g3-unit-fractions`), opening the full-solution Builder hint (`2/3 = 8/12` or `3/4 = 12/16`) records `hintUsed` and marks subsequent guided completion as **Assisted Practice** (`+20` Practice Shards once, `0` Assessed Stars). Learners can then launch a **Fresh Equivalent-Fraction Calibration** with different numbers and real-world contexts; a correct **first unaided** response earns **Fresh Independent Evidence** (`independent-transfer`), granting the Assessed Star and the remaining `40` shards (`60` total per challenge, never duplicated).
  - **Legacy Save Preservation**: Older `v1`/`v2` saves are automatically migrated to `schemaVersion: 3`, preserving acknowledged mastery stars, Campaign prerequisite access, and 2D/3D participation while labeling older completed records whose hint history was not recorded (`Legacy Accomplishment (Hint history unavailable · Mastery preserved)`).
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

# 4. Production browser E2E tests (Playwright — builds dist/ and serves vite preview on 127.0.0.1:4173)
pnpm exec playwright install chromium # first-time setup if Chromium is not cached
pnpm run test:e2e

# 5. Live production browser verification against Vercel (or custom preview URL)
PLAYWRIGHT_BASE_URL=https://k12math-4carbonhigh.vercel.app pnpm exec playwright test

# 6. Production TypeScript + Vite build
pnpm run build
```
