/* Quality Lab: exact anchor blocking for the current Guest Identity scorer. */
(function(root){
'use strict';
const G=typeof module!=='undefined'?require('./guest.js'):GI;
const MAX=2000000;
const choose=n=>n*(n-1)/2;
function generate(n=1000,seed=20261213){
 if(!Number.isInteger(n)||n<2||n>100000)throw Error('Размер: 2–100 000');
 let state=seed>>>0;const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
 const first=['Айжан','Марат','Дана','Тимур','Алина','Сергей','Әсел','Ильяс','Мира','Арман','Амина','Никита'];
 const last=['Садыкова','Омаров','Алиева','Нуров','Жукова','Ли','Рахимова','Каримов','Ахметова','Сеитов','Ким','Орлов'];
 const out=[];let truth=0;const phone=i=>'8000'+String(i).padStart(7,'0');
 const add=(p,fields)=>out.push({...p,...fields,id:'P'+out.length,events:[]});
 while(out.length<n){
  const i=++truth, tenant='R'+(i%4), name=first[Math.floor(rand()*first.length)]+' '+last[Math.floor(rand()*last.length)],p={tenant,truth:'T'+i,name,phone:phone(i),email:null,verifiedId:null};
  const scenario=Math.floor(rand()*10);
  if(scenario===2||scenario===3)p.email='g'+i+'@example.invalid';
  if(scenario===4||scenario===7)p.verifiedId='L'+i;
  add(p,{});
  if(out.length>=n)break;
  if(rand()<0.35){
   const q={};
   if(scenario===0)q.phone='+7 '+p.phone.slice(1);
   if(scenario===1)q.name=name.slice(0,-1);
   if(scenario===2)q.phone=phone(300000+i);
   if(scenario===3){q.phone=null;q.name=name.replace('а','a');}
   if(scenario===4){q.phone=null;q.name=null;}
   if(scenario===5)q.phone=null; // deliberately unresolvable name-only duplicate
   if(scenario===6){q.phone=phone(400000+i);q.name=name.slice(0,-1);}
   if(scenario===7)q.verifiedId='CONFLICT'+i; // conflicting source evidence
   if(scenario===8)q.name=name.split(' ').reverse().join(' ');
   if(scenario===9)q.name=null;
   add(p,q);
  }
  if(out.length<n&&i%17===0)add(p,{truth:'X'+i,verifiedId:p.verifiedId?'OTHER'+i:null,email:null,name:i%34===0?name:'Другой Гость'}); // household/shared phone
 }
 return out;
}
function indexed(records,threshold=70,max=MAX){
 const buckets=new Map(),seen=new Set(),result=[];
 for(let i=0;i<records.length;i++){
  const r=records[i],phone=G.normalizePhone(r.phone),email=String(r.email||'').trim().toLowerCase(),verified=r.verifiedId;
  for(const [kind,value] of [['phone',phone],['email',/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email:null],['verified',verified]]){
   if(!value)continue;const k=JSON.stringify([r.tenant,kind,value]);let b=buckets.get(k);if(!b)buckets.set(k,b=[]);
   for(const j of b){const pair=j*records.length+i;if(seen.has(pair))continue;if(seen.size>=max)throw Error('Лимит сравнений: плотный индекс; неполный результат не публикуется');seen.add(pair);const a=records[j],c=G.compare(a,r);if(c.anchor&&(c.score>=threshold||c.blocked))result.push({ids:[a.id,r.id],key:G.key(a.id,r.id),...c});}
   b.push(i);
  }
 }
 return {pairs:result.sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key)),compared:seen.size};
}
function measure(records,threshold=70,full=false){
 const start=performance.now(),byId=new Map(records.map(r=>[r.id,r])),counts=new Map(),tenants=new Map();
 if(byId.size!==records.length)throw Error('ID должны быть уникальны');
 for(const r of records){const k=JSON.stringify([r.tenant,r.truth]);counts.set(k,(counts.get(k)||0)+1);tenants.set(r.tenant,(tenants.get(r.tenant)||0)+1);}
 const positives=[...counts.values()].reduce((s,n)=>s+choose(n),0),possible=[...tenants.values()].reduce((s,n)=>s+choose(n),0);
 const ix=full?{pairs:G.pairs(records,threshold),compared:possible}:indexed(records,threshold);let tp=0,fp=0,blocked=0,disputed=0;
 for(const p of ix.pairs){if(p.blocked){blocked++;continue;}if(p.score<90)disputed++;const [a,b]=p.ids.map(id=>byId.get(id));if(a.truth===b.truth)tp++;else fp++;}
 const fn=positives-tp,tn=possible-positives-fp;
 return {profiles:records.length,threshold,possible,compared:ix.compared,tp,fp,fn,tn,blocked,disputed,precision:tp+fp?tp/(tp+fp):null,recall:positives?tp/positives:null,disputedShare:tp+fp?disputed/(tp+fp):null,ms:performance.now()-start};
}
const api={generate,indexed,measure};if(typeof module!=='undefined')module.exports=api;else root.QualityLab=api;
})(globalThis);
