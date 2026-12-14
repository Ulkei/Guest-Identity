/* Review Plus: broaden human review without changing merge authorization. */
(function(root){
'use strict';
const G=typeof module!=='undefined'?require('./guest.js'):GI;
const key=(a,b)=>JSON.stringify([a,b].sort());
const email=v=>{const s=String(v||'').trim().toLowerCase();return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s:null;};
function search(records,threshold=70){
 if(records.length>100000||new Set(records.map(r=>r.id)).size!==records.length)throw Error('Maximum 100000 unique profile IDs');
 const buckets=new Map(),seen=new Set(),pairs=[];let skipped=0;
 for(let i=0;i<records.length;i++){
  const r=records[i],p=G.normalizePhone(r.phone),n=G.normalizeName(r.name),keys=[];
  if(p)keys.push(['phone',p]);if(email(r.email))keys.push(['email',email(r.email)]);if(r.verifiedId)keys.push(['verified',r.verifiedId]);
  if(p&&n)for(let j=2;j<p.length;j++)keys.push(['typo',n,j,p.slice(0,j)+p.slice(j+1)]);
  for(const k of keys){const id=JSON.stringify([r.tenant,...k]);let b=buckets.get(id);if(!b)buckets.set(id,b=[]);if(k[0]==='typo'&&b.length>=100){skipped++;continue;}
   for(const j of b){const pk=j*records.length+i;if(seen.has(pk))continue;if(seen.size>=2000000)throw Error('Comparison limit; no partial report');seen.add(pk);
    const a=records[j],c=G.compare(a,r),pa=G.normalizePhone(a.phone),sameName=!!n&&n===G.normalizeName(a.name),near=!!pa&&!!p&&pa!==p&&[...pa].filter((ch,k)=>ch!==p[k]).length===1&&sameName;
    const base=c.anchor&&(c.score>=threshold||c.blocked);
    const extra=!base&&!c.blocked&&((c.anchor&&(!!(pa&&p&&pa===p)||!!(email(a.email)&&email(a.email)===email(r.email))))||near);
    if(!base&&!extra&&!(near&&c.blocked))continue;
    pairs.push({ids:[a.id,r.id],score:c.score,kind:c.blocked?'blocked':base?'existing':'review_only',merge_eligible:base&&!c.blocked,reason:extra?(near?'Same normalized name; one phone digit differs':'Shared contact without sufficient corroboration'):c.reasons.join('; '),conflicts:c.conflicts});
   }b.push(i);
  }
 }
 return {pairs,compared:seen.size,skipped};
}
function fixture(n=1000,seed=901){
 if(!Number.isInteger(n)||n<2||n>100000)throw Error('Size 2–100000');let state=seed>>>0;const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 const names=['Айжан Садыкова','Марат Омаров','Дана Алиева','Әсел Рахимова','Тимур Нуров','Алина Жукова','Сергей Ли','Мира Ахметова','Арман Сеитов','Амина Ким'];const used=new Set(),out=[];
 function phone(){let p;do{p='8000'+String(Math.floor(random()*10000000)).padStart(7,'0');}while(used.has(p));used.add(p);return p;}
 function add(p,q){if(out.length<n)out.push({...p,...q,id:'P'+out.length,events:[]});}
 for(let i=0;out.length<n;i++){
  const p={tenant:'R'+i%4,truth:'T'+i,name:names[Math.floor(random()*names.length)],phone:phone(),email:null,verifiedId:null};const type=Math.floor(random()*8);
  if(type===2||type===4)p.email='g'+i+'@example.invalid';if(type===5)p.verifiedId='L'+i;add(p,{});
  if(random()<.55){const q={};if(type===1||type===6){const pos=4+Math.floor(random()*7);q.phone=p.phone.slice(0,pos)+((Number(p.phone[pos])+1)%10)+p.phone.slice(pos+1);}if(type===2){q.phone=phone();q.name=null;}if(type===3)q.name=null;if(type===4){q.phone=phone();q.name=p.name.slice(0,-1);}if(type===5)q.verifiedId='CONFLICT'+i;if(type===7){q.phone=phone();q.name=p.name;}add(p,q);}
  if(i%11===0){const pos=4+i%7;add(p,{truth:'X'+i,phone:p.phone.slice(0,pos)+((Number(p.phone[pos])+2)%10)+p.phone.slice(pos+1),email:null,verifiedId:null});}
  if(i%19===0)add(p,{truth:'Y'+i,email:null,verifiedId:null,name:null});
 }
 return out;
}
function measure(records,threshold=70){
 const start=performance.now(),r=search(records,threshold),byId=new Map(records.map(p=>[p.id,p])),counts=new Map();
 for(const p of records){const k=key(p.tenant,p.truth);counts.set(k,(counts.get(k)||0)+1);}
 const positives=[...counts.values()].reduce((s,n)=>s+n*(n-1)/2,0);
 function metric(ps){const tp=ps.filter(p=>{const [a,b]=p.ids.map(id=>byId.get(id));return a.tenant===b.tenant&&a.truth===b.truth;}).length,fp=ps.length-tp;return {tp,fp,fn:positives-tp,precision:ps.length?tp/ps.length:null,recall:positives?tp/positives:null};}
 const old=r.pairs.filter(p=>p.kind==='existing'),extra=r.pairs.filter(p=>p.kind==='review_only');return {profiles:records.length,positives,baseline:metric(old),expanded:metric([...old,...extra]),extra:metric(extra),blocked:r.pairs.filter(p=>p.kind==='blocked').length,compared:r.compared,skipped:r.skipped,ms:performance.now()-start,examples:extra.slice(0,6)};
}
const api={search,fixture,measure};if(typeof module!=='undefined')module.exports=api;else root.ReviewPlus=api;
})(globalThis);
