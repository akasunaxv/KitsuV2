import {readFileSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {join} from 'node:path';

function replace(path,value){
 const tmp=path+'.restore-new';
 try{writeFileSync(tmp,JSON.stringify(value),{mode:0o600});renameSync(tmp,path)}
 finally{rmSync(tmp,{force:true})}
}

export function restoreGeneration({dir,version,profile,request:q}){
 const campaign=q.mode==='campaign';
 if(!['tower','raid','arena','campaign'].includes(q.mode)||!Number.isSafeInteger(q.generation)||q.generation<1)throw Error('Génération incorrecte.');
 if(campaign&&q.tier!=null&&(!Number.isInteger(q.tier)||q.tier<0||q.tier>99))throw Error('Palier incorrect.');
 const suffix=q.roster==='global'?'-global':'';
 const name=campaign?'cauchemar3'+suffix+(q.tier==null?'':'-p'+q.tier):'optimisation-'+q.mode+suffix;
 const file=join(dir,'resultats',name+'.json');
 const r=JSON.parse(readFileSync(file,'utf8'));
 if(!profile||r.version!==version||(campaign?r.modulesV2?.fingerprint:r.fingerprint)!==profile||(r.rosterMode||'owned')!==(q.roster||'owned')||
    !r.date||r.date!==q.date)throw Error('Le résultat a changé. Recharge la page.');
 const generation=q.generation;
 let bank,bankFile;
 if(campaign){
  const study=r.modulesV2.worlds.find(w=>w.id===q.world)?.studies?.find(x=>x.k===q.k&&x.stamp===q.stamp);
  if(!study)throw Error('Contexte de campagne introuvable.');
  applyRule(study,generation);
  r.modulesV2.policyRevision=(r.modulesV2.policyRevision||0)+1;
 }else{
  if(r.opt?.mode!==q.mode||r.analysisKey!==q.key||!/^[a-f0-9]{64}$/.test(r.modelKey))throw Error('Contexte incompatible.');
  bankFile=join(dir,'data','apprentissage-'+r.modelKey+'.json');
  bank=JSON.parse(readFileSync(bankFile,'utf8'));
  const entry=bank.find(e=>e.key===q.key&&e.modelKey===r.modelKey&&e.mode===q.mode);
  const arena=q.mode==='arena',kind=arena?'learned':'tactics';
  if(!entry||entry.team!==JSON.stringify((arena?r.counters:r.podium)[0].t)||entry[kind]?.generation!==r[kind]?.generation)throw Error('Modèle désynchronisé.');
  if(arena){
   const snapshot=r.learned.snapshots.find(s=>s.generation===generation);
   if(!snapshot)throw Error('Génération indisponible.');
   Object.assign(r.learned,{active:generation,policy:snapshot.policy,paths:snapshot.paths});
  }else applyRule(r.tactics,generation);
  entry[kind]=r[kind];r.date=Math.max(Date.now(),r.date+1);
 }
 // Recovery uses the previous pair if the second write fails.
 const original=bankFile&&JSON.parse(readFileSync(bankFile,'utf8'));
 if(bankFile)replace(bankFile,bank);
 try{replace(file,r)}catch(e){if(bankFile)replace(bankFile,original);throw e}
 return {ok:true,generation};
}
import {labels} from './tactics.mjs';
function applyRule(model,generation){
 const snap=model.history.find(s=>s.accepted===true&&s.generation===generation);
 if(!snap||!Object.hasOwn(labels,snap.pick))throw Error('Cette stratégie n’a pas été validée.');
 model.active=snap.pick;model.label=labels[snap.pick];model.restored=generation;
}
