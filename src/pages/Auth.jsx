import {useState} from 'react';
import {ShieldCheck,Mail,Lock,UserRound} from 'lucide-react';
import {login,register,resetPassword} from '../services/authService';
import {firebaseConfigured} from '../services/firebase';
import { Button, Field, Input } from '../components/ui';

const titles={login:'Welcome back',register:'Create your account',reset:'Reset your password'};
const submitLabels={login:'Sign in',register:'Create account',reset:'Send reset email'};
const link='cursor-pointer font-semibold text-brand hover:underline';

const IconInput=({icon:Icon,...props})=>(
  <span className="relative block">
    <Icon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
    <Input className="pl-10" {...props} />
  </span>
);

export default function Auth({onUser}){
  const [mode,setMode]=useState('login');
  const [form,setForm]=useState({fullName:'',email:'',password:'',confirm:''});
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const change=key=>e=>setForm({...form,[key]:e.target.value});
  const switchMode=next=>{setMode(next);setMessage('')};
  const submit=async e=>{
    e.preventDefault();setMessage('');
    if(mode==='reset'){
      try{await resetPassword(form.email);setMessage('Password reset email sent.')}
      catch(x){setMessage(x.message)}
      return;
    }
    if(mode==='register'&&(form.password.length<8||form.password!==form.confirm)){
      setMessage('Use an 8+ character password and matching confirmation.');
      return;
    }
    try{
      setBusy(true);
      const u=mode==='login'?await login(form):await register(form);
      onUser(u);
    }catch(x){setMessage(x.code?.replace('auth/','').replaceAll('-',' ')||x.message)}
    finally{setBusy(false)}
  };
  return (
    <main className="grid min-h-dvh place-items-center bg-shell p-4">
      <div className="w-full max-w-md rounded-3xl border border-line bg-card p-6 shadow-2xl sm:p-8">
        <div className="mb-6 flex items-center gap-2 text-xl font-semibold">
          <ShieldCheck size={24} className="text-brand" />
          SentinelOps
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{titles[mode]}</h1>
        <p className="mt-1 text-muted">{firebaseConfigured?'Secure workspace access':'Firebase is not configured. Add .env values to enable authentication.'}</p>

        <form className="my-6 grid gap-4" onSubmit={submit}>
          {mode==='register' && <Field label="Full name"><IconInput icon={UserRound} autoComplete="name" required value={form.fullName} onChange={change('fullName')} /></Field>}
          <Field label="Email"><IconInput icon={Mail} type="email" autoComplete="email" required value={form.email} onChange={change('email')} /></Field>
          {mode!=='reset' && <Field label="Password"><IconInput icon={Lock} type="password" autoComplete={mode==='login'?'current-password':'new-password'} required value={form.password} onChange={change('password')} /></Field>}
          {mode==='register' && <Field label="Confirm password"><IconInput icon={Lock} type="password" autoComplete="new-password" required value={form.confirm} onChange={change('confirm')} /></Field>}
          {message && <p className="text-orange-700 dark:text-orange-400" role="alert">{message}</p>}
          <Button type="submit" variant="primary" className="min-h-11" disabled={busy||!firebaseConfigured}>{busy?'Please wait…':submitLabels[mode]}</Button>
        </form>

        <div className="flex flex-wrap justify-between gap-3">
          <button type="button" className={link} onClick={()=>switchMode(mode==='login'?'register':'login')}>{mode==='login'?'Create an account':'Back to sign in'}</button>
          {mode==='login' && <button type="button" className={link} onClick={()=>switchMode('reset')}>Forgot password?</button>}
        </div>
      </div>
    </main>
  );
}
