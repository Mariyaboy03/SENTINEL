
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Target,
  Clock,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Users,
  UserCheck,
  Coffee,
  ArrowUpRight,
  Plus,
} from 'lucide-react';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';

import { Layout } from '../components/Layout.jsx';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  HeroStatusBadge,
  MissionStatusBadge,
  PriorityBadge,
} from '../components/StatusBadge';

export function DashboardPage() {
  const { canManageOperations } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/dashboard/stats')
      .then(setStats)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Layout
        title="Operational Dashboard"
        subtitle="Baxter Building Command Telemetry"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-800 bg-[#0f1623] animate-pulse"
            />
          ))}
        </div>
      </Layout>
    );
  }

  if (error || !stats) {
    return (
      <Layout title="Operational Dashboard">
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
          {error || 'Unable to load dashboard telemetry.'}
        </div>
      </Layout>
    );
  }

  const priorityColors = {
    CRITICAL: '#f43f5e',
    HIGH: '#f97316',
    MEDIUM: '#38bdf8',
    LOW: '#64748b',
  };

  return (
    <Layout
      title="Operational Dashboard"
      subtitle="Real-time hero readiness, mission telemetry, and active threat overview"
      actions={
        canManageOperations ? (
          <button
            onClick={() => navigate('/missions?new=1')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors"
          >
            <Plus className="h-4 w-4" />
            New Mission
          </button>
        ) : null
      }
    >
      {/* Mission KPI Cards (Clickable) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">

        {/* Total Missions */}
        <button
          onClick={() => navigate('/missions')}
          className="text-left rounded-xl border border-slate-800 bg-[#0f1623] p-4 hover:border-sky-500/40 transition-colors group"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Total Missions</span>
            <Target className="h-4 w-4 text-sky-400" />
          </div>

          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-white">
              {stats.missionStats.total}
            </span>
            <ArrowUpRight className="h-4 w-4 text-slate-600 group-hover:text-sky-400" />
          </div>
        </button>

        {/* Pending */}
        <button
          onClick={() => navigate('/board?status=PENDING')}
          className="text-left rounded-xl border border-slate-800 bg-[#0f1623] p-4 hover:border-amber-500/40 transition-colors group"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Pending</span>
            <Clock className="h-4 w-4 text-amber-400" />
          </div>

          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-white">
              {stats.missionStats.pending}
            </span>
            <ArrowUpRight className="h-4 w-4 text-slate-600 group-hover:text-amber-400" />
          </div>
        </button>

        {/* Ongoing */}
        <button
          onClick={() => navigate('/board?status=ONGOING')}
          className="text-left rounded-xl border border-slate-800 bg-[#0f1623] p-4 hover:border-sky-500/40 transition-colors group"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Ongoing</span>
            <Activity className="h-4 w-4 text-sky-400" />
          </div>

          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-white">
              {stats.missionStats.ongoing}
            </span>
            <ArrowUpRight className="h-4 w-4 text-slate-600 group-hover:text-sky-400" />
          </div>
        </button>

        {/* Completed */}
        <button
          onClick={() => navigate('/history')}
          className="text-left rounded-xl border border-slate-800 bg-[#0f1623] p-4 hover:border-emerald-500/40 transition-colors group"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>

          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-white">
              {stats.missionStats.completed}
            </span>
            <ArrowUpRight className="h-4 w-4 text-slate-600 group-hover:text-emerald-400" />
          </div>
        </button>

        {/* Critical Active */}
        <button
          onClick={() => navigate('/missions?priority=CRITICAL')}
          className="col-span-2 lg:col-span-1 text-left rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 hover:border-rose-500/50 transition-colors group"
        >
          <div className="flex items-center justify-between text-rose-300">
            <span className="text-xs font-medium">Critical Active</span>
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          </div>

          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-white">
              {stats.missionStats.critical}
            </span>

            <span className="text-[11px] text-rose-300/80">
              {stats.missionStats.highPriority} High+
            </span>
          </div>
        </button>
      </div>

      {/* Hero Availability Strip (Clickable) */}
      <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">

        {/* Total Roster */}
        <button
          onClick={() => navigate('/heroes')}
          className="text-left rounded-xl border border-slate-800 bg-[#0f1623] px-4 py-3.5 hover:border-slate-700 transition-colors"
        >
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Users className="h-4 w-4 text-slate-300" />
            Total Roster
          </div>

          <div className="mt-1 text-xl font-bold text-white">
            {stats.heroStats.total}
          </div>
        </button>

        {/* Available Heroes */}
        <button
          onClick={() => navigate('/heroes?status=AVAILABLE')}
          className="text-left rounded-xl border border-slate-800 bg-[#0f1623] px-4 py-3.5 hover:border-emerald-500/40 transition-colors"
        >
          <div className="flex items-center gap-2 text-xs text-emerald-300">
            <UserCheck className="h-4 w-4 text-emerald-400" />
            Available Heroes
          </div>

          <div className="mt-1 text-xl font-bold text-white">
            {stats.heroStats.available}
          </div>
        </button>

        {/* On Mission */}
        <button
          onClick={() => navigate('/heroes?status=ON_MISSION')}
          className="text-left rounded-xl border border-slate-800 bg-[#0f1623] px-4 py-3.5 hover:border-sky-500/40 transition-colors"
        >
          <div className="flex items-center gap-2 text-xs text-sky-300">
            <Activity className="h-4 w-4 text-sky-400" />
            On Mission
          </div>

          <div className="mt-1 text-xl font-bold text-white">
            {stats.heroStats.onMission}
          </div>
        </button>

        {/* Resting */}
        <button
          onClick={() => navigate('/heroes?status=RESTING')}
          className="text-left rounded-xl border border-slate-800 bg-[#0f1623] px-4 py-3.5 hover:border-amber-500/40 transition-colors"
        >
          <div className="flex items-center gap-2 text-xs text-amber-300">
            <Coffee className="h-4 w-4 text-amber-400" />
            Resting
          </div>

          <div className="mt-1 text-xl font-bold text-white">
            {stats.heroStats.resting}
          </div>
        </button>
      </div>

      {/* Main Grid: Workload + Priority Chart */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Hero Workload Overview */}
        <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-[#0f1623] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Hero Workload & Readiness
              </h2>

              <p className="text-xs text-slate-400">
                Fatigue alert threshold: {stats.fatigueThreshold} active/pending missions
              </p>
            </div>

            <button
              onClick={() => navigate('/heroes')}
              className="text-xs text-sky-400 hover:text-sky-300"
            >
              View Directory →
            </button>
          </div>

          <div className="space-y-3">
            {stats.heroWorkload.map((h) => {
              const pct = Math.min(
                100,
                Math.round(
                  (h.activeMissions /
                    Math.max(3, stats.fatigueThreshold + 1)) *
                    100
                )
              );

              return (
                <div
                  key={h.id}
                  onClick={() => navigate(`/heroes/${h.id}`)}
                  className="cursor-pointer rounded-lg border border-slate-800/80 bg-[#111927] px-3.5 py-2.5 hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[11px] font-mono text-slate-500">
                        {h.code}
                      </span>

                      <span className="truncate text-sm font-medium text-white">
                        {h.name}
                      </span>

                      {h.fatigued && (
                        <span className="rounded bg-rose-500/15 border border-rose-500/30 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                          FATIGUE RISK
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-slate-400">
                        {h.activeMissions} active · {h.completedMissions} done
                      </span>

                      <HeroStatusBadge status={h.status} />
                    </div>
                  </div>

                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        h.fatigued
                          ? 'bg-rose-500'
                          : h.activeMissions > 0
                          ? 'bg-sky-500'
                          : 'bg-emerald-500/40'
                      }`}
                      style={{ width: `${Math.max(pct, 6)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Priority Distribution Chart */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-5 flex flex-col">
          <h2 className="text-sm font-semibold text-white">
            Missions by Priority
          </h2>

          <p className="text-xs text-slate-400 mb-4">
            Distribution across all operations
          </p>

          <div className="flex-1 min-h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.priorityDistribution}>
                <XAxis
                  dataKey="priority"
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                />

                <YAxis
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  allowDecimals={false}
                />

                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f1623',
                    borderColor: '#1e293b',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />

                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {stats.priorityDistribution.map((entry) => (
                    <Cell
                      key={entry.priority}
                      fill={priorityColors[entry.priority] || '#38bdf8'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Grid: Upcoming Deadlines + Recent Activity */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Upcoming Deadlines */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">
              Upcoming Deadlines
            </h2>

            <button
              onClick={() => navigate('/calendar')}
              className="text-xs text-sky-400 hover:text-sky-300"
            >
              Open Calendar →
            </button>
          </div>

          {stats.upcomingDeadlines.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No missions due in the next 7 days.
            </p>
          ) : (
            <div className="space-y-2.5">
              {stats.upcomingDeadlines.map((m) => (
                <div
                  key={m.id}
                  onClick={() => navigate(`/missions/${m.id}`)}
                  className="cursor-pointer flex items-center justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#111927] px-3.5 py-2.5 hover:border-sky-500/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-sky-400">
                        {m.code}
                      </span>

                      <span className="truncate text-sm font-medium text-white">
                        {m.title}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                      <span>
                        Due {new Date(m.deadline).toLocaleString()}
                      </span>

                      {m.overdue && (
                        <span className="text-rose-400 font-semibold">
                          OVERDUE
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <PriorityBadge priority={m.priority} />
                    <MissionStatusBadge status={m.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Command Activity */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-5">
          <h2 className="text-sm font-semibold text-white mb-4">
            Recent Command Activity
          </h2>

          {stats.recentActivity.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No recent activity.
            </p>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {stats.recentActivity.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start gap-3 rounded-lg border border-slate-800/60 bg-[#111927] px-3.5 py-2.5"
                >
                  <div className="mt-1 h-2 w-2 rounded-full bg-sky-400 shrink-0" />

                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-200">
                      {log.details}
                    </p>

                    <div className="mt-1 flex items-center gap-2 text-[10px] font-mono text-slate-500">
                      <span>{log.actorName}</span>
                      <span>•</span>
                      <span>
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
