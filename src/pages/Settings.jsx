import {useEffect,useState} from 'react';
import {KeyRound,Save,RotateCcw} from 'lucide-react';
import {loadSettings,saveSettings} from '../services/dataService';
import {resetPassword} from '../services/authService';
import AvatarUpload from '../components/AvatarUpload';
import Switch from '../components/Switch';
import { Button, Card, Field, Input, Select } from '../components/ui';

const initial={notificationsEnabled:true,emailNotifications:true,timezone:'Asia/Karachi (PKT)'};
const timezones=new Set(['Asia/Karachi (PKT)','UTC','America/New_York','Europe/London']);
const normalizeSettings=settings=>({
  notificationsEnabled:typeof settings?.notificationsEnabled==='boolean'?settings.notificationsEnabled:initial.notificationsEnabled,
  emailNotifications:typeof settings?.emailNotifications==='boolean'?settings.emailNotifications:initial.emailNotifications,
  timezone:typeof settings?.timezone==='string'&&timezones.has(settings.timezone)?settings.timezone:initial.timezone,
});

export default function Settings({dark,setTheme,user,profile,onPhoto,onSaved}){
  const [form,setForm]=useState(initial),[saved,setSaved]=useState(initial),[busy,setBusy]=useState(true),[message,setMessage]=useState('');
  const uid=user?.uid||'';
  useEffect(()=>{let live=true;loadSettings(uid).then(x=>{if(live){const v=normalizeSettings(x);setForm(v);setSaved(v)}}).catch(e=>live&&setMessage(e.message||'Unable to load settings.')).finally(()=>live&&setBusy(false));return()=>{live=false}},[uid]);
  const set=(k,v)=>setForm(x=>({...x,[k]:v}));
  const save=async()=>{setBusy(true);setMessage('');try{await saveSettings(uid,form);setSaved(form);onSaved?.(form);setMessage('Settings saved successfully.')}catch(e){setMessage(e.message||'Unable to save settings.')}finally{setBusy(false)}};
  const reset=()=>{setForm(saved);setMessage('Unsaved changes reset.')};
  const sendReset=async()=>{try{await resetPassword(user.email);setMessage('Password reset email sent.')}catch(e){setMessage(e.message||'Unable to send reset email.')}};

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">Manage your account preferences.</p>
        <div className="flex w-full gap-2 sm:w-auto">
          <Button className="flex-1" onClick={reset}><RotateCcw size={15} /> Reset</Button>
          <Button variant="primary" className="flex-1" disabled={busy} onClick={save}><Save size={15} /> {busy?'Saving…':'Save changes'}</Button>
        </div>
      </div>

      {message && <p className="rounded-lg bg-soft px-3 py-2" role="status">{message}</p>}

      <div className="grid items-start gap-4 sm:gap-5 xl:grid-cols-2">
        <Card title="Profile information" subtitle="Identity and workspace access">
          <AvatarUpload user={user} photoURL={profile?.photoURL} onUploaded={onPhoto} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Full name"><Input value={profile?.fullName||user.displayName||''} readOnly /></Field>
            <Field label="Email address"><Input value={user.email||''} readOnly /></Field>
            <Field label="Role"><Input value={profile?.role||'analyst'} readOnly /></Field>
            <Field label="Timezone">
              <Select value={form.timezone} onChange={e=>set('timezone',e.target.value)}>
                <option>Asia/Karachi (PKT)</option>
                <option>UTC</option>
                <option>America/New_York</option>
                <option>Europe/London</option>
              </Select>
            </Field>
          </div>
        </Card>

        <div className="grid gap-4 sm:gap-5">
          <Card title="Appearance">
            <Switch title="Dark mode" description="Stored locally on this device." checked={dark} onChange={setTheme} />
          </Card>
          <Card title="Notification preferences">
            <div>
              <Switch title="Security alerts" description="Show critical security activity notifications." checked={form.notificationsEnabled} onChange={()=>set('notificationsEnabled',!form.notificationsEnabled)} />
              <Switch title="Email notifications" description="Not available yet: no email service is connected." checked={false} disabled />
            </div>
          </Card>
          <Card title="Account security" subtitle="Your password is managed securely by Firebase Authentication.">
            <Button className="max-sm:w-full" onClick={sendReset}><KeyRound size={15} /> Send password reset email</Button>
          </Card>
        </div>
      </div>
    </>
  );
}
