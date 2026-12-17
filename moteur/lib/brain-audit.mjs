// One low-cost local worker per native engine load; no game actions or network.
import {Worker} from 'node:worker_threads';
export function createBrainAudit({engineRoot,timeoutMs=20000}={}){
 let cache=null,worker=null,epoch=0;
 const stop=()=>{epoch++;if(worker){worker.terminate().catch(()=>{});worker=null;}cache=null;};
 const status=({version,patch})=>{
  if(cache?.version===version&&cache?.patch===patch)return cache;
  stop();const token=epoch;
  cache={status:'scanning',version,patch,verifiedMultiplier:null};
  try{
   const w=new Worker(new URL('./brain-audit-worker.mjs',import.meta.url),{workerData:{engineRoot,version,patch},resourceLimits:{maxOldGenerationSizeMb:256}});worker=w;
   let timer,done=false;
   const finish=result=>{
    if(done)return;done=true;clearTimeout(timer);
    if(token===epoch){cache={...result,version,patch,verifiedMultiplier:null};worker=null;}
    w.terminate().catch(()=>{});
   };
   w.once('message',result=>finish(result));
   w.once('error',()=>finish({status:'unavailable',reason:'Audit natif interrompu'}));
   w.once('exit',()=>finish({status:'unavailable',reason:'Audit natif arrêté'}));
   timer=setTimeout(()=>finish({status:'unavailable',reason:'Budget de temps de l’audit dépassé'}),timeoutMs);timer.unref();w.unref();
  }catch{cache={status:'unavailable',version,patch,reason:'Worker local indisponible',verifiedMultiplier:null};}
  return cache;
 };
 return {status,reset:stop};
}
