'use strict';
const assert=require('node:assert/strict');
const {dispatch:d}=require('../server/api.cjs'),server=require('../server/http.cjs');
const post=(p,b)=>d('POST','/v1/'+p,b);
const match={restaurant_id:'R01',profile_ids:['G0001','G0002','G0003']};
const base={restaurant_id:'R01',history:[],expected_revision:0,confirm:true};
const err=(fn,code)=>assert.throws(fn,e=>e.code===code);
async function main(){
 assert.equal(d('GET','/healthz').status,'ok');
 assert.equal(d('GET','/v1/fixtures').restaurants.length,2);
 assert.equal(post('identity/match',match).pairs.length,3);
 assert.equal(post('identity/match',match).eligible_for_review,true);
 assert.equal(post('identity/match',{...match,profile_ids:['G0001','G0022']}).pairs[0].blocked,true);
 err(()=>post('identity/match',{...match,profile_ids:['G0001','G0033']}),'PROFILE_NOT_FOUND');
 err(()=>post('identity/match',{...match,threshold:101}),'INVALID_THRESHOLD');
 err(()=>post('identity/match',{...match,name:'not allowed'}),'INVALID_BODY');
 err(()=>post('identity/match',{...match,profile_ids:['G0001','G0001']}),'INVALID_IDS');
 const merged=post('identity/merge',{...base,profile_ids:match.profile_ids});
 assert.equal(merged.revision,1);
 assert.equal(merged.active_merges[0].canonical_id,'G0001');
 assert.deepEqual(post('identity/merge',{...base,profile_ids:match.profile_ids}),merged);
 err(()=>post('identity/merge',{...base,profile_ids:['G0001','G0022']}),'MERGE_BLOCKED');
 err(()=>post('identity/merge',{...base,profile_ids:match.profile_ids,confirm:false}),'CONFIRMATION_REQUIRED');
 err(()=>post('identity/merge',{...base,profile_ids:match.profile_ids,expected_revision:1}),'REVISION_CONFLICT');
 err(()=>post('identity/merge',{...base,history:merged.history,expected_revision:1,profile_ids:match.profile_ids}),'MERGE_BLOCKED');
 const undone=post('identity/undo',{...base,history:merged.history,expected_revision:1});
 assert.equal(undone.revision,2);assert.equal(undone.active_merges.length,0);
 err(()=>post('identity/undo',base),'NOTHING_TO_UNDO');
 err(()=>post('identity/undo',{...base,history:[{op:'undo'}],expected_revision:1}),'INVALID_TRANSITION');
 const raw=post('campaign/report',{scenario:'raw'}),late=post('campaign/report',{scenario:'late'}),early=post('campaign/report',{scenario:'early'}),reload=post('campaign/report',{scenario:'late',reload:true});
 assert.deepEqual(raw.assignment,late.assignment);assert.equal(late.report.cross,1);assert.equal(late.report.blocked,true);
 assert.equal(Object.keys(early.assignment).length,7);assert.equal(early.report.cross,0);
 assert.deepEqual(reload.report.groups,late.report.groups);
 assert.equal(reload.report.diagnostics.dup,9);
 const normal=post('campaign/report',{scenario:'normal',n:400,seed:20261213}),repeat=post('campaign/report',{scenario:'normal',n:400,seed:20261213,reload:true});
 assert.deepEqual(normal.assignment,repeat.assignment);assert.deepEqual(normal.report.groups,repeat.report.groups);
 err(()=>post('campaign/report',{n:999999}),'INVALID_RANGE');err(()=>post('campaign/report',{scenario:'late',n:400}),'INVALID_SCENARIO');
 // Exercise real HTTP routes and error envelopes, not only direct dispatch.
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 try{
  const url='http://127.0.0.1:'+server.address().port, req=(p,b)=>fetch(url+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
  let r=await fetch(url+'/healthz');assert.equal(r.status,200);assert.equal((await r.json()).status,'ok');
  r=await fetch(url+'/openapi.json');assert.equal(r.status,200);assert.equal((await r.json()).openapi,'3.1.0');
  r=await req('/v1/identity/match',match);assert.equal(r.status,200);assert.equal((await r.json()).eligible_for_review,true);
  r=await req('/v1/identity/merge',{...base,profile_ids:['G0001','G0022']});assert.equal(r.status,409);assert.equal((await r.json()).error.code,'MERGE_BLOCKED');
  r=await req('/v1/identity/match',{...match,profile_ids:['G0001','G0033']});assert.equal(r.status,404);
  r=await fetch(url+'/v1/identity/match',{method:'POST',headers:{'Content-Type':'application/json'},body:'{'});assert.equal(r.status,400);
  r=await fetch(url+'/v1/identity/match',{method:'POST',body:'hello'});assert.equal(r.status,415);
  r=await req('/v1/identity/match',{x:'a'.repeat(17000)});assert.equal(r.status,413);
  r=await fetch(url+'/v1/identity/match',{method:'OPTIONS',headers:{Origin:'https://alkei-guest-identity.onrender.com'}});assert.equal(r.status,204);assert.equal(r.headers.get('access-control-allow-origin'),'https://alkei-guest-identity.onrender.com');
  r=await fetch(url+'/healthz',{headers:{Origin:'https://elsewhere.invalid'}});assert.equal(r.headers.get('access-control-allow-origin'),null);
 }finally{await new Promise(resolve=>server.close(resolve))}
 console.log('API contract and HTTP tests passed (47 assertions)');
}
main().catch(e=>{console.error(e);process.exitCode=1});
