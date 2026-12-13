/* Campaign Intelligence: pure calculation core. Browser and Node compatible. */
(function(root){'use strict';
function rng(seed){let x=seed>>>0;return()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296;};}
function assign(ids,seed){const a=[...new Set(ids)].sort(),r=rng(seed);for(let i=a.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return Object.fromEntries(a.map((id,i)=>[id,i<Math.floor(a.length/2)?'T':'C']));}
function wilson(k,n){if(!n)return null;const z=1.95996398454,p=k/n,d=1+z*z/n,m=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;return [Math.max(0,m-h),Math.min(1,m+h)];}
function interval(t,c){if(!t.n||!c.n)return null;const a=t.repeat/t.n,b=c.repeat/c.n,ta=wilson(t.repeat,t.n),ca=wilson(c.repeat,c.n),d=a-b;return [Math.max(-1,d-Math.hypot(a-ta[0],ca[1]-b)),Math.min(1,d+Math.hypot(ta[1]-a,b-ca[0]))];}
const signature=e=>JSON.stringify([e.restaurant,e.id,e.guest,e.type,e.day,e.amount??0,e.check??null]);
function report(snapshot,events,aliases={}){
 const a=snapshot.assignment,groups={T:{n:0,repeat:0,visits:0,revenue:0,cost:0},C:{n:0,repeat:0,visits:0,revenue:0,cost:0}};for(const g of Object.values(a))groups[g].n++;
 // Canonical event IDs must be provided by adapters. Conflicting versions are quarantined, not silently resolved.
 const unique=new Map(),bad=new Set();let dup=0,foreign=0,unknown=0,outside=0,invalid=0;
 for(const e of events){if(e.restaurant!==snapshot.restaurant){foreign++;continue;}if(typeof e.id!=='string'||!e.id||!Number.isFinite(e.day)||!['visit','check','refund','offer'].includes(e.type)||((e.type!=='visit')&&(!Number.isFinite(e.amount)||e.amount<0))){invalid++;continue;}if(unique.has(e.id)){if(signature(unique.get(e.id))===signature(e))dup++;else bad.add(e.id);}else unique.set(e.id,e);}
 const eligible=[...unique.values()].filter(e=>{if(bad.has(e.id))return false;if(!Object.hasOwn(a,e.guest)){unknown++;return false;}if(e.day<snapshot.start||e.day>=snapshot.end){outside++;return false;}return true;});
 const checks=new Map(eligible.filter(e=>e.type==='check').map(e=>[e.id,e]));const refunds=new Map(),visited=new Set();let orphanRefund=0,overRefund=0,controlOffer=0;
 for(const e of eligible){const g=groups[a[e.guest]];if(e.type==='visit'){g.visits++;visited.add(e.guest);}else if(e.type==='check')g.revenue+=e.amount;else if(e.type==='offer'){g.cost+=e.amount;if(a[e.guest]==='C')controlOffer++;}else{const ch=checks.get(e.check);if(!ch||ch.guest!==e.guest||e.day<ch.day){orphanRefund++;continue;}refunds.set(ch.id,(refunds.get(ch.id)||0)+e.amount);}}
 for(const [id,total] of refunds){const ch=checks.get(id);if(total>ch.amount){overRefund++;continue;}groups[a[ch.guest]].revenue-=total;}
 for(const id of visited)groups[a[id]].repeat++;
 const collisions=new Map();for(const id of Object.keys(a)){const key=Object.hasOwn(aliases,id)?aliases[id]:id;if(!collisions.has(key))collisions.set(key,new Set());collisions.get(key).add(a[id]);}const cross=[...collisions.values()].filter(s=>s.size>1).length;
 const t=groups.T,c=groups.C,rate=g=>g.n?g.repeat/g.n:null,delta=t.n&&c.n?rate(t)-rate(c):null,extra=delta===null?null:delta*t.n,ci=interval(t,c),extraVisits=t.n&&c.n?t.visits-c.visits*t.n/c.n:null,cost=extraVisits>0?t.cost/extraVisits:null,costGuest=extra>0?t.cost/extra:null;
 const small=[t,c].some(g=>g.n<100||Math.min(g.repeat,g.n-g.repeat)<5);return {groups,delta,extra,extraVisits,ci,cost,costGuest,small,cross,diagnostics:{dup,conflicting:bad.size,foreign,unknown,outside,invalid,orphanRefund,overRefund,controlOffer},blocked:!!(cross||bad.size||invalid||orphanRefund||overRefund||controlOffer||unknown)};
}
function fixture(n=400,seed=20261213,scenario='normal'){
 const ids=Array.from({length:n},(_,i)=>'G'+String(i+1).padStart(5,'0')),assignment=assign(ids,seed),snapshot={id:'DEMO-'+n+'-'+seed+'-'+scenario,restaurant:'R-DEMO',start:0,end:30,seed,assignment};const random=rng(seed+31),events=[];
 function add(guest,type,day,amount=0,check=null){const e={restaurant:snapshot.restaurant,id:'E'+(events.length+1),guest,type,day,amount,check};events.push(e);return e;}
 for(const id of ids){const test=assignment[id]==='T',p=test?.34:scenario==='zero' ?0:.22;if(random()<p){let day=1+Math.floor(random()*27);add(id,'visit',day);const ch=add(id,'check',day,4000+Math.floor(random()*80)*100);if(test&&random()<.6)add(id,'offer',day,500+Math.floor(random()*4)*250);if(random()<.08)add(id,'refund',day+1,500,ch.id);if(random()<.25){add(id,'visit',day+1);add(id,'check',day+1,3500);}}}
 return {snapshot,events};}
const api={assign,report,fixture,wilson,interval};if(typeof module!=='undefined')module.exports=api;else root.CampaignEngine=api;
})(globalThis);
