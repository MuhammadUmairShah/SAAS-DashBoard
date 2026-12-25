
import {
  Component,
  useEffect,
  useState,
  useRef,
  lazy,
  Suspense,
} from 'react';

import { useLocation, useNavigate } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';

import {
  LayoutDashboard,
  ScrollText,
  ChartNoAxesCombined,
  Settings,
  TriangleAlert,
} from 'lucide-react';

import { auth, firebaseConfigured } from './services/firebase';
import { logout } from './services/authService';

import {
  getUserProfile,
  loadSettings,
  saveNotificationReadState,
} from './services/dataService';

import Auth from './pages/Auth';
import { State, Card, Button } from './components/ui';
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

function Dashboard({ user, dark, toggleTheme }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const page =
    Object.keys(PATHS).find(key => PATHS[key] === pathname) || 'Overview';

  const [profile, setProfile] = useState(null);
  const [profileState, setProfileState] = useState('loading');
  const [profileError, setProfileError] = useState('');
  const [profileRetry, setProfileRetry] = useState(0);
  const [menu, setMenu] = useState(null);
  const mainRef = useRef(null);
  const [readIds, setReadIds] = useState([]);
  const [noticeError, setNoticeError] = useState('');
  const [alertsOn, setAlertsOn] = useState(true);

  const [ready, setReady] = useState(
    () =>
      Date.now() -
      Date.parse(user.metadata?.creationTime || 0) >
      60000
  );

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
        if (live) {
          setNoticeError(
            error.message || 'Unable to load notifications.'
          );
        }
      });

    return () => {
      live = false;
    };
  }, [user.uid]);

  const unread = (alertsOn ? alerts.data : []).filter(
    alert =>
      alert.status !== 'Resolved' &&
      !readIds.includes(alert.id)
  );

  const markRead = async id => {
    const next = [...new Set([...readIds, id])];

    setReadIds(next);

    try {
      await saveNotificationReadState(user.uid, next);
      setNoticeError('');
    } catch (error) {
      setNoticeError(
        error.message || 'Unable to save notification state.'
      );
    }
  };

  const markAllRead = async () => {
    const next = [
      ...new Set([
        ...readIds,
        ...alerts.data.map(alert => alert.id),
      ]),
    ];

    setReadIds(next);

    try {
      await saveNotificationReadState(user.uid, next);
      setNoticeError('');
    } catch (error) {
      setNoticeError(
        error.message || 'Unable to save notification state.'
      );
    }
  };

  useEffect(() => {
    let live = true;

    (async () => {
      let resolvedProfile = null;
      for (let i = 0; i < 6 && live; i++) {
        const profileData = await resolveUserProfile(user, getUserProfile).catch(
          () => null
        );

        if (profileData) {
          resolvedProfile = profileData;
          if (live) setProfile(profileData);
          break;
        }

        if (
          Date.now() -
            Date.parse(user.metadata?.creationTime || 0) >
          60000
        ) {
          break;
        }

        await new Promise(resolve =>
          window.setTimeout(resolve, 500)
        );
      }

      if (live) {
        if (resolvedProfile) {
          setProfileState('ready');
          setReady(true);
        } else {
          setProfileState('error');
          setProfileError('Unable to load your account profile. Check your connection and try again.');
        }

        if (
          Date.now() -
            Date.parse(user.metadata?.creationTime || 0) <=
          60000
        ) {
          reloadAlerts();
        }
      }
    })();

    return () => {
      live = false;
    };
  }, [user, reloadAlerts, profileRetry]);

  const name =
    profile?.fullName ||
    user.displayName ||
    user.email?.split('@')[0] ||
    'User';

  const go = destination => {
    navigate(PATHS[destination]);
    setMenu(null);
    window.scrollTo(0, 0);
    mainRef.current?.scrollTo(0, 0);
  };

  return (
    <div className="flex min-h-dvh bg-page lg:h-dvh lg:overflow-hidden lg:bg-shell lg:p-2">
      <Sidebar items={NAV} page={page} go={go} name={name} profile={profile} onLogout={logout} />

      <main ref={mainRef} className="min-w-0 flex-1 bg-page px-4 py-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 lg:overflow-y-auto lg:overscroll-contain scrollbar-thin scrollbar-thumb-emerald-600/50 scrollbar-track-transparent lg:rounded-3xl lg:py-6 xl:px-8">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] content-start gap-4 sm:gap-5">
          <Header
            page={page}
            dark={dark}
            toggleTheme={toggleTheme}
            user={user}
            name={name}
            profile={profile}
            go={go}
            onLogout={logout}
            menu={menu}
            setMenu={setMenu}
            alerts={alerts}
            unread={unread}
            readIds={readIds}
            noticeError={noticeError}
            markRead={markRead}
            markAllRead={markAllRead}
          />

          {profileState === 'loading' || !ready ? (
            <State text="Loading..." />
          ) : profileState === 'error' ? (
            <Card title="Profile unavailable.">
              <p className="text-muted">{profileError}</p>
              <Button className="mt-3" onClick={() => setProfileRetry(value => value + 1)}>Retry</Button>
            </Card>
          ) : (
            <ErrorBoundary key={page}>
              <Suspense fallback={<State text="Loading..." />}>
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
                    onProfile={next => setProfile(next)}
                    onSaved={settings => setAlertsOn(settings.notificationsEnabled !== false)}
                  />
                )}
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
      <Card title="This page failed to load.">
        <Button className="mt-3" onClick={() => window.location.reload()}>Reload</Button>
      </Card>
    );
  }
}

function Root() {
  const [user, setUser] = useState(
    firebaseConfigured ? undefined : null
  );

  const [dark, setDark] = useState(
    () => localStorage.getItem('theme') === 'dark'
  );

  useEffect(() => {
    if (!firebaseConfigured) return undefined;

    return onAuthStateChanged(auth, setUser);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);

    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  if (user === undefined) {
    return <State text="Loading secure workspace..." />;
  }

  if (user && !user.uid) {
    return <State text="Your Firebase user session is missing a user ID. Sign in again." />;
  }

  return user ? (
    <Dashboard
      user={user}
      dark={dark}
      toggleTheme={() => setDark(current => !current)}
    />
  ) : (
    <Auth />
  );
}

export default Root;
