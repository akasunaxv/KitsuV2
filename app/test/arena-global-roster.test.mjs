import test from "node:test";
import assert from "node:assert/strict";
import { catalogueArene, cartesArenePossedees, analyserArene, scoreAreneTrios } from "../../moteur/lib/arene.mjs";
import { RARETES_COMPETITIVES } from "../../moteur/lib/puissance.mjs";
import { rosterCards } from "../src/search.mjs";

test("Le classement mondial Arène ne retient que MR, LR-X et LR, même hors collection", () => {
  const G={CHAR_BY_ID:{
    1:{r:"M",appearanceRarity:"MR"},
    2:{r:"M",appearanceRarity:"LR-X"},
    3:{r:"M"},
    4:{r:"M",awakenX:true},
    5:{r:"L"},
    6:{r:"L",awakenX:true},
    7:{r:"E"},
    8:{r:"E",awakenX:true},
    9:{r:"S"},
    10:{r:"M",prototype:true},
    11:{r:"M",appearanceRarity:"UR-X"},
  }};
  assert.deepEqual(catalogueArene(G),[1,2,3,4]);
});


test("Les collections personnelle et globale ne proposent que MR, LR-X et LR", () => {
  const G={CHAR_BY_ID:{
    1:{n:"MR",r:"M",appearanceRarity:"MR"},
    2:{n:"LR-X",r:"M",appearanceRarity:"LR-X",awakenX:true},
    3:{n:"LR",r:"M"},
    4:{n:"LR-X éveillée",r:"M",awakenX:true},
    5:{n:"UR",r:"L"},
    6:{n:"UR-X",r:"L",awakenX:true},
    7:{n:"SSR",r:"E"},
    8:{n:"SSR-X",r:"E",awakenX:true},
    9:{n:"Prototype",r:"M",prototype:true},
    10:{n:"Rareté UR-X explicite",r:"M",appearanceRarity:"UR-X"}
  },
  baseCardId:id=>id,gearSlots:()=>1,cardPower:()=>100,
  cardRarityForOwner:c=>({name:c.appearanceRarity||({M:c.awakenX?"LR-X":"LR",L:c.awakenX?"UR-X":"UR",E:c.awakenX?"SSR-X":"SSR"})[c.r]}),
  cardIsAwakened:()=>false
  };
  const save={owned:Object.fromEntries(Object.keys(G.CHAR_BY_ID).map(id=>[id,1])),lv:{},stars:{},eveil:{aw:0,cartes:[]},gear:{}};
  assert.deepEqual([...RARETES_COMPETITIVES],["MR","LR-X","LR"]);
  assert.deepEqual(rosterCards(G,save,"owned").map(c=>c.id),[1,2,3,4]);
  assert.deepEqual(rosterCards(G,save,"global").map(c=>c.id),[1,2,3,4]);
  assert.deepEqual(cartesArenePossedees(G,save),[1,2,3,4]);
});


test("L'Arène globale utilise le palier de référence et zéro éveil de compte", () => {
  const calls = [];
  const cards = {
    1: { n: "MR", r: "M", appearanceRarity: "MR" },
    2: { n: "LR-X", r: "M", appearanceRarity: "LR-X", awakenX: true },
    3: { n: "LR A", r: "M" },
    4: { n: "LR B", r: "M" },
  };
  const G = {
    CHAR_BY_ID: cards,
    POWER_LIMIT: { on: true },
    ALL_WORLDS: [{ fights: [{ id: "test-fight" }] }],
    findFight: () => ({ id: "test-fight" }),
    baseCardId: id => id,
    cardPower: () => 10,
    teamPowerSum: () => 30,
    powerCap: save => {
      calls.push(save.rb?.n);
      return save.rb?.n === 9 ? 64 : 20;
    },
    gearSlots: () => 1,
    setupBattle: (_fight, specs) => ({
      st: { units: specs.map(spec => ({
        ...spec, atk: 100, maxHp: 1000, def: 100, spd: 10,
        side: "ally", key: String(spec.id),
      })) },
    }),
  };
  const B = {
    allies: state => state.units,
    preview: () => ({ dmg: 10 }),
    kitRole: () => ({}),
  };
  const save = {
    owned: { 1: 1, 2: 1, 3: 1, 4: 1 },
    rb: { n: 1 },
    lv: { 1: { l: 42 }, 2: { l: 80 }, 3: { l: 70 }, 4: { l: 90 } },
    stars: { 1: 5, 2: 4, 3: 3, 4: 2 },
    lk: { 1: ["link-a"] },
    eveil: { aw: 5, cartes: [1, 3, 4] },
  };
  const report = analyserArene({ G, B }, save, [], { rosterMode: "global" });
  assert.equal(report.rosterMode, "global");
  assert.ok(report.ranking.length > 0, "le plafond de référence 64 doit permettre les trios");
  assert.ok(calls.length > 0 && calls.every(n => n === 9), "le global doit ignorer le palier personnel");

  const checked = scoreAreneTrios({ G, B }, save, [[1, 2, 3]], [], { rosterMode: "global" });
  assert.equal(checked.length, 1, "le classement global doit utiliser le même plafond de référence");
  assert.ok(calls.every(n => n === 9));

  const globalSpecs = [];
  const recordingG = {
    ...G,
    setupBattle: (_fight, specs) => {
      globalSpecs.push(specs.map(spec => ({ ...spec })));
      return G.setupBattle(_fight, specs);
    },
  };
  analyserArene({ G: recordingG, B }, save, [], { rosterMode: "global" });
  const all = globalSpecs.flat();
  assert.ok(all.some(spec => spec.id === 2 && spec.awakened === true), "LR-X reste éveillée");
  assert.ok(all.filter(spec => spec.id !== 2).every(spec => !spec.awakened), "les cartes LR simples ne récupèrent pas l'éveil personnel");
  assert.ok(all.every(spec => !spec.aw || spec.aw === 0), "l'éveil du compte personnel ne doit pas contaminer le global");
});
