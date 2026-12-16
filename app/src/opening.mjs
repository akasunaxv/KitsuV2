// Rebuild the seeded state for every branch so the policy never sees a future draw.
export function openings(B,st,u){
 const forced=B.tauntOf(st,u);
 const targets=(forced.length?forced:B.foes(st,u)).filter(c=>c.alive);
 const kinds=['rest'];
 if(B.canPay(st,'basic',u))kinds.push('basic');
 if(B.canSkill(st,u))kinds.push('skill');
 if(B.canUlt(u,st))kinds.push('ult');
 return kinds.flatMap(kind=>(B.needsTarget(u,kind)?targets:[null]).map(t=>({actor:u.id,kind,target:t?.id})));
}
export function recommend(create,play,B,n=64){
 const groups=new Map();
 function step(seed,action){
  const st=create(seed);
  for(let turn=0;turn<40&&!B.outcome(st);turn++){
   const u=B.nextActor(st),start=B.startTurn(st,u);
   if(!u.alive||start.skip||B.outcome(st)){B.skipTurn(u);continue}
   const item=B.autoGear(st,u);
   if(item)B.castGear(st,u,item.id,item.target);
   if(B.outcome(st))break;
   let a=B.autoChoice(st,u);
   if(u.side==='ally'){
    const options=openings(B,st,u);
    if(!action)return {options,auto:a};
    if(action.kind!=='auto'){
     const choice=options.find(x=>x.kind===action.kind&&x.actor===action.actor&&x.target===action.target);
     if(!choice)return null;
     a={kind:action.kind,target:B.foes(st,u).find(t=>t.id===action.target)};
    }
   }
   B.act(st,u,a.kind,B.needsTarget(u,a.kind)?a.target:undefined);
   if(u.side==='ally')return Number(play(st).win);
  }
  return null;
 }
 let trials=0;
 for(let i=0;i<n;i++){
  const seed=(i*7919+191003)>>>0,first=step(seed);
  if(!first)continue;
  const options=first.options,actor=options[0].actor;
  const key=JSON.stringify(options);
  if(!groups.has(key))groups.set(key,{actor,n:0,actions:[{actor,kind:'auto'},...options].map(x=>({...x,wins:0}))});
  const group=groups.get(key);
  group.n++;
  for(const a of group.actions){
   const win=step(seed,a);if(win===null)throw Error('Ouverture non reproductible');
   a.wins+=win;trials++;
  }
 }
 return {trials,groups:[...groups.values()].map(g=>({...g,actions:g.actions.sort((a,b)=>b.wins-a.wins)})).sort((a,b)=>b.n-a.n)};
}
