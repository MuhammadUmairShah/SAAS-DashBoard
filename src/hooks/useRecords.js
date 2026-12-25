import {useCallback,useEffect,useState} from 'react';
import {getRecords} from '../services/dataService';
import {firebaseConfigured} from '../services/firebase';

// Shared in-memory cache: pages show the last result at once and refresh in the background.
const cache=new Map(),pending=new Map(),listeners=new Set();
const MAX_AGE=60000;
function fetchRecords(key,name,force){
  if(!force&&pending.has(key))return pending.get(key);
  const request=getRecords(name)
    .then(data=>{if(pending.get(key)===request){cache.set(key,{data,at:Date.now()});listeners.forEach(f=>f(key))}return data})
    .finally(()=>{if(pending.get(key)===request)pending.delete(key)});
  pending.set(key,request);
  return request;
}
export function useRecords(name,user){
  const key=`${user?.uid}:${name}`;
  const [s,setS]=useState(()=>({data:cache.get(key)?.data||[],loading:!cache.has(key),error:''}));
  const load=useCallback(async(force=true)=>{
    if(!user||!firebaseConfigured){setS({data:[],loading:false,error:firebaseConfigured?'':'Firebase is not configured'});return}
    const hit=cache.get(key);
    if(!force&&hit&&Date.now()-hit.at<MAX_AGE){setS({data:hit.data,loading:false,error:''});return}
    try{setS({data:await fetchRecords(key,name,force),loading:false,error:''})}
    catch(e){setS({data:cache.get(key)?.data||[],loading:false,error:cache.has(key)?'':e.message||'Unable to load records'})}
  },[key,name,user]);
  useEffect(()=>{
    const update=k=>{if(k===key)setS({data:cache.get(key).data,loading:false,error:''})};
    listeners.add(update);load(false);
    return()=>{listeners.delete(update)};
  },[key,load]);
  return {...s,reload:load};
}
