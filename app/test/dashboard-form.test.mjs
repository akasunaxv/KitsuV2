import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/dashboard.html", import.meta.url), "utf8");
const panel = readFileSync(new URL("../../moteur/panneau/index.html", import.meta.url), "utf8");

test("Le script du panneau unifié reste syntaxiquement valide", () => {
  const script = source.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(() => new Function(script));
});
test("Tour, raids et arène utilisent leurs formulaires existants", () => {
  for (const action of ["tour", "raid", "arene"])
    assert.ok(panel.includes('data-act="' + action + '"'));
  assert.doesNotMatch(source, /Optimiser le trio et ses modules|Modules du calcul historique/);
  assert.doesNotMatch(source,/kv2-method-|legacy.hidden=optimized/);
  assert.ok(!source.includes("original.click();return;"));
  assert.ok(source.includes("shadow.querySelector('#run')?.click()"));
  assert.ok(source.includes("if(unified.has(d.page))run.style.display='none'"));
});

test("Les optimisations avancées passent par la file native et disposent d’un arrêt",()=>{
 assert.ok(source.includes("action:'optimisationV2'"));
 assert.ok(source.includes("api('/api/arreter'"));
 assert.ok(source.includes("journal local actif"));
});
test("La carte des mondes utilise exclusivement les résultats auto validés",()=>{
 assert.ok(source.includes("function campaignMap(data,onChoose)"));
 assert.ok(source.includes("w.details.filter(r=>r.k===selected)"));
});

test('Les recommandations, graphiques et exports utilisent les validations équipées',()=>{
 assert.ok(source.includes('data.globalValidated'));
 assert.ok(source.includes('function specialistsPanel(data)'));
 assert.ok(source.includes('function specialistKey(cards)'));
 assert.ok(!source.includes('planRows(w,data)'));
 assert.doesNotMatch(source,/function planRows/);
 assert.doesNotMatch(source,/function validatedTeams/);
 assert.ok(source.includes('function exportUnified(data,world)'));
 assert.ok(source.includes('function strategyReport(data)'));
 assert.ok(source.includes('oldExport.onclick='));
});

test('La présélection historique ne relance pas les spécialistes du flux unifié',()=>{
 const legacy=readFileSync(new URL('../../moteur/cauchemar3.mjs',import.meta.url),'utf8');
 const stages=readFileSync(new URL('../../moteur/lib/etages.mjs',import.meta.url),'utf8');
 const prepare=readFileSync(new URL('../src/prepare.cjs',import.meta.url),'utf8');
 assert.ok(legacy.includes('selectionOnly: unifiedCampaign'));
 assert.ok(stages.includes('!o.selectionOnly && i0 < reste.length'));
 assert.ok(prepare.includes('trios: autoTeams'));
 assert.ok(prepare.includes('nativeSelection:true'));
 assert.ok(prepare.includes('Object.assign(out,projectCampaign(out))'));
 assert.ok(prepare.includes('unifiedCampaign ? [] : nettoyerAnciens'));
});

test('La Campagne ne présente plus les archives et les anciens classements',()=>{
 assert.ok(source.includes('historical.remove()'));
 assert.ok(source.includes('oldWorlds.remove()'));
 assert.ok(source.includes('result.before(shared)'));
 assert.ok(source.includes('syCampRender=actualCampaignProgress'));
 assert.ok(source.includes('!Array.isArray(data.globalValidated)'));
 assert.ok(source.includes('target.append(extra,unifiedGlobal(data),audit)'));
 assert.ok(source.includes("Campagne · Ma collection"));
 assert.ok(source.includes("Campagne · Global"));
 assert.ok(source.includes("renderCampaignResult(personalCampaignReport,result,'owned')"));
 assert.ok(source.includes("renderCampaignResult(globalCampaignReport,globalResult,'global')"));
 assert.ok(source.includes("w.box.hidden=false"));
 assert.ok(source.includes("form.append(box)"));
 assert.ok(!source.includes("campaignRoster"));
 assert.doesNotMatch(source,/kvPlanTable|Non simulé|Ton trio, combat par combat/);
 assert.ok(source.includes('Étapes concernées'));
 assert.ok(source.includes('Combats à corriger'));
 assert.ok(source.includes('c.gearNote'));
 assert.ok(source.includes('emplacement(s) libre(s)'));
});
test('Le bouton de mise à jour ouvre le téléchargement de secours dans le navigateur',()=>{
 const ui=readFileSync(new URL('../ui/app.js',import.meta.url),'utf8');
 assert.ok(source.includes("type:'download-release'"));
 assert.ok(ui.includes('msg?.type === "download-release"'));
 assert.ok(ui.includes('api.downloadRelease(msg.version)'));
 assert.ok(ui.includes('api.releases()'));
});
