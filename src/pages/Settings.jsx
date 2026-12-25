import {useEffect,useState} from 'react';
import {KeyRound,Save,RotateCcw,Copy,UserRound,Mail} from 'lucide-react';
import {loadSettings,saveSettings} from '../services/dataService';
import {resetPassword} from '../services/authService';
import AvatarUpload from '../components/AvatarUpload';
import Switch from '../components/Switch';
import { Button, Card, Field, Input, Select } from '../components/ui';
import { updateProfile, verifyBeforeUpdateEmail } from 'firebase/auth';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../services/firebase';

const initial={notificationsEnabled:true,emailNotifications:true,timezone:'Asia/Karachi (PKT)'};
const timezones=new Set(['Asia/Karachi (PKT)','UTC','America/New_York','Europe/London']);
const recordEvent=async(user,eventType,operationId)=>{const response=await fetch('/api/profile-event',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify({eventType,operationId})});if(!response.ok)throw new Error('Profile updated, but its security event could not be recorded.');};
const normalizeSettings=settings=>({
  notificationsEnabled:typeof settings?.notificationsEnabled==='boolean'?settings.notificationsEnabled:initial.notificationsEnabled,
  emailNotifications:typeof settings?.emailNotifications==='boolean'?settings.emailNotifications:initial.emailNotifications,
  timezone:typeof settings?.timezone==='string'&&timezones.has(settings.timezone)?settings.timezone:initial.timezone,
});

export default function Settings({dark,setTheme,user,profile,onPhoto,onProfile,onSaved}){
  const [form,setForm]=useState(initial),[saved,setSaved]=useState(initial),[busy,setBusy]=useState(true),[message,setMessage]=useState('');
  const [name,setName]=useState(profile?.fullName||user.displayName||'');
  const [email,setEmail]=useState(user.email||'');
  const uid=user?.uid||'';
  useEffect(()=>{let live=true;loadSettings(uid).then(x=>{if(live){const v=normalizeSettings(x);setForm(v);setSaved(v)}}).catch(e=>live&&setMessage(e.message||'Unable to load settings.')).finally(()=>live&&setBusy(false));return()=>{live=false}},[uid]);
  const set=(k,v)=>setForm(x=>({...x,[k]:v}));
  useEffect(()=>{setName(profile?.fullName||user.displayName||'');setEmail(user.email||'')},[profile?.fullName,user.displayName,user.email]);
  useEffect(()=>{if(!profile?.email||!user.email||profile.email===user.email)return;let live=true;(async()=>{try{const token=await user.getIdToken();const response=await fetch('/api/profile-email-sync',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({operationId:`email:${user.email}`})});if(response.ok&&live){onProfile?.({...profile,email:user.email});setMessage('Email address synchronized.')}}catch(error){if(live)setMessage(error.message||'Unable to synchronize email.')}})();return()=>{live=false}},[profile,user.email,user,onProfile]);
  const errorText=e=>({ 'auth/requires-recent-login':'For security, sign in again before changing your email.', 'auth/email-already-in-use':'That email address is already in use.', 'auth/invalid-email':'Enter a valid email address.', 'auth/operation-not-allowed':'Email changes are not enabled for this Firebase project.' }[e?.code]||e?.message||'Unable to update your profile.');
  const save=async()=>{setBusy(true);setMessage('');try{const nextName=name.trim();if(nextName.length<2||nextName.length>120)throw new Error('Name must be between 2 and 120 characters.');if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))throw new Error('Enter a valid email address.');if(nextName!==profile?.fullName){await updateProfile(user,{displayName:nextName});await updateDoc(doc(db,'users',uid),{fullName:nextName,updatedAt:serverTimestamp()});await recordEvent(user,'PROFILE_NAME_UPDATED',`name:${nextName}`);onProfile?.({...profile,fullName:nextName});}if(email.trim().toLowerCase()!==String(user.email||'').toLowerCase()){await verifyBeforeUpdateEmail(user,email.trim());setMessage('Verification email sent. Your email will change after you confirm it.');}else{setMessage('Profile updated successfully.');}await saveSettings(uid,form);setSaved(form);onSaved?.(form)}catch(e){setMessage(errorText(e))}finally{setBusy(false)}};
  const reset=()=>{setForm(saved);setMessage('Unsaved changes reset.')};
  const sendReset=async()=>{try{await resetPassword(user.email);setMessage('Password reset email sent.')}catch(e){setMessage(e.message||'Unable to send reset email.')}};
  const invite=async()=>{try{const token=await user.getIdToken();const r=await fetch('/api/admin-invitations',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({expiresInHours:72})});const data=await r.json();if(!r.ok)throw new Error(data?.error?.message);await navigator.clipboard?.writeText(data.code);setMessage(`Invitation copied. Expires ${new Date(data.expiresAt).toLocaleString()}`)}catch(e){setMessage(e.message||'Unable to create invitation.')}};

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
            <Field label="Full name"><span className="relative block"><UserRound size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><Input className="pl-10" value={name} onChange={e=>setName(e.target.value)} /></span></Field>
            <Field label="Email address"><span className="relative block"><Mail size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><Input className="pl-10" type="email" value={email} onChange={e=>setEmail(e.target.value)} /></span></Field>
            <Field label="Role"><Input value={profile?.role||'unknown'} readOnly /></Field>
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
          {profile?.role==='admin' && <Card title="Admin invitations" subtitle="Single-use invitations expire after 72 hours."><Button onClick={invite}><Copy size={15}/> Generate and copy invitation</Button></Card>}
        </div>
      </div>
    </>
  );
}
