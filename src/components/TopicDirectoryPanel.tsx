import React, { useId, useMemo, useState } from 'react';
import { ConceptNode, MathStrandId, RealmId } from '../types/curriculum';
import { ALL_CONCEPTS, isNodeUnlocked } from '../data/dependencyGraph';
import { REALMS, STRANDS } from '../data/realmsAndStrands';
import { soundEngine } from '../audio/soundEngine';
import {
  ChevronDown,
  ChevronUp,
  Layers,
  Lock,
  Play,
  Search,
  Star,
  X,
} from 'lucide-react';

interface TopicDirectoryPanelProps {
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onEnterChamber: (nodeId: string, triggerEl?: HTMLElement | null) => void;
  assessedNodeIds: ReadonlySet<string>;
  getNodeStars: (nodeId: string, challengeIds: string[]) => number;
  sandboxUnlockAll: boolean;
  realmFilter: RealmId | 'all';
  onChangeRealmFilter: (realm: RealmId | 'all') => void;
  strandFilter: MathStrandId | 'all';
  onChangeStrandFilter: (strand: MathStrandId | 'all') => void;
}

const GRADE_OPTIONS: { value: string; label: string; floorGrade: number | 'all' }[] = [
  { value: 'all', label: 'All Grades (K–12)', floorGrade: 'all' },
  { value: '0', label: 'Kindergarten', floorGrade: 0 },
  { value: '1', label: 'Grade 1', floorGrade: 1 },
  { value: '2', label: 'Grade 2', floorGrade: 2 },
  { value: '3', label: 'Grade 3', floorGrade: 3 },
  { value: '4', label: 'Grade 4', floorGrade: 4 },
  { value: '5', label: 'Grade 5', floorGrade: 5 },
  { value: '6', label: 'Grade 6', floorGrade: 6 },
  { value: '7', label: 'Grade 7', floorGrade: 7 },
  { value: '8', label: 'Grade 8', floorGrade: 8 },
  { value: '9', label: 'Grade 9', floorGrade: 9 },
  { value: '10', label: 'Grade 10', floorGrade: 10 },
  { value: '11', label: 'Grade 11', floorGrade: 11 },
  { value: '12', label: 'Grade 12', floorGrade: 12 },
];

