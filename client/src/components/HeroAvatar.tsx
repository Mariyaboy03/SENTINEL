import { HeroStatus } from '../types';

const PALETTES = [
  'from-sky-500 to-blue-700',
  'from-indigo-500 to-sky-600',
  'from-amber-500 to-orange-600',
  'from-emerald-500 to-teal-700',
  'from-rose-500 to-pink-700',
  'from-cyan-500 to-blue-600',
];

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

function getPalette(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return PALETTES[Math.abs(hash) % PALETTES.length];
}

export function HeroAvatar({
  name,
  avatarUrl,
  status,
  size = 'md',
}: {
  name: string;
  avatarUrl?: string;
  status?: HeroStatus;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizeCls =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
      ? 'h-14 w-14 text-lg'
      : 'h-10 w-10 text-sm';

  const dotColor =
    status === 'AVAILABLE'
      ? 'bg-emerald-400'
      : status === 'ON_MISSION'
      ? 'bg-sky-400'
      : status === 'RESTING'
      ? 'bg-amber-400'
      : '';

  return (
    <div className="relative inline-flex shrink-0">
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={name}
          className={`${sizeCls} rounded-full object-cover border border-slate-700`}
        />
      ) : (
        <div
          className={`${sizeCls} flex items-center justify-center rounded-full bg-gradient-to-br ${getPalette(
            name
          )} font-semibold text-white border border-white/15 shadow-inner`}
        >
          {getInitials(name)}
        </div>
      )}
      {status && dotColor && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0f1623] ${dotColor}`}
          title={status.replace('_', ' ')}
        />
      )}
    </div>
  );
}
