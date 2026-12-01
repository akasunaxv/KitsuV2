import { eveilDe, limitePuissance } from './puissance.mjs';

const average = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const ratio = (a, b) => a / (a + b);

export function analyserArene({ G, B }, save, adversaires = []) {
  const cards = G.CHAR_BY_ID;
  const ids = Object.keys(save.owned || {}).map(Number).filter(id => cards[id]);
  if (ids.length < 3) throw new Error('Synchronise une collection contenant au moins trois cartes.');
  const cap = limitePuissance(G, save);
  const awakening = eveilDe(save, G, cap);
  const fight = G.findFight(G.ALL_WORLDS[0].fights[0].id);
  const build = (team, opponent = false) => {
    const specs = team.map(id => opponent ? { id, lv: 99, stars: 0 } : {
      id, lv: save.lv?.[id]?.l || Number(save.lv?.[id]) || 1, stars: save.stars?.[id] || 0,
      ...(save.lk?.[id] ? { lk: save.lk[id] } : {}), ...awakening.champs(id),
    });
    const state = G.setupBattle(fight, specs, 1).st;
    return { state, units: B.allies(state) };
  };

  const references = [...new Set(adversaires.map(Number))].filter(id => cards[id]);
  if (adversaires.length && references.length !== adversaires.length) throw new Error('Adversaire inconnu ou en double.');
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
    if (!cap.ok(team)) continue;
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
  }).sort((a, b) => b.score - a.score).slice(0, 5);
  if (!ranking.length) throw new Error('Aucun trio valide trouvé dans la limite de puissance.');
  return { t: Date.now(), references: field, cartes: ids.length, trios: Math.min(80, combinations.length), ranking };
}
