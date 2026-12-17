import {parentPort,workerData} from 'node:worker_threads';
import {auditArenaHp} from '../audit-pvp-hp.mjs';
try{
 const report=auditArenaHp(workerData.engineRoot);
 if(report.version!==workerData.version||report.mainAsset!==workerData.patch)throw Error('Moteur modifié pendant l’audit');
 // Only hashes and candidate counts leave this worker; no code excerpts or raw assets.
 const candidates=report.files.reduce((n,f)=>n+f.matches.length,0);
 parentPort.postMessage({status:'source-candidates-only',version:report.version,patch:report.mainAsset,assetsScanned:report.assetsScanned,candidates,verifiedMultiplier:null});
}catch(e){parentPort.postMessage({status:'unavailable',version:workerData.version,patch:workerData.patch,reason:String(e.message).slice(0,200),verifiedMultiplier:null});}
