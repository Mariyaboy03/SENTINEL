import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Edit3, ShieldAlert, CheckCircle2, Clock, X } from 'lucide-react';
import { Layout } from '../components/Layout';
import { apiFetch } from '../lib/api';
import { Ability, Hero, HeroStatus } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { HeroAvatar } from '../components/HeroAvatar';
import {
  HeroStatusBadge,
  MissionStatusBadge,
  PriorityBadge,
} from '../components/StatusBadge';

export function HeroDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, canManageOperations } = useAuth();
  const { addToast } = useToast();

  const [hero, setHero] = useState<Hero | null>(null);
  const [abilities, setAbilities] = useState<Ability[]>([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    alias: '',
    expertise: '',
    description: '',
    abilityIds: [] as string[],
  });

  const loadHero = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [heroRes, abilitiesRes] = await Promise.all([
        apiFetch<{ hero: Hero }>(`/heroes/${id}`),
        apiFetch<{ abilities: Ability[] }>('/abilities'),
      ]);
      setHero(heroRes.hero);
      setAbilities(abilitiesRes.abilities);
      setForm({
        name: heroRes.hero.name,
        alias: heroRes.hero.alias,
        expertise: heroRes.hero.expertise,
        description: heroRes.hero.description,
        abilityIds: heroRes.hero.abilities.map((a) => a.id),
      });
    } catch (err: any) {
      addToast(err.message || 'Failed to load hero profile', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, addToast]);

  useEffect(() => {
    loadHero();
  }, [loadHero]);

  const canEdit = canManageOperations || user?.heroId === hero?.id;

  const handleStatusChange = async (nextStatus: HeroStatus) => {
    if (!hero) return;
    try {
      await apiFetch(`/heroes/${hero.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      addToast(`Availability updated to ${nextStatus.replace('_', ' ')}.`, 'success');
      loadHero();
    } catch (err: any) {
      addToast(err.message || 'Cannot update status', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hero) return;
    setSaving(true);
    try {
      await apiFetch(`/heroes/${hero.id}`, {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      addToast('Hero profile updated.', 'success');
      setEditOpen(false);
      loadHero();
    } catch (err: any) {
      addToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Layout title="Hero Profile">
        <div className="h-48 rounded-xl border border-slate-800 bg-[#0f1623] animate-pulse" />
      </Layout>
    );
  }

  if (!hero) {
    return (
      <Layout title="Hero Not Found">
        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-8 text-center">
          <p className="text-sm text-slate-300">Hero record could not be found.</p>
          <button
            onClick={() => navigate('/heroes')}
            className="mt-4 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950"
          >
            Back to Directory
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout
      title={hero.name}
      subtitle={`${hero.code}${hero.alias ? ` · ${hero.alias}` : ''}`}
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/heroes')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0f1623] px-3 py-2 text-xs font-medium text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Directory
          </button>
          {canEdit && (
            <button
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 px-3 py-2 text-xs font-semibold text-slate-950"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Profile
            </button>
          )}
        </div>
      }
    >
      {/* Profile Header Card */}
      <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <HeroAvatar name={hero.name} avatarUrl={hero.avatarUrl} status={hero.status} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-mono text-sky-400">{hero.code}</span>
                <h2 className="text-xl font-bold text-white">{hero.name}</h2>
                <HeroStatusBadge status={hero.status} />
              </div>
              {hero.alias && <p className="text-sm text-slate-400 mt-0.5">{hero.alias}</p>}
              <p className="mt-3 text-sm text-slate-300 max-w-2xl leading-relaxed">
                {hero.description || 'No operational bio provided.'}
              </p>
              {hero.expertise && (
                <p className="mt-2 text-xs text-slate-400">
                  <span className="font-semibold text-slate-300">Expertise:</span> {hero.expertise}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {hero.abilities.map((ab) => (
                  <span
                    key={ab.id}
                    className="rounded-md border border-sky-500/25 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-300"
                  >
                    {ab.name}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Availability Controls */}
          <div className="rounded-xl border border-slate-800 bg-[#111927] p-4 min-w-[240px]">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Availability & Workload
            </div>
            <div className="grid grid-cols-3 gap-2 text-center mb-4">
              <div className="rounded-lg bg-[#090d16] p-2">
                <div className="text-lg font-bold text-white">{hero.workload.ongoingCount}</div>
                <div className="text-[10px] text-sky-400">Ongoing</div>
              </div>
              <div className="rounded-lg bg-[#090d16] p-2">
                <div className="text-lg font-bold text-white">{hero.workload.pendingCount}</div>
                <div className="text-[10px] text-amber-400">Pending</div>
              </div>
              <div className="rounded-lg bg-[#090d16] p-2">
                <div className="text-lg font-bold text-white">{hero.workload.completedCount}</div>
                <div className="text-[10px] text-emerald-400">Completed</div>
              </div>
            </div>

            {canEdit && (
              <div className="space-y-2">
                {hero.status === 'ON_MISSION' ? (
                  <div className="flex items-start gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 p-2.5 text-[11px] text-sky-300">
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      Status locked to <strong>On Mission</strong> while assigned to ongoing operations.
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleStatusChange('AVAILABLE')}
                      disabled={hero.status === 'AVAILABLE'}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                        hero.status === 'AVAILABLE'
                          ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                          : 'border-slate-700 bg-[#090d16] text-slate-300 hover:border-emerald-500/40'
                      }`}
                    >
                      Available
                    </button>
                    <button
                      onClick={() => handleStatusChange('RESTING')}
                      disabled={hero.status === 'RESTING'}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                        hero.status === 'RESTING'
                          ? 'border-amber-500/40 bg-amber-500/20 text-amber-300'
                          : 'border-slate-700 bg-[#090d16] text-slate-300 hover:border-amber-500/40'
                      }`}
                    >
                      Resting
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Missions Grid */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Current Assigned Missions */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-5">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="h-4 w-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-white">
              Current & Scheduled Missions ({hero.currentMissions.length})
            </h3>
          </div>
          {hero.currentMissions.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              No active or pending missions assigned.
            </p>
          ) : (
            <div className="space-y-2.5">
              {hero.currentMissions.map((m) => (
                <div
                  key={m.id}
                  onClick={() => navigate(`/missions/${m.id}`)}
                  className="cursor-pointer rounded-lg border border-slate-800 bg-[#111927] p-3.5 hover:border-sky-500/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-sky-400">{m.code}</span>
                    <div className="flex items-center gap-2">
                      <PriorityBadge priority={m.priority} />
                      <MissionStatusBadge status={m.status} />
                    </div>
                  </div>
                  <div className="mt-1 text-sm font-medium text-white">{m.title}</div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                    <span>Role: {m.roleInMission}</span>
                    <span>Due {new Date(m.deadline).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Mission History */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-5">
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">
              Completed Mission History ({hero.missionHistory.length})
            </h3>
          </div>
          {hero.missionHistory.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              No completed missions recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {hero.missionHistory.map((m) => (
                <div
                  key={m.id}
                  onClick={() => navigate(`/missions/${m.id}`)}
                  className="cursor-pointer rounded-lg border border-slate-800 bg-[#111927] p-3.5 hover:border-emerald-500/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-emerald-400">{m.code}</span>
                    <PriorityBadge priority={m.priority} />
                  </div>
                  <div className="mt-1 text-sm font-medium text-white">{m.title}</div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                    <span>Role: {m.roleInMission}</span>
                    <span>
                      Completed{' '}
                      {m.completedAt
                        ? new Date(m.completedAt).toLocaleDateString()
                        : '—'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Profile Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0f1623] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">Edit Hero Profile</h2>
              <button onClick={() => setEditOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {canManageOperations && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Hero Name
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Alias</label>
                <input
                  value={form.alias}
                  onChange={(e) => setForm({ ...form, alias: e.target.value })}
                  className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Expertise</label>
                <input
                  value={form.expertise}
                  onChange={(e) => setForm({ ...form, expertise: e.target.value })}
                  className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>
              {canManageOperations && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Abilities
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {abilities.map((ab) => {
                      const selected = form.abilityIds.includes(ab.id);
                      return (
                        <button
                          type="button"
                          key={ab.id}
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              abilityIds: selected
                                ? prev.abilityIds.filter((x) => x !== ab.id)
                                : [...prev.abilityIds, ab.id],
                            }))
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                            selected
                              ? 'border-sky-500 bg-sky-500/20 text-sky-300'
                              : 'border-slate-800 bg-[#090d16] text-slate-400'
                          }`}
                        >
                          {ab.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-sky-500 hover:bg-sky-400 px-4 py-2 text-xs font-semibold text-slate-950"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
