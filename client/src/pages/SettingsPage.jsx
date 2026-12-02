
import { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, Shield, Sliders, Users } from 'lucide-react';

import { Layout } from '../components/Layout.jsx';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function SettingsPage() {
  const { isAdmin, canManageOperations } = useAuth();
  const { addToast } = useToast();

  const [abilities, setAbilities] = useState([]);

  const [newAbility, setNewAbility] = useState({
    name: '',
    category: 'Tactical',
    description: '',
  });

  const [users, setUsers] = useState([]);
  const [heroes, setHeroes] = useState([]);
  const [settings, setSettings] = useState([]);

  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'HERO',
    heroId: '',
  });

  const loadAll = useCallback(async () => {
    try {
      const [abRes, setRes, heroRes] = await Promise.all([
        apiFetch('/abilities'),
        apiFetch('/admin/settings'),
        apiFetch('/heroes'),
      ]);

      setAbilities(abRes.abilities);
      setSettings(setRes.settings);
      setHeroes(heroRes.heroes);

      if (isAdmin) {
        const uRes = await apiFetch('/admin/users');
        setUsers(uRes.users);
      }
    } catch (err) {
      addToast(err.message || 'Failed to load settings', 'error');
    }
  }, [isAdmin, addToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateAbility = async (e) => {
    e.preventDefault();

    try {
      await apiFetch('/abilities', {
        method: 'POST',
        body: JSON.stringify(newAbility),
      });

      addToast(`Ability "${newAbility.name}" added.`, 'success');

      setNewAbility({
        name: '',
        category: 'Tactical',
        description: '',
      });

      loadAll();
    } catch (err) {
      addToast(err.message || 'Failed to add ability', 'error');
    }
  };

  const handleDeleteAbility = async (id, name) => {
    if (!window.confirm(`Delete ability "${name}"?`)) return;

    try {
      await apiFetch(`/abilities/${id}`, {
        method: 'DELETE',
      });

      addToast(`Ability "${name}" removed.`, 'info');
      loadAll();
    } catch (err) {
      addToast(err.message || 'Failed to delete ability', 'error');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();

    try {
      await apiFetch('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          settings: settings.map((s) => ({
            key: s.key,
            value: s.value,
          })),
        }),
      });

      addToast('Operational settings saved.', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to update settings', 'error');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();

    try {
      await apiFetch('/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          ...newUser,
          heroId: newUser.heroId || null,
        }),
      });

      addToast(`User ${newUser.email} created.`, 'success');

      setNewUser({
        name: '',
        email: '',
        password: '',
        role: 'HERO',
        heroId: '',
      });

      loadAll();
    } catch (err) {
      addToast(err.message || 'Failed to create user', 'error');
    }
  };

  const handleUpdateUser = async (userId, patch) => {
    try {
      await apiFetch(`/admin/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });

      addToast('User updated.', 'success');
      loadAll();
    } catch (err) {
      addToast(err.message || 'Failed to update user', 'error');
    }
  };

  return (
    <Layout
      title={isAdmin ? 'Admin & Operational Settings' : 'Abilities & Settings'}
      subtitle="Manage dynamic hero abilities, user accounts, roles, and fatigue thresholds"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Manageable Abilities Catalog */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-5">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="h-4 w-4 text-sky-400" />

            <h2 className="text-sm font-semibold text-white">
              Manageable Abilities Catalog ({abilities.length})
            </h2>
          </div>

          {canManageOperations && (
            <form
              onSubmit={handleCreateAbility}
              className="flex flex-col sm:flex-row gap-2 mb-4"
            >
              <input
                required
                value={newAbility.name}
                onChange={(e) =>
                  setNewAbility({
                    ...newAbility,
                    name: e.target.value,
                  })
                }
                placeholder="New ability name (e.g. Telepathy)"
                className="flex-1 rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />

              <input
                value={newAbility.category}
                onChange={(e) =>
                  setNewAbility({
                    ...newAbility,
                    category: e.target.value,
                  })
                }
                placeholder="Category"
                className="sm:w-32 rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-sky-500 hover:bg-sky-400 px-3 py-2 text-xs font-semibold text-slate-950"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>
          )}

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {abilities.map((ab) => (
              <div
                key={ab.id}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#111927] px-3.5 py-2.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-white">
                      {ab.name}
                    </span>

                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                      {ab.category}
                    </span>
                  </div>

                  {ab._count && (
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {ab._count.heroes} heroes · {ab._count.missions} missions
                    </div>
                  )}
                </div>

                {isAdmin && (
                  <button
                    onClick={() => handleDeleteAbility(ab.id, ab.name)}
                    className="text-slate-500 hover:text-rose-400"
                    title="Delete ability"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Operational Threshold Settings */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-5">
          <div className="flex items-center gap-2 mb-4">
            <Sliders className="h-4 w-4 text-sky-400" />

            <h2 className="text-sm font-semibold text-white">
              Operational Settings
            </h2>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4">
            {settings.map((s, idx) => (
              <div
                key={s.key}
                className="rounded-lg border border-slate-800 bg-[#111927] p-3.5"
              >
                <label className="block text-xs font-mono text-sky-400">
                  {s.key}
                </label>

                <p className="text-[11px] text-slate-400 mt-0.5 mb-2">
                  {s.description}
                </p>

                <input
                  disabled={!isAdmin}
                  value={s.value}
                  onChange={(e) => {
                    const next = [...settings];

                    next[idx] = {
                      ...s,
                      value: e.target.value,
                    };

                    setSettings(next);
                  }}
                  className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-3 py-1.5 text-sm text-white focus:border-sky-500 focus:outline-none disabled:opacity-60"
                />
              </div>
            ))}

            {isAdmin ? (
              <button
                type="submit"
                className="rounded-lg bg-sky-500 hover:bg-sky-400 px-4 py-2 text-xs font-semibold text-slate-950"
              >
                Save Settings
              </button>
            ) : (
              <p className="text-xs text-slate-500">
                Only System Administrators can modify operational thresholds.
              </p>
            )}
          </form>
        </div>
      </div>

      {/* Admin User & Role Management */}
      {isAdmin && (
        <div className="mt-6 rounded-xl border border-slate-800 bg-[#0f1623] p-5">
          <div className="flex items-center gap-2 mb-4">
            <Users className="h-4 w-4 text-sky-400" />

            <h2 className="text-sm font-semibold text-white">
              User Accounts & Role Management
            </h2>
          </div>

          <form
            onSubmit={handleCreateUser}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 mb-5 p-4 rounded-xl border border-slate-800 bg-[#111927]"
          >
            <input
              required
              value={newUser.name}
              onChange={(e) =>
                setNewUser({
                  ...newUser,
                  name: e.target.value,
                })
              }
              placeholder="Full Name"
              className="rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-xs text-white"
            />

            <input
              required
              type="email"
              value={newUser.email}
              onChange={(e) =>
                setNewUser({
                  ...newUser,
                  email: e.target.value,
                })
              }
              placeholder="Email"
              className="rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-xs text-white"
            />

            <input
              required
              type="password"
              minLength={6}
              value={newUser.password}
              onChange={(e) =>
                setNewUser({
                  ...newUser,
                  password: e.target.value,
                })
              }
              placeholder="Password (min 6)"
              className="rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-xs text-white"
            />

            <select
              value={newUser.role}
              onChange={(e) =>
                setNewUser({
                  ...newUser,
                  role: e.target.value,
                })
              }
              className="rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-xs text-white"
            >
              <option value="HERO">HERO</option>
              <option value="COMMANDER">COMMANDER</option>
              <option value="ADMIN">ADMIN</option>
            </select>

            <select
              value={newUser.heroId}
              onChange={(e) =>
                setNewUser({
                  ...newUser,
                  heroId: e.target.value,
                })
              }
              className="rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-xs text-white"
            >
              <option value="">No Linked Hero</option>

              {heroes.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.code})
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="rounded-lg bg-sky-500 hover:bg-sky-400 px-3 py-2 text-xs font-semibold text-slate-950"
            >
              Create Account
            </button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400 uppercase">
                <tr>
                  <th className="py-2.5 px-3">User</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Linked Hero</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-800/70">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 px-3 font-medium text-white">
                      {u.name}
                    </td>

                    <td className="py-2.5 px-3 text-slate-400">
                      {u.email}
                    </td>

                    <td className="py-2.5 px-3">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          handleUpdateUser(u.id, {
                            role: e.target.value,
                          })
                        }
                        className="rounded border border-slate-700 bg-[#090d16] px-2 py-1 text-xs text-slate-200"
                      >
                        <option value="COMMANDER">COMMANDER</option>
                        <option value="HERO">HERO</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>

                    <td className="py-2.5 px-3">
                      <select
                        value={u.hero?.id || ''}
                        onChange={(e) =>
                          handleUpdateUser(u.id, {
                            heroId: e.target.value || null,
                          })
                        }
                        className="rounded border border-slate-700 bg-[#090d16] px-2 py-1 text-xs text-slate-200"
                      >
                        <option value="">Unlinked</option>

                        {heroes.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-2.5 px-3">
                      <button
                        onClick={() =>
                          handleUpdateUser(u.id, {
                            active: !u.active,
                          })
                        }
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          u.active
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {u.active ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Layout>
  );
}
