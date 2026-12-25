import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, updateProfile } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';
export const register = async ({fullName,email,password}) => { const cred=await createUserWithEmailAndPassword(auth,email,password); await updateProfile(cred.user,{displayName:fullName}); try { await setDoc(doc(db,'users',cred.user.uid),{uid:cred.user.uid,fullName,email,role:'analyst',status:'active',createdAt:serverTimestamp(),updatedAt:serverTimestamp()}); } catch (e) { await cred.user.delete(); throw e; } return cred.user; };
export const login = ({email,password}) => signInWithEmailAndPassword(auth,email,password);
export const logout = () => signOut(auth);
export const resetPassword = email => sendPasswordResetEmail(auth,email);
