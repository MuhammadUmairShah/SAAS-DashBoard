import { useState, useRef, useEffect } from 'react';
import { ShieldCheck, Mail, Lock, UserRound, Eye, EyeOff, KeyRound, Loader2, CircleAlert, CircleCheck, Check, ChartLine, ShieldAlert } from 'lucide-react';
import { login, register, resetPassword } from '../services/authService';
import { firebaseConfigured } from '../services/firebase';
import { Button, Field, Input } from '../components/ui';

const copy = {
  login: { title: 'Welcome back', hint: 'Sign in to your security workspace.', action: 'Sign in' },
  register: { title: 'Create your account', hint: 'Choose a role and set up your access.', action: 'Create account' },
  reset: { title: 'Reset your password', hint: 'We will email you a reset link.', action: 'Send reset email' },
};

const roles = [
  ['analyst', 'Analyst', 'Analytics and monitoring', ChartLine],
  ['admin', 'Admin', 'Invitation code needed', ShieldAlert],
];

const errors = {
  'auth/invalid-credential': 'Email or password is incorrect.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/email-already-in-use': 'An account with this email already exists. Sign in instead.',
  'auth/weak-password': 'Choose a stronger password.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
};

const link = 'cursor-pointer rounded font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-4';
const emptyForm = { fullName: '', email: '', password: '', confirm: '', role: 'analyst', invitation: '', terms: false };

const IconInput = ({ icon: Icon, className = '', children, ...props }) => (
  <span className="relative block">
    <Icon size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
    <Input className={`min-h-11 w-full pl-11 ${className}`} {...props} />
    {children}
  </span>
);

const strengthOf = (p) => {
  if (p.length < 8) return { bars: p ? 1 : 0, label: 'Use at least 8 characters', color: 'bg-orange-500' };
  if (p.length < 12) return { bars: 2, label: 'Good password', color: 'bg-amber-500' };
  return { bars: 3, label: 'Strong password', color: 'bg-emerald-500' };
};

