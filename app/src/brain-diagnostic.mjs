// Run bounded diagnostic batches through the existing native worker pool.
// All results remain outside the evidence and recommendation stores.
import {executeExperiment,executeInteraction} from './brain-experiments.mjs';
import {evidenceProfile} from './brain-evidence.mjs';
import {existsSync,readFileSync,mkdirSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {join} from 'node:path';
export async function runDiagnosticBatch(spec,{runAll,validate,maxSamples=256}={}){
 if(typeof runAll!=='function'||typeof validate!=='function')throw Error('Adaptateur natif indisponible');
 const plans=spec.plans||[],interaction=spec.interaction||null;
 if(plans.length>2)throw Error('Budget diagnostic dépassé');
 const unique=new Map();
 const key=(config,seed,mode)=>evidenceProfile({config,seed,mode});
 const enqueue=(config,seed,mode)=>{const k=key(config,seed,mode);if(!unique.has(k))unique.set(k,{type:'brainNativeSample',config,seed,mode});};
 for(const p of plans){
  if(!await validate(p.control,p)||!await validate(p.candidate,p))throw Error('Configuration refusée par le validateur');
  for(const seed of p.seeds){enqueue(p.control,seed,p.mode);enqueue(p.candidate,seed,p.mode);}
 }
 if(interaction){
  for(const c of [interaction.control,interaction.a,interaction.b,interaction.combined]){
   if(!await validate(c,interaction))throw Error('Interaction refusée par le validateur');
   for(const seed of interaction.seeds)enqueue(c,seed,interaction.mode);
  }
 }
 if(unique.size>maxSamples)throw Error('Budget diagnostic dépassé');
 if(!unique.size)return {results:[],interaction:null,samples:0,eligibleForLearning:false};
 const values=await runAll([...unique.values()]);
 if(!Array.isArray(values)||values.length!==unique.size||values.some(v=>!Number.isFinite(v)))throw Error('Lot natif incomplet');
 const scores=new Map([...unique.keys()].map((k,i)=>[k,values[i]]));
 const simulate=(config,seed,plan)=>scores.get(key(config,seed,plan.mode));
 const results=[];
 for(const p of plans)results.push({...await executeExperiment(p,{validate,simulate,maxPairs:32}),subject:p.subject});
 const combined=interaction?{...await executeInteraction(interaction,{validate,simulate,maxPairs:32}),subject:interaction.subject}:null;
 return {results,interaction:combined,samples:unique.size,eligibleForLearning:false};
}
export function readDiagnostic(dir,{patch,profile,mode,patchChange=null}){
 const path=join(dir,'diagnostic-'+mode+'.json');
 if(!['campaign','tower','raid','arena'].includes(mode)||!existsSync(path))return null;
 let x;try{x=JSON.parse(readFileSync(path,'utf8'))}catch{return null}
 if(patchChange?.patch===patch&&patchChange.state==='same-patch-drift'&&(!Number.isFinite(x?.date)||x.date<patchChange.observedAt))return null;
 return x?.schema===1&&x.patch===patch&&x.profile===profile&&x.mode===mode?x:null;
}
export function storeDiagnostic(dir,{patch,profile,mode,result}){
 if(!['campaign','tower','raid','arena'].includes(mode)||!patch||!profile||result?.eligibleForLearning!==false)throw Error('Diagnostic incompatible');
 const path=join(dir,'diagnostic-'+mode+'.json'),data={schema:1,patch,profile,mode,date:Date.now(),result};
 mkdirSync(dir,{recursive:true});
 try{writeFileSync(path+'.new',JSON.stringify(data),{mode:0o600});renameSync(path+'.new',path)}
 finally{rmSync(path+'.new',{force:true})}
 return data;
}
