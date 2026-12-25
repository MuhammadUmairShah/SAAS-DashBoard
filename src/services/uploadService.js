import {doc,updateDoc,serverTimestamp} from 'firebase/firestore';
import {auth,db} from './firebase';
import {apiRequest} from './apiClient';

export async function uploadAvatar(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Choose a JPG, PNG or WebP image.');
  if(file.size>5*1024*1024)throw new Error('Image must be smaller than 5 MB.');
  const user=auth?.currentUser;
  if(!user)throw new Error('Sign in before uploading a profile photo.');
  const data=await apiRequest('/api/avatar-signature',{body:{}});
  const body=new window.FormData();
  Object.entries({...data.params,api_key:data.apiKey,signature:data.signature,file}).forEach(([k,v])=>body.append(k,v));
  const res=await window.fetch(`https://api.cloudinary.com/v1_1/${data.cloudName}/image/upload`,{method:'POST',body});
  const json=await res.json();
  if(!res.ok)throw new Error(json.error?.message||'Upload failed.');
  await updateDoc(doc(db,'users',user.uid),{photoURL:json.secure_url,updatedAt:serverTimestamp()});
  return json.secure_url;
}
