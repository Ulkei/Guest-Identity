const Q=require('../public/core/quality.js'),os=require('node:os');
const results=[];for(const n of [1000,10000,100000]){const r=Q.generate(n,20261213);const ix=[];for(let i=0;i<3;i++)ix.push(Q.measure(r));const med=ix.sort((a,b)=>a.ms-b.ms)[1];const full=n===1000?Q.measure(r,70,true):null;results.push({n,indexed:med,full});}
console.log(JSON.stringify({node:process.version,cpu:os.cpus()[0].model,seed:20261213,results},null,2));
