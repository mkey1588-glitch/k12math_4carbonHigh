import { BridgeQuest, ConceptNode, DependencyEdge } from '../types/curriculum';
import {
  ALL_CONCEPTS,
  BRIDGE_QUESTS,
  DEPENDENCY_EDGES,
  ROOT_CONCEPT_IDS,
} from './dependencyGraph';

export interface CurriculumValidationResult {
  valid: boolean;
  errors: string[];
  stats: {
    conceptCount: number;
    rootCount: number;
    edgeCount: number;
    strictPrerequisiteEdgeCount: number;
    capstoneIds: string[];
    challengeCount: number;
    reachableInCampaignCount: number;
  };
}

/**
 * Validates structural and pedagogical invariants of a PRISMIA curriculum graph:
 * 1. Unique concept IDs and challenge IDs.
 * 2. Zero broken references in dependency edges or Bridge Quests (and no self-loops).
 * 3. Zero cycles in strict prerequisite edges AND zero cycles in the full dependency DAG.
 * 4. Every non-root concept (and specifically every terminal/capstone concept) declares >= 1 strict `prerequisite` edge.
 * 5. Every concept is reachable from `allowedRootIds` in strict Campaign mode.
 * 6. Every concept has valid, non-trivial assessed challenges.
 */
export function validateCurriculumGraph(
  concepts: readonly ConceptNode[] = ALL_CONCEPTS,
  edges: readonly DependencyEdge[] = DEPENDENCY_EDGES,
  bridgeQuests: readonly BridgeQuest[] = BRIDGE_QUESTS,
  allowedRootIds: ReadonlySet<string> = ROOT_CONCEPT_IDS
): CurriculumValidationResult {
  const errors: string[] = [];
  const conceptById = new Map<string, ConceptNode>();

  for (const c of concepts) {
    if (conceptById.has(c.id)) {
      errors.push(`Duplicate concept ID "${c.id}".`);
    }
    conceptById.set(c.id, c);
  }

  for (const rootId of allowedRootIds) {
    if (!conceptById.has(rootId)) {
      errors.push(`Allowed root ID "${rootId}" does not exist in concepts.`);
    }
  }

  // 1. Check broken references & duplicate edges
  const seenEdgePairs = new Set<string>();
  for (const edge of edges) {
    if (!conceptById.has(edge.from)) {
      errors.push(`Broken edge reference: source "${edge.from}" -> "${edge.to}" does not exist.`);
    }
    if (!conceptById.has(edge.to)) {
      errors.push(`Broken edge reference: target "${edge.from}" -> "${edge.to}" does not exist.`);
    }
    if (edge.from === edge.to) {
      errors.push(`Self-loop edge detected on "${edge.from}".`);
    }
    const pairKey = `${edge.from}->${edge.to}`;
    if (seenEdgePairs.has(pairKey)) {
      errors.push(`Duplicate edge detected between "${edge.from}" and "${edge.to}".`);
    }
    seenEdgePairs.add(pairKey);
  }

  for (const quest of bridgeQuests) {
    for (const nid of quest.connectedNodeIds) {
      if (!conceptById.has(nid)) {
        errors.push(`BridgeQuest "${quest.id}" references unknown concept "${nid}".`);
      }
    }
  }

  // 2. Cycle detection helper (3-color DFS)
  const detectCycles = (subsetEdges: readonly DependencyEdge[], label: string) => {
    const adj = new Map<string, string[]>();
    for (const c of concepts) adj.set(c.id, []);
    for (const e of subsetEdges) {
      if (conceptById.has(e.from) && conceptById.has(e.to)) {
        adj.get(e.from)!.push(e.to);
      }
    }

    const state = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=done
    const stack: string[] = [];

    const dfs = (u: string) => {
      state.set(u, 1);
      stack.push(u);
      for (const v of adj.get(u) ?? []) {
        const st = state.get(v) ?? 0;
        if (st === 1) {
          const idx = stack.indexOf(v);
          const cyclePath = [...stack.slice(idx), v].join(' -> ');
          errors.push(`Cycle detected in ${label}: ${cyclePath}`);
        } else if (st === 0) {
          dfs(v);
        }
      }
      stack.pop();
      state.set(u, 2);
    };

    for (const c of concepts) {
      if ((state.get(c.id) ?? 0) === 0) {
        dfs(c.id);
      }
    }
  };

  const strictEdges = edges.filter((e) => e.type === 'prerequisite');
  detectCycles(strictEdges, 'prerequisite graph');
  detectCycles(edges, 'full dependency graph');

  // 3. Reject unintended prerequisite-free nodes and capstones
  const outgoingCount = new Map<string, number>();
  const strictIncomingByNode = new Map<string, DependencyEdge[]>();
  for (const c of concepts) {
    outgoingCount.set(c.id, 0);
    strictIncomingByNode.set(c.id, []);
  }
  for (const e of edges) {
    if (outgoingCount.has(e.from)) {
      outgoingCount.set(e.from, (outgoingCount.get(e.from) ?? 0) + 1);
    }
    if (e.type === 'prerequisite' && strictIncomingByNode.has(e.to)) {
      strictIncomingByNode.get(e.to)!.push(e);
    }
  }

  const capstoneIds: string[] = [];
  for (const c of concepts) {
    const isCapstone = (outgoingCount.get(c.id) ?? 0) === 0 && !allowedRootIds.has(c.id);
    if (isCapstone) capstoneIds.push(c.id);

    const strictPrereqs = strictIncomingByNode.get(c.id) ?? [];
    if (allowedRootIds.has(c.id)) {
      if (strictPrereqs.length > 0) {
        errors.push(`Root concept "${c.id}" must not declare incoming strict prerequisites.`);
      }
    } else if (strictPrereqs.length === 0) {
      errors.push(
        isCapstone
          ? `Unintended prerequisite-free capstone "${c.id}" (${c.title}): declares 0 strict prerequisites.`
          : `Non-root concept "${c.id}" (${c.title}) declares 0 strict prerequisites.`
      );
    }
  }

  // 4. Verify strict Campaign reachability from allowedRootIds
  const unlocked = new Set<string>(
    [...allowedRootIds].filter((id) => conceptById.has(id))
  );
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const c of concepts) {
      if (unlocked.has(c.id)) continue;
      const reqs = strictIncomingByNode.get(c.id) ?? [];
      if (reqs.length > 0 && reqs.every((e) => unlocked.has(e.from))) {
        unlocked.add(c.id);
        progressed = true;
      }
    }
  }

  for (const c of concepts) {
    if (!unlocked.has(c.id)) {
      errors.push(`Concept "${c.id}" (${c.title}) is unreachable in strict Campaign mode.`);
    }
  }

  // 5. Validate assessed challenges
  const challengeIds = new Set<string>();
  let totalChallenges = 0;
  for (const c of concepts) {
    if (c.challenges.length < 2) {
      errors.push(`Concept "${c.id}" must define at least 2 assessed challenges.`);
    }
    for (const ch of c.challenges) {
      totalChallenges++;
      if (challengeIds.has(ch.id)) {
        errors.push(`Duplicate challenge ID "${ch.id}".`);
      }
      challengeIds.add(ch.id);

      if (ch.mode === 'slider-target') {
        const cfg = ch.sliderConfig;
        if (!cfg) {
          errors.push(`Slider challenge "${ch.id}" is missing sliderConfig.`);
        } else {
          if (cfg.target < cfg.min || cfg.target > cfg.max) {
            errors.push(`Slider challenge "${ch.id}" target ${cfg.target} outside [${cfg.min}, ${cfg.max}].`);
          }
          const initialMatchesPrimary = Math.abs(cfg.initial - cfg.target) <= cfg.tolerance;
          const initialMatchesSecondary =
            cfg.secondaryTarget === undefined ||
            Math.abs((cfg.secondaryInitial ?? 0) - cfg.secondaryTarget) <=
              (cfg.secondaryTolerance ?? 0);
          if (initialMatchesPrimary && initialMatchesSecondary) {
            errors.push(`Slider challenge "${ch.id}" starts already solved at initial value.`);
          }
          if (ch.freshTransferVariants) {
            const seenTitles = new Set<string>([ch.title]);
            const seenNumberPairs = new Set<string>([
              `${cfg.target}/${cfg.max}`,
            ]);
            for (const tx of ch.freshTransferVariants) {
              if (challengeIds.has(tx.id)) {
                errors.push(`Duplicate transfer variant ID "${tx.id}".`);
              }
              challengeIds.add(tx.id);
              if (seenTitles.has(tx.title)) {
                errors.push(
                  `Duplicate transfer variant context title "${tx.title}" in "${ch.id}".`
                );
              }
              seenTitles.add(tx.title);

              if (tx.kind === 'number-line') {
                const nl = tx.numberLineConfig;
                if (!nl) {
                  errors.push(
                    `Number-line transfer variant "${tx.id}" is missing numberLineConfig.`
                  );
                } else {
                  if (nl.requestedIntervals < 2) {
                    errors.push(
                      `Number-line transfer variant "${tx.id}" must have >= 2 equal intervals.`
                    );
                  }
                  if (
                    nl.targetTick <= 0 ||
                    nl.targetTick >= nl.requestedIntervals
                  ) {
                    errors.push(
                      `Number-line transfer variant "${tx.id}" targetTick ${nl.targetTick} outside (0, ${nl.requestedIntervals}).`
                    );
                  }
                  if (nl.initialTick === nl.targetTick && nl.initialIntervals === nl.requestedIntervals) {
                    errors.push(
                      `Number-line transfer variant "${tx.id}" starts already solved at initial position.`
                    );
                  }
                  if (
                    nl.targetTick * nl.targetDenominator !==
                    nl.targetNumerator * nl.requestedIntervals
                  ) {
                    errors.push(
                      `Number-line transfer variant "${tx.id}" target ${nl.targetTick}/${nl.requestedIntervals} does not equal ${nl.targetNumerator}/${nl.targetDenominator}.`
                    );
                  }
                  if (
                    nl.unitOptions.length < 2 ||
                    !nl.unitOptions.some(
                      (u) => u.intervals === nl.requestedIntervals
                    )
                  ) {
                    errors.push(
                      `Number-line transfer variant "${tx.id}" must include requestedIntervals ${nl.requestedIntervals} among >= 2 unitOptions.`
                    );
                  }
                }
              } else {
                const sCfg = tx.sliderConfig;
                if (!sCfg) {
                  errors.push(
                    `Slider transfer variant "${tx.id}" is missing sliderConfig.`
                  );
                } else {
                  if (sCfg.target < sCfg.min || sCfg.target > sCfg.max) {
                    errors.push(
                      `Transfer variant "${tx.id}" target ${sCfg.target} outside [${sCfg.min}, ${sCfg.max}].`
                    );
                  }
                  if (
                    Math.abs(sCfg.initial - sCfg.target) <= sCfg.tolerance
                  ) {
                    errors.push(
                      `Transfer variant "${tx.id}" starts already solved at initial value.`
                    );
                  }
                  const pairKey = `${sCfg.target}/${sCfg.max}`;
                  if (seenNumberPairs.has(pairKey)) {
                    errors.push(
                      `Transfer variant "${tx.id}" (${pairKey}) must use different numbers from parent challenge "${ch.id}" and sibling transfer items.`
                    );
                  }
                  seenNumberPairs.add(pairKey);
                }
              }
            }
          }
        }
      } else if (ch.mode === 'multi-choice-diagnostic') {
        const opts = ch.options ?? [];
        const correctCount = opts.filter((o) => o.isCorrect).length;
        if (opts.length < 2 || correctCount !== 1) {
          errors.push(
            `Multi-choice challenge "${ch.id}" must have >=2 options and exactly 1 correct option.`
          );
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    stats: {
      conceptCount: concepts.length,
      rootCount: allowedRootIds.size,
      edgeCount: edges.length,
      strictPrerequisiteEdgeCount: strictEdges.length,
      capstoneIds,
      challengeCount: totalChallenges,
      reachableInCampaignCount: unlocked.size,
    },
  };
}
