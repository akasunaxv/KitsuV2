import {paired} from './advisor.mjs';

// The rules are hand-written. Only their relative value is learned.
// The base engine remains the reference and the only source of auto scores.
export const labels={
 auto:'Décisions habituelles',finish:'Cibler les PV les plus bas',threat:'Cibler la plus forte attaque',
 burst:'Privilégier l’ultime disponible',skill:'Privilégier la technique disponible',
 close:'Technique puis cible aux PV les plus bas',pressure:'Ultime puis cible la plus offensive',
 reserve:'Conserver 20 points pour les ruptures',spend:'Dépenser la réserve si possible',
 guard:'Garder sous 50 % de PV avant un assaut',risk:'Garder sous 20 % de PV avant un assaut',
 rapid:'Dépenser la réserve et garder sous 20 %',safe:'Réserver 20 points et garder sous 50 %'
};
export const raidParams={reserve:{keep:20},spend:{keep:0},guard:{guardAt:.5},risk:{guardAt:.2},rapid:{keep:0,guardAt:.2},safe:{keep:20,guardAt:.5}};
export function move(B,st,u,original,rule){
 if(!rule||rule==='auto'||u.side!=='ally')return original;
 let kind=original.kind;
 if((rule==='burst'||rule==='pressure')&&B.canUlt(u,st))kind='ult';
 if((rule==='skill'||rule==='close')&&B.canSkill(st,u))kind='skill';
 if(!B.needsTarget(u,kind))return {kind};
 const weakest=rule==='close'||rule==='finish',strongest=rule==='pressure'||rule==='threat';
 if(!weakest&&!strongest&&kind===original.kind)return original;
 const forced=B.tauntOf(st,u);
 const targets=(forced.length?forced:B.foes(st,u)).filter(c=>c.alive);
 if(!targets.length)return original;
 const score=c=>strongest?c.atk:-c.hp;
 const target=targets.reduce((a,b)=>score(b)>score(a)?b:a);
 return {kind,target};
}
export function traits(team){
 const ids=team.map(c=>c.id).sort((a,b)=>a-b);
 const out=new Set();
 for(const [i,id] of ids.entries())for(const other of ids.slice(i+1))out.add('pair/'+id+'/'+other);
 for(const c of team){
  out.add('card/'+c.id);
  for(const key of c.lk||[])out.add('link/'+key);
  for(const m of c.g||[])out.add('module/'+c.id+'/'+m.id+'/'+m.r+'/'+m.lv);
 }
 return [...out].sort();
}
export function shortlist(mode,features,history,generation){
 const rules=mode==='raid'?Object.keys(raidParams):['finish','threat','burst','skill','close','pressure'];
 const scores=rules.map((rule,i)=>{
  let sum=0,weight=0;
  for(const rec of history){
   const evidence=rec.samples?.[rule];if(!evidence)continue;
   const overlap=features.filter(k=>rec.features.includes(k)).length;
   if(!overlap)continue;
   const similarity=overlap/(features.length+rec.features.length-overlap);
   sum+=similarity*evidence.delta*evidence.n;weight+=similarity*evidence.n;
  }
  return {rule,value:sum/(weight+8),weight,i};
 });
 if(!scores.some(r=>r.weight))return rules;
 const best=scores.sort((a,b)=>b.value-a.value||a.i-b.i).slice(0,3).map(x=>x.rule);
 return [...best,rules.filter(x=>!best.includes(x))[(generation-1)%3]];
}
export function* train({mode,team,previous,peers=[],evaluate}){
 const generation=(previous?.generation||0)+1,features=traits(team),active=previous?.active||'auto';
 const history=[...(previous?.history||[]),...peers.filter(p=>p.mode===mode).flatMap(p=>p.history||[])];
 const rules=shortlist(mode,features,history,generation);
 const tower=mode==='tower',screen=tower?5:32,n=tower?32:192;
 const samples={},memo=new Map();
 let total=0;
 function* run(rule,validation){
  const key=rule+'/'+validation;
  if(memo.has(key))return memo.get(key);
  const values=[],count=validation?n:screen;
  for(let i=0;i<count;i++){
   const seed=(Math.imul(generation,2654435761)+(validation?500000:10000)+i*7919)>>>0;
   const v=evaluate(rule,seed,i,validation);
   if(!Number.isFinite(v))throw Error('Résultat de stratégie invalide');
   values.push(v);total++;
   if(tower||i%16===15)yield {step:validation?'Validation des tactiques':'Entraînement des tactiques',i:i+1,max:count,total};
  }
  memo.set(key,values);return values;
 }
 const ref=yield* run('auto',false);
 for(const rule of rules)samples[rule]=paired(ref,yield* run(rule,false));
 const pick=rules.filter(rule=>rule!==active).sort((a,b)=>samples[b].delta-samples[a].delta)[0];
 const base=yield* run('auto',true),old=yield* run(active,true),test=yield* run(pick,true);
 const effect=paired(old,test),accepted=effect.positive&&paired(base,test).positive;
 const avg=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
 const record={features,samples,generation,pick,accepted,n,baseline:avg(base),incumbent:avg(old),candidate:avg(test),effect,total};
 return {mode,active:accepted?pick:active,generation,record,history:[...(previous?.history||[]),record].slice(-12)};
}
