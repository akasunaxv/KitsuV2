import test from "node:test";
import assert from "node:assert/strict";
import { equippedEngine } from "../src/equipment.mjs";
const G = {
  gearState: (s) => s.gear,
  gearSlots: (aw) => (aw ? 2 : 1),
  gearPlace: () => null,
  gearTeamClash: () => false,
  teamPowerSum: () => 40,
  gearPower: () => 1,
  gearLvMax: () => 5,
  GEAR: [{ id: "cloche", on: true }],
  setupBattle: (_, t) => t,
  setupTower: (_, t) => t,
  createRaidCombat: (t) => t,
};
const gear = { id: "cloche", uid: 1, r: 3, lv: 5 };
const save = { owned: { 1: 1 }, gear: { eq: { 1: [1] }, items: [gear] } };
const t = [
  { id: 1, owner: 0 },
  { id: 1, owner: 1 },
];
test("Les équipements accompagnent les cartes en Campagne, Tour et Raid", () => {
  for (const r of [
    { kind: "equipped" },
    { kind: "podium", cards: [{ id: 1, g: [gear] }] },
  ]) {
    const m = equippedEngine(G, save, r, 41);
    assert.deepEqual(m.setupBattle(0, [t[0]])[0].g, [gear]);
    assert.deepEqual(m.setupTower(1, [t[0]])[0].g, [gear]);
    assert.deepEqual(m.createRaidCombat(t)[0].g, [gear]);
    assert.equal(m.createRaidCombat(t)[1].g, undefined);
    assert.equal(t[0].g, undefined);
    assert.equal(
      equippedEngine(G, save, r, 40).createRaidCombat(t)[0].g,
      undefined,
    );
  }
});
test("Aucun module inventé quand le stock est absent ou désactivé", () => {
  assert.equal(equippedEngine(G, save, { kind: "off" }, 41), G);
  assert.equal(
    equippedEngine(G, { gear: { items: [] } }, { kind: "equipped" }, 41),
    G,
  );
});
test('Stock dès la course, exemplaire unique, variante explicite et plafond',()=>{
 const cards=[1,2,3].map(id=>({id}));
 const eng=equippedEngine(G,save,{kind:'stock'},41);
 assert.equal(eng.v2Dress(cards).flatMap(c=>c.g||[]).length,1);
 const bare=cards.map(c=>({...c,g:[]}));
 assert.equal(eng.v2Dress(bare),bare);
 assert.equal(equippedEngine(G,save,{kind:'stock'},40).v2Dress(cards).flatMap(c=>c.g||[]).length,0);
});
