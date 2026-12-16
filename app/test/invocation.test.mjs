import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { collectionSignature, planInvocation } from "../../moteur/lib/plan.mjs";
import { isOwnedCard, nativeCampaignTeams } from "../../moteur/lib/invocation.mjs";

const save = () => ({
  owned: { 1: 1, 2: 1 },
  lv: {},
  stars: {},
  lk: {},
  rb: { n: 2 },
  eveil: { aw: 1, cartes: [103] },
  gear: {},
  lrx: {},
  cardAwakenings: {},
  puissance: {},
  pve: { stars: {} },
});

test("Une version éveillée X est reconnue comme une carte déjà possédée", () => {
  const S = save();
  const G = { baseCardId: id => ({ 101: 1, 103: 3 })[id] ?? id };
  const EV = { eveillee: id => id === 103 };
  assert.equal(isOwnedCard(G, S, EV, 101), true);
  assert.equal(isOwnedCard(G, S, EV, 103), true);
  assert.equal(isOwnedCard(G, S, EV, 4), false);
});

test("La référence de bannière vient du vrai rapport Campagne KitsuV2 à jour", () => {
  const S = save();
  const G = { baseCardId: id => ({ 101: 1, 103: 3 })[id] ?? id };
  const EV = { eveillee: id => id === 103 };
  const report = {
    collection: collectionSignature(S),
    niveaux: "99",
    etages: {
      trios: [[101, 2, 103], [1, 2, 4], [103, 2, 101]],
      combats: [
        ["fight-a@xn", 2, 0, 90, 0, 0, 0, 0, "fight-a", [[1, 88], [2, 84]], [2, 91], 0],
        ["fight-b@xn", 2, 0, 86, 0, 0, 0, 0, "fight-b", [[2, 89]], [0, 87], 0],
      ],
    },
  };
  assert.deepEqual(nativeCampaignTeams(report, S, G, EV), [[101, 2, 103]]);
  assert.deepEqual(nativeCampaignTeams({ ...report, collection: "stale" }, S, G, EV), []);
  assert.deepEqual(nativeCampaignTeams({ ...report, niveaux: "actuels" }, S, G, EV), []);
  assert.deepEqual(nativeCampaignTeams({ modulesV2: { fingerprint: collectionSignature(S), worlds: [] } }, S, G, EV), []);
});
test("Les conseils de gemmes sont bloqués après un changement de collection", () => {
  const S = save(), now = 1000;
  const invocation = {
    collection: collectionSignature(S),
    palier: 2,
    version: "engine-test",
    date: new Date(now).toISOString(),
    bruit: 3,
    reference: { source: "kitsuv2-auto", equipe: "A / B / C" },
    bannieres: [{
      serie: "Bannière test",
      fin: now + 10000,
      parX10: 1,
      garantie: 5,
      meilleure: { id: 5, carte: "Carte manquante", rarete: "LR", gain: 8.9, chanceX10: 2, equipe: [1, 2, 5] },
    }],
    ticketLR: { lr: 10, moyenne: 1, utiles: [] },
  };
  const jeu = { invoc: { ki: 5000, tickets: 0, cap: 10, multis: 0, ticketsLR: 0, ouvertes: [{ serie: "Bannière test" }], pity: { "Bannière test": 0 } } };
  const current = planInvocation({ S, conseils: { invocation }, jeu, now });
  assert.equal(current.aRefaire, false);
  assert.equal(current.choix.serie, "Bannière test");
  assert.equal(current.gemmes.verdict, "tirer");

  const changed = { ...S, owned: { ...S.owned, 4: 1 } };
  const stale = planInvocation({ S: changed, conseils: { invocation }, jeu, now });
  assert.equal(stale.aRefaire, true);
  assert.equal(stale.choix, null);
  assert.equal(stale.gemmes.verdict, "garder");
});

test("Une référence historique ne peut jamais autoriser une dépense", () => {
  const S = save(), now = 1000;
  const invocation = {
    collection: collectionSignature(S),
    palier: 2,
    reference: { source: "historique" },
    bannieres: [{ serie: "Test", parX10: 10, garantie: 10, meilleure: { gain: 20, carte: "LR" } }],
  };
  const result = planInvocation({
    S,
    conseils: { invocation },
    jeu: { invoc: { ki: 99999, ouvertes: [{ serie: "Test" }], pity: { Test: 0 } } },
    now,
  });
  assert.equal(result.aRefaire, true);
  assert.equal(result.gemmes.verdict, "garder");
});

test("Progresser ne présente plus les classements historiques ni l'équipe idéale théorique", () => {
  const panel = readFileSync(new URL("../../moteur/panneau/index.html", import.meta.url), "utf8");
  assert.doesNotMatch(panel, /id="idlBox"|function idlRender|tabsNiv|tabsCat|id="rescat"|Vers le modèle parfait|Équipe idéale \(toutes les cartes du jeu\)/);
  assert.match(panel, /Gain moyen du pity/);
  assert.match(panel, /Remesurer les bannières/);
});
