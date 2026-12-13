/* Shared identity-to-campaign contract; synthetic demonstration only. */
(function(root){
  'use strict';
  const G=typeof module!=='undefined'?require('./guest.js'):GI;
  const C=typeof module!=='undefined'?require('./campaign.js'):root.CampaignEngine;
  const ids=Array.from({length:8},(_,i)=>'P'+(i+1));
  function profiles(){return ids.map((id,i)=>({id,tenant:'R-DEMO',name:i<2?'Гость А':('Гость '+(i+1)),phone:i<2?'80000000001':('8000000000'+(i+1)),verifiedId:i<2?'L-A':'L-'+(i+1),events:[]}));}
  function run(mode='raw',reload=false){
    const records=profiles(), pair=['P1','P2'], threshold=70;
    const evidence=G.compare(records[0],records[1]);
    const error=G.canMerge(records,pair,'R-DEMO',threshold,'operator');
    if(error)throw Error(error);
    const mapping=mode==='raw'?{}:{P1:'P1',P2:'P1'};
    // Before launch: canonicalize both cohort and events. After launch: keep original assignment and event attribution.
    const canonical=id=>mode==='early'?(mapping[id]||id):id;
    const snapshot={id:'RI-DEMO-'+mode,restaurant:'R-DEMO',start:0,end:30,seed:1,assignment:C.assign(ids.map(canonical),1)};
    const raw=[['V1','P1','visit',0],['V2','P2','visit',0],['V3','P5','visit',0],['V4','P6','visit',0],['V5','P7','visit',0],['C1','P1','check',9000],['C2','P2','check',6000],['C3','P5','check',4000],['C4','P6','check',7000]];
    // No offers are included: this is a data-integrity scenario, not a simulated positive marketing effect.
    const events=raw.map(([id,guest,type,amount])=>({id,guest:canonical(guest),type,amount,day:3,restaurant:'R-DEMO'}));
    const report=C.report(snapshot,reload?[...events,...events]:events,mode==='late'?mapping:{});
    return {records,pair,evidence,snapshot,events,report,mapping,mode};
  }
  const api={run,profiles};if(typeof module!=='undefined')module.exports=api;else root.RestaurantLab=api;
})(globalThis);
