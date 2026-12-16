// One replacement per candidate. Preserve the equipment on the replaced slot.
export function mutations(G,team,ids,card,valid,limit=24,dress=t=>t){
 const out=[], held=new Set(team.map(c=>G.baseCardId(c.id)));
 for(const id of ids){
  if(held.has(G.baseCardId(id)))continue;
  const c=card(id);
  if(!c)continue;
  for(let i=0;i<3;i++){
   const next=team.map((x,j)=>j===i?{...c,g:x.g||[]}:x);
   const links=G.linkPlan(next.map(x=>x.id),{}).kept;
   const candidate=dress(next.map(x=>({...x,lk:(links[x.id]||[]).map(G.linkKey)})));
   if(valid(candidate))out.push(candidate);
   if(out.length>=limit)return out;
  }
 }
 return out;
}
