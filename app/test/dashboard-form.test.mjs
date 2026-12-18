import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/dashboard.html", import.meta.url), "utf8");
const panel = readFileSync(new URL("../../moteur/panneau/index.html", import.meta.url), "utf8");
const prepare = readFileSync(new URL("../src/prepare.cjs", import.meta.url), "utf8");
const engine = readFileSync(new URL("../../moteur/cauchemar3.mjs", import.meta.url), "utf8");
const server = readFileSync(new URL("../../moteur/serveur.mjs", import.meta.url), "utf8");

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
 assert.ok(source.includes("function exportUnified(data,world,scope='owned')"));
 assert.ok(source.includes("scope==='global'?'GLOBAL':'MA COLLECTION'"));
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
 assert.ok(source.includes('globalResult.after(sharedDetails)'));
 assert.ok(!source.includes('result.before(shared)'));
 assert.ok(source.includes('syCampRender=actualCampaignProgress'));
 assert.ok(source.includes('!Array.isArray(data.globalValidated)'));
 assert.ok(source.includes('target.append(extra,podium,audit)'));
 assert.ok(source.includes('extraBody.replaceChildren(diagnostics(w,data))'));
 assert.ok(!source.includes("const list=el('div','v2worlds')"));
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

test('Le calcul global de Campagne est indépendant des raretés de la collection',()=>{
 assert.ok(source.includes("lancer('cauchemar3',true,{roster:'global'})"));
 assert.ok(source.includes('window.v2Loadout=(action,rosterOverride)=>'));
 assert.ok(source.includes("rosterOverride==='global'||activeCampaignRoster==='global'"));
 assert.ok(source.includes("if(rosterOverride==='global'||activeCampaignRoster==='global')return true"));
 assert.ok(!source.includes('personalRun?.click()'));
 assert.ok(panel.includes("const globalRoster=action==='cauchemar3'&&(extra?.roster==='global'||window.v2Loadout?.('cauchemar3')?.roster==='global')"));
 assert.ok(panel.includes('if (P?.parRarete && !globalRoster)'));
 assert.ok(prepare.includes('window.v2Check(extra?.roster)'));
 assert.ok(engine.includes("ROSTER_MODE === 'global' ? ['MR', 'LR-X', 'LR']"));
 assert.ok(engine.includes("ROSTER_MODE==='global' ? Object.keys(CH||{}).map(Number)"));
});
test('Les résultats de Campagne sont regroupés et les détails secondaires repliés',()=>{
 assert.ok(source.includes('globalResult.after(sharedDetails)'));
 assert.ok(source.includes("extra.append(el('summary','','Diagnostic du monde sélectionné'),extraBody)"));
 assert.ok(source.includes("podium.append(el('summary','','Podium et Top 10 · validation commune'),unifiedGlobal(data))"));
 assert.ok(source.includes("viewHeading.textContent='Composition recommandée · '+w.name"));
 assert.ok(!source.includes('launchingGlobalCampaign'));
});


test('Chaque analyse Campagne a son propre panneau de suivi sous son bouton',()=>{
 assert.ok(source.includes("personalLaunch.after(personalProgress)"));
 assert.ok(source.includes("personalProgress.append(el('h3','kvViewHeading','Suivi du calcul · Ma collection')"));
 assert.ok(source.includes("globalProgressPanel.id='v2campaign-global-progress'"));
 assert.ok(source.includes('globalBox.append(globalProgressPanel)'));
 assert.ok(source.includes("api('/api/campagne/prevision?roster=global')"));
 assert.ok(source.includes("Tous les trios légaux · auto"));
 assert.ok(source.includes("tous les trios légaux passent un test court"));
 assert.ok(source.includes("job?.action==='cauchemar3'&&job.roster==='global'"));
 assert.ok(source.includes("typeof campProgres==='function'?campProgres"));
 assert.ok(server.includes("import { worldCampaignCandidates, countLegalWorldTeams } from './lib/arena-world.mjs'"));
 assert.ok(server.includes("import { probes } from './lib/sweep.mjs'"));
 assert.ok(server.includes('function previsionGlobal()'));
 assert.ok(server.includes('worldCampaignCandidates(G,ids,team=>LIM.ok(team.map(c=>c.id)),{perCard:24,salt:71})'));
 assert.ok(server.includes('countLegalWorldTeams(ids.length,legalPosition)'));
 assert.ok(server.includes("u.searchParams.get('roster')==='global' ? previsionGlobal() : prevision()"));
 assert.ok(server.includes("roster: action === 'cauchemar3' ? (o.v2?.roster === 'global' ? 'global' : 'owned') : null"));
 assert.ok(server.includes('roster: job.roster || null'));
 assert.ok(panel.includes("(E?.job?.roster || 'owned') !== 'global'"));
});

