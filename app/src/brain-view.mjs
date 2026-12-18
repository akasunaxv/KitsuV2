// Small, deterministic graph projection for the dashboard. Never manufactures links.
export const BRAIN_VIEW_LIMIT=220;
const kinds=new Set(['card','ability','collective','module','series']);
const normalize=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function projectBrainGraph(graph,{query='',focus='',kind='all',limit=BRAIN_VIEW_LIMIT}={}){
 const max=Math.min(BRAIN_VIEW_LIMIT,Math.max(1,Number.isFinite(+limit)?Math.floor(+limit):BRAIN_VIEW_LIMIT));
 const nodes=(graph?.nodes||[]).filter(n=>kinds.has(n.kind));
 const index=new Map(nodes.map(n=>[n.key,n])),adj=new Map();
 for(const e of graph?.edges||[]){
  if(!index.has(e.from)||!index.has(e.to))continue;
  for(const [a,b] of [[e.from,e.to],[e.to,e.from]]){
   const list=adj.get(a)||[];list.push(b);adj.set(a,list);
  }
 }
 const needle=normalize(query).slice(0,120),matches=nodes.filter(n=>(kind==='all'||n.kind===kind)&&(!needle||normalize(n.name+' '+n.rarity+' '+n.key).includes(needle)));
 const selected=index.get(focus)||null;
 const priority=(a,b)=>(adj.get(b.key)?.length||0)-(adj.get(a.key)?.length||0)||String(a.key).localeCompare(String(b.key));
 const chosen=new Set();
 const put=n=>{if(n&&chosen.size<max)chosen.add(n.key)};
 if(selected){put(selected);for(const n of [...new Set(adj.get(selected.key)||[])].map(k=>index.get(k)).filter(n=>kind==='all'||n.kind===kind).sort(priority))put(n);}
 else if(needle||kind!=='all'){for(const n of matches.sort(priority)){put(n);if(chosen.size===max)break;}}
 else{
  // Distribute the overview among categories, rather than only the highest degree nodes.
  const groups=[...kinds].map(k=>nodes.filter(n=>n.kind===k).sort(priority));
  for(let i=0;chosen.size<max&&groups.some(g=>i<g.length);i++)for(const g of groups)put(g[i]);
 }
 const small=n=>({key:n.key,name:n.name,kind:n.kind,rarity:n.rarity??null,degree:adj.get(n.key)?.length||0});
 const details=selected?{...small(selected),description:selected.description??null,stats:selected.stats??null,abilities:(selected.abilities||[]).map(a=>({name:a.name,description:a.description})),modules:selected.modules||[],collectives:selected.collectives||[],level:selected.level??null,stars:selected.stars??null,owned:selected.owned??null,
   connections:(graph.edges||[]).filter(e=>e.from===selected.key||e.to===selected.key).slice(0,100).map(e=>({key:e.from===selected.key?e.to:e.from,label:e.label,type:e.type,source:e.source}))}:null;
 const edges=(graph?.edges||[]).filter(e=>chosen.has(e.from)&&chosen.has(e.to)).slice(0,2500).map(e=>({from:e.from,to:e.to,type:e.type,source:e.source}));
 return {nodes:[...chosen].map(k=>small(index.get(k))),edges,details,matches:matches.slice(0,60).map(small),matching:matches.length,totalNodes:nodes.length,totalEdges:graph?.edges?.length||0,limit:max};
}
