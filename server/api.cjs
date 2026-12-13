/* Stateless synthetic API. History is replayed, never trusted as authorization. */
'use strict';
const G=require('../public/core/guest.js');
const C=require('../public/core/campaign.js');
const L=require('../public/core/integration.js');
const records=G.generate();
const fail=(status,code,message)=>{throw Object.assign(new Error(message),{status,code})};
function shape(o,keys){if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!keys.includes(k)))fail(400,'INVALID_BODY','Unexpected body or fields');}
function tenant(id){if(!['R01','R02'].includes(id))fail(400,'INVALID_TENANT','Select a synthetic restaurant R01 or R02');return id;}
function profiles(ids,t){if(!Array.isArray(ids)||ids.length<2||ids.length>8||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'))fail(400,'INVALID_IDS','Provide 2–8 distinct fixture IDs');const rs=ids.map(id=>records.find(r=>r.id===id&&r.tenant===t));if(rs.some(r=>!r))fail(404,'PROFILE_NOT_FOUND','Profile not available in selected restaurant');return rs;}
function threshold(v){if(!Number.isInteger(v)||v<40||v>100)fail(400,'INVALID_THRESHOLD','Threshold must be integer 40–100');return v;}
function mergeAllowed(ids,t,locked){profiles(ids,t);const error=G.canMerge(records,ids,t,70,'operator',locked);if(error)fail(409,'MERGE_BLOCKED',error);}
function replay(t,history){if(!Array.isArray(history)||history.length>20)fail(400,'INVALID_HISTORY','History must be an array of at most 20 operations');const active=[];for(const e of history){shape(e,['op','ids']);if(e.op==='merge'){mergeAllowed(e.ids,t,active.flat());active.push([...e.ids]);}else if(e.op==='undo'&&Object.keys(e).length===1&&active.length){active.pop();}else fail(409,'INVALID_TRANSITION','Cannot replay operation');}return active;}
function state(t,history,active){return {restaurant_id:t,revision:history.length,history,active_merges:active.map(ids=>({profile_ids:ids,canonical_id:ids[0],...(({visits,amount})=>({visits,amount}))(G.aggregate(profiles(ids,t)))})),scope:'synthetic_replay_only'};}
function dispatch(method,path,body={}){
 if(method==='GET'&&path==='/healthz')return {status:'ok',version:'1.0-demo'};
 if(method==='GET'&&path==='/v1/fixtures')return {restaurants:['R01','R02'].map(id=>({restaurant_id:id,profile_ids:records.filter(r=>r.tenant===id).map(r=>r.id)})),examples:{merge:['G0001','G0002'],group:['G0001','G0002','G0003'],cross_tenant:['G0001','G0033']}};
 if(method==='POST'&&path==='/v1/identity/match'){
  shape(body,['restaurant_id','profile_ids','threshold']);const t=tenant(body.restaurant_id),rs=profiles(body.profile_ids,t),th=threshold(body.threshold??70);const pairs=[];
  for(let i=0;i<rs.length;i++)for(let j=i+1;j<rs.length;j++){const a=rs[i],b=rs[j],v=G.compare(a,b);pairs.push({profile_ids:[a.id,b.id],score:v.score,blocked:v.blocked,reasons:v.reasons,conflicts:v.conflicts,candidate:!v.blocked&&v.anchor&&v.score>=th});}
  const allowed=!G.canMerge(records,body.profile_ids,t,th,'operator');
  return {restaurant_id:t,threshold:th,pairs,eligible_for_review:allowed,requires_manual_confirmation:true,score_type:'heuristic'};
 }
 if(method==='POST'&&['/v1/identity/merge','/v1/identity/undo'].includes(path)){
  const isMerge=path.endsWith('/merge');shape(body,isMerge?['restaurant_id','history','expected_revision','profile_ids','confirm']:['restaurant_id','history','expected_revision','confirm']);const t=tenant(body.restaurant_id),history=body.history;const active=replay(t,history);
  if(body.expected_revision!==history.length)fail(409,'REVISION_CONFLICT','Expected revision does not match supplied history');
  if(body.confirm!==true)fail(400,'CONFIRMATION_REQUIRED','Explicit demo confirmation required');
  if(history.length>=20)fail(409,'HISTORY_LIMIT','Reset the demo history');
  if(isMerge){mergeAllowed(body.profile_ids,t,active.flat());active.push([...body.profile_ids]);return state(t,[...history,{op:'merge',ids:body.profile_ids}],active);}
  if(!active.length)fail(409,'NOTHING_TO_UNDO','No active merge');active.pop();return state(t,[...history,{op:'undo'}],active);
 }
 if(method==='POST'&&path==='/v1/campaign/report'){
  shape(body,['scenario','reload','n','seed']);const scenario=body.scenario??'normal',reload=body.reload??false;if(typeof reload!=='boolean')fail(400,'INVALID_RELOAD','Expected boolean');
  if(['raw','early','late'].includes(scenario)){if(body.n!==undefined||body.seed!==undefined)fail(400,'INVALID_SCENARIO','Integration fixture has a fixed size and seed');const x=L.run(scenario,reload);return {scenario,assignment:x.snapshot.assignment,identity_aliases:x.mapping,report:x.report};}
  if(!['normal','zero'].includes(scenario))fail(400,'INVALID_SCENARIO','Unknown scenario');
  const n=body.n??400,seed=body.seed??20261213;if(!Number.isInteger(n)||n<2||n>2000||!Number.isInteger(seed)||seed<0||seed>4294967295)fail(400,'INVALID_RANGE','n: 2–2000; seed: uint32');
  const f=C.fixture(n,seed,scenario);return {scenario,snapshot_id:f.snapshot.id,assignment:f.snapshot.assignment,report:C.report(f.snapshot,reload?[...f.events,...f.events]:f.events)};
 }
 fail(404,'NOT_FOUND','Unknown endpoint');
}
module.exports={dispatch};
