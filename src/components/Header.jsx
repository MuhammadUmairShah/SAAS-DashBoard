import { useEffect, useRef } from 'react';
import { Sun, Moon, Bell } from 'lucide-react';
import Avatar from './Avatar';
import { Button } from './ui';

const dropdown = 'absolute right-0 top-12 z-50 max-h-[70dvh] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain scrollbar-thin scrollbar-thumb-emerald-600/50 scrollbar-track-transparent rounded-2xl border border-line bg-card p-2 shadow-xl';
const item = 'block w-full cursor-pointer rounded-lg p-2.5 text-left hover:bg-soft';

export default function Header({ page, dark, toggleTheme, user, name, profile, go, onLogout, menu, setMenu, alerts, unread, readIds, noticeError, markRead, markAllRead }) {
  const ref = useRef(null);
  const toggle = id => setMenu(menu === id ? null : id);

  useEffect(() => {
    const outside = event => !ref.current?.contains(event.target) && setMenu(null);
    const escape = event => event.key === 'Escape' && setMenu(null);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [setMenu]);

  const open = alerts.data.filter(alert => alert.status !== 'Resolved').slice(0, 5);

  return (
    <header className="flex items-center justify-between gap-3 border-b border-line pb-3">
      <h1 className="min-w-0 truncate text-xl font-semibold tracking-tight sm:text-2xl">{page}</h1>

      <div ref={ref} className="relative flex flex-none items-center gap-2">
        <Button icon aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={toggleTheme}>
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </Button>

        <Button icon className="relative" aria-label={`Notifications, ${unread.length} unread`} aria-expanded={menu === 'notices'} onClick={() => toggle('notices')}>
          <Bell size={18} />
          {unread.length > 0 && <b className="absolute -right-1 -top-1 min-w-4 rounded-full bg-red-600 px-1 text-[10px] leading-4 text-white">{unread.length}</b>}
        </Button>

        <button type="button" className="cursor-pointer rounded-full" aria-label="Open profile menu" aria-expanded={menu === 'profile'} onClick={() => toggle('profile')}>
          <Avatar name={name} photoURL={profile?.photoURL} />
        </button>

        {menu === 'notices' && (
          <div className={dropdown} role="dialog" aria-label="Notifications">
            <div className="flex items-center justify-between gap-2 p-2.5">
              <strong>Notifications</strong>
              {unread.length > 0 && <button type="button" className="cursor-pointer text-xs font-semibold text-brand hover:underline" onClick={markAllRead}>Mark all as read</button>}
            </div>
            {noticeError && <p className="p-2.5 text-red-600" role="alert">{noticeError}</p>}
            {alerts.loading && <p className="p-2.5 text-muted">Loading…</p>}
            {!alerts.loading && !open.length && <p className="p-2.5 text-muted">No open alerts.</p>}
            {open.map(alert => (
              <button type="button" key={alert.id} className={`${item} border-t border-line`} onClick={() => { markRead(alert.id); setMenu(null); go('Alerts'); }}>
                <b className="block break-words font-medium">{alert.title}</b>
                <small className="text-xs text-muted">{alert.severity} alert{readIds.includes(alert.id) ? '' : ', unread'}</small>
              </button>
            ))}
          </div>
        )}

        {menu === 'profile' && (
          <div className={dropdown}>
            <div className="mb-1 border-b border-line p-2.5">
              <b className="block break-words">{name}</b>
              <small className="block break-all text-xs text-muted">{user.email}</small>
              <small className="block text-xs capitalize text-muted">{profile?.role || 'unknown'}</small>
            </div>
            <button type="button" className={item} onClick={() => { setMenu(null); go('Settings'); }}>Profile settings</button>
            <button type="button" className={item} onClick={onLogout}>Log out</button>
          </div>
        )}
      </div>
    </header>
  );
}
