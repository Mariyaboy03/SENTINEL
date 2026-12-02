
import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  Calendar,
  ArrowRight,
  GripVertical,
} from 'lucide-react';

import { Layout } from '../components/Layout.jsx';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PriorityBadge } from '../components/StatusBadge';
import { HeroAvatar } from '../components/HeroAvatar';
import { CreateMissionModal } from '../components/CreateMissionModal';

const COLUMNS = [
  {
    status: 'PENDING',
    label: 'Pending',
    accent: 'border-amber-500/30',
    dot: 'bg-amber-400',
  },
  {
    status: 'ONGOING',
    label: 'Ongoing',
    accent: 'border-sky-500/30',
    dot: 'bg-sky-400',
  },
  {
    status: 'COMPLETED',
    label: 'Completed',
    accent: 'border-emerald-500/30',
    dot: 'bg-emerald-400',
  },
];

export function MissionBoardPage() {
  const { canManageOperations, isHero, user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [missions, setMissions] = useState([]);
  const [heroes, setHeroes] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState(
    searchParams.get('priority') || ''
  );
  const [heroFilter, setHeroFilter] = useState('');
  const [deadlineFilter, setDeadlineFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [draggedMissionId, setDraggedMissionId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  const loadBoard = useCallback(async () => {
    setLoading(true);

    try {
      const qs = new URLSearchParams();

      if (search) qs.set('search', search);
      if (priorityFilter) qs.set('priority', priorityFilter);
      if (heroFilter) qs.set('heroId', heroFilter);
      if (deadlineFilter) qs.set('deadlineFilter', deadlineFilter);

      const [mRes, hRes] = await Promise.all([
        apiFetch(`/missions?${qs.toString()}`),
        apiFetch('/heroes'),
      ]);

      setMissions(mRes.missions);
      setHeroes(hRes.heroes);
    } catch (err) {
      addToast(err.message || 'Failed to load mission board', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, priorityFilter, heroFilter, deadlineFilter, addToast]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const handleTransition = async (mission, nextStatus) => {
    if (mission.status === nextStatus) return;

    try {
      await apiFetch(`/missions/${mission.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });

      addToast(
        `${mission.code} moved to ${nextStatus}. Hero availability updated.`,
        'success'
      );

      loadBoard();
    } catch (err) {
      addToast(err.message || 'Invalid status transition', 'error');
    }
  };

  const canMoveCard = (m) => {
    if (canManageOperations) return true;

    if (isHero && user?.heroId) {
      return m.assignedHeroes.some(
        (h) => h.heroId === user.heroId
      );
    }

    return false;
  };

  const onDropColumn = async (targetStatus) => {
    setDragOverCol(null);

    if (!draggedMissionId) return;

    const mission = missions.find(
      (m) => m.id === draggedMissionId
    );

    setDraggedMissionId(null);

    if (!mission) return;

    await handleTransition(mission, targetStatus);
  };

  return (
    <Layout
      title="Central Mission Board"
      subtitle="Drag-and-drop operational board with live status & hero availability synchronization"
      actions={
        canManageOperations ? (
          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 px-3.5 py-2 text-xs font-semibold text-slate-950"
          >
            <Plus className="h-4 w-4" />
            Create Mission
          </button>
        ) : null
      }
    >
      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search mission title, code, hero..."
            className="w-full rounded-lg border border-slate-800 bg-[#0f1623] pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-lg border border-slate-800 bg-[#0f1623] px-3 py-2 text-sm text-slate-200 focus:border-sky-500 focus:outline-none"
        >
          <option value="">All Priorities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>

        <select
          value={heroFilter}
          onChange={(e) => setHeroFilter(e.target.value)}
          className="rounded-lg border border-slate-800 bg-[#0f1623] px-3 py-2 text-sm text-slate-200 focus:border-sky-500 focus:outline-none"
        >
          <option value="">All Assigned Heroes</option>

          {heroes.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name} ({h.code})
            </option>
          ))}
        </select>

        <select
          value={deadlineFilter}
          onChange={(e) => setDeadlineFilter(e.target.value)}
          className="rounded-lg border border-slate-800 bg-[#0f1623] px-3 py-2 text-sm text-slate-200 focus:border-sky-500 focus:outline-none"
        >
          <option value="">Any Deadline</option>
          <option value="upcoming">Due Within 7 Days</option>
          <option value="overdue">Overdue</option>
        </select>
      </div>

      {/* Kanban Columns */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-96 rounded-xl border border-slate-800 bg-[#0f1623] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {COLUMNS.map((col) => {
            const colMissions = missions.filter(
              (m) => m.status === col.status
            );

            const isOver = dragOverCol === col.status;

            return (
              <div
                key={col.status}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(col.status);
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={() => onDropColumn(col.status)}
                className={`rounded-xl border bg-[#0c121e] p-4 min-h-[420px] transition-colors ${
                  isOver
                    ? 'border-sky-400 bg-sky-500/5'
                    : `border-slate-800 ${col.accent}`
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${col.dot}`}
                    />

                    <h2 className="text-sm font-semibold text-white uppercase tracking-wide">
                      {col.label}
                    </h2>
                  </div>

                  <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-mono text-slate-300">
                    {colMissions.length}
                  </span>
                </div>

                {colMissions.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
                    No {col.label.toLowerCase()} missions.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {colMissions.map((m) => {
                      const draggable = canMoveCard(m);

                      const isOverdue =
                        m.status !== 'COMPLETED' &&
                        new Date(m.deadline) < new Date();

                      return (
                        <div
                          key={m.id}
                          draggable={draggable}
                          onDragStart={() => setDraggedMissionId(m.id)}
                          onDragEnd={() => {
                            setDraggedMissionId(null);
                            setDragOverCol(null);
                          }}
                          onClick={() => navigate(`/missions/${m.id}`)}
                          className={`cursor-pointer rounded-xl border border-slate-800 bg-[#0f1623] p-4 hover:border-sky-500/40 transition-all ${
                            draggedMissionId === m.id
                              ? 'opacity-50'
                              : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              {draggable && (
                                <GripVertical className="h-3.5 w-3.5 text-slate-600" />
                              )}

                              <span className="text-[11px] font-mono text-sky-400">
                                {m.code}
                              </span>
                            </div>

                            <PriorityBadge priority={m.priority} />
                          </div>

                          <h3 className="mt-2 text-sm font-semibold text-white leading-snug">
                            {m.title}
                          </h3>

                          {/* Required Abilities */}
                          {m.requiredAbilities.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1">
                              {m.requiredAbilities.map((ab) => (
                                <span
                                  key={ab.id}
                                  className="rounded border border-slate-800 bg-[#111927] px-1.5 py-0.5 text-[10px] text-slate-300"
                                >
                                  {ab.name}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Deadline */}
                          <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400">
                            <Calendar className="h-3.5 w-3.5 text-slate-500" />

                            <span>
                              {new Date(m.deadline).toLocaleString()}
                            </span>

                            {isOverdue && (
                              <span className="ml-auto text-[10px] font-semibold text-rose-400">
                                OVERDUE
                              </span>
                            )}
                          </div>

                          {/* Assigned Heroes + Quick Status Button */}
                          <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                            <div className="flex items-center -space-x-2">
                              {m.assignedHeroes.length === 0 ? (
                                <span className="text-[11px] text-amber-400/90">
                                  Unassigned
                                </span>
                              ) : (
                                m.assignedHeroes.slice(0, 4).map((h) => (
                                  <HeroAvatar
                                    key={h.heroId}
                                    name={h.name}
                                    avatarUrl={h.avatarUrl}
                                    size="sm"
                                  />
                                ))
                              )}

                              {m.assignedHeroes.length > 4 && (
                                <span className="pl-3 text-[11px] text-slate-400">
                                  +{m.assignedHeroes.length - 4}
                                </span>
                              )}
                            </div>

                            {draggable && m.status === 'PENDING' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTransition(m, 'ONGOING');
                                }}
                                className="inline-flex items-center gap-1 rounded-md bg-sky-500/15 border border-sky-500/30 px-2 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/25"
                              >
                                Start <ArrowRight className="h-3 w-3" />
                              </button>
                            )}

                            {canManageOperations && m.status === 'ONGOING' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTransition(m, 'COMPLETED');
                                }}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25"
                              >
                                Complete <ArrowRight className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <CreateMissionModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={loadBoard}
      />
    </Layout>
  );
}
