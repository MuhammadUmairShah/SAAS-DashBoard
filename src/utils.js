export const asDate=v=>v?.toDate?v.toDate():v?new Date(v):null;
export const displayDate=v=>asDate(v)?.toLocaleString()||'—';
export const countBy=(list,key)=>Object.entries(list.reduce((m,x)=>{const k=x[key]||'Unknown';m[k]=(m[k]||0)+1;return m},{})).map(([name,value])=>({name,value}));
export const lastDays=(list,n)=>Array.from({length:n},(_,i)=>{const d=new Date();d.setDate(d.getDate()-n+1+i);const same=list.filter(x=>asDate(x.timestamp||x.createdAt)?.toDateString()===d.toDateString());return {day:d.toLocaleDateString(undefined,{day:'numeric',month:'short'}),events:same.length,scans:same.filter(x=>x.eventType==='System Scan').length,threats:same.filter(x=>x.severity==='Critical'||x.severity==='High').length}});
export const COLORS = [1, 2, 3, 4, 5].map(n => `var(--color-chart-${n})`);
