import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Ability, Mission, MissionPriority } from '../types';
import { useToast } from '../context/ToastContext';

function toLocalDateTimeInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

export function CreateMissionModal({
  open,
  onClose,
  onSaved,
  mission,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  mission?: Mission | null;
}) {
  const { addToast } = useToast();
  const [abilities, setAbilities] = useState<Ability[]>([]);
  const [saving, setSaving] = useState(false);

  const defaultDeadline = new Date(Date.now() + 24 * 3600 * 1000);
  const [form, setForm] = useState({
    title: '',
    description: '',
    location: 'Manhattan Sector',
    priority: 'HIGH' as MissionPriority,
    deadline: toLocalDateTimeInput(defaultDeadline.toISOString()),
    scheduleStart: '',
    scheduleEnd: '',
    requiredAbilityIds: [] as string[],
  });

  useEffect(() => {
    if (!open) return;
    apiFetch<{ abilities: Ability[] }>('/abilities')
      .then((res) => setAbilities(res.abilities))
      .catch(() => {});

    if (mission) {
      setForm({
        title: mission.title,
        description: mission.description,
        location: mission.location,
        priority: mission.priority,
        deadline: toLocalDateTimeInput(mission.deadline),
        scheduleStart: toLocalDateTimeInput(mission.scheduleStart),
        scheduleEnd: toLocalDateTimeInput(mission.scheduleEnd),
        requiredAbilityIds: mission.requiredAbilities.map((a) => a.id),
      });
    } else {
      const nextDay = new Date(Date.now() + 24 * 3600 * 1000);
      setForm({
        title: '',
        description: '',
        location: 'Manhattan Sector',
        priority: 'HIGH',
        deadline: toLocalDateTimeInput(nextDay.toISOString()),
        scheduleStart: '',
        scheduleEnd: '',
        requiredAbilityIds: [],
      });
    }
  }, [open, mission]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.scheduleStart && form.scheduleEnd) {
      if (new Date(form.scheduleEnd) <= new Date(form.scheduleStart)) {
        addToast('Scheduled end time must be after start time.', 'error');
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title,
        description: form.description,
        location: form.location,
        priority: form.priority,
        deadline: new Date(form.deadline).toISOString(),
        scheduleStart: form.scheduleStart
          ? new Date(form.scheduleStart).toISOString()
          : null,
        scheduleEnd: form.scheduleEnd
          ? new Date(form.scheduleEnd).toISOString()
          : null,
        requiredAbilityIds: form.requiredAbilityIds,
      };

      if (mission) {
        await apiFetch(`/missions/${mission.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        addToast(`Mission ${mission.code} updated.`, 'success');
      } else {
        await apiFetch('/missions', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        addToast('New mission created and added to Pending queue.', 'success');
      }

      onSaved();
      onClose();
    } catch (err: any) {
      addToast(err.message || 'Failed to save mission', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl border border-slate-800 bg-[#0f1623] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">
            {mission ? `Edit Mission ${mission.code}` : 'Create New Mission'}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Mission Title *
            </label>
            <input
              required
              minLength={3}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Negative Zone Breach Containment"
              className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Priority *
              </label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm({ ...form, priority: e.target.value as MissionPriority })
                }
                className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Sector / Location
              </label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Mission Briefing / Description *
            </label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe threat parameters, civilian impact, and objectives..."
              className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Deadline *
              </label>
              <input
                type="datetime-local"
                required
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-2.5 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Schedule Start
              </label>
              <input
                type="datetime-local"
                value={form.scheduleStart}
                onChange={(e) => setForm({ ...form, scheduleStart: e.target.value })}
                className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-2.5 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Schedule End
              </label>
              <input
                type="datetime-local"
                value={form.scheduleEnd}
                onChange={(e) => setForm({ ...form, scheduleEnd: e.target.value })}
                className="w-full rounded-lg border border-slate-800 bg-[#090d16] px-2.5 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Required Abilities
            </label>
            <div className="flex flex-wrap gap-2">
              {abilities.map((ab) => {
                const selected = form.requiredAbilityIds.includes(ab.id);
                return (
                  <button
                    type="button"
                    key={ab.id}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        requiredAbilityIds: selected
                          ? prev.requiredAbilityIds.filter((x) => x !== ab.id)
                          : [...prev.requiredAbilityIds, ab.id],
                      }))
                    }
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
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-slate-950"
            >
              {saving ? 'Saving...' : mission ? 'Update Mission' : 'Launch Mission'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
