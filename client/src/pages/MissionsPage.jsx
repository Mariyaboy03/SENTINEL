
import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Plus, Calendar, MapPin } from 'lucide-react';

import { Layout } from '../components/Layout.jsx';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  MissionStatusBadge,
  PriorityBadge,
} from '../components/StatusBadge';
import { HeroAvatar } from '../components/HeroAvatar';
import { CreateMissionModal } from '../components/CreateMissionModal';

export function MissionsPage() {
  const { canManageOperations, isHero } = useAuth();
  const { addToast } = useToast();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [missions, setMissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [statusFilter, setStatusFilter] = useState(
    searchParams.get('status') || ''
  );

  const [priorityFilter, setPriorityFilter] = useState(
    searchParams.get('priority') || ''
  );

  const [mineOnly, setMineOnly] = useState(isHero);

  const [createOpen, setCreateOpen] = useState(
    searchParams.get('new') === '1'
  );

  const loadMissions = useCallback(async () => {
    setLoading(true);

    try {
      const qs = new URLSearchParams();

      if (search) qs.set('search', search);
      if (statusFilter) qs.set('status', statusFilter);
      if (priorityFilter) qs.set('priority', priorityFilter);
      if (mineOnly) qs.set('mine', 'true');

      const res = await apiFetch(`/missions?${qs.toString()}`);

      setMissions(res.missions);
    } catch (err) {
      addToast(err.message || 'Failed to load missions', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter, mineOnly, addToast]);

  useEffect(() => {
    loadMissions();
  }, [loadMissions]);

  return (
    <Layout
      title="Missions"
      subtitle="Create, filter, and coordinate Baxter Building tactical operations"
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
      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search missions by title, code, sector, or hero..."
            className="w-full rounded-lg border border-slate-800 bg-[#0f1623] pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-800 bg-[#0f1623] px-3 py-2 text-sm text-slate-200 focus:border-sky-500 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="ONGOING">Ongoing</option>
          <option value="COMPLETED">Completed</option>
        </select>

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

        {isHero && (
          <button
            onClick={() => setMineOnly((v) => !v)}
            className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
              mineOnly
                ? 'border-sky-500 bg-sky-500/20 text-sky-300'
                : 'border-slate-800 bg-[#0f1623] text-slate-400 hover:text-white'
            }`}
          >
            My Assigned Missions
          </button>
        )}
      </div>

      {/* Loading State */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-slate-800 bg-[#0f1623] animate-pulse"
            />
          ))}
        </div>
      ) : missions.length === 0 ? (
        /* Empty State */
        <div className="rounded-xl border border-dashed border-slate-800 bg-[#0f1623]/50 p-12 text-center">
          <p className="text-sm font-medium text-slate-300">
            No missions found.
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {canManageOperations
              ? 'Adjust your filters or launch a new mission.'
              : 'No missions match your current filter selection.'}
          </p>
        </div>
      ) : (
        /* Mission List */
        <div className="space-y-3">
          {missions.map((m) => (
            <div
              key={m.id}
              onClick={() => navigate(`/missions/${m.id}`)}
              className="cursor-pointer rounded-xl border border-slate-800 bg-[#0f1623] p-4 sm:p-5 hover:border-sky-500/40 transition-colors"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono text-sky-400">
                      {m.code}
                    </span>

                    <h3 className="text-base font-semibold text-white">
                      {m.title}
                    </h3>

                    <PriorityBadge priority={m.priority} />
                    <MissionStatusBadge status={m.status} />
                  </div>

                  <p className="mt-1.5 text-xs text-slate-400 line-clamp-2">
                    {m.description}
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-500" />
                      {m.location}
                    </span>

                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-slate-500" />
                      Deadline: {new Date(m.deadline).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
                  <div className="flex flex-wrap gap-1">
                    {m.requiredAbilities.map((ab) => (
                      <span
                        key={ab.id}
                        className="rounded border border-slate-700/80 bg-[#111927] px-2 py-0.5 text-[10px] text-slate-300"
                      >
                        {ab.name}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {m.assignedHeroes.length === 0 ? (
                      <span className="text-xs text-amber-400">
                        No heroes assigned
                      </span>
                    ) : (
                      <div className="flex items-center -space-x-2">
                        {m.assignedHeroes.map((h) => (
                          <HeroAvatar
                            key={h.heroId}
                            name={h.name}
                            size="sm"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <CreateMissionModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={loadMissions}
      />
    </Layout>
  );
}
