import { Component, useEffect, useState, useRef, lazy, Suspense } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { LayoutDashboard, ScrollText, ChartNoAxesCombined, Settings, TriangleAlert, ShieldCheck, RefreshCw, CircleAlert } from 'lucide-react';

import { auth, firebaseConfigured } from './services/firebase';
import { logout } from './services/authService';
import { getUserProfile, loadSettings, saveNotificationReadState } from './services/dataService';
import Auth from './pages/Auth';
import { Card, Button } from './components/ui';
import Header from './components/Header';
import ScrollTop from './components/ScrollTop';
import { Sidebar, BottomNav } from './components/Navigation';
import { useRecords } from './hooks/useRecords';
import { resolveUserProfile } from './services/profileSession';

const Overview = lazy(() => import('./pages/Overview'));
const SecurityLogs = lazy(() => import('./pages/SecurityLogs'));
const Alerts = lazy(() => import('./pages/Alerts'));
const SettingsPanel = lazy(() => import('./pages/Settings'));
const ChartView = lazy(() => import('./pages/Charts'));

const preload = () => {
  import('./pages/Overview');
  import('./pages/SecurityLogs');
  import('./pages/Alerts');
  import('./pages/Settings');
  import('./pages/Charts');
};

const NAV = [
  ['Overview', LayoutDashboard],
  ['Security Logs', ScrollText],
  ['Alerts', TriangleAlert],
  ['Analytics', ChartNoAxesCombined],
  ['Settings', Settings],
];

const PATHS = {
  Overview: '/',
  'Security Logs': '/logs',
  Alerts: '/alerts',
  Analytics: '/analytics',
  Settings: '/settings',
};

const isNewUser = user => Date.now() - Date.parse(user.metadata?.creationTime || 0) <= 60000;

function Splash({ text }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-shell p-6" role="status">
      <div className="grid justify-items-center gap-4 text-center">
        <span className="relative grid size-20 place-items-center">
          <span className="absolute inset-0 rounded-full border-2 border-emerald-500/20 border-t-emerald-500 motion-safe:animate-spin" />
          <ShieldCheck size={32} className="text-emerald-500" />
        </span>
        <p className="rounded-full bg-card px-4 py-1.5 text-sm text-muted">{text}</p>
      </div>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="grid gap-4 motion-safe:animate-pulse sm:gap-5" role="status" aria-label="Loading page">
      <div className="grid gap-4 sm:grid-cols-3 sm:gap-5">
        {[1, 2, 3].map(n => <div key={n} className="h-28 rounded-2xl border border-line bg-card" />)}
      </div>
      <div className="h-72 rounded-2xl border border-line bg-card" />
    </div>
  );
}

// Short fade-up each time a page opens
function FadeIn({ children }) {
  const ref = useRef(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    ref.current?.animate(
      [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
      { duration: 250, easing: 'ease-out' },
    );
  }, []);
  return <div ref={ref} className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5">{children}</div>;
}

function ErrorPanel({ title, text, action, onAction }) {
  return (
    <Card title={title}>
      <div className="grid justify-items-center gap-3 py-6 text-center">
        <span className="grid size-14 place-items-center rounded-2xl bg-orange-500/10 text-orange-600"><CircleAlert size={28} /></span>
        <p className="max-w-md text-muted">{text}</p>
        <Button className="gap-2" onClick={onAction}><RefreshCw size={16} /> {action}</Button>
      </div>
    </Card>
  );
}

