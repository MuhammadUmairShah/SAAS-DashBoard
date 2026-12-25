import { useEffect, useState } from 'react';
import { KeyRound, Save, RotateCcw, Copy, UserRound, Mail, ShieldCheck, Globe, CircleCheck, CircleAlert, Loader2 } from 'lucide-react';
import { updateProfile, verifyBeforeUpdateEmail } from 'firebase/auth';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { loadSettings, saveSettings } from '../services/dataService';
import { resetPassword } from '../services/authService';
import { db } from '../services/firebase';
import AvatarUpload from '../components/AvatarUpload';
import Switch from '../components/Switch';
import { Button, Card, Field, Input, Select } from '../components/ui';

const initial = { notificationsEnabled: true, emailNotifications: true, timezone: 'Asia/Karachi (PKT)' };
const timezones = ['Asia/Karachi (PKT)', 'UTC', 'America/New_York', 'Europe/London'];

const recordEvent = async (user, eventType, operationId) => {
  const response = await fetch('/api/profile-event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify({ eventType, operationId }),
  });
  if (!response.ok) throw new Error('Profile updated, but its security event could not be recorded.');
};

const normalizeSettings = settings => ({
  notificationsEnabled: typeof settings?.notificationsEnabled === 'boolean' ? settings.notificationsEnabled : initial.notificationsEnabled,
  emailNotifications: typeof settings?.emailNotifications === 'boolean' ? settings.emailNotifications : initial.emailNotifications,
  timezone: timezones.includes(settings?.timezone) ? settings.timezone : initial.timezone,
});

const errorText = e => ({
  'auth/requires-recent-login': 'For security, sign in again before changing your email.',
  'auth/email-already-in-use': 'That email address is already in use.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/operation-not-allowed': 'Email changes are not enabled for this Firebase project.',
}[e?.code] || e?.message || 'Unable to update your profile.');

const IconField = ({ label, icon: Icon, ...props }) => (
  <Field label={label}>
    <span className="relative block">
      <Icon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <Input className="w-full pl-10" {...props} />
    </span>
  </Field>
);

