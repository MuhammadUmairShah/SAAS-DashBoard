import { ShieldCheck, LogOut } from 'lucide-react';
import Avatar from './Avatar';

const focus = 'cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400';

export function Sidebar({ items, page, go, name, profile, onLogout }) {
  return (
    <aside className="hidden h-full w-60 flex-none flex-col gap-6 overflow-y-auto scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent px-3 py-4 text-white lg:flex">
      <div className="flex items-center gap-2.5 px-3 text-xl font-semibold">
        <ShieldCheck size={24} className="text-emerald-400" />
        SentinelOps
      </div>

      <nav aria-label="Main navigation" className="grid gap-1">
        {items.map(([label, Icon]) => (
          <button
            type="button"
            key={label}
            aria-current={page === label ? 'page' : undefined}
            onClick={() => go(label)}
            className={`${focus} flex min-h-11 items-center gap-3 rounded-xl px-3 text-left transition-colors ${page === label ? 'bg-white/15 font-semibold' : 'text-white/70 hover:bg-white/5 hover:text-white'}`}
          >
            <Icon size={18} />
            {label}
          </button>
        ))}
      </nav>

      <div className="mt-auto flex items-center gap-3 border-t border-white/10 px-1 pt-4">
        <Avatar name={name} photoURL={profile?.photoURL} />
        <span className="min-w-0 flex-1">
          <span className="block truncate">{name}</span>
            <small className="block truncate text-xs capitalize text-white/60">{profile?.role || 'unknown'}</small>
        </span>
        <button type="button" aria-label="Log out" onClick={onLogout} className={`${focus} grid size-10 flex-none place-items-center rounded-lg hover:bg-white/10`}>
          <LogOut size={18} />
        </button>
      </div>
    </aside>
  );
}

export function BottomNav({ items, page, go }) {
  return (
    <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 gap-1 border-t border-line bg-card px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] lg:hidden">
      {items.map(([label, Icon]) => (
        <button
          type="button"
          key={label}
          aria-current={page === label ? 'page' : undefined}
          onClick={() => go(label)}
          className={`${focus} flex min-h-13 min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[11px] ${page === label ? 'bg-soft font-semibold text-brand' : 'text-muted'}`}
        >
          <Icon size={20} />
          <span className="max-w-full truncate">{label === 'Security Logs' ? 'Logs' : label}</span>
        </button>
      ))}
    </nav>
  );
}
