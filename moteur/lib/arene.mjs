import { classeRarete, eveilDe, limitePuissance } from './puissance.mjs';

const average = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const ratio = (a, b) => a / (a + b);

const ARENA_RARITIES = new Set(['MR','LR-X','LR']);

function arenaLimit(G, save, global) {
  if (!global) return limitePuissance(G, save);
  const reference = { ...(save || {}), rb: { ...(save?.rb || {}), n: 9 } };
  return limitePuissance(G, reference, { transcendance: 9 });
}
export function catalogueArene(G) {
  return Object.entries(G?.CHAR_BY_ID || {})
    .filter(([, card]) => !card?.prototype && ARENA_RARITIES.has(classeRarete(card)))
    .map(([id]) => Number(id))
    .filter(Number.isSafeInteger);
}

export function cartesArenePossedees(G, save) {
  return Object.keys(save?.owned || {})
    .filter(id => save.owned[id] > 0 && G?.CHAR_BY_ID?.[id] && !G.CHAR_BY_ID[id].prototype && ARENA_RARITIES.has(classeRarete(G.CHAR_BY_ID[id])))
    .map(Number)
    .filter(Number.isSafeInteger);
}

// Score comparatif de trios PvP contre le même panel d'adversaires.
// Ce score utilise les previews du moteur ; ce n'est pas un taux de victoire PvP réel.
export function scoreAreneTrios({ G, B }, save, teams, adversaires = [], options = {}) {
  const cards = G.CHAR_BY_ID, owned = new Set(Object.keys(save.owned || {}).filter(id=>save.owned[id]>0).map(Number)), global = options.rosterMode === 'global';
  const cap = arenaLimit(G, save, global), awakening = eveilDe(save, G, cap), theoreticalAwakening = eveilDe({ eveil: { aw: 0, cartes: [] } });
  const fight = G.findFight(G.ALL_WORLDS[0].fights[0].id);
  const build = (team, opponent = false) => {
    const specs = team.map(id => {
      const global = options.rosterMode === 'global' || (options.hypothetical && !owned.has(+id));
      if (opponent || global) {
        const x = String(classeRarete(cards[id]) || '').endsWith('-X');
        return { id, lv: x ? 100 : 99, stars: 0, ...theoreticalAwakening.champs(id), ...(x ? { awakened: true } : {}) };
      }
      return { id, lv: save.lv?.[id]?.l || Number(save.lv?.[id]) || 1, stars: save.stars?.[id] || 0,
        ...(save.lk?.[id] ? { lk: save.lk[id] } : {}), ...awakening.champs(id) };
    });
    const state = G.setupBattle(fight, specs, 1).st;
    return { state, units: B.allies(state) };
  };
  const refs = [...new Set(adversaires.map(Number))].filter(id => cards[id] && ARENA_RARITIES.has(classeRarete(cards[id])));
  if (adversaires.length && refs.length !== adversaires.length) throw new Error(global ? 'Le classement mondial accepte uniquement MR, LR-X et LR.' : 'Adversaire inconnu ou en double.');
  const field = refs.length ? refs : (global ? catalogueArene(G) : cartesArenePossedees(G, save)).slice(0, 16);
  const enemies = field.map((id, i) => ({ ...build([id], true).units[0], side: 'enemy', key: 'reference-' + i }));
  const hit = (state, attacker, target) => {
    const scoped = { ...state, units: [attacker, target] };
    const dmg = ['basic', 'skill', 'ult'].map(kind => Number(B.preview(scoped, attacker, target, kind)?.dmg) || 0);
    return (dmg[0] * 0.35 + dmg[1] * 0.45 + dmg[2] * 0.2) / Math.max(1, target.maxHp);
  };
  const measure = (state, ally, enemy) => {
    const attack = hit(state, ally, enemy), defence = hit(state, enemy, ally);
    return 0.8 * ratio(0.02 + attack, 0.02 + defence) + 0.13 * ratio(1 + ally.spd, 1 + enemy.spd);
  };
  return teams.filter(t => Array.isArray(t) && t.length === 3 && new Set(t.map(Number)).size === 3 &&
    t.every(id => cards[id] && ARENA_RARITIES.has(classeRarete(cards[id])) && (global || options.hypothetical || owned.has(id))) && new Set(t.map(id => G.baseCardId?.(id) ?? id)).size === 3 && cap.ok(t)).map(team => {
    const { state, units } = build(team);
    const roles = units.map(unit => ['skill', 'ult'].map(kind => B.kitRole(unit, kind) || {}));
    const support = roles.some(rs => rs.some(role => role.heal || role.shield || role.revive));
    const control = roles.some(rs => rs.some(role => role.control));
    const scores = enemies.map(enemy => {
      const matchups = units.map(unit => measure(state, unit, enemy));
      return 0.55 * average(matchups) + 0.45 * Math.max(...matchups);
    });
    const score = average(scores) + (support ? 0.035 : 0) + (control ? 0.035 : 0);
    return { ids: team.map(Number), noms: team.map(id => cards[id].n || String(id)),
      score: Math.round(1000 * score) / 10, support, control };
  }).sort((a, b) => b.score - a.score);
}

