
import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  LayoutGrid,
  List,
  X,
  Briefcase,
  CheckCircle,
} from 'lucide-react';

import { Layout } from '../components/Layout.jsx';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { HeroAvatar } from '../components/HeroAvatar';
import { HeroStatusBadge } from '../components/StatusBadge';

export function HeroesPage() {
  const { canManageOperations } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [heroes, setHeroes] = useState([]);
  const [abilities, setAbilities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('cards');

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [abilityFilter, setAbilityFilter] = useState(searchParams.get('abilityId') || '');

  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const [form, setForm] = useState({
    name: '',
    alias: '',
    expertise: '',
    description: '',
    status: 'AVAILABLE',
    abilityIds: [],
  });

  const loadData = useCallback(async () => {
    setLoading(true);

    try {
      const qs = new URLSearchParams();

      if (search) qs.set('search', search);
      if (statusFilter) qs.set('status', statusFilter);
      if (abilityFilter) qs.set('abilityId', abilityFilter);

      const [heroesRes, abilitiesRes] = await Promise.all([
        apiFetch(`/heroes?${qs.toString()}`),
        apiFetch('/abilities'),
      ]);

      setHeroes(heroesRes.heroes);
      setAbilities(abilitiesRes.abilities);
    } catch (err) {
      addToast(err.message || 'Failed to load heroes', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, abilityFilter, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusFilter = (val) => {
    setStatusFilter(val);

    const next = new URLSearchParams(searchParams);

    if (val) next.set('status', val);
    else next.delete('status');

    setSearchParams(next, { replace: true });
  };

  const toggleAbility = (id) => {
    setForm((prev) => ({
      ...prev,
      abilityIds: prev.abilityIds.includes(id)
        ? prev.abilityIds.filter((x) => x !== id)
        : [...prev.abilityIds, id],
    }));
  };

  const handleCreateHero = async (e) => {
    e.preventDefault();
    setCreating(true);

    try {
      await apiFetch('/heroes', {
        method: 'POST',
        body: JSON.stringify(form),
      });

      addToast(`Hero "${form.name}" registered to Baxter roster.`, 'success');

      setModalOpen(false);

      setForm({
        name: '',
        alias: '',
        expertise: '',
        description: '',
        status: 'AVAILABLE',
        abilityIds: [],
      });

      loadData();
    } catch (err) {
      addToast(err.message || 'Failed to create hero', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleQuickStatus = async (hero, nextStatus, e) => {
    e.stopPropagation();

    try {
      await apiFetch(`/heroes/${hero.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });

      addToast(
        `${hero.name} marked as ${nextStatus.replace('_', ' ')}.`,
        'success'
      );

      loadData();
    } catch (err) {
      addToast(err.message || 'Cannot update hero status', 'error');
    }
  };

  return (
    <Layout
      title="Hero Directory"
      subtitle="Manage superhero profiles, abilities, availability, and active workload"
      actions={
        canManageOperations ? (
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Hero
          </button>
        ) : null
      }
    >
      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, alias, code, expertise, or ability..."
            className="w-full rounded-lg border border-slate-800 bg-[#0f1623] pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => handleStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-800 bg-[#0f1623] px-3 py-2 text-sm text-slate-200 focus:border-sky-500 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="AVAILABLE">Available</option>
          <option value="ON_MISSION">On Mission</option>
          <option value="RESTING">Resting</option>
        </select>

        <select
          value={abilityFilter}
          onChange={(e) => setAbilityFilter(e.target.value)}
          className="rounded-lg border border-slate-800 bg-[#0f1623] px-3 py-2 text-sm text-slate-200 focus:border-sky-500 focus:outline-none"
        >
          <option value="">All Abilities</option>

          {abilities.map((ab) => (
            <option key={ab.id} value={ab.id}>
              {ab.name}
            </option>
          ))}
        </select>

        <div className="flex rounded-lg border border-slate-800 bg-[#0f1623] p-0.5 self-start">
          <button
            onClick={() => setViewMode('cards')}
            className={`rounded-md p-2 ${
              viewMode === 'cards'
                ? 'bg-sky-500/20 text-sky-300'
                : 'text-slate-400 hover:text-white'
            }`}
            aria-label="Card view"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>

          <button
            onClick={() => setViewMode('table')}
            className={`rounded-md p-2 ${
              viewMode === 'table'
                ? 'bg-sky-500/20 text-sky-300'
                : 'text-slate-400 hover:text-white'
            }`}
            aria-label="Table view"
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-52 rounded-xl border border-slate-800 bg-[#0f1623] animate-pulse"
            />
          ))}
        </div>
      ) : heroes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-[#0f1623]/50 p-12 text-center">
          <p className="text-sm font-medium text-slate-300">
            No heroes match the current filters.
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Try clearing your search or status filter, or add a new hero to the roster.
          </p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {heroes.map((hero) => (
            <div
              key={hero.id}
              onClick={() => navigate(`/heroes/${hero.id}`)}
              className="cursor-pointer rounded-xl border border-slate-800 bg-[#0f1623] p-5 hover:border-sky-500/40 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <HeroAvatar
                      name={hero.name}
                      avatarUrl={hero.avatarUrl}
                      status={hero.status}
                      size="md"
                    />

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono text-sky-400">
                          {hero.code}
                        </span>

                        <h3 className="truncate text-sm font-semibold text-white">
                          {hero.name}
                        </h3>
                      </div>

                      {hero.alias && (
                        <p className="truncate text-xs text-slate-400">
                          {hero.alias}
                        </p>
                      )}
                    </div>
                  </div>

                  <HeroStatusBadge status={hero.status} />
                </div>

                <p className="mt-3 text-xs text-slate-400 line-clamp-2">
                  {hero.expertise || hero.description}
                </p>

                {/* Abilities */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {hero.abilities.map((ab) => (
                    <span
                      key={ab.id}
                      className="rounded-md border border-slate-700/80 bg-[#111927] px-2 py-0.5 text-[11px] text-slate-300"
                    >
                      {ab.name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Briefcase className="h-3.5 w-3.5 text-sky-400" />
                    {hero.workload.activeCount} active
                  </span>

                  <span className="inline-flex items-center gap-1">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-400" />
                    {hero.workload.completedCount} done
                  </span>
                </div>

                {canManageOperations && hero.status !== 'ON_MISSION' && (
                  <button
                    onClick={(e) =>
                      handleQuickStatus(
                        hero,
                        hero.status === 'RESTING' ? 'AVAILABLE' : 'RESTING',
                        e
                      )
                    }
                    className="rounded-md border border-slate-700 bg-[#111927] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-sky-500/50 hover:text-white"
                  >
                    {hero.status === 'RESTING' ? 'Mark Available' : 'Set Resting'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 bg-[#0f1623] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-[#0c121e] text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">Hero</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Abilities</th>
                <th className="px-4 py-3">Active Missions</th>
                <th className="px-4 py-3">Completed</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800/70">
              {heroes.map((hero) => (
                <tr
                  key={hero.id}
                  onClick={() => navigate(`/heroes/${hero.id}`)}
                  className="cursor-pointer hover:bg-slate-800/30 transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <HeroAvatar
                        name={hero.name}
                        status={hero.status}
                        size="sm"
                      />

                      <div>
                        <div className="font-medium text-white">
                          <span className="font-mono text-xs text-sky-400 mr-1.5">
                            {hero.code}
                          </span>
                          {hero.name}
                        </div>

                        <div className="text-xs text-slate-400">
                          {hero.alias}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    <HeroStatusBadge status={hero.status} />
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {hero.abilities.slice(0, 4).map((a) => (
                        <span
                          key={a.id}
                          className="rounded border border-slate-700 bg-[#111927] px-1.5 py-0.5 text-[11px] text-slate-300"
                        >
                          {a.name}
                        </span>
                      ))}
                    </div>
                  </td>

                  <td className="px-4 py-3 text-slate-300">
                    {hero.workload.activeCount}
                  </td>

                  <td className="px-4 py-3 text-slate-400">
                    {hero.workload.completedCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Hero Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0f1623] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">
                Register New Hero
              </h2>

              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateHero} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Hero Name *
                  </label>

                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Nova"
                    className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Civilian Alias
                  </label>

                  <input
                    value={form.alias}
                    onChange={(e) => setForm({ ...form, alias: e.target.value })}
                    placeholder="e.g. Richard Rider"
                    className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Areas of Expertise
                </label>

                <input
                  value={form.expertise}
                  onChange={(e) => setForm({ ...form, expertise: e.target.value })}
                  placeholder="e.g. Cosmic Defense, Orbital Recon"
                  className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Profile Description
                </label>

                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Operational bio and tactical strengths..."
                  className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Initial Status
                </label>

                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                >
                  <option value="AVAILABLE">Available</option>
                  <option value="RESTING">Resting</option>
                </select>
              </div>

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
                        onClick={() => toggleAbility(ab.id)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-sky-500 bg-sky-500/20 text-sky-300'
                            : 'border-slate-800 bg-[#090d16] text-slate-400 hover:text-white'
                        }`}
                      >
                        {ab.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-slate-950"
                >
                  {creating ? 'Registering...' : 'Register Hero'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
