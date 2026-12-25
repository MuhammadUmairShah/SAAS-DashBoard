import { collection, query, orderBy, limit, getDocs, getDoc, doc, updateDoc, setDoc, serverTimestamp, where, startAfter, Timestamp, onSnapshot } from 'firebase/firestore'; import { db } from './firebase'; import { apiRequest } from './apiClient';
export async function getRecords(name, max=100){const snap=await getDocs(query(collection(db,name),orderBy('createdAt','desc'),limit(max)));return snap.docs.map(d=>({id:d.id,...d.data()}));}
export function subscribeRecords(name, onData, onError, max=100){if(!db)return()=>{};return onSnapshot(query(collection(db,name),orderBy('createdAt','desc'),limit(max)),snap=>onData(snap.docs.map(d=>({id:d.id,...d.data()}))),onError);}
export async function updateAlert(id,changes,user){return updateDoc(doc(db,'alerts',id),{...changes,updatedAt:serverTimestamp(),...(changes.status==='Resolved'?{resolvedAt:serverTimestamp(),resolvedBy:user.uid}: {})});}
export const getUserProfile=async uid=>{const snap=await getDoc(doc(db,'users',uid));return snap.exists()?{id:snap.id,...snap.data()}:null;};
export async function getRecordsPage(name,{pageSize=10,lastDoc=null,filters=[],startDate=null,endDate=null}={}){const dateFilters=[...filters];if(startDate)dateFilters.push(where('createdAt','>=',Timestamp.fromDate(new Date(`${startDate}T00:00:00`))));if(endDate)dateFilters.push(where('createdAt','<=',Timestamp.fromDate(new Date(`${endDate}T23:59:59.999`))));const clauses=[...dateFilters,orderBy('createdAt','desc'),limit(pageSize)];if(lastDoc)clauses.push(startAfter(lastDoc));const snap=await getDocs(query(collection(db,name),...clauses));return {records:snap.docs.map(d=>({id:d.id,...d.data()})),lastDoc:snap.docs.at(-1)||null};}
const settingsRef=uid=>{
  if(typeof uid!=='string'||!uid.trim()) throw new Error('Your Firebase user session is missing a user ID. Sign in again.');
  if(!db) throw new Error('Firebase is not configured.');
  return doc(db,'user_settings',uid);
};
export const loadSettings=async uid=>{const snap=await getDoc(settingsRef(uid));return snap.exists()?snap.data():null;};
export const saveSettings=(uid,values)=>setDoc(settingsRef(uid),{userId:uid,...values,updatedAt:serverTimestamp()},{merge:true});
export const saveNotificationReadState=(uid,notificationReadIds)=>saveSettings(uid,{notificationReadIds});
export const searchSecurityLogs=input=>apiRequest('/api/security-logs',{body:input});
export {Timestamp};
