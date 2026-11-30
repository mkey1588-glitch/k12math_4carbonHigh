import React, { useMemo, useState } from 'react';
import {
  ALL_CONCEPTS,
  CONCEPT_MAP,
  getDirectPrerequisites,
  getDirectUnlocks,
  isNodeUnlocked,
} from './data/dependencyGraph';
import { REALMS, STRANDS } from './data/realmsAndStrands';
import { MathStrandId, RealmId } from './types/curriculum';
import { useGameState } from './state/useGameState';
import { Constellation3D } from './components/Constellation3D';
import { DependencyDAGExplorer } from './components/DependencyDAGExplorer';
import { ConceptChamber } from './components/ConceptChamber';
import { BridgeQuestsView } from './components/BridgeQuestsModal';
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
  Layers,
} from 'lucide-react';

type MainView = 'constellation' | 'dag' | 'bridges';

export const App: React.FC = () => {
  const {
    state,
    markLabExplored,
    recordChallengeResult,
    recordBridgeQuestSolved,
    setCognitiveSetting,
    toggleSandboxMode,
    getNodeStars,
  } = useGameState();

  const [view, setView] = useState<MainView>('constellation');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    'k-counting-subitizing'
  );
  const [chamberNodeId, setChamberNodeId] = useState<string | null>(null);
  const [realmFilter, setRealmFilter] = useState<RealmId | 'all'>('all');
  const [strandFilter, setStrandFilter] = useState<MathStrandId | 'all'>('all');
  const [muted, setMuted] = useState<boolean>(false);
  const [ambientOn, setAmbientOn] = useState<boolean>(false);

  const masteredIds = useMemo(() => {
    const s = new Set<string>();
    ALL_CONCEPTS.forEach((n) => {
      const stars = getNodeStars(
        n.id,
        n.challenges.map((c) => c.id)
      );
      if (stars >= 1) s.add(n.id);
    });
    return s;
  }, [getNodeStars]);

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

  const handleEnterChamber = (nodeId: string) => {
    const unlocked = isNodeUnlocked(nodeId, masteredIds, state.sandboxUnlockAll);
    if (!unlocked) {
      soundEngine.playGentleNudge();
      return;
    }
    setSelectedNodeId(nodeId);
    setChamberNodeId(nodeId);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden flex flex-col bg-[#050816]">
      {/* Top 3A Observatory Command Bar */}
      <header className="fixed top-0 left-0 right-0 z-30 px-3 md:px-5 py-2 flex items-center justify-between gap-2 bg-slate-950/80 backdrop-blur-xl border-b border-slate-800/80">
        {/* Brand & Rank */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-300 via-amber-500 to-indigo-600 flex items-center justify-center shadow-[0_0_20px_rgba(251,191,36,0.4)]">
            <Sparkles className="w-4 h-4 text-slate-950" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm md:text-base font-display font-extrabold tracking-wider text-white">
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
        <nav className="flex items-center gap-1 bg-slate-900/90 border border-slate-800 rounded-2xl p-1">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setView('constellation');
            }}
            className={`flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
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
            onClick={() => {
              soundEngine.playClick();
              setView('dag');
            }}
            className={`flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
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
            onClick={() => {
              soundEngine.playClick();
              setView('bridges');
            }}
            className={`flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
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
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900/90 border border-slate-800 text-xs">
            <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
            <span className="font-mono-tech font-bold text-white">
              {totalStars}/{maxStars}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900/90 border border-slate-800 text-xs">
            <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
            <span className="font-mono-tech font-bold text-cyan-200">
              {state.insightShards}
            </span>
          </div>

          {state.streak > 0 ? (
            <div className="hidden md:flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs font-bold text-amber-300">
              <Flame className="w-3.5 h-3.5" />
              <span>{state.streak}x</span>
            </div>
          ) : null}

          <button
            type="button"
            onClick={toggleSandboxMode}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
              state.sandboxUnlockAll
                ? 'bg-emerald-950/60 border-emerald-400/40 text-emerald-200'
                : 'bg-amber-950/60 border-amber-400/40 text-amber-200'
            }`}
            title="Switch between Open Odyssey Mode (explore any K–12 node freely) and Campaign Mode (unlock strictly via prerequisites)"
          >
            {state.sandboxUnlockAll ? (
              <>
                <Unlock className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Open Odyssey</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Strict Tree</span>
              </>
            )}
          </button>

          <button
            type="button"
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
            <Music className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              soundEngine.setMuted(next);
              if (next) setAmbientOn(false);
            }}
            className="p-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
            title={muted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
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
              masteredIds={masteredIds}
              getNodeStars={getNodeStars}
              sandboxUnlockAll={state.sandboxUnlockAll}
              realmFilter={realmFilter}
              strandFilter={strandFilter}
              isModalOpen={Boolean(chamberNode)}
            />

            {/* Top-Left Realm & Strand Filter Pills */}
            <div className="fixed top-16 left-4 z-20 flex flex-col gap-2 max-w-[92vw] md:max-w-[540px]">
              <div className="prism-panel rounded-2xl p-2 flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono-tech uppercase text-slate-400 px-1.5 flex items-center gap-1">
                  <Layers className="w-3 h-3 text-amber-300" /> Realms:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setRealmFilter('all');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    realmFilter === 'all'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  All K–12
                </button>
                {(['k-2', '3-5', '6-8', '9-12'] as RealmId[]).map((rid) => {
                  const r = REALMS[rid];
                  const active = realmFilter === rid;
                  return (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setRealmFilter(rid);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                        active ? 'text-slate-950 font-bold' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                      style={active ? { backgroundColor: r.color } : undefined}
                    >
                      {r.gradeSpan}
                    </button>
                  );
                })}
              </div>

              <div className="prism-panel rounded-2xl p-2 hidden sm:flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono-tech uppercase text-slate-400 px-1.5">
                  Strands:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setStrandFilter('all');
                  }}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                    strandFilter === 'all'
                      ? 'bg-slate-200 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All
                </button>
                {(Object.keys(STRANDS) as MathStrandId[]).map((sid) => {
                  const st = STRANDS[sid];
                  const active = strandFilter === sid;
                  return (
                    <button
                      key={sid}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setStrandFilter(sid);
                      }}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                        active ? 'text-slate-950 font-bold' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                      style={active ? { backgroundColor: st.color } : undefined}
                    >
                      {st.shortName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Selected Shrine Preview Card */}
            {selectedNode ? (
              <aside className="fixed bottom-4 right-4 md:top-16 md:bottom-auto z-20 w-[calc(100vw-2rem)] sm:w-[360px] prism-panel-gold rounded-2xl p-4 space-y-3 max-h-[62vh] md:max-h-[calc(100vh-5.5rem)] overflow-y-auto">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono-tech uppercase text-amber-300">
                      {selectedNode.gradeLabel} · {selectedNode.code}
                    </div>
                    <h2 className="text-lg font-display font-bold text-white leading-snug">
                      {selectedNode.title}
                    </h2>
                    <div className="text-xs text-slate-400">{selectedNode.subtitle}</div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0 pt-1">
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

                {/* Quick Dependency Pills */}
                <div className="space-y-1.5 pt-1 border-t border-slate-800/80 text-[11px]">
                  <div className="text-cyan-300 font-semibold">
                    Foundations ({getDirectPrerequisites(selectedNode.id).length}):{' '}
                    <span className="text-slate-300 font-normal">
                      {getDirectPrerequisites(selectedNode.id)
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

                {isNodeUnlocked(selectedNode.id, masteredIds, state.sandboxUnlockAll) ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick(1.15);
                      handleEnterChamber(selectedNode.id);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 text-slate-950 font-extrabold text-xs tracking-wide shadow-[0_0_24px_rgba(251,191,36,0.35)] hover:brightness-110 transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-slate-950" />
                    <span>Enter Multi-Dimensional Sanctuary</span>
                  </button>
                ) : (
                  <div className="p-2.5 rounded-xl bg-slate-900/90 border border-amber-500/35 text-xs text-amber-200 text-center">
                    Complete prerequisite foundations first — or click{' '}
                    <button
                      type="button"
                      onClick={toggleSandboxMode}
                      className="underline font-bold text-emerald-300 cursor-pointer"
                    >
                      Open Odyssey
                    </button>{' '}
                    in the top bar!
                  </div>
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
            getNodeStars={getNodeStars}
          />
        ) : null}

        {view === 'bridges' ? (
          <BridgeQuestsView
            completedBridgeQuests={state.completedBridgeQuests}
            onSolveQuest={recordBridgeQuestSolved}
            onOpenNode={handleEnterChamber}
          />
        ) : null}
      </main>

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
          completedChallenges={state.completedChallenges}
          streak={state.streak}
          onMarkLabExplored={markLabExplored}
          onChallengeResult={recordChallengeResult}
          onJumpToNode={(nextId) => {
            setSelectedNodeId(nextId);
            setChamberNodeId(nextId);
          }}
          onClose={() => setChamberNodeId(null)}
        />
      ) : null}
    </div>
  );
};

export default App;
