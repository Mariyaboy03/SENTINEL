
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalIcon,
  AlertTriangle,
} from 'lucide-react';

import { Layout } from '../components/Layout.jsx';
import { apiFetch } from '../lib/api';
import { MissionStatusBadge, PriorityBadge } from '../components/StatusBadge';
import { HeroAvatar } from '../components/HeroAvatar';

export function CalendarPage() {
  const navigate = useNavigate();

  const [missions, setMissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [weekOffset, setWeekOffset] = useState(0);

  useEffect(() => {
    apiFetch('/missions')
      .then((res) => setMissions(res.missions))
      .finally(() => setLoading(false));
  }, []);

  // Build 7-day window starting from today + weekOffset * 7
  const startOfWindow = new Date();
  startOfWindow.setHours(0, 0, 0, 0);
  startOfWindow.setDate(startOfWindow.getDate() + weekOffset * 7);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startOfWindow);
    d.setDate(d.getDate() + i);
    return d;
  });

  const endOfWindow = new Date(days[6]);
  endOfWindow.setHours(23, 59, 59, 999);

  // Check if a mission is active or due on a given day
  const getMissionsForDay = (day) => {
    const dayStart = new Date(day);
    dayStart.setHours(0, 0, 0, 0);

    const dayEnd = new Date(day);
    dayEnd.setHours(23, 59, 59, 999);

    return missions.filter((m) => {
      const deadline = new Date(m.deadline);
      const sStart = m.scheduleStart ? new Date(m.scheduleStart) : null;
      const sEnd = m.scheduleEnd ? new Date(m.scheduleEnd) : null;

      const dueToday = deadline >= dayStart && deadline <= dayEnd;

      const scheduledToday =
        sStart && sEnd && sStart <= dayEnd && sEnd >= dayStart;

      return dueToday || scheduledToday;
    });
  };

  // Detect overlapping schedules among non-completed missions
  const scheduledMissions = missions.filter(
    (m) => m.status !== 'COMPLETED' && m.scheduleStart && m.scheduleEnd
  );

  return (
    <Layout
      title="Mission Calendar & Timeline"
      subtitle="7-day operational schedule, deadlines, and concurrent mission windows"
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={() => setWeekOffset((w) => w - 1)}
            className="rounded-lg border border-slate-800 bg-[#0f1623] p-2 text-slate-300 hover:text-white"
            aria-label="Previous week"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            onClick={() => setWeekOffset(0)}
            className="rounded-lg border border-slate-800 bg-[#0f1623] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
          >
            This Week
          </button>

          <button
            onClick={() => setWeekOffset((w) => w + 1)}
            className="rounded-lg border border-slate-800 bg-[#0f1623] p-2 text-slate-300 hover:text-white"
            aria-label="Next week"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      }
    >
      {loading ? (
        <div className="h-72 rounded-xl border border-slate-800 bg-[#0f1623] animate-pulse" />
      ) : (
        <>
          {/* 7-Day Grid */}
          <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
            {days.map((day) => {
              const dayMissions = getMissionsForDay(day);
              const isToday = day.toDateString() === new Date().toDateString();

              return (
                <div
                  key={day.toISOString()}
                  className={`rounded-xl border p-3 min-h-[240px] flex flex-col ${
                    isToday
                      ? 'border-sky-500/50 bg-sky-500/5'
                      : 'border-slate-800 bg-[#0f1623]'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2.5">
                    <div>
                      <div className="text-[11px] font-semibold uppercase text-slate-400">
                        {day.toLocaleDateString(undefined, {
                          weekday: 'short',
                        })}
                      </div>

                      <div className="text-sm font-bold text-white">
                        {day.toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </div>
                    </div>

                    {isToday && (
                      <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                        TODAY
                      </span>
                    )}
                  </div>

                  <div className="space-y-2 flex-1">
                    {dayMissions.length === 0 ? (
                      <p className="text-[11px] text-slate-600 text-center pt-6">
                        Clear
                      </p>
                    ) : (
                      dayMissions.map((m) => (
                        <div
                          key={m.id}
                          onClick={() => navigate(`/missions/${m.id}`)}
                          className="cursor-pointer rounded-lg border border-slate-800 bg-[#111927] p-2 hover:border-sky-500/40 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-mono text-sky-400">
                              {m.code}
                            </span>

                            <PriorityBadge priority={m.priority} />
                          </div>

                          <p className="mt-1 text-xs font-medium text-white line-clamp-2">
                            {m.title}
                          </p>

                          <div className="mt-1.5 flex items-center justify-between">
                            <MissionStatusBadge status={m.status} />

                            <div className="flex -space-x-1.5">
                              {m.assignedHeroes.slice(0, 2).map((h) => (
                                <HeroAvatar
                                  key={h.heroId}
                                  name={h.name}
                                  size="sm"
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Scheduled Windows Table */}
          <div className="mt-6 rounded-xl border border-slate-800 bg-[#0f1623] p-5">
            <div className="flex items-center gap-2 mb-4">
              <CalIcon className="h-4 w-4 text-sky-400" />

              <h2 className="text-sm font-semibold text-white">
                Active Scheduled Mission Windows
              </h2>
            </div>

            {scheduledMissions.length === 0 ? (
              <p className="text-xs text-slate-500">
                No active scheduled windows.
              </p>
            ) : (
              <div className="space-y-2.5">
                {scheduledMissions.map((m) => {
                  const overlaps = scheduledMissions.filter(
                    (other) =>
                      other.id !== m.id &&
                      new Date(m.scheduleStart) < new Date(other.scheduleEnd) &&
                      new Date(other.scheduleStart) < new Date(m.scheduleEnd)
                  );

                  return (
                    <div
                      key={m.id}
                      onClick={() => navigate(`/missions/${m.id}`)}
                      className="cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#111927] px-4 py-3 hover:border-sky-500/40"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono text-sky-400">
                            {m.code}
                          </span>

                          <span className="text-sm font-medium text-white">
                            {m.title}
                          </span>

                          <MissionStatusBadge status={m.status} />
                        </div>

                        <div className="mt-1 text-xs text-slate-400">
                          {new Date(m.scheduleStart).toLocaleString()} →{' '}
                          {new Date(m.scheduleEnd).toLocaleString()}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {overlaps.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-300">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Overlaps {overlaps.map((o) => o.code).join(', ')}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </Layout>
  );
}
