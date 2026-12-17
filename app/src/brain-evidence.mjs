// Evidence-first strategic memory. No simulation or legacy report is treated as truth.
// Native definitions, hypotheses and observed results are different evidence classes.
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';

export const EVIDENCE_SCHEMA=1;
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const str=(v,max=160)=>typeof v==='string'&&v.trim()&&v.length<=max?v.trim():null;
const id=v=>Number.isSafeInteger(v)&&v>0?v:null;
const modes=new Set(['arena','campaign','tower','raid']);
const rosters=new Set(['owned','global']);
const patchOf=x=>str(x,120);
const cleanCards=x=>Array.isArray(x)&&x.length===3&&x.every(id)&&new Set(x).size===3?x.slice():null;
const canonical=x=>{
 if(Array.isArray(x))return x.map(canonical);
 if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]));
 return x;
};
const blank=()=>({schema:EVIDENCE_SCHEMA,records:[],conflicts:[]});
function fileOf(dir){return join(dir,'evidence-v1.json')}
export function loadEvidence(dir){
 const file=fileOf(dir);
 if(!existsSync(file))return blank();
 const data=JSON.parse(readFileSync(file,'utf8'));
 if(data?.schema!==EVIDENCE_SCHEMA||!Array.isArray(data.records))throw Error('Mémoire Brain incompatible : conservation sans réécriture.');
 return data;
}
// Only explicit, structured facts can enter. The original source is not authenticated by this module.
export function makeEvidence(x){
 const patch=patchOf(x?.patch),source=str(x?.source,100),kind=x?.kind;
 if(!patch||!source)return null;
 if(kind==='native-definition'){
  if(source!=='native-catalogue')return null;
  const subject=str(x.subject),predicate=str(x.predicate),value=x.value;
  if(!subject||!predicate||!(typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value)||str(value,2000)))return null;
  const record={kind,patch,source,subject,predicate,value,grade:'native-declared'};
  return {...record,id:digest(record)};
 }
 if(kind==='hypothesis'){
  const statement=str(x.statement,2000),mode=x.mode??null;
  if(!statement||(mode!==null&&!modes.has(mode)))return null;
  const record={kind,patch,source,statement,mode,grade:'unverified'};
  return {...record,id:digest(record)};
 }
 if(kind==='battle-conflict'){
  const event=str(x.event,240);if(source!=='server'||!event)return null;
  const record={kind,patch,source,eventHash:digest([patch,source,event]),grade:'quarantined'};
  return {...record,id:digest(record)};
 }
 if(kind==='battle-observation'){
  // Reported game outcomes only, never replay, predictions or historical simulations.
  if(source!=='server'||x.roster!=='owned'||!modes.has(x.mode)||!['win','lose','draw'].includes(x.outcome))return null;
  const team=cleanCards(x.team),enemy=cleanCards(x.enemy),event=str(x.event,240),profile=str(x.profile,120);
  if(!team||!event||!profile||!Number.isSafeInteger(x.observedAt)||x.observedAt<=0||(x.mode==='arena'&&!enemy))return null;
  const record={kind,patch,source,mode:x.mode,roster:'owned',team,enemy,profile,
   eventHash:digest([patch,source,event]),observedAt:x.observedAt,outcome:x.outcome,grade:'reported-not-validated'};
  return {...record,id:digest(record)};
 }
 return null;
}
export function mergeEvidence(store,incoming){
 if(store?.schema!==EVIDENCE_SCHEMA||!Array.isArray(store.records))throw Error('Mémoire Brain incompatible.');
 const records=new Map(store.records.map(r=>[r.id,r]));
 const events=new Map(store.records.filter(r=>r.kind==='battle-observation').map(r=>[r.eventHash,r.id]));
 const conflicts=new Set(Array.isArray(store.conflicts)?store.conflicts:[]);
 const report={accepted:0,duplicate:0,rejected:0,conflict:0};
 for(const x of Array.isArray(incoming)?incoming:[]){
  const r=makeEvidence(x);
  if(!r){report.rejected++;continue;}
  if(r.kind==='battle-conflict'){if(conflicts.has(r.eventHash))report.duplicate++;else{conflicts.add(r.eventHash);report.conflict++;}continue;}
  if(records.has(r.id)){report.duplicate++;continue;}
  if(r.eventHash&&events.has(r.eventHash)){if(!conflicts.has(r.eventHash)){conflicts.add(r.eventHash);report.conflict++;}else report.duplicate++;continue;}
  if(r.eventHash)events.set(r.eventHash,r.id);
  records.set(r.id,r);report.accepted++;
 }
 return {store:{schema:EVIDENCE_SCHEMA,records:[...records.values()],conflicts:[...conflicts]},report};
}
export function saveEvidence(dir,incoming){
 const {store,report}=mergeEvidence(loadEvidence(dir),incoming);
 if(report.accepted===0&&report.conflict===0)return report;
 mkdirSync(dir,{recursive:true});
 const path=fileOf(dir),stage=path+'.new';
 // Local single-writer service only. No overwrite of legacy files.
 try{writeFileSync(stage,JSON.stringify(store),{mode:0o600});renameSync(stage,path);}
 finally{rmSync(stage,{force:true});}
 return report;
}
export function brainEvidenceView(store,{patch,mode=null,roster='owned',profile=null}={}){
 if(!patchOf(patch)||!rosters.has(roster)||(mode!==null&&!modes.has(mode)))throw Error('Contexte Brain invalide.');
 const records=store?.records??[],current=records.filter(r=>r.patch===patch),conflicts=new Set(store?.conflicts||[]);
 const definitions=current.filter(r=>r.kind==='native-definition');
 const byFact=new Map();
 for(const r of definitions){const k=JSON.stringify([r.subject,r.predicate]);const list=byFact.get(k)||[];list.push(r);byFact.set(k,list);}
 const facts=[],contradictions=[];
 for(const list of byFact.values()){
  if(new Set(list.map(r=>JSON.stringify(r.value))).size===1)facts.push(list[0]);
  else contradictions.push({subject:list[0].subject,predicate:list[0].predicate,evidence:list.map(r=>r.id)});
 }
 const hypotheses=current.filter(r=>r.kind==='hypothesis'&&(r.mode==null||r.mode===mode));
 // No observed win rate is extrapolated to a global catalogue or to another team/profile/patch.
 const observations=roster==='owned'&&mode&&profile?current.filter(r=>r.kind==='battle-observation'&&!conflicts.has(r.eventHash)&&r.mode===mode&&r.profile===profile):[];
 const groups=new Map();
 for(const r of observations){
  const k=JSON.stringify([r.team,r.enemy]),g=groups.get(k)||{team:r.team,enemy:r.enemy,n:0,wins:0,losses:0,draws:0};
  g.n++;g[r.outcome==='win'?'wins':r.outcome==='lose'?'losses':'draws']++;groups.set(k,g);
 }
 return {patch,mode,roster,profile,facts,contradictions,hypotheses,observations:observations.length,
  descriptive:[...groups.values()],archived:records.length-current.length,
  quarantinedObservations:current.filter(r=>r.kind==='battle-observation'&&conflicts.has(r.eventHash)).length,
  prediction:null,learningReady:false,blockers:['validation indépendante des résultats réels','règles natives et moteur vérifiés']};
}
// Stable configuration identity for callers; ordered team slots matter.
export function evidenceProfile(configuration){
 if(!configuration||typeof configuration!=='object'||Array.isArray(configuration))throw Error('Configuration requise.');
 return digest(canonical(configuration));
}
