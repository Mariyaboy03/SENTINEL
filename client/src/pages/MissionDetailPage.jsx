
import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Edit3,
  Trash2,
  UserPlus,
  UserMinus,
  Sparkles,
  AlertTriangle,
  ShieldX,
  CheckCircle2,
  Play,
  RotateCcw,
} from 'lucide-react';

import { Layout } from '../components/Layout.jsx';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  HeroStatusBadge,
  MissionStatusBadge,
  PriorityBadge,
} from '../components/StatusBadge';
import { HeroAvatar } from '../components/HeroAvatar';
import { CreateMissionModal } from '../components/CreateMissionModal';

export function MissionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { user, canManageOperations, isHero } = useAuth();
  const { addToast } = useToast();

  const [mission, setMission] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);

  const [progressNotes, setProgressNotes] = useState('');
  const [completionNotes, setCompletionNotes] = useState('');
  const [roleInMission, setRoleInMission] = useState('Operative');
  const [assigningId, setAssigningId] = useState(null);

  const loadData = useCallback(async () => {
    if (!id) return;

    setLoading(true);

    try {
      const [mRes, rRes] = await Promise.all([
        apiFetch(`/missions/${id}`),
        apiFetch(`/assignments/recommendations/${id}`),
      ]);

      setMission(mRes.mission);
      setRecommendations(rRes.recommendations);
      setProgressNotes(mRes.mission.progressNotes || '');
      setCompletionNotes(mRes.mission.completionNotes || '');
    } catch (err) {
      addToast(err.message || 'Failed to load mission details', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isAssignedHero =
    isHero &&
    user?.heroId &&
    mission?.assignedHeroes.some(
      (h) => h.heroId === user.heroId
    );

  const handleStatusChange = async (nextStatus) => {
    if (!mission) return;

    try {
      await apiFetch(`/missions/${mission.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          progressNotes,
          completionNotes,
        }),
      });

      addToast(
        `Mission ${mission.code} updated to ${nextStatus}.`,
        'success'
      );

      loadData();
    } catch (err) {
      addToast(err.message || 'Failed to update mission status', 'error');
    }
  };

  const handleSaveNotes = async () => {
    if (!mission) return;

    try {
      await apiFetch(`/missions/${mission.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: mission.status,
          progressNotes,
          completionNotes,
        }),
      });

      addToast('Mission notes saved.', 'success');
      loadData();
    } catch (err) {
      addToast(err.message || 'Failed to save notes', 'error');
    }
  };

  const handleAssign = async (rec) => {
    if (!mission) return;

    if (rec.softWarnings.length > 0) {
      const proceed = window.confirm(
        `Warning for ${rec.name}:\n- ${rec.softWarnings.join('\n- ')}\n\nProceed with assignment?`
      );

      if (!proceed) return;
    }

    setAssigningId(rec.heroId);

    try {
      await apiFetch('/assignments', {
        method: 'POST',
        body: JSON.stringify({
          missionId: mission.id,
          heroIds: [rec.heroId],
          roleInMission: roleInMission || 'Operative',
        }),
      });

      addToast(`${rec.name} assigned to ${mission.code}.`, 'success');
      loadData();
    } catch (err) {
      addToast(err.message || 'Assignment blocked', 'error');
    } finally {
      setAssigningId(null);
    }
  };

  const handleRemoveHero = async (heroId, heroName) => {
    if (!mission) return;

    if (!window.confirm(`Remove ${heroName} from ${mission.code}?`)) {
      return;
    }

    try {
      await apiFetch(`/assignments/${mission.id}/${heroId}`, {
        method: 'DELETE',
      });

      addToast(`${heroName} removed from mission.`, 'info');
      loadData();
    } catch (err) {
      addToast(err.message || 'Failed to remove hero', 'error');
    }
  };

  const handleDeleteMission = async () => {
    if (!mission) return;

    if (
      !window.confirm(
        `Permanently delete mission ${mission.code} (${mission.title})?`
      )
    ) {
      return;
    }

    try {
      await apiFetch(`/missions/${mission.id}`, {
        method: 'DELETE',
      });

      addToast(`Mission ${mission.code} deleted.`, 'info');
      navigate('/board');
    } catch (err) {
      addToast(err.message || 'Failed to delete mission', 'error');
    }
  };

  if (loading) {
    return (
      <Layout title="Mission Command">
        <div className="h-64 rounded-xl border border-slate-800 bg-[#0f1623] animate-pulse" />
      </Layout>
    );
  }

  if (!mission) {
    return (
      <Layout title="Mission Not Found">
        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-8 text-center">
          <p className="text-sm text-slate-300">
            Mission could not be found.
          </p>

          <button
            onClick={() => navigate('/board')}
            className="mt-4 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950"
          >
            Back to Mission Board
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout
      title={`${mission.code}: ${mission.title}`}
      subtitle={`Sector: ${mission.location}`}
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/board')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0f1623] px-3 py-2 text-xs font-medium text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Board
          </button>

          {canManageOperations && (
            <>
              <button
                onClick={() => setEditOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0f1623] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-500/50"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit
              </button>

              <button
                onClick={handleDeleteMission}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </>
          )}
        </div>
      }
    >
      {/* Top Overview + Status Controls */}
      <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="space-y-3 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-mono text-sky-400">
                {mission.code}
              </span>

              <PriorityBadge priority={mission.priority} />
              <MissionStatusBadge status={mission.status} />
            </div>

            <p className="text-sm text-slate-200 leading-relaxed">
              {mission.description}
            </p>

            <div className="flex flex-wrap gap-4 text-xs text-slate-400 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-500" />
                {mission.location}
              </span>

              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-slate-500" />
                Deadline: {new Date(mission.deadline).toLocaleString()}
              </span>

              {mission.scheduleStart && mission.scheduleEnd && (
                <span className="inline-flex items-center gap-1.5 text-sky-300/90">
                  Window: {new Date(mission.scheduleStart).toLocaleString()} →{' '}
                  {new Date(mission.scheduleEnd).toLocaleString()}
                </span>
              )}
            </div>

            <div className="pt-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-2">
                Required Abilities:
              </span>

              {mission.requiredAbilities.length === 0 ? (
                <span className="text-xs text-slate-500">
                  None specified
                </span>
              ) : (
                <div className="inline-flex flex-wrap gap-1.5 mt-1">
                  {mission.requiredAbilities.map((ab) => (
                    <span
                      key={ab.id}
                      className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-xs font-medium text-sky-300"
                    >
                      {ab.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Status Transition Panel */}
          <div className="rounded-xl border border-slate-800 bg-[#111927] p-4 min-w-[260px] space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Mission Status Control
            </div>

            {(canManageOperations || isAssignedHero) && (
              <div className="flex flex-wrap gap-2">
                {mission.status === 'PENDING' && (
                  <button
                    onClick={() => handleStatusChange('ONGOING')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 px-3 py-2 text-xs font-semibold text-slate-950"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Start Mission
                  </button>
                )}

                {canManageOperations && mission.status === 'ONGOING' && (
                  <>
                    <button
                      onClick={() => handleStatusChange('COMPLETED')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 py-2 text-xs font-semibold text-slate-950"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Complete
                    </button>

                    <button
                      onClick={() => handleStatusChange('PENDING')}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Pause
                    </button>
                  </>
                )}

                {canManageOperations && mission.status === 'COMPLETED' && (
                  <button
                    onClick={() => handleStatusChange('PENDING')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reopen Mission
                  </button>
                )}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Field Progress Notes
              </label>

              <textarea
                rows={2}
                disabled={!canManageOperations && !isAssignedHero}
                value={progressNotes}
                onChange={(e) => setProgressNotes(e.target.value)}
                placeholder="Live field status..."
                className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none disabled:opacity-60"
              />
            </div>

            {canManageOperations && (
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Completion Debrief Notes
                </label>

                <textarea
                  rows={2}
                  value={completionNotes}
                  onChange={(e) => setCompletionNotes(e.target.value)}
                  placeholder="Summary upon completion..."
                  className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                />
              </div>
            )}

            {(canManageOperations || isAssignedHero) && (
              <button
                onClick={handleSaveNotes}
                className="w-full rounded-lg border border-slate-700 bg-[#090d16] py-1.5 text-xs font-medium text-slate-300 hover:border-sky-500/50 hover:text-white"
              >
                Save Notes
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Team & Assignment Grid */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Assigned Team */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0f1623] p-5">
          <h2 className="text-sm font-semibold text-white mb-4">
            Assigned Strike Team ({mission.assignedHeroes.length})
          </h2>

          {mission.assignedHeroes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
              No heroes assigned yet. Select recommended heroes from the assignment panel.
            </div>
          ) : (
            <div className="space-y-3">
              {mission.assignedHeroes.map((h) => (
                <div
                  key={h.heroId}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#111927] p-3"
                >
                  <div
                    onClick={() => navigate(`/heroes/${h.heroId}`)}
                    className="flex items-center gap-3 min-w-0 cursor-pointer"
                  >
                    <HeroAvatar
                      name={h.name}
                      status={h.status}
                      size="md"
                    />

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono text-sky-400">
                          {h.code}
                        </span>

                        <span className="truncate text-sm font-medium text-white">
                          {h.name}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-400">
                        Role: {h.roleInMission}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <HeroStatusBadge status={h.status} />

                    {canManageOperations && mission.status !== 'COMPLETED' && (
                      <button
                        onClick={() => handleRemoveHero(h.heroId, h.name)}
                        className="rounded-md border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                        title="Remove from mission"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Mission Activity Log */}
          <div className="mt-6 pt-5 border-t border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Mission Audit Trail
            </h3>

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {(mission.activityLogs || []).length === 0 ? (
                <p className="text-xs text-slate-500">
                  No activity logged yet.
                </p>
              ) : (
                (mission.activityLogs || []).map((log) => (
                  <div
                    key={log.id}
                    className="text-xs text-slate-300 border-l-2 border-sky-500/40 pl-2.5 py-0.5"
                  >
                    <p>{log.details}</p>

                    <p className="text-[10px] font-mono text-slate-500">
                      {log.actorName} · {new Date(log.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Best-Fit Hero Recommendations & Assignment Panel */}
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0f1623] p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-sky-400" />

                <h2 className="text-sm font-semibold text-white">
                  Best-Fit Hero Recommendations & Assignment
                </h2>
              </div>

              <p className="text-xs text-slate-400">
                Ranked by ability match, availability, schedule conflicts, and workload
              </p>
            </div>

            {canManageOperations && mission.status !== 'COMPLETED' && (
              <input
                value={roleInMission}
                onChange={(e) => setRoleInMission(e.target.value)}
                placeholder="Mission Role (e.g. Strike Lead)"
                className="rounded-lg border border-slate-800 bg-[#090d16] px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none sm:w-48"
              />
            )}
          </div>

          <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
            {recommendations.map((rec) => {
              const alreadyAssigned = mission.assignedHeroes.some(
                (h) => h.heroId === rec.heroId
              );

              if (alreadyAssigned) return null;

              return (
                <div
                  key={rec.heroId}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    rec.eligible
                      ? 'border-slate-800 bg-[#111927] hover:border-sky-500/40'
                      : 'border-rose-500/20 bg-rose-950/10 opacity-80'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <HeroAvatar
                        name={rec.name}
                        status={rec.status}
                        size="md"
                      />

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-mono text-sky-400">
                            {rec.code}
                          </span>

                          <span className="text-sm font-semibold text-white">
                            {rec.name}
                          </span>

                          <HeroStatusBadge status={rec.status} />

                          {rec.eligible && (
                            <span className="rounded-md bg-sky-500/15 border border-sky-500/30 px-2 py-0.5 text-[11px] font-mono font-semibold text-sky-300">
                              Match {rec.score}%
                            </span>
                          )}
                        </div>

                        <p className="mt-1 text-xs text-slate-400">
                          {rec.explanation}
                        </p>
                      </div>
                    </div>

                    {canManageOperations && mission.status !== 'COMPLETED' && (
                      <button
                        disabled={!rec.eligible || assigningId === rec.heroId}
                        onClick={() => handleAssign(rec)}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold shrink-0 transition-colors ${
                          rec.eligible
                            ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <UserPlus className="h-3.5 w-3.5" />

                        {assigningId === rec.heroId
                          ? 'Assigning...'
                          : 'Assign'}
                      </button>
                    )}
                  </div>

                  {/* Matching / Missing Abilities */}
                  {(rec.matchingAbilities.length > 0 ||
                    rec.missingAbilities.length > 0) && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {rec.matchingAbilities.map((ab) => (
                        <span
                          key={ab}
                          className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300"
                        >
                          ✓ {ab}
                        </span>
                      ))}

                      {rec.missingAbilities.map((ab) => (
                        <span
                          key={ab}
                          className="rounded border border-slate-700 bg-[#090d16] px-2 py-0.5 text-[10px] text-slate-500"
                        >
                          Missing: {ab}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Hard Conflicts */}
                  {rec.hardConflicts.length > 0 && (
                    <div className="mt-2 flex items-start gap-1.5 text-[11px] text-rose-300">
                      <ShieldX className="h-3.5 w-3.5 shrink-0 mt-0.5 text-rose-400" />

                      <span>{rec.hardConflicts.join(' ')}</span>
                    </div>
                  )}

                  {/* Soft Warnings */}
                  {rec.eligible && rec.softWarnings.length > 0 && (
                    <div className="mt-2 flex items-start gap-1.5 text-[11px] text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-400" />

                      <span>{rec.softWarnings.join(' ')}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <CreateMissionModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={loadData}
        mission={mission}
      />
    </Layout>
  );
}
