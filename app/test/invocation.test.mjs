import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { collectionSignature, planInvocation, plan } from "../../moteur/lib/plan.mjs";
import { isOwnedCard, nativeCampaignTeams, globalCardRanks, nextDuplicatePlan, invocationGains, invocationUtility, legalInvocationTrios, bannerValue, collectiveUnlocks, retainCandidates, invocationStage, invocationCatalogue, memoryShortlist, catalogueProgress, catalogueChanges, strategicRoadmap, sampleInvocationTrios } from "../../moteur/lib/invocation.mjs";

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
    searchRevision: 4,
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
      verdict: "Prioritaire",
      meilleure: { id: 5, carte: "Carte manquante", rarete: "LR", gain: 8.9, chanceX10: 2 },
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
  assert.doesNotMatch(panel, /Priorité XP|Centre stratégique|Objectif stratégique|Conseils complémentaires|id="resDet"|id="tabsCons"/);
  assert.match(panel, /Valeur \/ ×10/);
  assert.match(panel, /Rentabilité/);
  assert.match(panel, /Comparer les bannières ouvertes/);
  assert.doesNotMatch(panel, /o_cequipes|Équipes PVE\/PVP|Meilleur trio avec elle|equipePve|equipePvp/);
});

test("Le plan XP ignore les rapports Campagne, Tour et Raid d'une ancienne collection", () => {
  const S = {
    owned: { 1: 1, 2: 1, 3: 1 },
    lv: {},
    stars: {},
    lk: {},
    rb: { n: 2 },
    eveil: { aw: 0, cartes: [] },
    gear: {},
    lrx: {},
    cardAwakenings: {},
    puissance: {},
    pve: { stars: {} },
  };
  const signature = collectionSignature(S);
  const campagne = {
    collection: signature,
    niveaux: "99",
    etages: {
      seuil: 60,
      trios: [[1, 2, 3]],
      resume: [{ difficulte: "normal" }],
      colonnes: ["combat", "difficulte", "meilleurTrio", "meilleur3e", "trioDuPlan", "plan3e", "specialiste", "script3e", "combatDeBase", "autres", "pret", "acquisJeu"],
      combats: [["fight@n", 0, 0, 90, 0, 80, 0, 0, "fight", [[0, 90]], [0, 90], 0]],
    },
  };
  const valide = plan({ G: null, S, campagne, tour: null, raid: null, conseils: null, jeu: null });
  assert.equal(valide.collection, signature);
  assert.equal(valide.modes.some(m => m.cle === "campagne"), true);
  assert.equal(valide.cartes.length > 0, true);
  const niveauActuel = plan({ G: null, S, campagne: { ...campagne, niveaux: "actuel" }, tour: null, raid: null, conseils: null, jeu: null });
  assert.deepEqual(niveauActuel.modes, []);
  assert.deepEqual(niveauActuel.cartes, []);

  const obsolete = plan({
    G: null,
    S,
    campagne: { ...campagne, collection: "ancienne-collection" },
    tour: { collection: "ancienne-collection", niveaux: "99", classement: [{ ids: [1, 2, 3], etageMoyen: 10 }] },
    raid: { collection: "ancienne-collection", niveaux: "99", classement: [{ ids: [1, 2, 3], note: 99 }] },
    conseils: null,
    jeu: null,
  });
  assert.deepEqual(obsolete.modes, []);
  assert.deepEqual(obsolete.cartes, []);
});

test("Le plan XP accepte Tour et Raid uniquement avec une empreinte de collection identique", () => {
  const S = {
    owned: { 1: 1, 2: 1, 3: 1 }, lv: {}, stars: {}, lk: {}, rb: { n: 2 },
    eveil: { aw: 0, cartes: [] }, gear: {}, lrx: {}, cardAwakenings: {}, puissance: {}, pve: { stars: {} },
  };
  const signature = collectionSignature(S);
  const tour = { collection: signature, niveaux: "99", classement: [{ ids: [1, 2, 3], etageMoyen: 120 }] };
  const raid = { collection: signature, niveaux: "99", classement: [{ ids: [1, 2, 3], note: 95 }] };
  const current = plan({ G: null, S, campagne: null, tour, raid, conseils: null, jeu: null });
  assert.equal(current.modes.some(m => m.cle === "tour"), true);
  assert.equal(current.modes.some(m => m.cle === "raid"), true);
  const stale = plan({
    G: null, S, campagne: null,
    tour: { ...tour, collection: "stale" },
    raid: { ...raid, collection: "stale" },
    conseils: null, jeu: null,
  });
  assert.deepEqual(stale.modes, []);
});

