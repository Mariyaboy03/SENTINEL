import { HeroStatus, MissionPriority, MissionStatus } from '../types';

export function HeroStatusBadge({ status }: { status: HeroStatus }) {
  const map: Record<HeroStatus, { label: string; cls: string; dot: string }> = {
    AVAILABLE: {
      label: 'Available',
      cls: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
      dot: 'bg-emerald-400',
    },
    ON_MISSION: {
      label: 'On Mission',
      cls: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
      dot: 'bg-sky-400',
    },
    RESTING: {
      label: 'Resting',
      cls: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
      dot: 'bg-amber-400',
    },
  };
  const item = map[status] || map.AVAILABLE;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${item.cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${item.dot}`} />
      {item.label}
    </span>
  );
}

export function MissionStatusBadge({ status }: { status: MissionStatus }) {
  const map: Record<MissionStatus, { label: string; cls: string }> = {
    PENDING: {
      label: 'Pending',
      cls: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
    },
    ONGOING: {
      label: 'Ongoing',
      cls: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
    },
    COMPLETED: {
      label: 'Completed',
      cls: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
    },
  };
  const item = map[status] || map.PENDING;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${item.cls}`}
    >
      {item.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: MissionPriority }) {
  const map: Record<MissionPriority, { label: string; cls: string }> = {
    LOW: {
      label: 'Low',
      cls: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
    },
    MEDIUM: {
      label: 'Medium',
      cls: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
    },
    HIGH: {
      label: 'High',
      cls: 'bg-orange-500/10 text-orange-300 border-orange-500/30',
    },
    CRITICAL: {
      label: 'Critical',
      cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    },
  };
  const item = map[priority] || map.MEDIUM;
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${item.cls}`}
    >
      {item.label}
    </span>
  );
}
