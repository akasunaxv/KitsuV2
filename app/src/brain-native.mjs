// Diagnostic-only native scenario builder. Never recommends spending or modifies the save.
import {designExperiment,designInteraction} from './brain-experiments.mjs';
const clone=x=>JSON.parse(JSON.stringify(x));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const distinct=t=>Array.isArray(t)&&t.length===3&&new Set(t).size===3&&t.every(id=>Number.isSafeInteger(id)&&id>0);
export function preparedTeam(G,save,mode,adapters){
 const ids=(mode==='campaign'?save?.pve?.team:mode==='tower'?save?.tower?.team:mode==='raid'?save?.raid?.team:save?.team)?.map(Number);
 if(!distinct(ids)||!save?.owned||!Array.isArray(save.gear?.items))throw Error('Trio ou inventaire synchronisé manquant');
 const roster=adapters.rosterCards(G,save,'owned',mode),byId=new Map(roster.map(c=>[c.id,c]));
 if(!ids.every(id=>byId.has(id)))throw Error('Trio MR/LR-X/LR non disponible');
 const inventory=G.gearState(structuredClone(save)),items=new Map(inventory.items.map(m=>[String(m.uid),m]));
 const plan=G.linkPlan(ids,save.lk||{}).kept;
 const team=ids.map(id=>{
  const c=byId.get(id),eq=inventory.eq?.[id]||[],g=[];
  for(const uid of eq){const m=items.get(String(uid));if(!m)throw Error('Inventaire incomplet');g.push({...m,stockId:m.uid});}
  const slots=mode==='arena'?Math.min(c.awakened?2:1,c.slots):c.slots;
  return {id,lv:c.lv,stars:c.stars,awakened:c.awakened,aw:c.aw,base:c.base,slots,g,lk:mode==='raid'?[]:(plan[id]||[]).map(G.linkKey)};
 });
 const cap=mode==='raid'?Infinity:G.powerCap(save);
 if(!adapters.valid(G,team,cap,mode==='arena'))throw Error('Trio natif incompatible ou hors plafond');
 return {team,cap:Number.isFinite(cap)?cap:null};
}
export function nativeDiagnosticPlans(G,save,{patch,mode,scenario,adapters,limit=2}={}){
 if(!['campaign','tower','raid','arena'].includes(mode))throw Error('Mode inconnu');
 const {team,cap}=preparedTeam(G,save,mode,adapters);
 if(mode==='arena'&&(!Array.isArray(scenario?.enemy)||scenario.enemy.length!==3||!adapters.valid(G,scenario.enemy,Infinity,true)))throw Error('Configuration adverse native complète nécessaire');
 if(mode==='campaign'&&(!scenario?.fight||!G.findFight(scenario.fight)))throw Error('Combat natif inconnu');
 if(mode==='raid'&&(!G.RAIDS?.some(r=>r.id===scenario?.raid)||![3,6].includes(scenario?.partners?.length)))throw Error('Raid et partenaires fixes nécessaires');
 if(mode==='tower')scenario={kind:'tower-start'};
 const control={team,scenario:{...scenario,cap}},variants=[];
 const seeds=Array.from({length:32},(_,i)=>(901001+7919*i)>>>0);
 const accept=(candidate,kind,subject)=>{
  if(!adapters.valid(G,candidate.team,cap??Infinity,mode==='arena'))return;
  variants.push(designExperiment({patch,roster:'owned',mode,kind,control,candidate,seeds,subject}));
 };
 for(let i=0;i<team.length;i++)if(team[i].g.length){
  const c=clone(control),removed=c.team[i].g.pop();
  accept(c,'module',{card:team[i].id,module:removed.id,operation:'remove-last-equipped'});
 }
 for(let i=0;i<team.length;i++)if(team[i].lk.length&&mode!=='raid'){
  const c=clone(control),removed=c.team[i].lk.pop();
  accept(c,'collective',{card:team[i].id,link:removed,operation:'remove-selected-link'});
 }
 const ordered=[...variants.filter(v=>v.kind==='module').slice(0,1),...variants.filter(v=>v.kind==='collective').slice(0,1)];
 const plans=[...ordered,...variants.filter(v=>!ordered.includes(v))].slice(0,Math.min(4,Math.max(1,limit)));
 let interaction=null;
 for(let a=0;a<variants.length&&!interaction;a++)for(let b=a+1;b<variants.length&&!interaction;b++){
  const x=variants[a],y=variants[b],i=team.findIndex((u,k)=>!same(u,x.candidate.team[k])),j=team.findIndex((u,k)=>!same(u,y.candidate.team[k]));
  if(i<0||j<0||i===j)continue;
  const combined=clone(control);combined.team[i]=clone(x.candidate.team[i]);combined.team[j]=clone(y.candidate.team[j]);
  if(!adapters.valid(G,combined.team,cap??Infinity,mode==='arena'))continue;
  interaction=designInteraction({patch,roster:'owned',mode,control,a:x.candidate,b:y.candidate,combined,kindA:x.kind,kindB:y.kind,seeds,subject:[x.subject,y.subject]});
 }
 return {plans,interaction,scope:'exploratory',canLearn:false,reason:plans.length?null:'Aucune variation équipée légale à isoler'};
}
export function runNativeSample(G,B,{config,seed,mode},{valid,auto,duel,climb,playRaid}){
 const {team,scenario}=config,cap=scenario.cap??Infinity;
 if(!valid(G,team,cap,mode==='arena'))throw Error('Équipe refusée par le moteur natif');
 if(mode==='campaign'){
  const fight=G.findFight(scenario.fight);if(!fight)throw Error('Combat inconnu');
  return Number(auto(G,G.setupBattle(fight,clone(team),seed).st).perfect);
 }
 if(mode==='tower')return climb(G,B,clone(team),seed);
 if(mode==='arena'){
  if(!valid(G,scenario.enemy,Infinity,true))throw Error('Adversaire invalide');
  const st=duel(G,clone(team),clone(scenario.enemy),seed);auto(G,st,true);
  const outcome=B.outcome(st);if(!['win','lose','loss','defeat','draw'].includes(outcome))throw Error('Combat non résolu');
  return Number(outcome==='win');
 }
 if(mode==='raid')return Number(playRaid(G,clone(team),scenario.raid,seed,false,scenario.partners.length/3+1,clone(scenario.partners)));
 throw Error('Mode inconnu');
}
export function defaultCampaignFight(G,save={}){
 // Prefer a real previously attempted fight not yet at three stars. Never guess a completed fight.
 const stars=save.pve?.stars||{};
 const attempted=Object.entries(stars).filter(([id,n])=>typeof id==='string'&&Number(n)>0&&Number(n)<3)
  .sort((a,b)=>Number(b[1])-Number(a[1])||a[0].localeCompare(b[0]));
 for(const [id] of attempted.slice(0,200)){try{if(G.findFight(id))return id}catch{}}
 let fallback=null,probes=0;
 for(const w of G.ALL_WORLDS||[])for(const f of w.fights||[]){
  for(const suffix of ['@n','','@hn','@xn']){
   const id=String(f.id)+suffix;
   if(++probes>400)return fallback;
   try{if(G.findFight(id)){fallback??=id;if(Number(stars[id]||0)<3)return id;}}catch{}
  }
 }
 return fallback;
}
