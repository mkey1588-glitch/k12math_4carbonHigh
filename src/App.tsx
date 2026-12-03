import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_CONCEPTS,
  CONCEPT_MAP,
  getDirectUnlocks,
  getStrictPrerequisites,
  isNodeUnlocked,
} from './data/dependencyGraph';
import { MathStrandId, RealmId } from './types/curriculum';
import { useGameState } from './state/useGameState';
import { Constellation3D } from './components/Constellation3D';
import { TopicDirectoryPanel } from './components/TopicDirectoryPanel';
import { DependencyDAGExplorer } from './components/DependencyDAGExplorer';
import { ConceptChamber } from './components/ConceptChamber';
import { BridgeQuestsView } from './components/BridgeQuestsModal';
import {
  PrerequisiteGateModal,
  UnmetPrerequisitesList,
} from './components/UnmetPrerequisitesPanel';
import { MathFormula } from './components/MathFormula';
import { soundEngine } from './audio/soundEngine';
import {
  Compass,
  GitBranch,
  Lock,
  Music,
  Play,
  Sparkles,
  Star,
  Trophy,
  Unlock,
  Volume2,
  VolumeX,
  Flame,
} from 'lucide-react';

type MainView = 'constellation' | 'dag' | 'bridges';

export const App: React.FC = () => {
  const {
    state,
    markLabExplored,
    markChallengeHintOpened,
    markTransferItemHintOpened,
    submitChallengeAttempt,
    selectTransferItem,
    advanceTransferVariant,
    recordBridgeQuestSolved,
    setCognitiveSetting,
    toggleSandboxMode,
    getNodeStars,
    getNodeParticipationCount,
  } = useGameState();

  const [view, setView] = useState<MainView>('constellation');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    'k-counting-subitizing'
  );
  const [chamberNodeId, setChamberNodeId] = useState<string | null>(null);
  const [gateNodeId, setGateNodeId] = useState<string | null>(null);
  const [realmFilter, setRealmFilter] = useState<RealmId | 'all'>('all');
  const [strandFilter, setStrandFilter] = useState<MathStrandId | 'all'>('all');
  const [muted, setMuted] = useState<boolean>(false);
  const [ambientOn, setAmbientOn] = useState<boolean>(false);

  const originTriggerRef = useRef<HTMLElement | null>(null);
  const wasModalOpenRef = useRef<boolean>(false);

  // Deterministically restore focus after modal unmount commits to the DOM
  useEffect(() => {
    const isModalOpen = Boolean(chamberNodeId || gateNodeId);
    if (wasModalOpenRef.current && !isModalOpen) {
      const origin = originTriggerRef.current;
      if (origin && document.contains(origin)) {
        origin.focus();
      }
    }
    wasModalOpenRef.current = isModalOpen;
  }, [chamberNodeId, gateNodeId]);

  /**
   * Assessed mastery set: a concept counts as demonstrated ONLY when >= 1 assessed
   * challenge on that concept has been solved (exploratory 3D/2D labs never count).
   */
  const assessedNodeIds = useMemo(() => {
    const completedSet = new Set(state.completedChallenges);
    const s = new Set<string>();
    ALL_CONCEPTS.forEach((n) => {
      if (n.challenges.some((ch) => completedSet.has(ch.id))) {
        s.add(n.id);
      }
    });
    return s;
  }, [state.completedChallenges]);

  const totalStars = useMemo(() => {
    return ALL_CONCEPTS.reduce(
      (acc, n) =>
        acc +
        getNodeStars(
          n.id,
          n.challenges.map((c) => c.id)
        ),
      0
    );
  }, [getNodeStars]);

  const maxStars = ALL_CONCEPTS.length * 3;

  const explorerRank = useMemo(() => {
    if (totalStars >= 48) return 'Grand Astral Geometer';
    if (totalStars >= 24) return 'Alchemical Architect';
    if (totalStars >= 8) return 'Clockwork Builder';
    return 'Starlight Explorer';
  }, [totalStars]);

  const selectedNode = selectedNodeId ? CONCEPT_MAP.get(selectedNodeId) ?? null : null;
  const chamberNode = chamberNodeId ? CONCEPT_MAP.get(chamberNodeId) ?? null : null;
  const gateNode = gateNodeId ? CONCEPT_MAP.get(gateNodeId) ?? null : null;

  const handleCloseChamber = useCallback(() => {
    setChamberNodeId(null);
  }, []);

  const handleCloseGate = useCallback(() => {
    setGateNodeId(null);
  }, []);
  const handleEnterChamber = useCallback(
    (nodeId: string, triggerEl?: HTMLElement | null) => {
      if (!CONCEPT_MAP.has(nodeId)) return;

      // Capture page-level originating button when opening from non-modal UI
      if (!chamberNodeId && !gateNodeId) {
        const active =
          triggerEl ??
          (document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null);
        if (active) {
          originTriggerRef.current = active;
        }
      }

      setSelectedNodeId(nodeId);
      const unlocked = isNodeUnlocked(
        nodeId,
        assessedNodeIds,
        state.sandboxUnlockAll
      );
      if (!unlocked) {
        soundEngine.playGentleNudge();
        setChamberNodeId(null);
        setGateNodeId(nodeId);
        return;
      }

      setGateNodeId(null);
      setChamberNodeId(nodeId);
    },
    [assessedNodeIds, chamberNodeId, gateNodeId, state.sandboxUnlockAll]
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden flex flex-col bg-[#050816]">
      {/* Top 3A Observatory Command Bar (fits 390px+ without horizontal clipping) */}
      <header className="fixed top-0 left-0 right-0 z-30 px-2 sm:px-4 md:px-5 py-1.5 sm:py-2 flex items-center justify-between gap-1 sm:gap-2 bg-slate-950/85 backdrop-blur-xl border-b border-slate-800/80">
        {/* Brand & Rank */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-br from-amber-300 via-amber-500 to-indigo-600 flex items-center justify-center shadow-[0_0_20px_rgba(251,191,36,0.4)]">
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-950" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xs sm:text-sm md:text-base font-display font-extrabold tracking-wider text-white">
                PRISMIA
              </h1>
              <span className="hidden xl:inline-block text-[10px] font-mono-tech px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-200">
                {explorerRank}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 hidden lg:block">
              The Living K–12 Mathematical Atlas
            </p>
          </div>
        </div>

        {/* Center Navigation Switcher */}
        <nav
          aria-label="Primary views"
          className="flex items-center gap-0.5 sm:gap-1 bg-slate-900/90 border border-slate-800 rounded-2xl p-0.5 sm:p-1 shrink-0"
        >
          <button
            type="button"
            aria-label="3D Celestial Atlas"
            aria-current={view === 'constellation' ? 'page' : undefined}
            onClick={() => {
              soundEngine.playClick();
              setView('constellation');
            }}
            className={`flex items-center gap-1.5 px-2 sm:px-2.5 lg:px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              view === 'constellation'
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">3D Atlas</span>
          </button>

          <button
            type="button"
            aria-label="Dependency Matrix"
            aria-current={view === 'dag' ? 'page' : undefined}
            onClick={() => {
              soundEngine.playClick();
              setView('dag');
            }}
            className={`flex items-center gap-1.5 px-2 sm:px-2.5 lg:px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              view === 'dag'
                ? 'bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Dependency Matrix</span>
          </button>

          <button
            type="button"
            aria-label="Bridge Quests"
            aria-current={view === 'bridges' ? 'page' : undefined}
            onClick={() => {
              soundEngine.playClick();
              setView('bridges');
            }}
            className={`flex items-center gap-1.5 px-2 sm:px-2.5 lg:px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              view === 'bridges'
                ? 'bg-gradient-to-r from-fuchsia-400 to-purple-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Bridge Quests</span>
          </button>
        </nav>

        {/* Right Telemetry & Audio / Progression Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div
            data-testid="header-stars-counter"
            aria-label={`Assessed mastery stars: ${totalStars} of ${maxStars}`}
            className="flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px] sm:text-xs"
          >
            <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-300 fill-amber-300 shrink-0" />
            <span className="font-mono-tech font-bold text-white">
              {totalStars}/{maxStars}
            </span>
          </div>

          <div
            data-testid="header-shards-counter"
            aria-label={`Insight shards: ${state.insightShards}`}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900/90 border border-slate-800 text-xs"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
            <span className="font-mono-tech font-bold text-cyan-200">
              {state.insightShards}
            </span>
          </div>

          {state.streak > 0 ? (
            <div
              data-testid="header-streak-counter"
              className="hidden md:flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs font-bold text-amber-300"
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{state.streak}x</span>
            </div>
          ) : null}

          <button
            type="button"
            aria-label={
              state.sandboxUnlockAll
                ? 'Mode: Open Odyssey (switch to Campaign Strict Tree)'
                : 'Mode: Campaign Strict Tree (switch to Open Odyssey)'
            }
            aria-pressed={!state.sandboxUnlockAll}
            onClick={toggleSandboxMode}
            className={`flex items-center gap-1 p-1.5 lg:px-2.5 lg:py-1.5 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
              state.sandboxUnlockAll
                ? 'bg-emerald-950/60 border-emerald-400/40 text-emerald-200'
                : 'bg-amber-950/60 border-amber-400/40 text-amber-200'
            }`}
            title="Switch between Open Odyssey Mode (explore any K–12 node freely) and Campaign Mode (unlock strictly via assessed prerequisites)"
          >
            {state.sandboxUnlockAll ? (
              <>
                <Unlock className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">Open Odyssey</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">Strict Tree</span>
              </>
            )}
          </button>

          <button
            type="button"
            aria-label={
              ambientOn
                ? 'Stop ambient harmonic drone'
                : 'Play ambient harmonic drone'
            }
            aria-pressed={ambientOn}
            onClick={() => {
              const active = soundEngine.toggleAmbient();
              setAmbientOn(active);
            }}
            className={`p-1.5 rounded-xl border transition cursor-pointer ${
              ambientOn
                ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
            title="Toggle Pythagorean 3:2 Fifth Harmonic Ambient Drone"
          >
            <Music className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            aria-pressed={muted}
            onClick={() => {
              const next = !muted;
              setMuted(next);
              soundEngine.setMuted(next);
              if (next) setAmbientOn(false);
            }}
            className="p-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
            title={muted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Active View */}
      <main className="flex-1 w-full h-full relative overflow-hidden">
        {view === 'constellation' ? (
          <>
            <Constellation3D
              selectedNodeId={selectedNodeId}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onEnterChamber={handleEnterChamber}
              masteredIds={assessedNodeIds}
              getNodeStars={getNodeStars}
              sandboxUnlockAll={state.sandboxUnlockAll}
              realmFilter={realmFilter}
              strandFilter={strandFilter}
              isModalOpen={Boolean(chamberNode || gateNode)}
            />

            {/* Left Searchable & Keyboard-Accessible Topic Directory + Filters */}
            <TopicDirectoryPanel
              selectedNodeId={selectedNodeId}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onEnterChamber={handleEnterChamber}
              assessedNodeIds={assessedNodeIds}
              getNodeStars={getNodeStars}
              sandboxUnlockAll={state.sandboxUnlockAll}
              realmFilter={realmFilter}
              onChangeRealmFilter={setRealmFilter}
              strandFilter={strandFilter}
              onChangeStrandFilter={setStrandFilter}
            />

            {/* Right Selected Shrine Preview Card */}
            {selectedNode ? (
              <aside
                aria-label="Selected topic details"
                className="fixed bottom-2 left-2 right-2 sm:left-auto sm:right-4 md:top-14 md:bottom-auto z-20 sm:w-[360px] prism-panel-gold rounded-2xl p-3.5 sm:p-4 space-y-2.5 max-h-[42vh] md:max-h-[calc(100vh-4.75rem)] overflow-y-auto"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono-tech uppercase text-amber-300">
                      {selectedNode.gradeLabel} · {selectedNode.code}
                    </div>
                    <h2 className="text-base sm:text-lg font-display font-bold text-white leading-snug">
                      {selectedNode.title}
                    </h2>
                    <div className="text-xs text-slate-400">{selectedNode.subtitle}</div>
                  </div>
                  <div
                    className="flex items-center gap-0.5 shrink-0 pt-1"
                    aria-label={`${getNodeStars(
                      selectedNode.id,
                      selectedNode.challenges.map((c) => c.id)
                    )} of 3 stars`}
                  >
                    {[1, 2, 3].map((s) => {
                      const earned =
                        s <=
                        getNodeStars(
                          selectedNode.id,
                          selectedNode.challenges.map((c) => c.id)
                        );
                      return (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${
                            earned ? 'text-amber-300 fill-amber-300' : 'text-slate-700'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="py-2 px-3 rounded-xl bg-slate-950/80 border border-slate-800 text-center overflow-x-auto">
                  <MathFormula
                    latex={selectedNode.keyEquationLatex}
                    className="text-xs text-amber-200"
                  />
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {selectedNode.coreQuestion}
                </p>

                {/* Strict Prerequisite & Unlock Summary */}
                <div className="space-y-1 pt-1 border-t border-slate-800/80 text-[11px]">
                  <div className="text-cyan-300 font-semibold">
                    Required Prerequisites ({getStrictPrerequisites(selectedNode.id).length}):{' '}
                    <span className="text-slate-300 font-normal">
                      {getStrictPrerequisites(selectedNode.id)
                        .map((e) => CONCEPT_MAP.get(e.from)?.title)
                        .filter(Boolean)
                        .join(' · ') || 'Primary Kindergarten Root'}
                    </span>
                  </div>
                  <div className="text-amber-300 font-semibold">
                    Unlocks ({getDirectUnlocks(selectedNode.id).length}):{' '}
                    <span className="text-slate-300 font-normal">
                      {getDirectUnlocks(selectedNode.id)
                        .map((e) => CONCEPT_MAP.get(e.to)?.title)
                        .filter(Boolean)
                        .join(' · ') || 'K–12 Apex Capstone'}
                    </span>
                  </div>
                </div>

                {isNodeUnlocked(
                  selectedNode.id,
                  assessedNodeIds,
                  state.sandboxUnlockAll
                ) ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      soundEngine.playClick(1.15);
                      handleEnterChamber(selectedNode.id, e.currentTarget);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 text-slate-950 font-extrabold text-xs tracking-wide shadow-[0_0_24px_rgba(251,191,36,0.35)] hover:brightness-110 transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-slate-950" />
                    <span>Enter Multi-Dimensional Sanctuary</span>
                  </button>
                ) : (
                  <UnmetPrerequisitesList
                    node={selectedNode}
                    assessedNodeIds={assessedNodeIds}
                    compact
                    onRouteToNode={(prereqId, triggerEl) => {
                      setSelectedNodeId(prereqId);
                      if (
                        isNodeUnlocked(
                          prereqId,
                          assessedNodeIds,
                          state.sandboxUnlockAll
                        )
                      ) {
                        handleEnterChamber(prereqId, triggerEl);
                      }
                    }}
                  />
                )}
              </aside>
            ) : null}
          </>
        ) : null}

        {view === 'dag' ? (
          <DependencyDAGExplorer
            selectedNodeId={selectedNodeId}
            onSelectNode={(id) => setSelectedNodeId(id)}
            onEnterChamber={handleEnterChamber}
            assessedNodeIds={assessedNodeIds}
            sandboxUnlockAll={state.sandboxUnlockAll}
            getNodeStars={getNodeStars}
          />
        ) : null}

        {view === 'bridges' ? (
          <BridgeQuestsView
            completedBridgeQuests={state.completedBridgeQuests}
            assessedNodeIds={assessedNodeIds}
            sandboxUnlockAll={state.sandboxUnlockAll}
            onSolveQuest={recordBridgeQuestSolved}
            onOpenNode={handleEnterChamber}
          />
        ) : null}
      </main>

      {/* Campaign Prerequisite Gate Dialog (when invoking a locked topic from any entry point) */}
      {gateNode ? (
        <PrerequisiteGateModal
          node={gateNode}
          assessedNodeIds={assessedNodeIds}
          onRouteToPrerequisite={(prereqId) => {
            setSelectedNodeId(prereqId);
            if (isNodeUnlocked(prereqId, assessedNodeIds, state.sandboxUnlockAll)) {
              setGateNodeId(null);
              setChamberNodeId(prereqId);
            } else {
              setGateNodeId(prereqId);
            }
          }}
          onEnableOpenOdyssey={() => {
            const targetId = gateNode.id;
            toggleSandboxMode();
            setGateNodeId(null);
            setChamberNodeId(targetId);
          }}
          onClose={handleCloseGate}
        />
      ) : null}

      {/* Full-Screen Multi-Dimensional Concept Chamber */}
      {chamberNode ? (
        <ConceptChamber
          node={chamberNode}
          cognitiveSetting={state.cognitiveSetting}
          onChangeCognitiveSetting={setCognitiveSetting}
          stars={getNodeStars(
            chamberNode.id,
            chamberNode.challenges.map((c) => c.id)
          )}
          participationCount={getNodeParticipationCount(chamberNode.id)}
          completedChallenges={state.completedChallenges}
          challengeRecords={state.challengeRecords}
          assessedNodeIds={assessedNodeIds}
          sandboxUnlockAll={state.sandboxUnlockAll}
          streak={state.streak}
          onMarkLabExplored={markLabExplored}
          onHintOpened={markChallengeHintOpened}
          onTransferItemHintOpened={markTransferItemHintOpened}
          onSubmitAttempt={submitChallengeAttempt}
          onSelectTransferItem={selectTransferItem}
          onAdvanceTransferVariant={advanceTransferVariant}
          onJumpToNode={(nextId, triggerEl) => {
            handleEnterChamber(nextId, triggerEl);
          }}
          onClose={handleCloseChamber}
        />
      ) : null}
    </div>
  );
};

export default App;