test('Le bouton de mise à jour ouvre le téléchargement de secours dans le navigateur',()=>{
 const ui=readFileSync(new URL('../ui/app.js',import.meta.url),'utf8');
 assert.ok(source.includes("type:'download-release'"));
 assert.ok(ui.includes('msg?.type === "download-release"'));
 assert.ok(ui.includes('api.downloadRelease(msg.version)'));
 assert.ok(ui.includes('api.releases()'));
});

test('Le calcul global est mis en file si un autre calcul occupe le moteur',()=>{
 assert.ok(source.includes("activeCampaignRoster='global';"));
 assert.ok(source.includes("lancer('cauchemar3',true,{roster:'global'},true)"));
 assert.ok(source.includes("Calcul global ajouté à la file"));
});
test('Le bouton Ajouter transmet le vrai paramètre enqueue',()=>{
 assert.ok(source.includes("lancer(queueSelect.value,true,{},true)"));
 assert.ok(!source.includes("lancer(queueSelect.value,true,true)"));
});

test('La Campagne Global transmet un niveau accepté sans toucher aux niveaux 99/100 de référence',()=>{
 const organiser=readFileSync(new URL('../../moteur/serveur.mjs',import.meta.url),'utf8');
 const campaign=readFileSync(new URL('../../moteur/cauchemar3.mjs',import.meta.url),'utf8');
 const launch=organiser.split('\n').find(line=>line.includes("cmd: ['cauchemar3.mjs']"));
 assert.ok(launch);
 assert.match(launch,/roster==='global'\?'99':o\.v2\?\.roster==='owned'\?'actuel'/);
 assert.match(campaign,/\['99', 'actuel'\]\.includes\(NIV\)/);
 assert.match(campaign,/ROSTER_MODE === 'global' \? \(AW\(id\) \? 100 : 99\)/);
});

test('Suivi Global : profil rapide, temps écoulé, et durée réelle après la fin',()=>{
 const raw=source.slice(source.indexOf(' function globalRunNumbers('),source.indexOf(' function renderGlobalCampaignProgress()'));
 const run=new Function(raw+'\nreturn globalRunNumbers;')();
 const config={mode:'quick',diffs:6,trials:64,specialists:0};
 const start=Date.parse('2026-12-18T12:00:00Z'),end=start+120000;
 const last={date:new Date(start+1000).toISOString(),duration:117,scanTested:768,scanElapsedMs:14000,mode:'quick',difficultyCount:6,trials:64,specialistsMinutes:0,engineVersion:'patch'};
 const preview={engineVersion:'patch',candidates:9491,candidatesByMode:{quick:768,wide:14000000},last};
 assert.equal(run(preview,null,config,start).planned,768);
 assert.equal(run(preview,null,config,start).duration,117);
 assert.equal(run(preview,null,{...config,mode:'wide'},start).duration,null);
 assert.equal(run(preview,null,{...config,trials:128},start).duration,null);
 assert.equal(run({...preview,engineVersion:'autre'},null,config,start).duration,null);
 const job={action:'cauchemar3',roster:'global',debut:start,fin:null,lignes:['[   2 s] Balayage auto 512/768 · prêt']};
 assert.equal(run(preview,job,config,start+20000).scanPlanned,768);
 assert.equal(run(preview,job,config,start+20000).elapsed,20);
 const done=run(preview,{...job,fin:end,code:0},config,end+50000);
 assert.equal(done.ended,true);
 assert.equal(done.elapsed,120);
 assert.equal(done.observed,768);
 assert.equal(done.sweep,14);
 assert.equal(done.duration,null);
 assert.equal(run(preview,{...job,fin:end,code:1},config,end).observed,null);
 const server=readFileSync(new URL('../../moteur/serveur.mjs',import.meta.url),'utf8');
 assert.match(server,/quick:Math.min\(candidates.length,raceLimit\('quick'\)\)/);
 assert.match(server,/mode:raw.modulesV2\?\.manifest\?\.mode/);
});

test('Le rapport Global reste lisible après une nouvelle synchronisation personnelle',()=>{
 const raw=source.slice(source.indexOf('function campaignReportMatches('),source.indexOf('function renderCampaignResult('));
 const matches=new Function(raw+'\nreturn campaignReportMatches;')();
 const data={manifest:{rosterMode:'global'},fingerprint:'ancienne',globalValidated:[],worlds:[{}]};
 assert.equal(matches({modulesV2:data},'global','nouvelle'),true);
 assert.equal(matches({modulesV2:data},'global',null),true);
 assert.equal(matches({modulesV2:data},'owned','ancienne'),false);
 const own={modulesV2:{...data,manifest:{rosterMode:'owned'}}};
 assert.equal(matches(own,'global','ancienne'),false);
 assert.equal(matches(own,'owned','nouvelle'),false);
 assert.equal(matches(own,'owned','ancienne'),true);
});
