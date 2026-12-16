import {openings} from './opening.mjs';
import {paired} from './advisor.mjs';

// Tabular Monte Carlo policy improvement on complete combat trajectories.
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
// Transfer only a proposal. A new opponent still requires independent validation.
export function transfer(models){
 const votes=new Map();
 for(const model of models){
  for(const [key,a] of Object.entries(model?.policy||{})){
   const id=JSON.stringify([a.actor,a.kind,a.target]);
   const options=votes.get(key)||new Map();
   options.set(id,{a,n:(options.get(id)?.n||0)+1});votes.set(key,options);
  }
 }
 const policy={};
 for(const [k,v] of votes){
  const [first,second]=[...v.values()].sort((a,b)=>b.n-a.n);
  if(!second||first.n>second.n)policy[k]=first.a;
 }
 return policy;
}
export function restoreModel(model,generation){
 const snap=model.snapshots?.find(x=>x.generation===generation);
 if(!snap)throw Error('Génération indisponible');
 return {...model,active:generation,policy:snap.policy,paths:snap.paths};
}
export function* trainDuel(create,play,B,previous,peers=[]){
 const generation=(previous?.generation||0)+1;
 const prior=previous?.policy||{};
 let candidate={...transfer(peers),...prior},trials=0,examples=0,depth=0;
 const visited=new Set();
 function rollout(seed,policy,trace=null,forced=null){
  const st=create(seed);
  let d=0;
  for(let turn=0;!B.outcome(st);turn++){
   if(turn>=2000)throw Error('Duel non résolu, génération ignorée.');
   const u=B.nextActor(st),start=B.startTurn(st,u);
   if(!u.alive||start.skip||B.outcome(st)){B.skipTurn(u);continue}
   const item=B.autoGear(st,u);
   if(item)B.castGear(st,u,item.id,item.target);
   if(B.outcome(st))break;
   let a=B.autoChoice(st,u);
   if(u.side==='ally'){
    const options=openings(B,st,u),key=context(st,u,d,options);
    const action=forced?.d===d?forced.action:policy[key];
    const legal=action&&options.find(x=>x.kind===action.kind&&x.target===action.target);
    if(legal)a={kind:legal.kind,target:B.foes(st,u).find(x=>x.id===legal.target)};
    trace?.push({d,key,options,actor:u.id,kind:a.kind,target:B.needsTarget(u,a.kind)?a.target?.id:undefined});
    d++;
   }
   B.act(st,u,a.kind,B.needsTarget(u,a.kind)?a.target:undefined);
  }
  trials++;
  return Number(play(st).win);
 }
 const seed=(i,phase)=>(Math.imul(generation,2654435761)+phase*100000+i*7919)>>>0;
 // Two policy improvement passes. Reuse each trajectory for every branch baseline.
 for(let pass=0;pass<2;pass++){
  const rows=[];
  for(let i=0;i<32;i++){
   const s=seed(i,pass),trace=[],reference=rollout(s,candidate,trace);
   depth=Math.max(depth,trace.length);
   for(const node of trace){
    visited.add(node.key);
    for(const action of node.options){
     const identical=node.kind===action.kind&&node.target===action.target;
     rows.push({key:node.key,action,win:identical?reference:rollout(s,candidate,null,{d:node.d,action}),reference});
    }
    if(node.d%8===7)yield {step:'Apprentissage du duel',i:pass*32+i,max:64,total:trials};
   }
   yield {step:'Apprentissage du duel',i:pass*32+i+1,max:64,total:trials};
  }
  examples+=rows.length;candidate=fit(rows,candidate);
 }
 for(const key of Object.keys(candidate))if(!visited.has(key)&&!prior[key])delete candidate[key];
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
 const paths=new Map();
 for(let i=0;i<64;i++){
  const trace=[];rollout(seed(i,9),policy,trace);
  for(const {d,actor,kind,target} of trace){
   const key=JSON.stringify([d,actor,kind,target]);
   const x=paths.get(key)||{d,actor,kind,target,n:0};x.n++;paths.set(key,x);
  }
 }
 const result={generation,accepted,examples,trials,n:256,baseline:sum(base),incumbent:sum(control),wins:sum(values),effect,depth,states:visited.size,peers:peers.length};
 const ordered=[...paths.values()].sort((a,b)=>a.d-b.d||b.n-a.n);
 const snapshots=[...(previous?.snapshots||[])];
 if(accepted)snapshots.push({generation,policy,paths:ordered});
 return {...result,policy,active:accepted?generation:previous?.active||0,snapshots:snapshots.slice(-5),history:[...(previous?.history||[]),result].slice(-10),paths:ordered};
}
