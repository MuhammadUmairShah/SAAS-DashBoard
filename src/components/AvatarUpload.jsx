import {useState} from 'react';
import {Camera} from 'lucide-react';
import {uploadAvatar} from '../services/uploadService';

export default function AvatarUpload({user,photoURL,onUploaded}){
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const pick=async e=>{
    const file=e.target.files?.[0];e.target.value='';
    if(!file)return;
    setBusy(true);setMessage('');
    try{onUploaded(await uploadAvatar(file));setMessage('Profile photo updated.')}
    catch(err){setMessage(err.message||'Upload failed.')}
    finally{setBusy(false)}
  };
  return (
    <div className="mb-4 flex items-center gap-4">
      {photoURL
        ? <img className="size-18 flex-none rounded-full bg-soft object-cover" src={photoURL} alt="Your profile" />
        : <span className="grid size-18 flex-none place-items-center rounded-full bg-soft"><Camera size={22} /></span>}
      <div className="min-w-0">
        <label className="relative inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-line px-4 font-medium hover:bg-soft focus-within:outline-2 focus-within:outline-emerald-500">
          {busy?'Uploading…':'Change photo'}
          <input className="absolute inset-0 cursor-pointer opacity-0" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={pick} />
        </label>
        <p className="mt-1 text-xs text-muted" role="status">{message||'JPG, PNG or WebP, up to 5 MB.'}</p>
      </div>
    </div>
  );
}
