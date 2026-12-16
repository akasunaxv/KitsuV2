import {openings} from './opening.mjs';
import {paired} from './advisor.mjs';

// Tabular Monte Carlo policy improvement on the first three allied decisions.
// A state includes the legal actions. Replaying a seed reconstructs the prefix.
function context(st,u,d,options){
 const low=st.units.filter(x=>x.alive&&x.hp<x.maxHp*.5).map(x=>x.key).sort();
 return JSON.stringify([d,u.id,low,options.map(a=>[a.kind,a.target])]);
}
export function fit(observations,previous={}){
 const table=new Map();
 for(const {key,action,win,reference} of observations){
  if(!table.has(key))table.set(key,new Map());
  const group=table.get(key),id=JSON.stringify(action);
  const x=group.get(id)||{action,n:0,d:0};
  x.n++;x.d+=win-reference;group.set(id,x);
 }
 const policy={...previous};
 for(const [key,actions] of table){
  const best=[...actions.values()].filter(x=>x.n>=5&&x.d>=2).sort((a,b)=>b.d/(b.n+4)-a.d/(a.n+4))[0];
  if(best)policy[key]=best.action;
 }
 return policy;
}
export function* trainDuel(create,play,B,previous){
 const generation=(previous?.generation||0)+1;
 const prior=previous?.policy||{};
 let candidate={...prior},trials=0,examples=0;
 function rollout(seed,policy,depth=-1,forced){
  const st=create(seed);
  let d=0;
  for(let turn=0;turn<40&&!B.outcome(st)&&d<3;turn++){
   const u=B.nextActor(st),start=B.startTurn(st,u);
   if(!u.alive||start.skip||B.outcome(st)){B.skipTurn(u);continue}
   const item=B.autoGear(st,u);
   if(item)B.castGear(st,u,item.id,item.target);
   if(B.outcome(st))break;
   let a=B.autoChoice(st,u);
   if(u.side==='ally'){
    const options=openings(B,st,u),key=context(st,u,d,options);
    if(depth===d&&!forced)return {key,options,actor:u.id,depth:d};
    const action=depth===d?forced:policy[key];
    const legal=action&&options.find(x=>x.kind===action.kind&&x.target===action.target);
    if(legal)a={kind:legal.kind,target:B.foes(st,u).find(x=>x.id===legal.target)};
    d++;
   }
   B.act(st,u,a.kind,B.needsTarget(u,a.kind)?a.target:undefined);
  }
  if(depth>=0&&!forced)return null;
  trials++;
  return Number(play(st).win);
 }
 const seed=(i,phase)=>(Math.imul(generation,2654435761)+phase*100000+i*7919)>>>0;
 for(let d=0;d<3;d++){
  const rows=[];
  for(let i=0;i<48;i++){
   const s=seed(i,d),node=rollout(s,candidate,d);
   if(!node)continue;
   const reference=rollout(s,candidate);
   for(const action of node.options)rows.push({key:node.key,action,win:rollout(s,candidate,d,action),reference});
   if(i%8===7)yield {step:'Apprentissage du duel',i:d*48+i+1,max:144,total:trials};
  }
  examples+=rows.length;candidate=fit(rows,candidate);
 }
 const control=[],values=[],base=[],same=JSON.stringify(candidate)===JSON.stringify(prior);
 for(let i=0;i<256;i++){
  const s=seed(i,8),p=rollout(s,prior);
  control.push(p);values.push(same?p:rollout(s,candidate));
  base.push(Object.keys(prior).length?rollout(s,{}):p);
  if(i%16===15)yield {step:'Validation indépendante',i:i+1,max:256,total:trials};
 }
 const effect=paired(control,values),accepted=effect.positive&&paired(base,values).positive;
 const policy=accepted?candidate:prior;
 const sum=a=>a.reduce((s,x)=>s+x,0);
 const result={generation,accepted,examples,trials,n:256,baseline:sum(base),incumbent:sum(control),wins:sum(values),effect};
 const paths=new Map();
 for(let i=0;i<64;i++)for(let d=0;d<3;d++){
  const node=rollout(seed(i,9),policy,d);
  if(!node)break;
  const action=policy[node.key]||{kind:'auto'};
  const key=JSON.stringify([d,node.actor,action]);
  const x=paths.get(key)||{d,actor:node.actor,...action,n:0};x.n++;paths.set(key,x);
 }
 return {...result,policy,history:[...(previous?.history||[]),result].slice(-10),paths:[...paths.values()].sort((a,b)=>a.d-b.d||b.n-a.n)};
}
