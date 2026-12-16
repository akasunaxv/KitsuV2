import {raidParams} from './tactics.mjs';
import { jouer, GROUPES, tirages } from "./raid-strategy.mjs";
const byEngine=new WeakMap();
export function playRaid(G, team, raid, seed, detail=false, players=3,fixed=[],rule='auto') {
  const excluded = new Set(team.map((card) => G.baseCardId(card.id)));
  if(!G.RAIDS.some(r=>r.id===raid))throw Error('Raid indisponible sur ce moteur');
  const partners=[...fixed],needed=players===2?3:6;
  const profile=GROUPES[seed%GROUPES.length];
  if(!fixed.length){
  if(!byEngine.has(G))byEngine.set(G,new Map());
  const cache=byEngine.get(G);
  if(!cache.has(seed)){
    if(cache.size>1024)cache.clear();
    cache.set(seed,tirages(G,profile,12,2,seed).flat());
  }
  const draws=cache.get(seed);
  for(const card of draws){
    const base=G.baseCardId(card.id);
    if(excluded.has(base))continue;
    excluded.add(base);partners.push(card);
    if(partners.length===needed)break;
  }
  }
  if (partners.length !== needed)
    throw Error("Pas assez de cartes pour le scénario coopératif.");
  const roster = [...team, ...partners].map((card, i) => ({
    id: card.id,
    lv: card.lv,
    stars: card.stars,
    awakened: card.awakened,aw:card.aw,lk:card.lk,
    g: card.g || [],
    owner: Math.floor(i / 3),
  }));
  const result=jouer(G,roster,seed,{raid,...raidParams[rule]});
  return detail?{...result,profile:fixed.length?"Partenaires saisis":profile.nom}:result.gagne;
}