test("La priorité d'invocation conserve plusieurs cartes par bannière et leurs valeurs PVE/PVP", () => {
  const S=save(),now=1000;
  const invocation={
    collection:collectionSignature(S),searchRevision:4,palier:2,version:"engine-test",date:new Date(now).toISOString(),bruit:3,
    reference:{source:"kitsuv2-auto"},
    bannieres:[{
      serie:"Bannière test",fin:now+10000,parX10:1,garantie:8,verdict:"Prioritaire",
      meilleure:{id:5,carte:"Cible PVE",rarete:"LR",gain:9,gainPve:12,pveRank:1,pveLabel:'Top 1 PVE global',pvpRank:1,pvpLabel:'Top 1 PVP global'},
      cartes:[
        {id:5,carte:"Cible PVE",rarete:"LR",gain:9,gainPve:12,pvpRank:1,pvpLabel:'Top 1 PVP global'},
        {id:6,carte:"Cible PVP",rarete:"MR",gain:7,gainPve:3,pveRank:2,pveLabel:'Top 2 PVE global',pvpRank:2,pvpLabel:'Top 2 PVP global'},
        {id:7,carte:"Doublon LR",rarete:"LR",gain:6,gainPve:6,possedee:true,duplicate:true,currentStars:6,nextStars:7,copiesToSeven:1,evolution:"7★ : éveil LR-X possible",eveilPossible:true,gainDoublon:4,gainEveil:6},
        {id:8,carte:"LR à préparer",rarete:"LR",gain:1,gainPve:1,possedee:true,duplicate:true,currentStars:5,nextStars:6,copiesToSeven:2,evolution:"2 copie(s) pour 7★ puis éveil LR-X possible",eveilPossible:true,gainDoublon:1,gainEveil:8},
      ],
    }],
    ticketLR:{lr:10,moyenne:1,utiles:[]},
  };
  const result=planInvocation({
    S,conseils:{invocation},
    jeu:{invoc:{ki:5000,tickets:0,cap:10,multis:0,ticketsLR:0,ouvertes:[{serie:"Bannière test"}],pity:{"Bannière test":0}}},
    now,
  });
  assert.equal(result.aRefaire,false);
  assert.equal("equipe" in result.reference,false);
  assert.equal(result.bannieres[0].cartes.length,4);
  assert.equal(result.bannieres[0].cartes[1].gainPve,3);
  assert.equal(result.bannieres[0].cartes[1].pveRank,2);
  assert.equal(result.bannieres[0].cartes[1].pveLabel,'Top 2 PVE global');
  assert.equal(result.bannieres[0].cartes[1].pvpRank,2);
  assert.equal(result.bannieres[0].cartes[1].pvpLabel,'Top 2 PVP global');
  assert.equal(result.bannieres[0].cartes[2].duplicate,true);
  assert.equal(result.bannieres[0].cartes[2].eveilPossible,true);
  assert.equal(result.bannieres[0].cartes[2].gainEveil,6);
  assert.equal(result.bannieres[0].cartes[3].copiesToSeven,2);
  assert.equal(result.bannieres[0].cartes[3].gainEveil,8);
  assert.equal(result.choix.carte.pveRank,1);
  assert.equal(result.choix.carte.pvpRank,1);
});

test("Les rangs PVE/PVP reconnaissent une carte LR-X par son identifiant de base", () => {
  const G = { baseCardId: id => ({ 101: 1, 103: 3 })[id] ?? id };
  const ranks = globalCardRanks([{ ids: [101, 2, 103] }, { ids: [1, 4, 5] }], G);
  assert.equal(ranks.get(1), 1);
  assert.equal(ranks.get(3), 1);
  assert.equal(ranks.get(4), 2);
});

test("Le calcul des doublons distingue progression d'étoiles et éveil LR-X", () => {
  assert.deepEqual(nextDuplicatePlan(5, "LR"), {
    currentStars: 5, nextStars: 6, starGain: 1, copiesToSeven: 2, awakeningPathPossible: true, awakeningPossible: false, alreadyAwakened: false,
  });
  assert.equal(nextDuplicatePlan(6, "LR").awakeningPossible, true);
  assert.equal(nextDuplicatePlan(5, "LR").copiesToSeven, 2);
  assert.equal(nextDuplicatePlan(5, "LR").awakeningPathPossible, true);
  assert.equal(nextDuplicatePlan(7, "LR").starGain, 0);
  assert.equal(nextDuplicatePlan(7, "LR").awakeningPossible, true);
  assert.equal(nextDuplicatePlan(7, "LR-X").alreadyAwakened, true);
  assert.equal(nextDuplicatePlan(7, "LR-X").awakeningPossible, false);
});