export default function Auth() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState(emptyForm);
  const [show, setShow] = useState(false);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const panel = useRef(null);

  // Gentle slide-in when switching between sign in, register and reset
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    panel.current?.animate(
      [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
      { duration: 260, easing: 'ease-out' },
    );
  }, [mode]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const change = (key) => (e) => set(key, e.target.value);
  const switchMode = (next) => { setMode(next); setNotice(null); setShow(false); };
  const fail = (text) => setNotice({ ok: false, text });

  const submit = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (mode === 'register') {
      if (form.password.length < 8) return fail('Password must be at least 8 characters.');
      if (form.password !== form.confirm) return fail('The two passwords do not match.');
      if (!form.terms) return fail('Accept the Terms and Conditions to continue.');
    }
    setBusy(true);
    try {
      if (mode === 'reset') {
        await resetPassword(form.email);
        setNotice({ ok: true, text: 'Reset email sent. Check your inbox.' });
      } else if (mode === 'login') {
        await login(form);
      } else {
        await register(form);
      }
    } catch (x) {
      fail(errors[x.code] || x.code?.replace('auth/', '').replaceAll('-', ' ') || x.message);
    } finally {
      setBusy(false);
    }
  };

  const strength = strengthOf(form.password);
  const matches = form.confirm && form.confirm === form.password;

  const eye = (
    <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((v) => !v)}
      className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted hover:text-brand">
      {show ? <EyeOff size={17} /> : <Eye size={17} />}
    </button>
  );

  return (
    <main className="grid min-h-dvh bg-shell lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel: radar rings, desktop only */}
      <aside className="relative hidden overflow-hidden bg-emerald-950 p-12 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="pointer-events-none absolute -right-40 top-1/2 size-[640px] -translate-y-1/2">
          {['inset-0', 'inset-20', 'inset-40', 'inset-60'].map((ring) => (
            <span key={ring} className={`absolute ${ring} rounded-full border border-emerald-400/20`} />
          ))}
          <span className="absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,rgba(52,211,153,0.28),transparent_70deg)] motion-safe:animate-[spin_9s_linear_infinite]" />
        </div>
        <div className="relative flex items-center gap-2.5 text-xl font-semibold">
          <ShieldCheck size={26} className="text-emerald-400" /> SentinelOps
        </div>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-semibold leading-tight tracking-tight">Your security operations, in one calm view.</h2>
          <p className="mt-4 text-emerald-100/75">Analytics and security monitoring with role-based access for your team.</p>
        </div>
        <p className="relative text-sm text-emerald-100/60">Secure workspace access</p>
      </aside>

      <section className="grid place-items-center p-4 sm:p-8">
        <div className={`w-full rounded-3xl border border-line bg-card p-6 shadow-xl transition-[max-width] duration-300 sm:p-8 ${mode === 'register' ? 'max-w-xl' : 'max-w-md'}`}>
          <div className="mb-6 flex items-center gap-2 text-lg font-semibold lg:hidden">
            <ShieldCheck size={24} className="text-brand" /> SentinelOps
          </div>

          <div ref={panel}>
            <h1 className="text-2xl font-semibold tracking-tight">{copy[mode].title}</h1>
            <p className="mt-1 text-muted">{copy[mode].hint}</p>
            {!firebaseConfigured && (
              <p className="mt-3 rounded-xl bg-orange-500/10 p-3 text-sm text-orange-700 dark:text-orange-400">
                Firebase is not configured. Add .env values to enable authentication.
              </p>
            )}

            <form className={`my-6 grid items-start gap-4 ${mode === 'register' ? 'sm:grid-cols-2' : ''}`} onSubmit={submit}>
              {mode === 'register' && (
                <>
                  <fieldset className="sm:col-span-2">
                    <legend className="mb-2 text-sm font-medium">Account role</legend>
                    <div className="grid grid-cols-2 gap-3">
                      {roles.map(([value, label, desc, RoleIcon]) => {
                        const active = form.role === value;
                        return (
                          <button type="button" key={value} aria-pressed={active} onClick={() => set('role', value)}
                            className={`relative flex cursor-pointer flex-col gap-2 rounded-xl border p-3 text-left transition sm:flex-row sm:items-center sm:gap-3 ${active ? 'border-emerald-600 bg-emerald-500/10 ring-1 ring-emerald-600' : 'border-line hover:border-emerald-600/50'}`}>
                            <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${active ? 'bg-emerald-700 text-white' : 'bg-slate-500/10 text-muted'}`}>
                              <RoleIcon size={18} />
                            </span>
                            <span>
                              <span className="block font-semibold">{label}</span>
                              <span className="block text-xs text-muted">{desc}</span>
                            </span>
                            {active && <Check size={15} className="absolute right-2 top-2 text-brand" />}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                  {form.role === 'admin' && (
                    <div className="sm:col-span-2">
                      <Field label="Admin invitation code">
                        <IconInput icon={KeyRound} required value={form.invitation} onChange={change('invitation')} />
                      </Field>
                    </div>
                  )}
                  <Field label="Full name">
                    <IconInput icon={UserRound} autoComplete="name" placeholder="Your name" required value={form.fullName} onChange={change('fullName')} />
                  </Field>
                </>
              )}

              <Field label="Email">
                <IconInput icon={Mail} type="email" autoComplete="email" placeholder="you@company.com" required value={form.email} onChange={change('email')} />
              </Field>

              {mode !== 'reset' && (
                <Field label="Password">
                  <IconInput icon={Lock} className="pr-11" type={show ? 'text' : 'password'} required
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={change('password')}>
                    {eye}
                  </IconInput>
                  {mode === 'register' && (
                    <span className="mt-2 block" aria-live="polite">
                      <span className="grid grid-cols-3 gap-1.5">
                        {[1, 2, 3].map((n) => (
                          <span key={n} className={`h-1.5 rounded-full transition-colors duration-300 ${n <= strength.bars ? strength.color : 'bg-slate-500/20'}`} />
                        ))}
                      </span>
                      <span className="mt-1 block text-xs text-muted">{strength.label}</span>
                    </span>
                  )}
                </Field>
              )}

              {mode === 'register' && (
                <>
                  <Field label="Confirm password">
                    <IconInput icon={Lock} type={show ? 'text' : 'password'} autoComplete="new-password" required value={form.confirm} onChange={change('confirm')} />
                    {form.confirm && (
                      <span className={`text-xs ${matches ? 'text-emerald-600' : 'text-orange-600'}`}>
                        {matches ? 'Passwords match' : 'Passwords do not match yet'}
                      </span>
                    )}
                  </Field>
                  <label className="flex cursor-pointer items-start gap-2.5 text-sm sm:col-span-2">
                    <input type="checkbox" className="mt-0.5 size-4 accent-emerald-600" required checked={form.terms} onChange={(e) => set('terms', e.target.checked)} />
                    I agree to the Terms and Conditions.
                  </label>
                </>
              )}

              {notice && (
                <p role="alert" className={`col-span-full flex items-start gap-2 rounded-xl p-3 text-sm ${notice.ok ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-orange-500/10 text-orange-700 dark:text-orange-400'}`}>
                  {notice.ok ? <CircleCheck size={18} className="shrink-0" /> : <CircleAlert size={18} className="shrink-0" />}
                  {notice.text}
                </p>
              )}

              <Button type="submit" variant="primary" className="col-span-full min-h-12 w-full justify-center transition active:scale-[0.98]" disabled={busy || !firebaseConfigured}>
                {busy ? <span className="flex items-center justify-center gap-2"><Loader2 size={18} className="animate-spin" /> Please wait…</span> : copy[mode].action}
              </Button>
            </form>

            <div className="flex flex-wrap justify-between gap-3 text-sm">
              <button type="button" className={link} onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}>
                {mode === 'login' ? 'Create an account' : 'Back to sign in'}
              </button>
              {mode === 'login' && <button type="button" className={link} onClick={() => switchMode('reset')}>Forgot password?</button>}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}