export const TopicDirectoryPanel: React.FC<TopicDirectoryPanelProps> = ({
  selectedNodeId,
  onSelectNode,
  onEnterChamber,
  assessedNodeIds,
  getNodeStars,
  sandboxUnlockAll,
  realmFilter,
  onChangeRealmFilter,
  strandFilter,
  onChangeStrandFilter,
}) => {
  const searchInputId = useId();
  const gradeSelectId = useId();
  const [query, setQuery] = useState<string>('');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [listExpanded, setListExpanded] = useState<boolean>(true);

  const matchingTopics: ConceptNode[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const numericGrade = gradeFilter === 'all' ? null : Number(gradeFilter);

    return ALL_CONCEPTS.filter((node) => {
      if (realmFilter !== 'all' && node.realm !== realmFilter) return false;
      if (strandFilter !== 'all' && node.strand !== strandFilter) return false;
      if (numericGrade !== null && Math.floor(node.gradeOrder) !== numericGrade) {
        return false;
      }
      if (!q) return true;
      const haystack = `${node.title} ${node.subtitle} ${node.gradeLabel} ${node.code} ${STRANDS[node.strand].name} ${node.coreQuestion}`.toLowerCase();
      return haystack.includes(q);
    }).sort((a, b) => a.gradeOrder - b.gradeOrder);
  }, [query, realmFilter, strandFilter, gradeFilter]);

  return (
    <section
      aria-label="Curriculum Topic Navigator"
      className="fixed top-14 left-2 right-2 sm:left-4 sm:right-auto z-20 sm:w-[395px] md:w-[430px] flex flex-col gap-1.5 max-h-[46vh] md:max-h-[calc(100vh-4.75rem)]"
    >
      {/* Search + Grade Selector + Expand/Collapse */}
      <div className="prism-panel rounded-2xl p-2.5 space-y-2">
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <label htmlFor={searchInputId} className="sr-only">
              Search K–12 topics
            </label>
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id={searchInputId}
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!listExpanded) setListExpanded(true);
              }}
              placeholder="Search K–12 topics (e.g. integrals, fractions)..."
              className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-slate-950/85 border border-slate-700/80 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear topic search"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          <label htmlFor={gradeSelectId} className="sr-only">
            Filter by grade level
          </label>
          <select
            id={gradeSelectId}
            aria-label="Filter by grade level"
            value={gradeFilter}
            onChange={(e) => {
              soundEngine.playClick();
              const next = e.target.value;
              setGradeFilter(next);
              if (next !== 'all') {
                onChangeRealmFilter('all');
              }
              if (!listExpanded) setListExpanded(true);
            }}
            className="px-2 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700/80 text-[11px] font-semibold text-slate-200 focus:outline-none focus:border-amber-400 cursor-pointer"
          >
            {GRADE_OPTIONS.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-expanded={listExpanded}
            aria-label={listExpanded ? 'Collapse topic list' : 'Expand topic list'}
            onClick={() => setListExpanded((v) => !v)}
            className="p-1.5 rounded-xl bg-slate-900 border border-slate-700/80 text-slate-300 hover:text-white cursor-pointer"
          >
            {listExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Realm Filter Pills */}
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by developmental realm">
          <span className="text-[10px] font-mono-tech uppercase text-slate-400 px-1 flex items-center gap-1">
            <Layers className="w-3 h-3 text-amber-300" /> Realms:
          </span>
          <button
            type="button"
            aria-pressed={realmFilter === 'all'}
            onClick={() => {
              soundEngine.playClick();
              onChangeRealmFilter('all');
            }}
            className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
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
                aria-pressed={active}
                onClick={() => {
                  soundEngine.playClick();
                  setGradeFilter('all');
                  onChangeRealmFilter(rid);
                }}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  active ? 'text-slate-950 font-bold' : 'text-slate-300 hover:bg-slate-800'
                }`}
                style={active ? { backgroundColor: r.color } : undefined}
              >
                {r.gradeSpan}
              </button>
            );
          })}
        </div>

        {/* Strand Filter Pills — visible on ALL viewports including 390x844 */}
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by mathematical strand">
          <span className="text-[10px] font-mono-tech uppercase text-slate-400 px-1">
            Strands:
          </span>
          <button
            type="button"
            aria-pressed={strandFilter === 'all'}
            onClick={() => {
              soundEngine.playClick();
              onChangeStrandFilter('all');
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
                aria-pressed={active}
                onClick={() => {
                  soundEngine.playClick();
                  onChangeStrandFilter(sid);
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

      {/* Deterministic Keyboard-Accessible Topic List (independent of 3D camera or WebGL) */}
      {listExpanded ? (
        <div className="prism-panel rounded-2xl p-2 flex-1 min-h-0 overflow-y-auto">
          <div className="flex items-center justify-between px-2 pb-1.5 text-[10px] font-mono-tech uppercase text-slate-400">
            <span>Topic Directory ({matchingTopics.length})</span>
            <span>Deterministic K–12 Index</span>
          </div>

          {matchingTopics.length === 0 ? (
            <div className="p-3 text-xs text-slate-400 text-center">
              No topics match the current search and filters.
            </div>
          ) : (
            <ul className="space-y-1" aria-label="Matching curriculum topics">
              {matchingTopics.map((node) => {
                const isSelected = selectedNodeId === node.id;
                const unlocked = isNodeUnlocked(
                  node.id,
                  assessedNodeIds,
                  sandboxUnlockAll
                );
                const stars = getNodeStars(
                  node.id,
                  node.challenges.map((c) => c.id)
                );

                return (
                  <li
                    key={node.id}
                    className={`rounded-xl border px-2 py-1.5 flex items-center justify-between gap-1.5 transition ${
                      isSelected
                        ? 'bg-amber-400/15 border-amber-300/70'
                        : 'bg-slate-950/55 border-slate-800/80 hover:border-slate-600'
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        soundEngine.playNodeSelect(node.gradeOrder);
                        onSelectNode(node.id);
                      }}
                      className="flex-1 min-w-0 text-left flex items-center gap-2 cursor-pointer"
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: node.accentColor }}
                      />
                      <span className="text-[10px] font-mono-tech text-slate-400 shrink-0">
                        {node.gradeOrder === 0 ? 'K' : `G${Math.floor(node.gradeOrder)}`}
                      </span>
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {node.title}
                      </span>
                      {stars > 0 ? (
                        <span
                          className="flex items-center gap-0.5 text-[10px] text-amber-300 shrink-0"
                          aria-label={`${stars} of 3 stars`}
                        >
                          <Star className="w-3 h-3 fill-amber-300" />
                          {stars}
                        </span>
                      ) : null}
                    </button>

                    <button
                      type="button"
                      aria-label={
                        unlocked
                          ? `Open ${node.title}`
                          : `View prerequisites for ${node.title}`
                      }
                      onClick={(e) => {
                        soundEngine.playClick(1.1);
                        onEnterChamber(node.id, e.currentTarget);
                      }}
                      className={`shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        unlocked
                          ? 'bg-amber-400 text-slate-950 hover:brightness-110'
                          : 'bg-slate-800 border border-amber-400/40 text-amber-200 hover:border-amber-300'
                      }`}
                    >
                      {unlocked ? (
                        <>
                          <Play className="w-3 h-3 fill-slate-950" />
                          <span>Open</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3" />
                          <span>Locked</span>
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
};
