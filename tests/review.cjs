const assert=require('node:assert/strict'),G=require('../public/core/guest.js'),R=require('../public/core/review.js');
let count=0;const check=(a,b)=>{assert.deepEqual(a,b);count++};
const fixture=G.generate();
for(const records of [fixture,...[901,1701,4409].map(s=>R.fixture(400,s))]){
 const found=R.search(records).pairs;const keys=ps=>ps.map(p=>p.ids.slice().sort().join('|')).sort();
 check(keys(found.filter(p=>p.merge_eligible)),keys(G.pairs(records,70).filter(p=>!p.blocked)));
 check(found.filter(p=>p.kind==='review_only').every(p=>!p.merge_eligible),true);
 check(found.every(p=>p.ids.map(id=>records.find(r=>r.id===id).tenant).every((t,_,a)=>t===a[0])),true);
}
const a={id:'A',tenant:'R',name:'Айжан Садыкова',phone:'80001234567',events:[]},b={...a,id:'B',phone:'80001234568'};
check(R.search([a,b]).pairs[0].kind,'review_only');check(R.search([a,{...b,tenant:'OTHER'}]).pairs.length,0);
check(R.search([{...a,verifiedId:'L1'},{...b,verifiedId:'L2'}]).pairs[0].kind,'blocked');
check(R.search([a,{...b,phone:a.phone,name:null}]).pairs[0].kind,'review_only');
check(R.search([{...a,verifiedId:'L1'},{...a,id:'B',verifiedId:'L2'}]).pairs[0].kind,'blocked');
check(R.fixture(100,901),R.fixture(100,901));console.log(count+' assertions passed');
for(const s of [901,1701,4409]){const m=R.measure(R.fixture(10000,s));delete m.examples;console.log(JSON.stringify({seed:s,...m}));}
