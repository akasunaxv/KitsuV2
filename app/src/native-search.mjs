// This file is installed at moteur/optimiser-v2.mjs by prepare.cjs.
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,mkdirSync,writeFileSync,renameSync} from 'node:fs';
import path from 'node:path';
import {loadEngine,engineDir} from './lib/charger.mjs';
import {SAVE,arg,log} from './lib/commun.mjs';
import {ouvrirJournal} from './lib/journal.mjs';
import {dir as D} from './lib/chemins.mjs';
import {optimizationProfile} from './lib/campaign.mjs';
import {search} from './lib/v2search/search.mjs';
import {analyserArene} from './lib/arene.mjs';

const opt=JSON.parse(arg('options','{}'));
if(!['tower','raid','arena'].includes(opt.mode)||![64,128,256].includes(opt.trials)||!['stock','equipped','farm','off'].includes(opt.gear))throw Error('Paramètres de calcul invalides.');
if(!SAVE.owned)throw Error('Synchronise ta collection avant de lancer un calcul.');
const eng=await loadEngine(),{G,version}=eng;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const assets=path.join(engineDir(version),'assets'),engine=createHash('sha256');
for(const f of readdirSync(assets).filter(f=>f.endsWith('.js')&&!f.endsWith('.memo.js')).sort()){
 engine.update(f);engine.update(readFileSync(path.join(assets,f)));
}
const source=createHash('sha256');
for(const f of ['search','roster','learner','advisor','opening','tower','raid','raid-strategy'])source.update(readFileSync(new URL('./lib/v2search/'+f+'.mjs',import.meta.url)));
source.update(readFileSync(new URL('./lib/arene.mjs',import.meta.url)));
const fingerprint=optimizationProfile(SAVE);
const key=hash([engine.digest('hex'),source.digest('hex'),fingerprint,opt]);
const J=ouvrirJournal(D('data','journal-optimisation-'+opt.mode+'.jsonl'));
let reused=0;
const memo={get:k=>{const x=J.get(hash([key,k]));if(x==null)return null;try{const v=JSON.parse(x);return Number.isFinite(v.score)?v:null}catch{return null}},
 set:(k,v)=>J.set(hash([key,k]),JSON.stringify(v)),hit:n=>{reused+=n}};
let seeds=[];
if(opt.mode==='arena'){
 try{seeds=analyserArene(eng,SAVE).ranking.map(x=>x.ids);log('Présélection historique : '+seeds.length+' équipes de référence, puis simulations réelles.')}catch(e){log('Présélection historique indisponible : '+e.message)}
}
let previous;
const file=D('resultats','optimisation-'+opt.mode+'.json');
if(opt.mode==='arena'&&opt.enemy?.every(Boolean)){
 try{
  const old=JSON.parse(readFileSync(file,'utf8'));
  if(old.analysisKey===key&&old.podium?.length){
   previous={...old,total:0};reused+=(old.total||0)+(old.reused||0);
   log('Duel compatible : reprise du podium et des générations validées.');
  }
 }catch{/* No compatible finished report. */}
}
const iter=search(G,SAVE,opt,previous,[],memo,seeds);
log('Journal local : '+J.taille()+' entrées disponibles.');
let last=0;
try{
 for(let item=iter.next();;item=iter.next()){
  if(item.done){
   const result={...item.value,fingerprint,version,date:Date.now(),reused,analysisKey:key};
   mkdirSync(D('resultats'),{recursive:true});
   writeFileSync(file+'.new',JSON.stringify(result));renameSync(file+'.new',file);
   log('Calcul terminé · '+result.total+' nouvelles simulations · '+reused+' reprises du journal.');break;
  }
  J.flush();
  if(Date.now()-last>=1000||item.value.i===item.value.max){
   const {step,i,max,total}=item.value;
   log(step+' · '+i+'/'+max+' · '+total+' nouvelles simulations · '+reused+' reprises');
   last=Date.now();
  }
 }
}finally{J.flush()}