export function analyserArene({ G, B }, save, adversaires = [], options = {}) {
  const cards = G.CHAR_BY_ID;
  const global = options.rosterMode === 'global';
  const ids = global ? catalogueArene(G) : cartesArenePossedees(G, save);
  if (ids.length < 3) throw new Error(global ? 'Le catalogue mondial MR / LR-X / LR contient moins de trois cartes.' : 'Synchronise une collection contenant au moins trois cartes.');
  const cap = arenaLimit(G, save, global);
  const awakening = eveilDe(save, G, cap), theoreticalAwakening = eveilDe({ eveil: { aw: 0, cartes: [] } });
  const fight = G.findFight(G.ALL_WORLDS[0].fights[0].id);
  const build = (team, opponent = false) => {
    const specs = team.map(id => {
      if (opponent || global) {
        const x = String(classeRarete(cards[id]) || '').endsWith('-X');
        return { id, lv: x ? 100 : 99, stars: 0, ...theoreticalAwakening.champs(id), ...(x ? { awakened: true } : {}) };
      }
      return { id, lv: save.lv?.[id]?.l || Number(save.lv?.[id]) || 1, stars: save.stars?.[id] || 0,
        ...(save.lk?.[id] ? { lk: save.lk[id] } : {}), ...awakening.champs(id) };
    });
    const state = G.setupBattle(fight, specs, 1).st;
    return { state, units: B.allies(state) };
  };

  const references = [...new Set(adversaires.map(Number))].filter(id => cards[id] && ARENA_RARITIES.has(classeRarete(cards[id])));
  if (adversaires.length && references.length !== adversaires.length) throw new Error(global ? 'Le classement mondial accepte uniquement MR, LR-X et LR.' : 'Adversaire inconnu ou en double.');
  const solo = ids.map(id => {
    const { state, units: [unit] } = build([id]);
    const roles = ['skill', 'ult'].map(kind => B.kitRole(unit, kind) || {});
    const power = Math.log1p(unit.atk) + 0.6 * Math.log1p(unit.maxHp) + 0.4 * Math.log1p(unit.def);
    return { id, unit, state, power, support: roles.some(role => role.heal || role.shield || role.revive),
      control: roles.some(role => role.control) };
  }).sort((a, b) => b.power - a.power);
  const field = references.length ? references : solo.filter((_, i) => i % 2 === 0).slice(0, 8).map(x => x.id);
  const enemies = field.map((id, i) => ({ ...build([id], true).units[0], side: 'enemy', key: 'reference-' + i }));
  const hit = (state, attacker, target) => {
    const scoped = { ...state, units: [attacker, target] };
    const dmg = ['basic', 'skill', 'ult'].map(kind => Number(B.preview(scoped, attacker, target, kind)?.dmg) || 0);
    return (dmg[0] * 0.35 + dmg[1] * 0.45 + dmg[2] * 0.2) / Math.max(1, target.maxHp);
  };
  const measure = (state, ally, enemy) => {
    const attack = hit(state, ally, enemy);
    const defence = hit(state, enemy, ally);
    return 0.8 * ratio(0.02 + attack, 0.02 + defence)
      + 0.13 * ratio(1 + ally.spd, 1 + enemy.spd);
  };
  for (const card of solo) {
    const scores = enemies.map(enemy => measure(card.state, card.unit, enemy));
    card.score = average(scores) + (card.support ? 0.035 : 0) + (card.control ? 0.035 : 0);
  }
  solo.sort((a, b) => b.score - a.score || a.id - b.id);

  const pool = new Map(solo.slice(0, 24).map(x => [x.id, x]));
  const economical = solo.slice().sort((a, b) => cap.cout([a.id]) - cap.cout([b.id]) || b.score - a.score);
  for (const card of economical.slice(0, 8)) pool.set(card.id, card);
  const picks = [...pool.values()];
  const combinations = [];
  for (let a = 0; a < picks.length; a++) for (let b = a + 1; b < picks.length; b++) for (let c = b + 1; c < picks.length; c++) {
    const entries = [picks[a], picks[b], picks[c]];
    const team = entries.map(x => x.id);
    if (new Set(team.map(id => G.baseCardId?.(id) ?? id)).size !== 3 || !cap.ok(team)) continue;
    const roles = (entries.some(x => x.support) ? 0.035 : 0) + (entries.some(x => x.control) ? 0.035 : 0);
    combinations.push({ team, roles, initial: average(entries.map(x => x.score)) + roles });
  }
  combinations.sort((a, b) => b.initial - a.initial);
  const ranking = combinations.slice(0, 80).map(({ team, roles }) => {
    const { state, units } = build(team);
    const scores = enemies.map(enemy => {
      const matchups = units.map(unit => measure(state, unit, enemy));
      return 0.55 * average(matchups) + 0.45 * Math.max(...matchups);
    });
    return { ids: team, noms: team.map(id => cards[id].n || String(id)), score: Math.round(1000 * (average(scores) + roles)) / 10 };
  }).sort((a, b) => b.score - a.score).slice(0, Math.max(5,Math.min(16,options.limit||5)));
  if (!ranking.length) throw new Error('Aucun trio valide trouvé dans la limite de puissance.');
  return { t: Date.now(), rosterMode: global ? 'global' : 'owned', theoretical: global, raretes: global ? ['MR', 'LR-X', 'LR'] : null, references: field, cartes: ids.length, trios: Math.min(80, combinations.length), ranking };
}