export default function Settings({ dark, setTheme, user, profile, onPhoto, onProfile, onSaved }) {
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState(null);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteKey, setInviteKey] = useState('');
  const [inviteExpiry, setInviteExpiry] = useState('');
  const [copyState, setCopyState] = useState('idle');
  const [name, setName] = useState(profile?.fullName || user.displayName || '');
  const [email, setEmail] = useState(user.email || '');
  const uid = user?.uid || '';

  const done = text => setNotice({ ok: true, text });
  const fail = text => setNotice({ ok: false, text });
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));

  const savedName = profile?.fullName || user.displayName || '';
  const dirty = JSON.stringify(form) !== JSON.stringify(saved) || name !== savedName || email !== (user.email || '');

  useEffect(() => {
    let live = true;
    loadSettings(uid)
      .then(x => { if (live) { const v = normalizeSettings(x); setForm(v); setSaved(v); } })
      .catch(e => live && fail(e.message || 'Unable to load settings.'))
      .finally(() => live && setBusy(false));
    return () => { live = false; };
  }, [uid]);

  useEffect(() => {
    setName(profile?.fullName || user.displayName || '');
    setEmail(user.email || '');
  }, [profile?.fullName, user.displayName, user.email]);

  useEffect(() => {
    if (!profile?.email || !user.email || profile.email === user.email) return;
    let live = true;
    (async () => {
      try {
        const token = await user.getIdToken();
        const response = await fetch('/api/profile-email-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ operationId: `email:${user.email}` }),
        });
        if (response.ok && live) { onProfile?.({ ...profile, email: user.email }); done('Email address synchronized.'); }
      } catch (error) {
        if (live) fail(error.message || 'Unable to synchronize email.');
      }
    })();
    return () => { live = false; };
  }, [profile, user.email, user, onProfile]);

  const save = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const nextName = name.trim();
      if (nextName.length < 2 || nextName.length > 120) throw new Error('Name must be between 2 and 120 characters.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new Error('Enter a valid email address.');
      if (nextName !== profile?.fullName) {
        await updateProfile(user, { displayName: nextName });
        await updateDoc(doc(db, 'users', uid), { fullName: nextName, updatedAt: serverTimestamp() });
        await recordEvent(user, 'PROFILE_NAME_UPDATED', `name:${nextName}`);
        onProfile?.({ ...profile, fullName: nextName });
      }
      if (email.trim().toLowerCase() !== String(user.email || '').toLowerCase()) {
        await verifyBeforeUpdateEmail(user, email.trim());
        done('Verification email sent. Your email will change after you confirm it.');
      } else {
        done('Profile updated successfully.');
      }
      await saveSettings(uid, form);
      setSaved(form);
      onSaved?.(form);
    } catch (e) {
      fail(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setForm(saved);
    setName(savedName);
    setEmail(user.email || '');
    done('Unsaved changes reset.');
  };

  const sendReset = async () => {
    try { await resetPassword(user.email); done('Password reset email sent.'); }
    catch (e) { fail(e.message || 'Unable to send reset email.'); }
  };

  const copyInvitation = async () => {
    if (!inviteKey) return;
    try {
      await navigator.clipboard.writeText(inviteKey);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  const invite = async () => {
    if (inviteBusy) return;
    setInviteBusy(true);
    setCopyState('idle');
    setInviteKey('');
    setInviteExpiry('');
    try {
      const token = await user.getIdToken();
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 10000);
      const r = await fetch('/api/admin-invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ expiresInHours: 72 }),
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error?.message);
      if (!data.code || !data.expiresAt) throw new Error('The server returned an incomplete invitation.');
      setInviteKey(data.code);
      setInviteExpiry(new Date(data.expiresAt).toLocaleString());
      done('Invitation generated. Copy it when ready.');
    } catch (e) {
      fail(e.name === 'AbortError' ? 'Invitation generation timed out. Please try again.' : e.message || 'Unable to create invitation.');
    } finally {
      setInviteBusy(false);
    }
  };

  return (
    <div className="grid gap-4 sm:gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-muted">Manage your account preferences.</p>
          {dirty && !busy && <p className="mt-1 text-xs font-medium text-amber-600">You have unsaved changes.</p>}
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <Button className="flex-1 justify-center gap-2" disabled={busy || !dirty} onClick={reset}><RotateCcw size={15} /> Reset</Button>
          <Button variant="primary" className="flex-1 justify-center gap-2" disabled={busy} onClick={save}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} {busy ? 'Please wait…' : 'Save changes'}
          </Button>
        </div>
      </div>

      {notice && (
        <p role="status" className={`flex items-start gap-2 rounded-xl p-3 text-sm ${notice.ok ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-orange-500/10 text-orange-700 dark:text-orange-400'}`}>
          {notice.ok ? <CircleCheck size={18} className="shrink-0" /> : <CircleAlert size={18} className="shrink-0" />} {notice.text}
        </p>
      )}

      <div className="grid items-start gap-4 sm:gap-5 xl:grid-cols-2">
        <Card title="Profile information" subtitle="Identity and workspace access" bodyClassName="grid gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-soft p-4">
            <AvatarUpload user={user} photoURL={profile?.photoURL} onUploaded={onPhoto} />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-sm font-semibold capitalize text-brand">
              <ShieldCheck size={15} /> {profile?.role || 'unknown'}
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <IconField label="Full name" icon={UserRound} value={name} onChange={e => setName(e.target.value)} />
            <IconField label="Email address" icon={Mail} type="email" value={email} onChange={e => setEmail(e.target.value)} />
            <div className="sm:col-span-2">
              <Field label="Timezone">
                <span className="flex items-center gap-2">
                  <Globe size={18} className="shrink-0 text-muted" />
                  <Select className="w-full" value={form.timezone} onChange={e => set('timezone', e.target.value)}>
                    {timezones.map(zone => <option key={zone}>{zone}</option>)}
                  </Select>
                </span>
              </Field>
            </div>
          </div>
        </Card>

        <div className="grid gap-4 sm:gap-5">
          <Card title="Appearance">
            <Switch title="Dark mode" description="Stored locally on this device." checked={dark} onChange={setTheme} />
          </Card>
          <Card title="Notification preferences" bodyClassName="grid gap-3">
            <Switch title="Security alerts" description="Show critical security activity notifications." checked={form.notificationsEnabled} onChange={() => set('notificationsEnabled', !form.notificationsEnabled)} />
            <Switch title="Email notifications" description="Not available yet: no email service is connected." checked={false} disabled />
          </Card>
          <Card title="Account security" subtitle="Your password is managed securely by Firebase Authentication.">
            <Button className="gap-2 max-sm:w-full max-sm:justify-center" onClick={sendReset}><KeyRound size={15} /> Send password reset email</Button>
          </Card>
          {profile?.role === 'admin' && (
            <Card title="Admin invitations" subtitle="Single-use invitations expire after 72 hours.">
              <div className="grid gap-3">
                <Button className="gap-2 max-sm:w-full max-sm:justify-center" disabled={inviteBusy} onClick={invite}>
                  {inviteBusy ? <Loader2 size={15} className="animate-spin" /> : <Copy size={15} />}
                  {inviteBusy ? 'Generating…' : 'Generate invitation'}
                </Button>
                {inviteKey && <div className="grid gap-2 rounded-xl border border-line bg-soft p-3">
                  <label className="text-xs font-semibold text-muted" htmlFor="admin-invitation-key">Invitation key</label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input id="admin-invitation-key" readOnly value={inviteKey} className="font-mono text-xs" />
                    <Button className="gap-2 sm:flex-none" onClick={copyInvitation}><Copy size={15} /> Copy</Button>
                  </div>
                  {inviteExpiry && <p className="text-xs text-muted">Expires {inviteExpiry}</p>}
                  {copyState === 'copied' && <p className="text-sm text-emerald-700 dark:text-emerald-400">Copied!</p>}
                  {copyState === 'failed' && <p className="text-sm text-orange-700 dark:text-orange-400">Copy failed — please copy manually.</p>}
                </div>}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
