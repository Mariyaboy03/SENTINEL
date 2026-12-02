
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, CheckCircle2, Calendar, MapPin } from 'lucide-react';

import { Layout } from '../components/Layout.jsx';
import { apiFetch } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { PriorityBadge } from '../components/StatusBadge';
import { HeroAvatar } from '../components/HeroAvatar';

export function HistoryPage() {
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [missions, setMissions] = useState([]);
  const [heroes, setHeroes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [heroFilter, setHeroFilter] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);

    try {
      const qs = new URLSearchParams();

      if (search) qs.set('search', search);
      if (priorityFilter) qs.set('priority', priorityFilter);
      if (heroFilter) qs.set('heroId', heroFilter);

      const [mRes, hRes] = await Promise.all([
        apiFetch(`/missions/history?${qs.toString()}`),
        apiFetch('/heroes'),
      ]);

      setMissions(mRes.missions);
      setHeroes(hRes.heroes);
    } catch (err) {
      addToast(err.message || 'Failed to load mission history', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, priorityFilter, heroFilter, addToast]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <Layout
      title="Mission History"
      subtitle="Permanent archive of completed operations, debriefs, and participating strike teams"
    >
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search completed missions by title, code, sector, or hero..."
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
          <option value="">All Heroes</option>

          {heroes.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name} ({h.code})
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-800 bg-[#0f1623] animate-pulse"
            />
          ))}
        </div>
      ) : missions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-[#0f1623]/50 p-12 text-center">
          <p className="text-sm font-medium text-slate-300">
            No historical missions found.
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Completed missions are automatically preserved here for operational review.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {missions.map((m) => (
            <div
              key={m.id}
              onClick={() => navigate(`/missions/${m.id}`)}
              className="cursor-pointer rounded-xl border border-slate-800 bg-[#0f1623] p-5 hover:border-emerald-500/40 transition-colors"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />

                    <span className="text-xs font-mono text-emerald-400">
                      {m.code}
                    </span>

                    <h3 className="text-base font-semibold text-white">
                      {m.title}
                    </h3>

                    <PriorityBadge priority={m.priority} />
                  </div>

                  <p className="text-xs text-slate-400">
                    {m.description}
                  </p>

                  {m.completionNotes && (
                    <div className="mt-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-200/90">
                      <span className="font-semibold text-emerald-300">
                        Debrief:{' '}
                      </span>
                      {m.completionNotes}
                    </div>
                  )}

                  <div className="pt-1 flex flex-wrap gap-4 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-500" />
                      {m.location}
                    </span>

                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-slate-500" />

                      Completed:{' '}
                      {m.completedAt
                        ? new Date(m.completedAt).toLocaleString()
                        : new Date(m.updatedAt).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
                  <div className="text-[11px] font-medium text-slate-400">
                    Strike Team
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {m.assignedHeroes.map((h) => (
                      <div
                        key={h.heroId}
                        className="flex items-center gap-1.5 rounded-full border border-slate-800 bg-[#111927] pr-2.5 pl-1 py-0.5"
                      >
                        <HeroAvatar name={h.name} size="sm" />

                        <span className="text-xs text-slate-200">
                          {h.name}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Layout>
  );
}
