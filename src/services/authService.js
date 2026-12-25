import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, updateProfile } from 'firebase/auth';
import { auth } from './firebase';
const recordAuthEvent = async (user, eventType, operationId, timeoutMs = 8000) => {
  const request = fetch('/api/profile-event', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ eventType, operationId }) });
  const response = await Promise.race([request, new Promise((_, reject) => window.setTimeout(() => reject(Object.assign(new Error('Security event service timed out.'), { code: 'event-timeout' })), timeoutMs))]);
  const data = await response.json().catch(() => null);
  if (!response.ok) { const error = new Error(data?.error?.message || 'Security event could not be recorded.'); error.code = data?.error?.code; throw error; }
  return data;
};
export const register = async ({fullName,email,password,role,invitation}) => { const cred=await createUserWithEmailAndPassword(auth,email,password); await updateProfile(cred.user,{displayName:fullName}); try { const response=await fetch('/api/register',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await cred.user.getIdToken()}`},body:JSON.stringify({fullName,email,role,invitation})}); const data=await response.json(); if(!response.ok) { const error=new Error(data?.error?.message||'Registration failed.'); error.code=data?.error?.code; throw error; } } catch(e) { await cred.user.delete(); throw e; } return cred.user; };
export const login = async ({email,password}) => { const credential = await signInWithEmailAndPassword(auth,email,password); try { await recordAuthEvent(credential.user, 'LOGIN_SUCCESS', `login:${credential.user.metadata.lastSignInTime || credential.user.uid}`); } catch (error) { await signOut(auth); throw error; } return credential; };
export const logout = async () => { const user = auth?.currentUser; if (!user) return; try { await recordAuthEvent(user, 'LOGOUT', `logout:${user.uid}:${user.metadata.lastSignInTime || ''}`, 8000); } finally { await signOut(auth); } };
export const resetPassword = email => sendPasswordResetEmail(auth,email);