// Preserve the fast theoretical result for incomplete enemy selections.
// For a complete known trio, the server can re-rank legal finalists on actual native duels.
export async function nativeCounters(G,save,report,enemyIds,run){
 if(enemyIds.some(id=>!ARENA_RARITIES.has(classeRarete(G.CHAR_BY_ID?.[id]))))return {...report,native:false,reason:'L’Arène accepte uniquement les cartes MR, LR-X et LR.'};
 const {valid}=await import('./v2search/search.mjs');
 const {observed}=await import('./v2search/roster.mjs');
 const cap=limitePuissance(G,save).plafond;
 const stock=Array.isArray(save.gear?.items)?G.gearState(structuredClone(save)):null;
 const byId=new Map((stock?.items||[]).map(x=>[String(x.uid),x]));
 const links=(ids,selected)=>G.linkPlan(ids,selected).kept;
 const foeLinks=links(enemyIds,{});
 const enemy=enemyIds.map(id=>({...observed(G,id,{lv:String(classeRarete(G.CHAR_BY_ID[id])||'').endsWith('-X')?100:99,awakened:String(classeRarete(G.CHAR_BY_ID[id])||'').endsWith('-X')},[]),lk:(foeLinks[id]||[]).map(G.linkKey)}));
 if(!valid(G,enemy,Infinity,true))return {...report,native:false,reason:'Trio adverse non valide'};
 const teams=[];
 for(const x of report.ranking){
  const kept=links(x.ids,save.lk||{});
  const t=x.ids.map(id=>{const awakened=!!(G.cardIsAwakened?.(save,id)||save.eveil?.cartes?.includes(id));return {id,lv:Math.max(1,Math.min(awakened?100:99,save.lv?.[id]?.l||1)),stars:save.stars?.[id]||0,base:G.baseCardId(id),awakened,aw:save.eveil?.aw||0,slots:G.gearSlots(awakened),lk:(kept[id]||[]).map(G.linkKey),g:[]};});
  if(!valid(G,t,cap,true))continue;
  for(let i=0;i<t.length;i++)for(const uid of stock?.eq?.[t[i].id]||[]){
   const m=byId.get(String(uid));if(!m||t[i].g.length>=t[i].slots)continue;
   t[i].g.push({...m,stockId:m.uid});if(!valid(G,t,cap,true))t[i].g.pop();
  }
  teams.push({row:x,t});
 }
 if(!teams.length)return {...report,native:false,reason:'Aucun finaliste légal'};
 const jobs=(rows,start,n)=>rows.map(x=>({type:'coachDuel',team:x.t,enemy,seeds:Array.from({length:n},(_,i)=>start+i*7919)}));
 const screen=await run(jobs(teams,120000,8));
 const top=teams.map((x,i)=>({...x,screen:screen[i]?.win??-1})).sort((a,b)=>b.screen-a.screen).slice(0,5);
 const final=await run(jobs(top,240000,32));
 return {...report,native:true,enemyAssumptions:'Adversaires niveau 99/100, zéro étoile, sans modules. Ton stock équipé et tes niveaux synchronisés.',ranking:top.map((x,i)=>({...x.row,winRate:final[i]?.n?Math.round(final[i].win/final[i].n*1000)/10:null,samples:final[i]?.n??0})).sort((a,b)=>(b.winRate??-1)-(a.winRate??-1))};
}