function Dashboard({ user, dark, toggleTheme }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const page = Object.keys(PATHS).find(key => PATHS[key] === pathname) || 'Overview';

  const [profile, setProfile] = useState(null);
  const [profileState, setProfileState] = useState('loading');
  const [profileError, setProfileError] = useState('');
  const [profileRetry, setProfileRetry] = useState(0);
  const [menu, setMenu] = useState(null);
  const mainRef = useRef(null);
  const [readIds, setReadIds] = useState([]);
  const [noticeError, setNoticeError] = useState('');
  const [alertsOn, setAlertsOn] = useState(true);
  const [ready, setReady] = useState(() => !isNewUser(user));

  const alerts = useRecords('alerts', profileState === 'ready' ? user : null);
  const { reload: reloadAlerts } = alerts;

  useEffect(() => {
    const timer = window.setTimeout(preload, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    setProfile(null);
    setProfileState('loading');
    setProfileError('');
    let live = true;
    loadSettings(user.uid)
      .then(settings => {
        if (!live) return;
        setReadIds(settings?.notificationReadIds || []);
        setAlertsOn(settings?.notificationsEnabled !== false);
      })
      .catch(error => {
        if (live) setNoticeError(error.message || 'Unable to load notifications.');
      });
    return () => { live = false; };
  }, [user.uid]);

  const unread = (alertsOn ? alerts.data : []).filter(alert => alert.status !== 'Resolved' && !readIds.includes(alert.id));

  const saveRead = async ids => {
    const next = [...new Set([...readIds, ...ids])];
    setReadIds(next);
    try {
      await saveNotificationReadState(user.uid, next);
      setNoticeError('');
    } catch (error) {
      setNoticeError(error.message || 'Unable to save notification state.');
    }
  };
  const markRead = id => saveRead([id]);
  const markAllRead = () => saveRead(alerts.data.map(alert => alert.id));

  useEffect(() => {
    let live = true;
    (async () => {
      let resolvedProfile = null;
      for (let i = 0; i < 6 && live; i++) {
        const profileData = await resolveUserProfile(user, getUserProfile).catch(() => null);
        if (profileData) {
          resolvedProfile = profileData;
          if (live) setProfile(profileData);
          break;
        }
        if (!isNewUser(user)) break;
        await new Promise(resolve => window.setTimeout(resolve, 500));
      }
      if (!live) return;
      if (resolvedProfile) {
        setProfileState('ready');
        setReady(true);
      } else {
        setProfileState('error');
        setProfileError('Unable to load your account profile. Check your connection and try again.');
      }
      if (isNewUser(user)) reloadAlerts();
    })();
    return () => { live = false; };
  }, [user, reloadAlerts, profileRetry]);

  const name = profile?.fullName || user.displayName || user.email?.split('@')[0] || 'User';

  const go = destination => {
    navigate(PATHS[destination]);
    setMenu(null);
    window.scrollTo(0, 0);
    mainRef.current?.scrollTo(0, 0);
  };

  const retryProfile = () => {
    setProfileState('loading');
    setProfileRetry(value => value + 1);
  };

  return (
    <div className="flex min-h-dvh bg-page lg:h-dvh lg:overflow-hidden lg:bg-shell lg:p-2">
      <Sidebar items={NAV} page={page} go={go} name={name} profile={profile} onLogout={logout} />

      <main ref={mainRef} className="min-w-0 flex-1 bg-page px-4 py-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 lg:overflow-y-auto lg:overscroll-contain scrollbar-thin scrollbar-thumb-emerald-600/50 scrollbar-track-transparent lg:rounded-3xl lg:py-6 xl:px-8">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] content-start gap-4 sm:gap-5">
          <Header
            page={page} dark={dark} toggleTheme={toggleTheme} user={user} name={name} profile={profile}
            go={go} onLogout={logout} menu={menu} setMenu={setMenu} alerts={alerts} unread={unread}
            readIds={readIds} noticeError={noticeError} markRead={markRead} markAllRead={markAllRead}
          />

          {profileState === 'error' ? (
            <ErrorPanel title="Profile unavailable" text={profileError} action="Retry" onAction={retryProfile} />
          ) : profileState === 'loading' || !ready ? (
            <PageSkeleton />
          ) : (
            <ErrorBoundary key={page}>
              <Suspense fallback={<PageSkeleton />}>
                <FadeIn>
                  {page === 'Overview' && <Overview go={go} user={user} />}
                  {page === 'Security Logs' && <SecurityLogs user={user} />}
                  {page === 'Alerts' && <Alerts user={user} onChanged={reloadAlerts} />}
                  {page === 'Analytics' && <ChartView user={user} />}
                  {page === 'Settings' && (
                    <SettingsPanel
                      dark={dark}
                      setTheme={toggleTheme}
                      user={user}
                      profile={profile}
                      onPhoto={url => setProfile(current => ({ ...current, photoURL: url }))}
                      onProfile={setProfile}
                      onSaved={settings => setAlertsOn(settings.notificationsEnabled !== false)}
                    />
                  )}
                </FadeIn>
              </Suspense>
            </ErrorBoundary>
          )}
        </div>
      </main>

      <ScrollTop target={mainRef} />
      <BottomNav items={NAV} page={page} go={go} />
    </div>
  );
}

class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <ErrorPanel title="This page failed to load" text="Reload the app to try again." action="Reload" onAction={() => window.location.reload()} />
    );
  }
}

function Root() {
  const [user, setUser] = useState(firebaseConfigured ? undefined : null);
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark');

  useEffect(() => {
    if (!firebaseConfigured) return undefined;
    return onAuthStateChanged(auth, setUser);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  if (user === undefined) return <Splash text="Loading secure workspace…" />;
  if (user && !user.uid) return <Splash text="Your session is missing a user ID. Sign in again." />;

  return user
    ? <Dashboard user={user} dark={dark} toggleTheme={() => setDark(current => !current)} />
    : <Auth />;
}

export default Root;