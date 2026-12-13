const assert=require('node:assert/strict'),G=require('../public/core/guest.js'),Q=require('../public/core/quality.js');
const equal=(records,t)=>assert.deepEqual(Q.indexed(records,t).pairs,G.pairs(records,t));
for(const t of [40,70,95,100])equal(G.generate(),t);
for(const seed of [20261213,713,98123]){const r=Q.generate(1000,seed);equal(r,70);assert.deepEqual(r,Q.generate(1000,seed));assert.equal(r.length,1000);const m=Q.measure(r);assert.equal(m.tp+m.fn+m.fp+m.tn,m.possible);assert(m.compared<=m.possible);}
const r=Q.generate(300,42);for(const t of [40,70,95,100])equal(r,t);
assert.throws(()=>Q.indexed(Array.from({length:30},(_,i)=>({id:String(i),tenant:'R',name:'A',phone:'80000000000'})),70,50),/Лимит/);
assert.throws(()=>Q.generate(100001),/Размер/);
assert.throws(()=>Q.measure([r[0],r[0]]),/уникальны/);
console.log('26 assertions passed (including 11 exact pair-list comparisons)');