test("Le moteur d'invocation n'impose plus un catalogue partenaire de 18 cartes et conserve les doublons", () => {
  const source = readFileSync(new URL("../../moteur/conseils.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /filter\(possede\)\.slice\(0,\s*18\)/);
  assert.match(source, /const strategicMine = mine\.filter/);
  assert.match(source, /if \(possede\(id\)\)/);
  assert.match(source, /nextDuplicatePlan/);
  assert.match(source, /globalCardRanks/);
  assert.match(source, /const verdict\s*=/);
});

test("Les gains des quatre modes gardent des unités explicites et les données manquantes", () => {
  const g=invocationGains({v:.5,pvp:.4,tower:100,raid:.3},{v:.6,pvp:.5,tower:120,raid:.4});
  assert.deepEqual(g,{gainPve:10,gainPvp:10,gainTour:20,gainRaid:10});
  assert.equal(invocationUtility(g),10);
  assert.equal(invocationGains({v:.5},{v:.6}).gainRaid,null);
  assert.equal(invocationUtility({gainPve:10,gainPvp:null}),null);
});
test("Le parcours des trios exclut les formes de la même carte", () => {
  const identify=id=>id===101?1:id;
  assert.deepEqual([...legalInvocationTrios([1,101,2,3],identify,()=>true)],[[1,2,3],[101,2,3]]);
  assert.deepEqual([...legalInvocationTrios([1,2,3],identify,()=>true,101)],[[101,2,3]]);
});
test("Une distribution d'invocation non vérifiée ne produit pas de rendement garanti", () => {
  const cards=[{id:1,gain:10,chanceX10:20},{id:2,gain:0,chanceX10:30}];
  assert.equal(bannerValue(cards,[1,2]).expected,null);
  assert.equal(bannerValue(cards,[1,2],true).expected,2);
  assert.equal(bannerValue(cards,[1,3],true).complete,false);
});
test("Un collectif requiert une activation native et identifie les cartes manquantes", () => {
  const l={name:"Lien",ids:[1,4],stat:"atk",pct:15};
  const G={CHAR_BY_ID:{1:{},2:{},3:{},4:{}},LINKS:[l],baseCardId:id=>id,linkKey:x=>x.name,activeLinks:t=>t.includes(1)&&t.includes(4)?[l]:[]};
  const rows=collectiveUnlocks(G,{owned:{1:1,2:1,3:1,4:0}},[[1,2,3]],()=>true);
  assert.equal(rows.length,2);
  assert.ok(rows.every(x=>x.missing.join()==="4"&&x.added===4&&x.bonus===15));
});
test("Un patch et des probabilités inconnues empêchent une recommandation de dépense",()=>{
  const S=save(),invocation={collection:collectionSignature(S),palier:2,version:"old",reference:{source:"kitsuv2-auto"},bannieres:[{serie:"B",garantie:10,parX10:2,verdict:"Prioritaire",probabilitesVerifiees:false,meilleure:{gain:10}}]};
  const jeu={invoc:{ki:10000,ouvertes:[{serie:"B"}]}};
  assert.equal(planInvocation({S,conseils:{invocation},jeu,engineVersion:"new"}).aRefaire,true);
  assert.equal(planInvocation({S,conseils:{invocation},jeu,engineVersion:"old"}).gemmes.verdict,"garder");
});

test("La présélection reste bornée et ignore les scores invalides",()=>{
  const a={t:[{id:1}],v:.8},b={t:[{id:2}],v:.6},c={t:[{id:3}],v:.9};
  assert.deepEqual(retainCandidates([a,b],[c,{...a,v:.7},{t:[],v:NaN}],2),[c,a]);
});
test("La validation finale utilise des graines distinctes de la sélection",()=>{
  const seeds=stage=>{const x=invocationStage(stage);return Array.from({length:x.count},(_,i)=>x.seed+i*7919)};
  const training=['screen','refine','tune','select'].flatMap(seeds);
  assert.ok(seeds('holdout').every(s=>!training.includes(s)));
  assert.equal(invocationStage('holdout').count,8);
});
test("Le catalogue ne classe pas les cartes non testées ni les projections LR-X",()=>{
  const cards=[{id:1,n:'A',r:'LR'},{id:2,n:'B',r:'MR'},{id:101,n:'A-X',r:'LR-X'},{id:3,n:'C',r:'LR'}];
  const values=new Map([[1,{gainPve:12,gainPvp:4,gainEveil:8,duplicate:true}],[2,{gainPve:5,gainPvp:7}]]);
  const result=invocationCatalogue(cards,values,c=>c.r,id=>id===1||id===101,id=>id===101?1:id);
  assert.equal(result.total,4);assert.equal(result.mesurees,2);
  assert.equal(result.cartes.find(c=>c.id===2).rangs.gainPve,1);
  assert.equal(result.cartes.find(c=>c.id===3).gainPve,null);
  assert.equal(result.cartes.find(c=>c.id===101).projection.gainPve,8);
  assert.deepEqual(result.cartes.find(c=>c.id===101).rangs,{});
});

test("La mémoire propose des candidats sans inventer leurs scores",()=>{
  const rows=Array.from({length:20},(_,i)=>({t:[{id:i+1}],v:20-i}));
  const proposed=[{...rows[19],prior:99},{...rows[18],prior:98}];
  const chosen=memoryShortlist(rows,proposed,8,2);
  assert.equal(chosen.length,8);
  assert.ok(chosen.some(x=>x.t[0].id===20&&x.v===1));
});
test("Le catalogue complet distingue les tentatives et les mesures manquantes",()=>{
  const cards=[{id:1,r:'MR'},{id:2,r:'LR-X'},{id:3,r:'UR'}];
  assert.deepEqual(catalogueProgress(cards,new Map([[1,{}]]),c=>c.r),{total:2,attempted:1,pending:[2]});
  const result=invocationCatalogue(cards.map(c=>({...c,n:String(c.id)})),new Map([[2,{projectionOnly:true,projection:{gainPve:8}}]]),c=>c.r,()=>false,id=>id);
  assert.equal(result.projections,1);assert.equal(result.cartes.find(c=>c.id===2).gainPve,null);
  assert.equal(result.cartes.find(c=>c.id===2).rangsEveil.gainPve,1);
});
test("Le rapport de patch ne compare pas des collections différentes",()=>{
  const old={profile:'A',version:'1',catalogue:{cartes:[{id:1,gainPve:2}]}};
  const next={profile:'A',version:'2',catalogue:{cartes:[{id:1,gainPve:9},{id:2}]}};
  assert.equal(catalogueChanges(old,{...next,profile:'B'}),null);
  assert.equal(catalogueChanges(old,next).changes[0].delta,7);
  assert.equal(catalogueChanges(old,next).added.length,1);
});
test("La roadmap conserve les ressources inconnues et ne recommande aucune dépense non vérifiée",()=>{
  const inv={catalogue:{total:1,mesurees:1,cartes:[{id:1,carte:'A',mesuree:true,possedee:false,gainPve:9}]},coverage:{attempted:1,total:1}};
  const r=strategicRoadmap(inv,[],{ki:2000});
  assert.equal(r.gemmes,'garder');assert.equal(r.resources.tickets,null);assert.equal(r.actions[0].id,1);assert.equal(r.actions[0].cost,null);
});

test("L'échantillonnage borné utilise les équipes natives comme graines sans imposer de trio",()=>{
  const ids=[1,2,3,4,5,6,7,8],seedTeams=[[1,2,3],[2,4,5]];
  const legal=team=>team.length===3&&team.every(id=>ids.includes(id));
  const base=[...sampleInvocationTrios(ids,id=>id,legal,null,8,seedTeams)];
  assert.ok(base.some(team=>team.join(',')==='1,2,3'));
  const target=[...sampleInvocationTrios(ids,id=>id,legal,7,8,seedTeams)];
  assert.ok(target.some(team=>team.join(',')==='7,1,2'));
  assert.ok(target.some(team=>team.join(',')==='7,2,4'));
  assert.ok(target.every(team=>team[0]===7));
  assert.equal(new Set(target.map(team=>team.slice().sort((a,b)=>a-b).join(','))).size,target.length);
});
test("La mesure des bannières est bornée par défaut mais l'exhaustif reste disponible",()=>{
  const server=readFileSync(new URL("../../moteur/serveur.mjs",import.meta.url),"utf8");
  const source=readFileSync(new URL("../../moteur/conseils.mjs",import.meta.url),"utf8");
  assert.match(server,/o\.search==='exhaustive'\?'exhaustive':'quick'/);
  assert.match(source,/arg\('invocation-search','quick'\)/);
  assert.match(source,/sampleInvocationTrios\(previewRoster,baseCard,okT,null,budgetQuick\.base,seedTeams\)/);
  assert.match(source,/sampleInvocationTrios\(previewRoster,baseCard,okT,id,budgetQuick\.perCard,seedTeams\)/);
});

test("Une ancienne mesure de bannière est invalidée après la mise à jour du moteur de recherche",()=>{
  const S=save(),now=1000;
  const legacy={collection:collectionSignature(S),palier:2,version:"engine-test",reference:{source:"kitsuv2-auto"},bannieres:[]};
  const old=planInvocation({S,conseils:{invocation:legacy},jeu:{invoc:{}},now});
  assert.equal(old.aRefaire,true);
  const current=planInvocation({S,conseils:{invocation:{...legacy,searchRevision:4}},jeu:{invoc:{}},now});
  assert.equal(current.aRefaire,false);
});
