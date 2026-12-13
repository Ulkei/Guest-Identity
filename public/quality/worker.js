importScripts('../core/guest.js','../core/quality.js');
self.onmessage=({data:{n,seed,threshold,full}})=>{try{const r=QualityLab.generate(n,seed);const m=QualityLab.measure(r,threshold);const reference=full&&n<=1000?QualityLab.measure(r,threshold,true):null;self.postMessage({m,reference,seed});}catch(e){self.postMessage({error:e.message});}};
