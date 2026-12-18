import { patchArchive, readPatchAnnouncements } from './lib/patch-announcements.mjs';
import {cardBaseId,ownedBaseIds} from './lib/invocation.mjs';
import {personalCollection,keepCalculation} from './lib/personal-collection.mjs';
import {liveCardPools,selectiveTargets} from './lib/card-shortlist.mjs';
import {keepBannerReports} from './lib/banner-quick.mjs';
import {coachOverview,coachLocalBackup} from './lib/coach-overview.mjs';
import { analyserArene, nativeCounters } from './lib/arene.mjs';
import { goalOf, mergeObservations, observedModel, investmentPreview } from './lib/strategie.mjs';
import { mergeBattleRecords, battleJournalCoverage } from './lib/battle-journal.mjs';
import {createBrainAudit} from './lib/brain-audit.mjs';
import {learnArenaCalibration,arenaHistory} from './lib/arena-learning.mjs';
import { auditPredictions, weaknessReport, nativeFarm, nativeAwakenings, budgetScenarios, calendar, diagnostic, transcendencePreview } from './lib/strategic-audit.mjs';
import { validateSnapshot } from './lib/sync-save.mjs';
import { createScriptPresence } from './lib/script-presence.mjs';
// KitsuV2, panneau local et serveur du conseil en combat.
// - http://127.0.0.1:47123/        panneau (etat, analyses, entrainement, resultats, sauvegarde, journal)
// - POST /conseil                  conseil en combat demande par le script (anticipation sur tous les coeurs)
// - GET  /ping, GET /poids         etat et reglages de l'IA entrainee ici, pour le script
// Ecoute seulement sur cette machine. Les actions du panneau exigent le jeton de la page (aucun autre site ne peut les lancer).
import http from 'node:http';
import os from 'node:os';
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync, renameSync } from 'node:fs';
import { spawn, exec } from 'node:child_process';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadEngine } from './lib/charger.mjs';
import { worldCampaignCandidates, countLegalWorldTeams } from './lib/arena-world.mjs';
import { fiche } from './lib/fiche.mjs';
import { makePool, baisserPriorite } from './lib/pool.mjs';
import { dir as D, DATA, CODE } from './lib/chemins.mjs';
import { listerPoids, restaurerPoids, reglagesAnalyse } from './lib/historique.mjs';
import { W_DEFAUT } from './lib/sim.mjs';
import { h53, makeSigCarte } from './lib/journal.mjs';
import { cleCarteTour } from './lib/tour.mjs';
import { planTour, planNaif, finir as finirRaid, sieges as siegesRaid, configRaid, GROUPES as GROUPES_RAID, tirages as tiragesRaid } from './lib/raid.mjs';
import { plan as planXp, collectionSignature } from './lib/plan.mjs';
import * as MODELE from './lib/modele.mjs';
import * as PARTAGE from './lib/partage.mjs';
import { VERSION_SERVEUR } from './lib/partage-format.mjs';
import { construireWC, cleIA } from './lib/ia-commune.mjs';
import { limitePuissance, eveilDe, PALIERS, RARETES_V2, classeRarete, raretesChoisies, fichierDuPalier } from './lib/puissance.mjs';
import { guidePalier } from './lib/guide.mjs';
import { cartesAGarder, estOffice, peutLRX } from './lib/garder.mjs';
import { albums as albumsDe } from './lib/albums.mjs';
import { probes } from './lib/sweep.mjs';
import { raceLimit } from './lib/race.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = +(process.env.KITSU_PORT || 47123), TOKEN = randomBytes(16).toString('hex');
let FICHE = { v: null };
// Moteur du jeu charge au premier appel du panneau seulement (5.18) : le script (ping, conseil, equipes) n'a besoin que de la version
// et du manifeste, les calculs ont leur propre copie dans les fils. Serveur seul : ~45 Mo au lieu de ~145 Mo (mesure du 17/11).
let VER = readFileSync(D('engine', 'current.txt'), 'utf8').trim(), MAN = JSON.parse(readFileSync(D('engine', VER, 'manifest.json'), 'utf8')), ENG = null;
const moteur = async () => ENG ||= await loadEngine(VER);
const NCPU = os.availableParallelism?.() || os.cpus().length;
// Fils du conseil en combat crees a la demande et fermes apres 3 min sans conseil (5.18) : au repos, le serveur ne garde plus
// 11 copies du moteur du jeu en memoire (~300 Mo). Quand ils servent : meme nombre de fils et memes paquets, donc memes conseils.
const NPOOL = Math.max(1, NCPU - 1), POOL_REPOS = 3 * 60 * 1000;
baisserPriorite(os.constants.priority.PRIORITY_BELOW_NORMAL); // avant : fixee par la creation des fils au demarrage
let poolP = null, poolUtil = 0, poolActifs = 0;
const getPool = () => { poolUtil = Date.now(); return poolP ||= makePool(NPOOL, undefined, os.constants.priority.PRIORITY_BELOW_NORMAL).catch(e => { poolP = null; throw e; }); };
const avecPool = async f => { const p = await getPool(); poolActifs++; try { return await f(p); } finally { poolActifs--; poolUtil = Date.now(); } };
const fermerPool = async () => { const p = poolP; poolP = null; if (p) try { await (await p).close(); } catch {} };
setInterval(() => { if (poolP && !poolActifs && Date.now() - poolUtil > POOL_REPOS) fermerPool(); }, 30000).unref();
const T0 = Date.now(); let nConseil = 0, lastConseil = null;
const readJ = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
// Lecture gardee en memoire tant que le fichier ne change pas (5.18) : le panneau demande l'etat toutes les 1,5 s et relisait/reparsait
// chaque fois sauvegarde, poids, patchs, dernier resultat... Seulement pour etat(), qui ne modifie pas ces objets (copie JSON a l'envoi).
const jCache = new Map();
// At most one bounded source graph per collection scope, invalidated by native engine or save/journal revision.
const brainCache=new Map();
const brainAudit=createBrainAudit({engineRoot:D('engine')});
let brainDiagnosticBusy=false;
let ALB = { S: null, v: null, j: null };
const readJc = f => { let st; try { st = statSync(f); } catch { jCache.delete(f); return null; } const c = jCache.get(f), k = st.mtimeMs + ':' + st.size; if (c && c.k === k) return c.v; const v = readJ(f); jCache.set(f, { k, v }); return v; };
// A separate local projection, never used to restore or overwrite the game save.
let inventoryMirror={snapshot:null,engine:null,report:null};
function inventoryExport(){
 const save=readJc(D('data','sauvegarde.json'));
 if(!save||!ENG?.G)return null;
 if(inventoryMirror.snapshot===save&&inventoryMirror.engine===VER)return inventoryMirror.report;
 const report=personalCollection(ENG.G,save);
 if(!report)return null;
 const target=D('data','collection-personnelle.json'),json=JSON.stringify(report,null,2);
 if(!existsSync(target)||readFileSync(target,'utf8')!==json){writeFileSync(target+'.tmp',json,{mode:0o600});renameSync(target+'.tmp',target)}
 inventoryMirror={snapshot:save,engine:VER,report};return report;
}
// Arena archives can include many thousands of observations and detailed simulations.
// Cache only their metadata, not one full decoded report per historical patch.
const arenaArchiveMeta=new Map();
function arenaHistoryIndex(dir){
 const names=existsSync(dir)?readdirSync(dir).filter(f=>/^[a-f0-9]{64}\.json$/.test(f)):[];
 const alive=new Set(names.map(f=>path.join(dir,f)));
 for(const f of arenaArchiveMeta.keys())if(!alive.has(f))arenaArchiveMeta.delete(f);
 return names.map(name=>{
  const file=path.join(dir,name);let st;try{st=statSync(file)}catch{return null}
  const signature=st.mtimeMs+':'+st.size,old=arenaArchiveMeta.get(file);
  if(old?.signature===signature)return old.value;
  const x=readJ(file);
  const value=x?.worldArena&&x.analysisKey+'.json'===name?{key:x.analysisKey,version:x.version,date:x.date,trials:x.opt?.trials,cards:x.worldArena.cardCount,leader:x.podium?.[0]?.t?.map(c=>c.name),count:x.podium?.length||0}:null;
  arenaArchiveMeta.set(file,{signature,value});return value;
 }).filter(Boolean).sort((a,b)=>b.date-a.date);
}
const scriptsVus = createScriptPresence(), relaisVus = createScriptPresence();
let jeu = null;
// ---------- plan d'XP et de banniere (5.21) : tous les modes, a partir des resultats deja calcules, sans simulation ----------
// Le script prive (extension) peut ajouter sa part : Tour exacte, Arene, cartes a guetter (EXT.planPrive). Sans lui : public seul.
// 5.70 : plan d'invocation pour le script (banniere conseillee, ordre de paiement, LR utiles du ticket LR et de la boutique).
const invocationScript = v => !v?.mesure ? { mesure: false } : { mesure: true, strategicGoal:v.strategicGoal??'balanced', objectiveGain:v.objectiveGain??null, aRefaire: !!v.aRefaire, choix: v.choix ? { serie: v.choix.serie, index: v.choix.index, souvenir: v.choix.souvenir, carte: v.choix.carte && { nom: v.choix.carte.nom, rarete: v.choix.carte.rarete, gain: v.choix.carte.gain, gainPve:v.choix.carte.gainPve,gainPvp:v.choix.carte.gainPvp,gainTour:v.choix.carte.gainTour,gainRaid:v.choix.carte.gainRaid,gainEveilTour:v.choix.carte.gainEveilTour,gainEveilRaid:v.choix.carte.gainEveilRaid,gainEveilPvp:v.choix.carte.gainEveilPvp, pveRank:v.choix.carte.pveRank, pveLabel:v.choix.carte.pveLabel, pvpRank:v.choix.carte.pvpRank, pvpLabel:v.choix.carte.pvpLabel, possedee:v.choix.carte.possedee, duplicate:v.choix.carte.duplicate, evolution:v.choix.carte.evolution, copiesToSeven:v.choix.carte.copiesToSeven, eveilPossible:v.choix.carte.eveilPossible, gainDoublon:v.choix.carte.gainDoublon, gainEveil:v.choix.carte.gainEveil }, utile: v.choix.utile } : null, gemmes: v.gemmes?.verdict || 'garder', gemmesTxt: v.gemmes?.txt || '', utilesLR: (v.ticketLR?.utiles || []).map(c => c.id), date: v.date || null, roadmap:v.roadmap??null, coverage:v.coverage??null, palier: v.palier ?? null, bruit: v.bruit ?? 3, bannieres: (v.bannieres || []).map(b => ({ serie: b.serie, souvenir: !!b.souvenir, carte: b.carte, rarete: b.rarete, gain: b.gain, pity: b.pity, garantie:b.garantie, parX10:b.parX10, meilleurGain:b.meilleurGain, verdict:b.verdict,probabilitesVerifiees:b.probabilitesVerifiees, cartes:(b.cartes||[]).map(c=>({id:c.id,carte:c.carte,rarete:c.rarete,gain:c.gain,gainPve:c.gainPve,gainPvp:c.gainPvp,gainTour:c.gainTour,gainRaid:c.gainRaid,gainEveilTour:c.gainEveilTour,gainEveilRaid:c.gainEveilRaid,gainEveilPvp:c.gainEveilPvp,pveRank:c.pveRank,pveLabel:c.pveLabel,pvpRank:c.pvpRank,pvpLabel:c.pvpLabel,possedee:c.possedee,duplicate:c.duplicate,evolution:c.evolution,copiesToSeven:c.copiesToSeven,eveilPossible:c.eveilPossible,gainDoublon:c.gainDoublon,gainEveil:c.gainEveil})) })) };
function arenaLearningState(rows=readJ(D('data','combats-observes.json'))||[]){
  const version=VER;
  if(!version)return {version:null,active:null,generations:[]};
  const file=D('data','arena-calibration.json'),bank=readJ(file)||{},previous=bank[version]||null;
  const model=learnArenaCalibration(rows,version,previous);
  if(previous!==model&&model.generations.length){
    const next=Object.fromEntries(Object.entries({...bank,[version]:model}).slice(-30));
    mkdirSync(D('data'),{recursive:true});writeFileSync(file+'.new',JSON.stringify(next),{mode:0o600});renameSync(file+'.new',file);
  }
  return model;
}
function storeObserved(incoming){
  if(!Array.isArray(incoming)||!incoming.length)return;
  const file=D('data','combats-observes.json'),old=readJ(file)||[],tagged=incoming.map(x=>x&&typeof x==='object'?{...x,ver:VER}:x),next=mergeObservations(old,tagged);
  if(JSON.stringify(old)===JSON.stringify(next))return;
  mkdirSync(D('data'),{recursive:true});writeFileSync(file+'.new',JSON.stringify(next),{mode:0o600});renameSync(file+'.new',file);
  arenaLearningState(next);
}
async function storeBattleRecords(incoming){
  const file=D('data','combats-complets.json'),old=readJ(file)||[];
  if(!Array.isArray(incoming)||!incoming.length)return battleJournalCoverage(old);
  const next=mergeBattleRecords(old,incoming,10000);
  if(JSON.stringify(old)!==JSON.stringify(next)){
    mkdirSync(D('data'),{recursive:true});
    writeFileSync(file+'.new',JSON.stringify(next),{mode:0o600});
    renameSync(file+'.new',file);
  }
  // Persist admissible observations on Coach sync, even when Brain is closed.
  // Retry after a failed memory write without losing the underlying raw journal.
  let brainIngestion=null;
  try{
    const {ingestBattleJournal}=await import('./lib/brain-service.mjs');
    const changedIds=new Set(incoming.slice(-200).map(r=>r?.id));
    brainIngestion=ingestBattleJournal(D('data','brain'),next.filter(r=>changedIds.has(r.id)));
    brainCache.delete('owned');
  }catch(e){say('Brain : ingestion différée, journal conservé ('+e.message+')');}
  return {...battleJournalCoverage(next),brainIngestion};
}
const planCalcule = async (G, catalogueComplet=false, shortlist=false) => {
  const S = readJc(D('data', 'sauvegarde.json')); if (!S?.owned) return { err: 'aucune sauvegarde : ouvre le jeu avec le script, ou importe-la' };
  let prive = null; if (EXT?.planPrive) { try { prive = await EXT.planPrive({ D, readJ: readJc, S }); } catch (e) { say('plan prive : ' + e.message); } }
  const R = f => readJc(D('resultats', f));
  const records=readJ(D('data','combats-observes.json'))||[],engine=VER;
  const full=R('conseils-ia.json'), signature={version:VER,profile:optimizationProfile(S),collection:collectionSignature(S),palier:Number.isInteger(S.rb?.n)?S.rb.n:0};
  const chosen=catalogueComplet?full:keepBannerReports(full,R('conseils-invocation-rapide.json'),signature);
  const p=planXp({ G, S, engineVersion:VER, strategicGoal:goalOf(reglages().strategicGoal), observations:observedModel(records,engine), campagne: R('cauchemar3.json'), tour: R('tour.json'), raid: R('raid.json'), conseils: chosen, jeu, prive });
  if(shortlist){const base=id=>cardBaseId(G,id), owned=ownedBaseIds(G,S);p.selection=selectiveTargets({base,owned:id=>owned.has(base(id)),name:id=>G.CHAR_BY_ID?.[id]?.n||String(id),current:chosen?.invocation,full:full?.invocation,signature,open:liveCardPools(G,S,Date.now())});}
  return p;
};
// Le modele vivant (5.28) : instantane apres chaque calcul et a l'ouverture de la page, ajoute seulement si quelque chose a change.
let MODELE_EN_COURS = null;
async function noterModele() {
  if (MODELE.aJour()) return false; // rien n'a change depuis le dernier instantane : pas de plan a recalculer
  if (MODELE_EN_COURS) return MODELE_EN_COURS;
  return MODELE_EN_COURS = (async () => {
    try {
      const sig = MODELE.signature(), plan = await planCalcule(ENG?.G || null), R = f => readJc(D('resultats', f));
      return MODELE.noter({ ...MODELE.instantane({ plan: plan.err ? null : plan, campagne: R('cauchemar3.json'), tour: R('tour.json'), raid: R('raid.json'), poids: readJc(D('data', 'poids.json')), t: MODELE.dateResultats() }), sig });
    } finally { MODELE_EN_COURS = null; }
  })();
}
// ---------- campagne : ce que coutera le calcul des 3 etoiles (affiche avant le lancement) ----------
// Memes regles que cauchemar3.mjs : cartes SSR/UR/LR possedees, combats de la campagne (sans halloween) par difficulte.
let COMBATS_DIFF = null;
// 5.44 : cartes par rarete (codes du jeu M = LR, L = UR, E = SSR) et ce que chaque rarete pese dans le dernier resultat, pour le
// choix des raretes avant le lancement. Campagne : trios du plan par combat qui en ont une et part des combats qu'ils couvrent.
// Tour : finalistes qui en ont une, et le meilleur.
// 5.64 : 7 classes de la V2 (MR, LR-X, LR, UR-X, UR, SSR-X, SSR) au lieu de LR / UR / SSR.
function parRarete(G, ids) { const n = Object.fromEntries(RARETES_V2.map(r => [r, 0])); for (const id of ids) { const r = classeRarete(G.CHAR_BY_ID[id]); if (r) n[r]++; } return n; }
function poidsRaretes(G, d, tour) {
  const rar = id => classeRarete(G.CHAR_BY_ID[id]), nom = id => G.CHAR_BY_ID[id]?.n || String(id), out = {};
  for (const r of RARETES_V2) {
    if (tour) { const L = d?.trios || []; if (!L.length) continue; const avec = L.filter(x => x.ids.some(id => rar(id) === r));
      out[r] = { finalistes: avec.length, sur: L.length, meilleur: L[0].ids.some(id => rar(id) === r), ex: avec[0] ? { equipe: avec[0].ids.map(nom), etage: avec[0].etageMoyen } : null }; continue; }
    const e = d?.etages; if (!e?.plan?.length) continue;
    const total = e.combats?.length || e.plan.reduce((a, x) => a + x.combats, 0), avec = e.plan.filter(x => (e.trios[x.trio] || []).some(id => rar(id) === r));
    out[r] = { trios: avec.length, sur: e.plan.length, part: total ? +(100 * avec.reduce((a, x) => a + x.combats, 0) / total).toFixed(1) : 0, ex: avec[0] ? e.trios[avec[0].trio].filter(id => rar(id) === r).map(nom) : null };
  }
  return out;
}
function prevision() {
  const G = ENG.G, sv = readJ(D('data', 'sauvegarde.json')), cartes = Object.keys(sv?.owned || {}).filter(id => ['M', 'L', 'E'].includes(G.CHAR_BY_ID[id]?.r)).length;
  if (COMBATS_DIFF?.v !== VER) {
    const camp = G.ALL_WORLDS.filter(w => w.id !== 'halloween').flatMap(w => w.fights.map(f => f.id));
    const n = suf => camp.filter(f => { try { return !!G.findFight(f + suf); } catch { return false; } }).length;
    // 5.43 : carte des mondes et combats du jeu (meme ordre de difficultes que cauchemar3.json), pour que l'onglet Campagne
    // montre les mondes et combats arrives depuis le dernier calcul. Masque : bit k = le combat existe dans la difficulte k.
    const SUF = ['@n', '@hn', '@xn', '', '@h', '@x'], existe = f => { try { return !!G.findFight(f); } catch { return false; } };
    const carte = G.ALL_WORLDS.filter(w => w.id !== 'halloween').map(w => ({ id: w.id, nom: w.name || w.title || w.id, f: w.fights.map((f, i) => [f.id, f.idx ?? i, f.t || f.id, f.boss ? 1 : 0, SUF.reduce((m, s, k) => m | (existe(f.id + s) ? 1 << k : 0), 0)]) }));
    COMBATS_DIFF = { v: VER, c: { normal: n('@n'), difficile: n('@hn'), extreme: n('@xn'), campNormal: n(''), campDifficile: n('@h'), campExtreme: n('@x') }, carte };
  }
  let journal = 0; try { const f = readdirSync(D('cache')).filter(x => /^cauchemar3-.*\.jsonl$/.test(x)).map(x => D('cache', x)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0]; if (f) journal = statSync(f).size; } catch {}
  const d = readJ(D('resultats', 'cauchemar3.json'));
  const ids = Object.keys(sv?.owned || {}).map(Number).filter(id => classeRarete(G.CHAR_BY_ID[id]));
  // 5.51 : combats deja a 3 etoiles dans ta partie (pve.stars), par difficulte : cauchemar3 ne les rejoue pas.
  const SUFK = { normal: '@n', difficile: '@hn', extreme: '@xn', campNormal: '', campDifficile: '@h', campExtreme: '@x' }, valides = {};
  for (const k of Object.keys(SUFK)) valides[k] = 0;
  for (const [f, v] of Object.entries(sv?.pve?.stars || {})) if (v >= 3) { const m = /(@xn|@hn|@n|@x|@h)?$/.exec(f)[0] || '', k = Object.keys(SUFK).find(x => SUFK[x] === m); if (k) valides[k]++; }
  return { valides, cartes, puissance: puissanceTable(G, sv, ids), parRarete: parRarete(G, ids), poidsRaretes: poidsRaretes(G, d, false), raretesDernier: d?.raretes || null, trios: cartes * (cartes - 1) * (cartes - 2) / 6, combats: COMBATS_DIFF.c, carte: COMBATS_DIFF.carte, fils: Math.max(1, NCPU - Math.max(1, reglages().filsReserves)), journalOctets: journal,
    dernier: d ? { date: d.date, vitesse: d.vitesse, duree: d.duree, trios: d.trios, combatsSimules: d.combatsSimules, cartes: d.cartes, entonnoir: d.entonnoir || null, combats: d.combats || null,
      campSous100: d.etages?.specialistes?.campagneSous100 ?? null, minParCombat: d.etages?.specialistes?.minutesParCombat ?? null, dureeParCombat: d.etages?.duree ?? null } : null };
}

let GLOBAL_CAMPAIGN_PREVIEW={version:null,data:null};
function previsionGlobal(){
  const G=ENG.G,sv=readJ(D('data','sauvegarde.json'))||{};
  if(GLOBAL_CAMPAIGN_PREVIEW.version!==VER){
    const CH=G.CHAR_BY_ID||{};
    const ids=Object.keys(CH).map(Number).filter(id=>{
      const c=CH[id];return c&&!c.prototype&&['MR','LR-X','LR'].includes(classeRarete(c));
    }).sort((a,b)=>a-b);
    const LIM=limitePuissance(G,sv,{transcendance:9});
    const bases=ids.map(id=>G.baseCardId(id));
    const powerPosition=LIM.actif?LIM.okPositions(ids):()=>true;
    const legalPosition=(a,b,c)=>bases[a]!==bases[b]&&bases[a]!==bases[c]&&bases[b]!==bases[c]&&powerPosition(a,b,c);
    const search=worldCampaignCandidates(G,ids,team=>LIM.ok(team.map(c=>c.id)),{perCard:24,salt:71});
    const candidates=search.teams;
    const eligible=countLegalWorldTeams(ids.length,legalPosition);
    const worlds=G.ALL_WORLDS.filter(w=>w.id!=='halloween');
    const suffixes=['@n','@hn','@xn','','@h','@x'];
    const lists=suffixes.map(suffix=>worlds.flatMap(w=>w.fights.map(f=>f.id+suffix).filter(id=>{try{return !!G.findFight(id)}catch{return false}})));
    const meta=id=>{let f;try{f=G.findFight(id)}catch{}return {index:f?.idx??0,boss:!!f?.boss}};
    const keys=['normal','difficile','extreme','campNormal','campDifficile','campExtreme'];
    GLOBAL_CAMPAIGN_PREVIEW={version:VER,data:{cards:ids.length,candidates:candidates.length,candidatesByMode:{quick:Math.min(candidates.length,raceLimit('quick')),wide:eligible,deep:Math.min(candidates.length,raceLimit('deep')),night:candidates.length,custom:candidates.length},represented:search.represented,eligible,links:search.links.length,seriesGroups:search.seriesGroups,worlds:worlds.length,combatsByDifficulty:Object.fromEntries(keys.map((k,i)=>[k,lists[i].length])),probesByDifficulty:Object.fromEntries(keys.map((k,i)=>[k,probes([lists[i]],meta).length]))}};
  }
  let journalOctets=0;
  try{for(const f of readdirSync(D('cache')).filter(x=>/^cauchemar3-global-.*\.jsonl$/.test(x)))journalOctets+=statSync(D('cache',f)).size}catch{}
  const raw=readJ(D('resultats','cauchemar3-global.json'));
  const last=raw&&(raw.rosterMode==='global'||raw.modulesV2?.manifest?.rosterMode==='global')?{date:raw.date||null,duration:raw.duree??Math.round((raw.modulesV2?.elapsedMs||0)/1000),cards:raw.cartes??null,trios:raw.trios??null,eligible:raw.eligibleCount??raw.modulesV2?.manifest?.eligible??null,difficultyCount:raw.difficulties?.length||3,mode:raw.modulesV2?.manifest?.mode??raw.modulesV2?.mode??null,engineVersion:raw.version??null,trials:raw.modulesV2?.n||64,specialistsMinutes:raw.modulesV2?.manifest?.specialistsMinutes??60,tests:raw.modulesV2?.tests||0,reused:raw.modulesV2?.reused||0,elapsedMs:raw.modulesV2?.elapsedMs||0,peakKiB:raw.modulesV2?.peakKiB||0,probeFights:raw.modulesV2?.scan?.fights?.length||0,scanTested:raw.modulesV2?.scan?.tested||0,scanElapsedMs:raw.modulesV2?.scan?.elapsedMs||0,scanTests:raw.modulesV2?.scan?.tests||0,scanReused:raw.modulesV2?.scan?.reused||0,exhaustive:!!raw.modulesV2?.scan?.exhaustive}:null;
  const scan=last?.scanTested?last:null;
  const speed=scan?.scanElapsedMs>0?((scan.scanTests||0)+(scan.scanReused||0))/(scan.scanElapsedMs/1000):0;
  return {...GLOBAL_CAMPAIGN_PREVIEW.data,engineVersion:VER,journalOctets,last,speed};
}

// Tour : meme principe (cartes SSR/UR/LR possedees, tous leurs trios), journal cache/tour-*.jsonl.
// 5.42.1 : montees de 1re manche deja dans le journal, comptees comme tour.mjs les reprendra. Le journal ne sert que si le moteur
// du jeu et l'IA n'ont pas change depuis (cache/tour-etat.json, ecrit par tour.mjs) ; un trio n'est repris que si ses 3 cartes ont
// la meme cle (niveau, etoiles, liens, stats de la carte).
let SIGC = { v: null, f: null };
function previsionTour(niv) {
  const G = ENG.G, sv = readJ(D('data', 'sauvegarde.json')), ids = Object.keys(sv?.owned || {}).map(Number).filter(id => ['M', 'L', 'E'].includes(G.CHAR_BY_ID[id]?.r)), cartes = ids.length;
  const C3 = k => k * (k - 1) * (k - 2) / 6, trios = C3(cartes), mode = niv === '99' ? '99' : 'actuel';
  let journal = 0, reprises = 0, etat = 'vide', repRarete = null;
  try {
    const e = readJ(D('cache', 'tour-etat.json')), fj = e?.fichier && D('cache', path.basename(e.fichier));
    if (fj && existsSync(fj)) {
      journal = statSync(fj).size;
      const wKey = h53(JSON.stringify(reglagesAnalyse(sv, W_DEFAUT).W));
      if (e.version !== VER) etat = 'patch'; else if (e.wKey !== wKey) etat = 'ia'; else if (!e[mode]) etat = 'autreMode';
      else {
        if (SIGC.v !== VER) SIGC = { v: VER, f: makeSigCarte(G, ENG.B) };
        const EV = eveilDe(sv), vu = new Set(e[mode].cles), lv = id => mode === '99' ? EV.niveauMax(id) : sv.lv?.[id]?.l || 1; // 5.62 : memes cles que tour.mjs (Eveil)
        const dans = ids.filter(id => { const l = sv.lk?.[id]; return vu.has(cleCarteTour({ id, lv: lv(id), stars: sv.stars?.[id] || 0, ...(l ? { lk: l } : {}), ...EV.champs(id) }, SIGC.f)); }), k = dans.length;
        repRarete = parRarete(G, dans); // 5.44 : cartes reprises par rarete, pour recompter les reprises selon les raretes cochees
        reprises = C3(k); etat = 'ok';
      }
    }
  } catch {}
  const d = readJ(D('resultats', 'tour.json'));
  return { cartes, puissance: puissanceTable(G, sv, ids), parRarete: parRarete(G, ids), poidsRaretes: poidsRaretes(G, d?.methode === 'course' ? d : null, true), raretesDernier: d?.raretes || null, repRarete, trios, aSimuler: trios - reprises, reprises, etatJournal: etat, fils: Math.max(1, NCPU - Math.max(1, reglages().filsReserves)), journalOctets: journal, record: sv?.tower?.best ?? null,
    dernier: d?.methode === 'course' ? { date: d.date, vitesse: d.vitesse, duree: d.duree, trios: d.triosEssayes, montees: d.monteesSimulees, entonnoir: d.entonnoir } : null };
}
// ---------- reglages (onglet Reglages du panneau) ----------
const REG_DEF = { strategicGoal:'balanced', conseilMs: 700, filsReserves: 2, objectif: 's2', partage: { utiliser: false, envoyer: false, verifier: false, controler: true }, alertes: { energie: true, guilde: true, evenements: true, bannieres: true, patch: true, calcul: true, calculConseille: true } };
const reglages = () => { const r = readJ(D('data', 'reglages.json')) || {}; return { ...REG_DEF, ...r, alertes: { ...REG_DEF.alertes, ...(r.alertes || {}) } }; };
// ---------- alertes : file lue par l'application (notifications Windows) et par le panneau ----------
const alertes = []; const vues = new Set(readJ(D('data', 'alertes-vues.json')) || []);
function alerter(type, cle, titre, texte) {
  if (!reglages().alertes[type] || vues.has(cle)) return; vues.add(cle);
  try { writeFileSync(D('data', 'alertes-vues.json'), JSON.stringify([...vues].slice(-400))); } catch {}
  alertes.push({ id: Date.now() + Math.random(), type, titre, texte, t: Date.now() }); if (alertes.length > 50) alertes.shift(); say(`alerte : ${titre}`);
}
function verifierAlertes() {
  const now = Date.now(), J = jeu && now - jeu.t < 15 * 60000 ? jeu : null, jour = new Date().toISOString().slice(0, 10);
  if (J?.energie) { const e = J.energie; if (e.v >= e.max) alerter('energie', 'en-' + Math.floor((e.pleineA || now) / 600000), 'Energie pleine', `${e.v}/${e.max} : ton energie ne se recharge plus.`); }
  if (J?.guilde?.boss > 0 && new Date().getHours() >= 20) alerter('guilde', 'gw-' + jour, 'Boss de guilde', `${J.guilde.boss} essai(s) restant(s) avant minuit.`);
  for (const ev of J?.evenements || []) if (ev.fin && ev.fin - now < 24 * 3600000 && ev.fin > now && ev.reste > 0) alerter('evenements', 'ev-' + ev.titre + '-' + ev.fin, `Fin d'evenement : ${ev.titre}`, `Se termine dans ${Math.round((ev.fin - now) / 3600000)} h, ${ev.reste} premiere(s) victoire(s) a prendre.`);
  for (const b of J?.bannieres || []) alerter('bannieres', 'ban-' + b.serie + '-' + b.fin, `Banniere ${b.serie}`, b.fin ? `Ouverte jusqu'au ${new Date(b.fin).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}.` : 'Nouvelle banniere.');
  const pt = (readJ(D('data', 'patchs.json')) || [])[0]; if (pt && !pt.vide) alerter('patch', 'patch-' + pt.vers, 'Patch KITSU detecte', `${pt.nouvellesCartes.length} nouvelles cartes, ${pt.cartesModifiees.length} modifiees${pt.tesCartes.length ? `, dont ${pt.tesCartes.length} des tiennes` : ''}.`);
  const cc = calculConseille(); if (cc.length) alerter('calculConseille', 'cc-' + cc.join('|'), 'Calcul conseille', cc.join(' ; '));
}
setInterval(verifierAlertes, 30000);
// Pourquoi relancer « Mettre a jour l'IA » : patch du jeu ou collection changee depuis la derniere analyse.
// 5.40.3 : les liens choisis (lk) comptent aussi ; sans lk, meme empreinte qu'avant (pas de fausse alerte « collection changee »).
const hashSave = sv => sv ? JSON.stringify([Object.keys(sv.owned || {}).sort(), Object.entries(sv.lv || {}).map(([k, v]) => k + ':' + (v?.l || v)).sort(), Object.entries(sv.stars || {}).sort(), ...(sv.lk && Object.keys(sv.lk).length ? [Object.entries(sv.lk).map(([k, v]) => k + ':' + [].concat(v || []).join('+')).sort()] : [])]).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 0) : 0;
// 5.45 : etoiles gagnees par combat et record de la Tour. Hors de hashSave : elles ne changent pas les calculs, seulement l'affichage.
// 5.62 : Transcendances et Eveil (V2) comptent aussi : un changement reecrit la sauvegarde.
const hashJeu = sv => JSON.stringify([sv?.pve?.stars || {}, sv?.tower?.best ?? null, ...(sv?.rb || sv?.eveil ? [sv?.rb || null, sv?.eveil || null] : [])]);
// 5.45 : fiche de carte. Stats d'une carte seule (sans collectif) a son niveau et au 99, lues dans le moteur du jeu via
// setupBattle, echelle = meilleure valeur de chaque stat parmi les cartes SSR, UR et LR au niveau 99 (calculee une fois par
// version du jeu), et liens actifs du trio donne (G.activeLinks, 6 gardes par carte selon tes choix lk).
let ECHELLE = { v: null, e: null };
const STAT_U = [['hp', 'maxHp'], ['atk', 'atk'], ['def', 'def'], ['spd', 'spd'], ['crit', 'crit']];
function statsUnite(G, B, id, lv, stars) {
  const st = G.setupBattle(G.findFight(G.ALL_WORLDS[0].fights[0].id + '@xn'), [{ id: +id, lv, stars }], 1).st, u = B.allies(st)[0];
  return Object.fromEntries(STAT_U.map(([k, f]) => [k, +u?.[f] || 0]));
}
function carteStats(id, trio) {
  const G = ENG.G, B = ENG.B, c = G.CHAR_BY_ID[id]; if (!c) return { err: 'carte inconnue' };
  const sv = readJ(D('data', 'sauvegarde.json')), lv = sv?.owned?.[id] ? (sv.lv?.[id]?.l || sv.lv?.[id] || 1) : 1, stars = sv?.stars?.[id] || 0, out = { id: +id, lv, stars, possedee: !!sv?.owned?.[id] };
  try {
    out.actuel = statsUnite(G, B, id, lv, stars); out.max = statsUnite(G, B, id, 99, stars);
    if (ECHELLE.v !== VER) { const e = {}; for (const x of Object.values(G.CHAR_BY_ID)) if (['M', 'L', 'E'].includes(x.r)) try { const s = statsUnite(G, B, x.id, 99, 0); for (const k in s) e[k] = Math.max(e[k] || 0, s[k]); } catch {} ECHELLE = { v: VER, e }; }
    out.echelle = ECHELLE.e;
  } catch (e) { out.err = 'stats illisibles dans le moteur du jeu (' + e.message + ')'; }
  const t = String(trio || '').split(',').map(Number).filter(x => G.CHAR_BY_ID[x]);
  if (t.length === 3 && t.includes(+id)) try {
    const kept = G.linkPlan(t, sv?.lk || {}).kept || {}, garde = new Set(Object.values(kept).flat().map(l => G.linkKey(l)));
    out.trio = t; out.liens = G.activeLinks(t).map(l => ({ nom: l.name, stat: l.stat, pct: typeof G.linkPct === 'function' ? G.linkPct(l, t) : l.pct, mixte: typeof G.linkPct === 'function' && G.linkPct(l, t) > l.pct, ids: l.ids.filter(x => t.includes(x)), garde: garde.has(G.linkKey(l)) && l.ids.filter(x => t.includes(x)).every(x => (kept[x] || []).some(k => G.linkKey(k) === G.linkKey(l))) }));
  } catch {}
  return out;
}
function calculConseille() {
  const d = readJ(D('resultats', 'dernier.json')), sv = readJ(D('data', 'sauvegarde.json')), out = [];
  if (!d) { if (sv) out.push('aucune analyse complete pour ta collection'); return out; }
  if (d.version && d.version !== VER) out.push('le jeu a change depuis la derniere analyse');
  if (sv && d.saveHash != null && d.saveHash !== hashSave(sv)) out.push('ta collection a change (cartes, niveaux, etoiles ou liens)');
  const pw = readJ(D('data', 'poids.json')); if (pw?.t && Date.parse(d.date) < pw.t) out.push("l'IA a ete reentrainee depuis");
  return out;
}
const scriptFile = () => [path.join(CODE, '..', 'kitsu_ai.user.js'), path.join(CODE, 'kitsu_ai.user.js')].find(f => existsSync(f));
function scriptInfo() { const f = scriptFile(), relais = relaisVus.current(); if (!f) return { trouve: false, vu: scriptsVus.current(), relais }; const t = readFileSync(f, 'utf8'); return { trouve: true, relais, version: (t.match(/@version\s+(\S+)/) || [])[1], taille: t.length, lignes: t.split('\n').length, vu: scriptsVus.current(), url: 'https://github.com/akasunaxv/KitsuV2/releases/latest/download/coach-classique.user.js' }; }

// ---------- Raid (5.20) : conseil du tour et meilleur trio au salon, demandes par le script ----------
// Tour : l'etat du combat lu par le script (celui que la page affiche), son siege, les actions deja prevues par les partenaires.
// On renvoie les actions de tes cartes et une estimation : raids finis par la strategie depuis cet etat (6 tirages).
const RAID_SALON = new Map();
async function raidConseil(q) {
  const { G } = await moteur(), t0 = Date.now();
  if (q.tour) {
    const s0 = q.tour.combat, me = +q.tour.siege; if (!s0?.battle?.units || !s0.forecast) return { err: 'etat du raid incomplet' };
    // 5.66 : la config (theme et regles du raid V2) vient de l'etat du jeu ; sinon de l'id du raid envoye par le script.
    const nS = new Set((s0.battle.units || []).filter(u => u.side === 'ally').map(u => u.owner)).size, cfgR = s0.config?.theme ? null : configRaid(G, q.tour.raid, nS);
    const base = () => { const s = JSON.parse(JSON.stringify(s0)); s.config = cfgR || { ...G.RAID, ...(s.config || {}) }; if (s.seed == null) s.seed = 7919; s.log = []; return s; };
    const intents = {}; for (const [k, v] of Object.entries(q.tour.intents || {})) if (+k !== me && Array.isArray(v) && v.length) intents[k] = v;
    const s = base(), plan = planTour(G, s, intents), mes = plan.par[me] || [];
    // Estimation : les partenaires font ce qu'ils ont prevu (sinon la strategie), toi le conseil, ou toi qui frappes seulement.
    const actions = mien => siegesRaid(s).flatMap(p => p === me ? mien : (intents[p] || plan.par[p] || []).map(a => ({ unit: a.unit, kind: a.kind, ...(a.target ? { target: a.target } : {}) })));
    const estimer = mien => { let w = 0; const n = 6; for (let k = 0; k < n; k++) { const x = base(); x.seed = (x.seed + k * 104729) >>> 0; try { w += finirRaid(G, x, actions(mien)).gagne ? 1 : 0; } catch {} } return Math.round(100 * w / n); };
    const avec = estimer(mes), sans = estimer(planNaif(G, s, me));
    return { ms: Date.now() - t0, tour: s0.turn, forecast: s0.forecast, ruptures: [...plan.R], actions: mes, victoire: avec, sansConseil: sans, revives: s0.revives };
  }
  if (q.salon) {
    // Meilleur trio avec CES partenaires (cartes vues dans le salon, supposees niveau 99) : tes trios candidats, 6 raids chacun.
    // 5.66 : raid du salon (q.salon.raid) et taille du groupe (q.salon.joueurs, 2 ou 3) ; places sans cartes : coequipiers « bons ».
    const part = (q.salon.partenaires || []).filter(a => Array.isArray(a) && a.length).slice(0, 2), raidId = String(q.salon.raid || ''), nJ = +q.salon.joueurs === 2 ? 2 : 3, cle = JSON.stringify([part, raidId, nJ]);
    if (RAID_SALON.has(cle) && Date.now() - RAID_SALON.get(cle).t < 10 * 60000) return RAID_SALON.get(cle).r;
    const sv = readJ(D('data', 'sauvegarde.json')) || {}, lv = id => sv.lv?.[id]?.l || 1, st = id => sv.stars?.[id] || 0, R = readJ(D('resultats', 'raid.json'));
    let cand = R ? [...(R.classement || []).map(x => x.ids), ...(R.premierTour || []).map(x => x.ids)] : [];
    if (!cand.length) { const ids = Object.keys(sv.owned || {}).map(Number).filter(id => ['M', 'L', 'E'].includes(G.CHAR_BY_ID[id]?.r) && lv(id) >= 60).sort((a, b) => lv(b) - lv(a)).slice(0, 10); for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) for (let c = b + 1; c < ids.length; c++) cand.push([ids[a], ids[b], ids[c]]); }
    // 5.66 : pas de limite de puissance en raid (le jeu ne la verifie pas) ; Eveil de la carte seulement (createRaidCombat).
    const L = limitePuissance(G, sv, { transcendance: null, sansLimite: true }), EV = eveilDe(sv);
    const vus = new Set(); cand = cand.filter(t => { const k = t.slice().sort().join(); if (vus.has(k)) return false; vus.add(k); return t.every(id => sv.owned?.[id]) && L.ok(t); }).slice(0, 60);
    if (!cand.length) return { trios: [], ms: 0 };
    const N = 6, connus = part.slice(0, nJ - 1).flatMap(a => a.slice(0, 3).map(id => ({ id: +id, lv: 99, stars: 0 }))), manque = 3 * (nJ - 1) - connus.length;
    const bons = GROUPES_RAID.find(g => g.id === 'bons'), tir = manque > 0 ? tiragesRaid(G, bons, N, Math.ceil(manque / 3), 4242) : [];
    const autresDe = k => [...connus, ...(tir[k] || []).slice(0, Math.max(0, manque))];
    const r = await avecPool(pool => pool.runAll(cand.map(t => ({ type: 'raid', raid: raidId, moi: t.map(id => ({ id, lv: lv(id), stars: st(id), ...(EV.eveillee(id) ? { awakened: true } : {}) })), autres: Array.from({ length: N }, (_, k) => autresDe(k)), graine: 7919 })), {}, {}, 2));
    const trios = cand.map((t, i) => ({ ids: t, equipe: t.map(id => G.CHAR_BY_ID[id]?.n || String(id)), victoire: Math.round(100 * r[i].win / r[i].n), part: Math.round(100 * r[i].part / r[i].n) })).sort((a, b) => b.victoire - a.victoire || b.part - a.part).slice(0, 5);
    const out = { ms: Date.now() - t0, joueurs: nJ, connus: part.length, raid: raidId || null, trios, raids: cand.length * N }; RAID_SALON.set(cle, { t: Date.now(), r: out }); if (RAID_SALON.size > 20) RAID_SALON.delete(RAID_SALON.keys().next().value);
    return out;
  }
  if (q.fin) { // raid termine : garde pour l'onglet Raids (50 derniers)
    const f = D('data', 'raids.json'), all = readJ(f) || [], x = q.fin; if (!x?.id || all.some(r => r.id === x.id)) return { ok: true };
    if(['WON','LOST','FAILED'].includes(x.status)&&typeof x.ver==='string')storeObserved([{source:'observed-game',mode:'raid',f:String(x.id).slice(0,200),ver:x.ver,t:Date.now(),team:(x.trio||[]).map(Number),result:x.status==='WON'?'win':'lose',preds:[]}]);
    all.unshift({ id: String(x.id).slice(0, 60), t: Date.now(), gagne: !!x.gagne, etape: x.etape | 0, phase: x.phase | 0, tour: x.tour | 0, trio: (x.trio || []).slice(0, 3).map(Number), partenaires: (x.partenaires || []).slice(0, 6).map(Number), joueurs: x.joueurs | 0, suivis: x.suivis | 0, conseils: x.conseils | 0 });
    mkdirSync(D('data'), { recursive: true }); writeFileSync(f, JSON.stringify(all.slice(0, 50))); say(`raid ${x.gagne ? 'gagne' : 'perdu'} enregistre`); return { ok: true };
  }
  return { err: 'demande inconnue' };
}
// IA commune en service et derniere comparaison avec ton IA (cadre validateur).
async function infoIA() {
  const c = await PARTAGE.iaCommune(PARTAGE.reglagesPartage()).catch(() => null), W = c ? construireWC(c.p) : construireWC(readJ(path.join(here, 'poids-communs.json')));
  const cmp = readJ(D('resultats', 'comparaison-ia.json')), poids = readJ(D('data', 'poids.json'));
  return { ia: { source: c?.source || 'appli', t: c?.p?.t || null, cle: cleIA(W) }, comparaison: cmp ? { ...cmp, aJour: cmp.commune === cleIA(W) && (cmp.poidsT || null) === (poids?.t || null) } : null };
}
// 5.63 : trios acceptes par la limite de puissance, pour chaque choix de raretes (LR, UR, SSR et leurs combinaisons) et chaque
// palier (« reel » = ton palier, puis 0 a 5 et 9), compte par classes de cartes (instantane meme pour 7 M trios).
function puissanceTable(G, sv, ids) {
  try {
    if (!G || !sv?.owned) return null; const L0 = limitePuissance(G, sv, { transcendance: null, sansLimite: false }); if (!L0.actif) return null;
    // 5.64 : une ligne par choix de classes (127 choix sur 7 classes, seules les classes que tu as comptent), cle = classes dans l'ordre de RARETES_V2.
    const par = new Map(); for (const id of ids) { const r = classeRarete(G.CHAR_BY_ID[id]); if (r) { if (!par.has(r)) par.set(r, []); par.get(r).push(id); } }
    const dispo = RARETES_V2.filter(r => par.has(r)), subs = [];
    for (let m = 1; m < 1 << dispo.length; m++) subs.push(dispo.filter((_, i) => m & (1 << i)));
    const ligne = L => Object.fromEntries(subs.map(sb => [sb.join(','), L.compter(sb.flatMap(r => par.get(r))).ok]));
    const paliers = {}; for (const n of [...new Set([...PALIERS, L0.reel])]) { const L = limitePuissance(G, sv, { transcendance: n, sansLimite: false }); paliers[n] = { plafond: L.plafond, ok: ligne(L) }; }
    return { palier: L0.reel, plafond: L0.plafond, paliers };
  } catch { return null; }
}
// 5.65 : lots du marche a acheter (calcul conseils.mjs, partie marche) pour le guide du script : gain dans ton meilleur trio,
// prix au plus le pity d'une banniere (LR garantie pour 2 500 Ki).
// 5.69 : cartes a garder a la Transcendance. Le calcul du palier suivant d'abord (plafond de puissance d'apres), sinon celui de ton palier.
let GARDER = { cle: null, r: null };
function garderCalcule() {
  const G = ENG?.G, S = readJc(D('data', 'sauvegarde.json')); if (!G) return { err: 'moteur du jeu absent' }; if (!S?.owned) return { err: 'aucune sauvegarde' };
  const reel = Number.isInteger(S?.rb?.n) && S.rb.n > 0 ? S.rb.n : 0, R = f => readJc(D('resultats', f));
  const lire = n => {
    const owned=R(fichierDuPalier('cauchemar3',n,reel));
    return owned?.etages?.combats?.length&&owned.rosterMode!=='global'&&owned.version===VER&&owned.modulesV2?.fingerprint===profileV2(S)&&(owned.puissance?.transcendances??reel)===n?owned:null;
  };
  let palier=reel+1,c3=lire(palier);
  if(!c3){palier=reel;c3=lire(reel);}
  const scope='owned';
  const nativeReport=mode=>{const x=R('optimisation-'+mode+(scope==='global'?'-global':'')+'.json');return x&&x.rosterMode===scope&&x.version===VER&&(mode==='arena'&&scope==='global'?!!x.worldArena:x.fingerprint===optimizationProfile(S)&&(mode!=='arena'||x.arenaContext===arenaContext(S)))?x:null};
  const teams=(report,mode)=>{
    const rows=[...(report?.podium||[]),...(report?.globalValidated||[]),...(report?.trios||[]),...(report?.classement||[])],seen=new Set(),out=[];
    for(const row of rows){
      const cards=row.t||row.cards||row.ids||[],ids=cards.map(x=>typeof x==='number'?+x:+x.id).filter(Number.isFinite),key=ids.slice().sort((a,b)=>a-b).join(',');
      if(ids.length!==3||seen.has(key))continue;seen.add(key);
      const floors=(row.rows||[]).flatMap(x=>Array.isArray(x.floors)?x.floors:[]).filter(Number.isFinite);
      out.push({mode,ids,score:Number(row.score??row.note)||0,etageMoyen:Number(row.etageMoyen)|| (floors.length?floors.reduce((a,b)=>a+b,0)/floors.length:Number(row.steady)||0)});
    }
    return out;
  };
  const native=palier===reel?{tower:nativeReport('tower'),raid:nativeReport('raid'),arena:nativeReport('arena')}:{};
  const rootMatches=x=>!!x&&x.version===VER&&x.rosterMode===scope&&JSON.stringify(x.collection)===JSON.stringify(collectionSignature(S));
  const tourStored=R(fichierDuPalier(scope==='global'?'tour-global':'tour',palier,reel));
  const raidStored=R(fichierDuPalier(scope==='global'?'raid-global':'raid',palier,reel));
  const towerReport=native.tower||(rootMatches(tourStored)?tourStored:null);
  const raidReport=native.raid||(rootMatches(raidStored)?raidStored:null);
  const towerTeams=teams(towerReport,'tower'),raidTeams=teams(raidReport,'raid');
  const modes=[...towerTeams,...raidTeams,...teams(native.arena,'arena')];
  const tw={trios:towerTeams};
  const cle=[VER,c3?.date,towerReport?.date,raidReport?.date,native.arena?.date,scope,profileV2(S),palier].join('|');if(GARDER.cle===cle)return GARDER.r;
  const CH=G.CHAR_BY_ID||{},owned=Object.keys(S.owned).filter(id=>Number(S.owned[id])>0).map(Number).filter(id=>CH[id]);
  const gearByUid=new Map((S.gear?.items||[]).map(x=>[String(x.uid),x]));
  const progression=id=>{
    const stars=Math.max(0,Math.min(7,Number(S.stars?.[id])||0));
    const level=Math.max(1,Math.min(100,Number(S.lv?.[id]?.l??S.lv?.[id])||1));
    const awakened=!!G.cardIsAwakened?.(S,id)||!!S.eveil?.cartes?.map(Number).includes(+id);
    const uids=Array.isArray(S.gear?.eq?.[id])?S.gear.eq[id]:[];
    const modules=uids.map(uid=>gearByUid.get(String(uid))).filter(Boolean);
    const moduleLevels=modules.reduce((n,x)=>n+(Number(x.lv)||0)+(Math.max(1,Number(x.r)||1)-1)*10,0);
    return {stars,level,awakened,modules:modules.length,moduleLevels};
  };
  const r=cartesAGarder({c3,provisional:!c3,tw,modes,owned,office:id=>estOffice(G,S,CH[id]),classeDe:id=>classeRarete(CH[id])||CH[id]?.r,nom:id=>CH[id]?.n||String(id),lrx:id=>peutLRX(CH[id]),force:id=>Number(CH[id]?.pw)||0,progress:progression,base:id=>G.baseCardId?.(id)??id,places:G.REBIRTH?.KEEP||5});
  const res = r.err ? r : { ...r, rosterMode:scope, palier, palierReel: reel, suivant: !!c3&&palier === reel + 1, campagneDate: c3?.date??null, tourDate: towerReport?.date || null };
  GARDER = { cle, r: res }; return res;
}
function marcheConseil() {
  try { const M = readJ(D('resultats', 'conseils-ia.json'))?.marche; if (!M?.lots) return [];
    // 5.66 : plus de plafond au pity (les exclusives et MR coutent plus) ; le Ki que tu as limite seul. Doublons 7 etoiles en tete.
    const ok = x => x.budgetOk !== false;
    const dbl = (M.doublons || []).filter(d => d.gain > 0.5 && ok(d)).slice(0, 3).map(d => ({ id: d.id, prix: d.cout, gain: d.gain, mode: 'doublons', copies: d.copies, vise: d.vise }));
    const achats = M.lots.filter(l => l.prix != null && l.gain > 0.5 && ok(l)).sort((a, b) => b.gain - a.gain).slice(0, 5).map(l => ({ id: l.id, prix: l.prix, gain: l.gain, mode: l.mode }));
    return [...dbl, ...achats].sort((a, b) => b.gain - a.gain).slice(0, 6); } catch { return []; }
}
function puissanceInfo(raretes) {
  const G = ENG?.G, sv = readJ(D('data', 'sauvegarde.json')); if (!G || !sv?.owned) return { err: 'moteur ou sauvegarde absents' };
  const choix = raretesChoisies(raretes);
  const ids = Object.keys(sv.owned).map(Number).filter(id => choix.includes(classeRarete(G.CHAR_BY_ID[id])));
  const L0 = limitePuissance(G, sv, { transcendance: null, sansLimite: false }), c0 = L0.compter(ids);
  const paliers = PALIERS.map(n => { const L = limitePuissance(G, sv, { transcendance: n, sansLimite: false }), c = L.compter(ids); return { palier: n, plafond: L.actif ? L.plafond : null, trios: c.ok }; });
  return { actif: L0.actif, palier: L0.reel, plafond: L0.actif ? L0.plafond : null, cartes: ids.length, triosTotal: c0.total, triosAcceptes: c0.ok, paliers };
}
const logs = []; const say = m => { const l = `[${new Date().toLocaleTimeString('fr-FR')}] ${m}`; logs.push(l); if (logs.length > 300) logs.shift(); console.log(l); };
// ---------- taches (une a la fois : elles utilisent tout le processeur) ----------
// 5.44 : choix avant le lancement (Campagne et Tour) : raretes essayees et pause au bout d'un temps de travail (0 = jusqu'au bout).
const choixCalcul = o => { const r = String(o.raretes || '').split(',').filter(x => RARETES_V2.includes(x)), p = Math.max(0, Math.min(10080, Math.round(+o.pause) || 0));
  // 5.63 : palier de Transcendance du calcul (vide : ton palier reel, lu dans la sauvegarde).
  const pal = o.palier === '' || o.palier == null ? null : Math.round(+o.palier);
  return [...(r.length && r.length < RARETES_V2.length ? ['--raretes', r.join(',')] : []), ...(p ? ['--pause-apres', String(p)] : []), ...(Number.isInteger(pal) && pal >= 0 && pal <= 20 ? ['--transcendance', String(pal)] : [])]; };
const ACTIONS = {
  telecharger: { nom: 'Mettre a jour le moteur du jeu', cmd: ['telecharger.mjs'] },
  tout: { nom: 'Analyse complete', cmd: ['tout.mjs'], opts: o => [...(o.niveaux ? ['--niveaux', o.niveaux] : []), ...(o.tirages ? ['--tirages', String(o.tirages)] : []), ...(o.cartes ? ['--cartes', String(o.cartes)] : []), ...(o.max ? ['--max', String(o.max)] : [])] },
  mode: { nom: 'Analyse par mode', cmd: ['analyse.mjs'], opts: o => ['--mode', o.mode || 'boss', ...(o.lv99 ? ['--lv99'] : []), '--top', String(o.top || 30)] },
  entrainer: { nom: "Entrainement de l'IA", cmd: ['entrainer.mjs'], opts: o => ['--types', o.types || 'nm,boss,norm', '--generations', String(o.generations || 40)] },
  plafond: { nom: 'Mesure du plafond', cmd: ['plafond.mjs'], opts: o => ['--n', String(o.n || 10), '--k', String(o.k || 6), '--r', String(o.r || 20)] },
  bench: { nom: 'Mesure de vitesse', cmd: ['bench.mjs'] },
  imitation: { nom: "IA par imitation", cmd: ['distiller.mjs'], opts: o => ['--types', o.types || 'nm,boss', '--combats', String(o.combats || 160)] },
  // 5.30 : les trios du plan du calcul Campagne s'il existe (--trios plan), sinon les n meilleures equipes de la derniere analyse.
  equipes: { nom: 'Entrainement par equipe', cmd: ['entrainer.mjs'], opts: o => ['--types', 'aucun', '--par-equipe', String(o.n || 3), '--trios', 'plan', '--generations', String(o.generations || 25)] },
  arene: { nom: 'Arène : classement PvP natif', cmd: ['optimiser-v2.mjs'], opts: o => {
    const roster=o.v2?.roster==='global'?'global':'owned';
    const cards=(o.v2?.cards||[]).map(x=>Number(typeof x==='object'?x.id:x)).filter(Number.isSafeInteger);
    const podium=o.v2?.kind==='podium'&&cards.length===3&&new Set(cards).size===3;
    const gear=roster==='global'?'farm':podium?'equipped':(['stock','equipped','off'].includes(o.v2?.kind)?o.v2.kind:'stock');
    const p={mode:'arena',trials:[64,128,256].includes(+o.trials)?+o.trials:128,gear,roster,...(podium?{cards}:{})};
    return ['--options',JSON.stringify(p)];
  } },
  optimisationV2: { nom: 'Optimisation : trios, modules et collectifs', cmd: ['optimiser-v2.mjs'], opts: o => {
    const p=o.options;
    if(!p||!['arena','tower','raid'].includes(p.mode)||![64,128,256].includes(p.trials))throw new Error('Paramètres invalides');
    p.roster=o.v2?.roster||p.roster||'owned';
    if(!['owned','global'].includes(p.roster))throw new Error('Périmètre de collection invalide.');
    if(o.v2?.kind==='podium'){
      const cards=(o.v2.cards||[]).map(x=>Number(typeof x==='object'?x.id:x)).filter(Number.isSafeInteger);
      if(cards.length===3&&new Set(cards).size===3)p.cards=cards;
      p.gear='equipped';
    }else if(['stock','equipped','farm','off'].includes(o.v2?.kind))p.gear=o.v2.kind;
    if(p.roster==='global'){p.gear='farm';delete p.cards;}
    if(!['stock','equipped','farm','off'].includes(p.gear))throw new Error('Mode de modules invalide.');
    const json=JSON.stringify(p);if(json.length>12000)throw new Error('Paramètres trop longs');
    return ['--options',json];
  } },
  tour: { nom: "Tour de l'infini", cmd: ['tour.mjs'], opts: o => ['--niveaux', o.niveaux === '99' ? '99' : 'actuel', ...choixCalcul(o)] },
  cauchemar3: { nom: 'Campagne : 3 etoiles', cmd: ['cauchemar3.mjs'], opts: o => ['--niveaux', o.v2?.roster==='global'?'99':o.v2?.roster==='owned'?'actuel':o.niveaux === 'actuel' ? 'actuel' : '99', '--difficultes', o.difficultes === 'cauchemar' ? 'cauchemar' : 'toutes', '--budget-specialistes', String(o.specialistes == null ? 60 : Math.max(0, Math.min(1440, Math.round(+o.specialistes) || 0))), ...choixCalcul(o)] },
  diagnostic3: { nom: 'Campagne : pourquoi la 3e etoile saute', cmd: ['diagnostic3.mjs'] },
  raid: { nom: 'Raid : meilleur trio', cmd: ['raid.mjs'], opts: o => ['--niveaux', o.niveaux === '99' ? '99' : 'actuel', '--tirages', String(Math.max(2, Math.min(40, +o.tirages || 8)))] },
  comparerIA: { nom: "Comparer ton IA a l'IA commune", cmd: ['comparer-ia.mjs'], admin: true },
  deployerPartage: { nom: 'Mettre a jour le serveur de la base commune', cmd: ['partage-deployer.mjs'], admin: true },
  conseils: { nom: 'Conseils de cartes', cmd: ['conseils.mjs'], opts: o => ['--parties', [...new Set(String(o.parties || 'collectifs,xp,marche').split(',').filter(Boolean).map(x => x === 'tirage' ? 'invocation' : x).filter(x => x !== 'equipes'))].join(',')] },
  // 5.63 : MR des Souvenirs (7 jours apres une Transcendance) mesurees au palier vise (1 par defaut : apres ta 1re Transcendance).
  // 5.70 : quelle banniere ouvrir (normales et Souvenirs) et valeur d'un ticket LR, avec les cartes que tu possedes.
  invocation: { nom: 'Bannieres : quoi invoquer', cmd: ['conseils.mjs'], opts: o => ['--parties','invocation','--invocation-search',o.search==='exhaustive'?'exhaustive':'quick'] },
  souvenirs: { nom: 'Souvenirs : MR a viser', cmd: ['conseils.mjs'], opts: o => ['--parties', 'souvenirs', '--transcendance', String(Number.isInteger(+o.palier) && +o.palier >= 0 ? +o.palier : 1)] },
};
// Chaine complete : moteur a jour, entrainement de l'IA, puis analyse complete avec les nouveaux reglages.
const CHAINES = { complet: { nom: "Mettre a jour l'IA", etapes: [['telecharger', {}], ['entrainer', { types: 'nm,boss,norm', generations: 40 }], ['tout', { niveaux: 'actuel,99' }], ['entrainer', { types: 'tour', generations: 20 }], ['equipes', { n: 3 }], ['conseils', {}]] } };
let job = null; const history = []; let CARTES = {};
function lancer(action, o = {}) {
  if (job && !job.fin) throw new Error('une tache tourne deja : ' + job.nom);
  if (CHAINES[action]) return lancerChaine(action, o);
  if (action === 'telecharger' && process.env.KITSU_APP_VERSION) {
    say('Le moteur du jeu est géré automatiquement par KitsuV2.');
    return null;
  }
  return lancerEtape(action, o);
}
function lancerChaine(action, o) {
  const C = CHAINES[action], etapes = C.etapes
    .filter(([a]) => !(a === 'telecharger' && process.env.KITSU_APP_VERSION))
    .map(([a, d]) => [a, { ...d, ...(o[a] || {}) }]);
  const chaine = { nom: C.nom, etapes: etapes.map(([a]) => ACTIONS[a].nom), i: 0, debut: Date.now(), lignes: [], arretee: false };
  const suivante = () => {
    if (chaine.arretee || chaine.i >= etapes.length) { chaine.fin = Date.now(); job = { ...job, nom: C.nom, fin: chaine.fin, code: chaine.arretee ? 1 : 0, chaine }; noterModele().catch(() => {}); say(`${C.nom} : ${chaine.arretee ? 'arretee' : 'terminee'} (${Math.round((chaine.fin - chaine.debut) / 1000)} s)`); return; }
    const [a, d] = etapes[chaine.i];
    lancerEtape(a, d, code => { if (code !== 0) chaine.arretee = true; chaine.i++; suivante(); }, chaine);
  };
  say(`${C.nom} : ${chaine.etapes.join(', puis ')}`);
  suivante(); return job.id;
}
function lancerEtape(action, o = {}, apres = null, chaine = null) {
  const A = ACTIONS[action]; if (!A) throw new Error('action inconnue');
  if (A.admin && !PARTAGE.identite().admin) throw new Error('reserve au PC validateur');
  const fils = Math.max(1, NCPU - Math.max(1, reglages().filsReserves)); // des fils restent libres pour le conseil en combat
  const args = [...A.cmd, ...(A.opts ? A.opts(o) : []), ...(['tout', 'mode', 'entrainer', 'imitation', 'equipes', 'conseils', 'souvenirs', 'invocation', 'tour', 'cauchemar3', 'tourExact', 'comparerIA'].includes(action) ? ['--fils', String(fils)] : [])];
  const p = spawn(process.execPath, args, { cwd: here, env: { ...process.env, KITSU_MOTEUR: here } });
  // Priorite « inactive » pour tout calcul (prive compris) : YouTube, le jeu et le conseil en combat passent devant, sans perte quand le PC est libre.
  try { os.setPriority(p.pid, os.constants.priority.PRIORITY_LOW); } catch {}
  const prev = chaine && job ? job.lignes : [];
  job = { id: Date.now(), action, roster: action === 'cauchemar3' ? (o.v2?.roster === 'global' ? 'global' : 'owned') : null, nom: chaine ? `${chaine.nom} (${chaine.i + 1}/${chaine.etapes.length} : ${A.nom})` : A.nom, args: args.join(' '), debut: chaine ? chaine.debut : Date.now(), lignes: chaine ? [...prev, `=== ${A.nom} ===`] : [], fin: null, code: null, proc: p, chaine };
  const add = d => { for (const l of String(d).split(/\r?\n/)) if (l.trim()) { job.lignes.push(l); if (job.lignes.length > 2000) job.lignes.shift(); } };
  p.stdout.on('data', add); p.stderr.on('data', add);
  p.on('close', async code => { if (apres && !(chaine && chaine.arretee)) { history.unshift({ nom: A.nom, debut: Date.now(), fin: Date.now(), code }); return apres(code); } job.fin = Date.now(); job.code = code; job.pause = code === 0 && job.lignes.slice(-20).some(l => /pause apres \d+ min/.test(l)); noterModele().catch(() => {}); history.unshift({ nom: job.nom, debut: job.debut, fin: job.fin, code }); history.length = Math.min(history.length, 20); alerter('calcul', 'job-' + job.id, code === 0 ? `${job.nom} : termine` : `${job.nom} : arrete`, `En ${Math.round((job.fin - job.debut) / 60000)} min.`); say(`${job.nom} : termine (${Math.round((job.fin - job.debut) / 1000)} s, code ${code})`);
    if (action === 'telecharger') { try { const v = readFileSync(D('engine', 'current.txt'), 'utf8').trim(); if (v !== VER) { say(`nouveau moteur ${v} : redemarre le panneau (KitsuV2.bat) pour l'utiliser dans le conseil en combat`); } } catch {} } });
  say(`${A.nom} : lance (${args.join(' ')})`);
  return job.id;
}
// ---------- conseil en combat ----------
async function conseil(q) { return avecPool(pool => conseil0(pool, q)); }
async function conseil0(pool, { st, key, cands, W, budget, objectif }) {
  budget = budget || reglages().conseilMs;
  const t0 = Date.now(), stats = cands.map((c, i) => ({ ...c, i, n: 0, s2: 0, s3: 0, win: 0, hp: 0 }));
  // Tour de l'infini : les etoiles ne comptent pas, seuls la victoire et les PV gardes pour les etages suivants (12 % de soin seulement).
  const tour = typeof st === 'string' && st.includes('"__tower":1');
  const troisEtoiles = objectif === 'troisEtoiles';
  const val = troisEtoiles ? r => r.s3 / Math.max(1, r.n) : tour ? r => (r.win + 0.5 * r.hp) / Math.max(1, r.n) : r => (r.s2 + 0.5 * r.s3 + 0.2 * r.win) / Math.max(1, r.n);
  let alive = stats.slice(), seed = (Math.random() * 1e9) >>> 0, round = 0;
  const parts = job && !job.fin ? 1 : Math.max(1, Math.min(pool.n, 8));
  while (alive.length) {
    const per = round === 0 ? 24 : 16;
    const jobs = []; for (let p = 0; p < parts; p++) jobs.push({ type: 'roll', st, key, cands: alive.map(c => ({ i: c.i, kind: c.kind, tgt: c.tgt })), n: Math.ceil(per / parts), seed: seed + p * 1000003 + round * 7 });
    const res = await pool.runAll(jobs, W, {}, 1);
    for (const part of res) for (const r of part) { const a = stats[r.i]; a.n += r.n; a.s2 += r.s2; a.s3 += r.s3; a.win += r.win; a.hp += r.hp || 0; }
    round++;
    if (Date.now() - t0 > budget || round >= 12) break;
    const best = Math.max(...alive.map(val)); alive = alive.filter(r => best - val(r) < 0.12 + 0.6 / Math.sqrt(r.n));
    if (alive.length < 2) break;
  }
  const out = stats.map(r => ({ kind: r.kind, tgt: r.tgt, n: r.n, s2: r.s2 / Math.max(1, r.n), s3: r.s3 / Math.max(1, r.n), win: r.win / Math.max(1, r.n), hp: r.hp / Math.max(1, r.n), v: val(r) })).sort((a, b) => b.v - a.v);
  return { ms: Date.now() - t0, sims: stats.reduce((a, r) => a + r.n, 0), res: out };
}
// ---------- etat ----------
function etat() {
  const sv = readJc(D('data', 'sauvegarde.json')), pw = readJc(D('data', 'poids.json'));
  const CH = ENG.G.CHAR_BY_ID, own = Object.keys(sv?.owned || {}).map(Number);
  const res = existsSync(D('resultats')) ? readdirSync(D('resultats')).filter(f => /\.(csv|json|txt)$/.test(f) && f !== 'dernier.json').map(f => { const x = statSync(D('resultats', f)); return { f, t: x.mtimeMs, o: x.size }; }).sort((a, b) => b.t - a.t) : [];
  let disque = null; try { disque = readFileSync(D('engine', 'current.txt'), 'utf8').trim(); } catch {}
  return {
    moteur: VER, moteurDisque: disque, mondes: ENG.G.ALL_WORLDS.map(w => `${w.id} (${w.fights.length})`), cartes: Object.keys(CH).length,
    cpu: os.cpus()[0]?.model, coeurs: NCPU, fils: NPOOL, memoire: Math.round(os.totalmem() / 2 ** 30), uptime: Math.round((Date.now() - T0) / 1000),
    conseil: { n: nConseil, dernier: lastConseil }, port: PORT,
    sauvegarde: sv ? { t: sv.t, script: sv.script, cartes: own.length, lr: own.filter(i => CH[i]?.r === 'M').length, ur: own.filter(i => CH[i]?.r === 'L').length, ssr: own.filter(i => CH[i]?.r === 'E').length, equipe: (sv.team || []).map(i => CH[i]?.n), guilde: sv.guild?.boss ? `${sv.guild.boss.name} niv ${sv.guild.boss.lv}` : null, compte: sv.acct?.lv } : null,
    poids: pw ? { t: pw.t, gains: pw.gains } : null,
    job: job ? { id: job.id, action: job.action, roster: job.roster || null, nom: job.nom, args: job.args, debut: job.debut, fin: job.fin, code: job.code, pause: !!job.pause, lignes: job.lignes.slice(-400), chaine: job.chaine ? { etapes: job.chaine.etapes, i: job.chaine.i } : null } : null,
    script: scriptInfo(), appVersion: process.env.KITSU_APP_VERSION || null, reglages: reglages(), alertes: alertes.slice(-20), calculConseille: calculConseille(), patchs: (readJc(D('data', 'patchs.json')) || []).slice(0, 1), jeu, sauvegardeAuto: sv?.auto || false,
    historique: history, resultats: res.slice(0, 40), journal: logs.slice(-60),
    dernier: readJc(D('resultats', 'dernier.json')),
    conseils: readJc(D('resultats', 'conseils-ia.json')), imitation: readJc(D('resultats', 'ia-imitation.json')),
  };
}
// ---------- serveur HTTP ----------
const body = req => new Promise((res, rej) => { let b = ''; req.on('data', d => { b += d; if (b.length > 8e6) { req.destroy(); rej(new Error('trop gros')); } }); req.on('end', () => res(b)); });
const send = (res, code, obj, type = 'application/json', extra = {}) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', ...extra }); res.end(typeof obj === 'string' || Buffer.isBuffer(obj) ? obj : JSON.stringify(obj)); };
const CORS = { 'Access-Control-Allow-Origin': 'https://kitsu.games', 'Access-Control-Allow-Headers': 'Content-Type' };
const own = req => req.headers['x-kitsu-token'] === TOKEN && (!req.headers.origin || req.headers.origin === `http://127.0.0.1:${PORT}`);
const previewPairFile=()=>D('data','collection-relais-cle.json');
const previewRelayFile=()=>D('data','collection-relais-apercu.json');
const previewKeyHash=k=>createHash('sha256').update(k).digest();
let previewLast=0,previewInFlight=false;
const validPreviewKey=k=>{
  if(typeof k!=='string'||!/^[a-f0-9]{48}$/.test(k))return false;
  const hash=readJ(previewPairFile())?.hash;
  return typeof hash==='string'&&/^[a-f0-9]{64}$/.test(hash)&&timingSafeEqual(previewKeyHash(k),Buffer.from(hash,'hex'));
};
const writePreviewFile=(file,value)=>{
  mkdirSync(D('data'),{recursive:true});
  writeFileSync(file+'.tmp',JSON.stringify(value),{mode:0o600});renameSync(file+'.tmp',file);
};
async function previewRequestBody(req){
  let bytes=0;const chunks=[];
  for await(const chunk of req){bytes+=chunk.length;if(bytes>256000)throw Error('Aperçu trop grand.');chunks.push(chunk);}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
// Extension locale facultative (dossier prive/, jamais publie) : routes en plus, chargees seulement si le fichier existe.
let EXT = null; const extF = [D('prive', 'serveur.mjs'), path.join(here, 'prive', 'serveur.mjs')].find(f => existsSync(f)); if (extF) { try { EXT = await import(pathToFileURL(extF).href); if (EXT.actions) Object.assign(ACTIONS, EXT.actions); say('extension locale chargee'); } catch (e) { say('extension locale : ' + e.message); } }
http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://127.0.0.1:${PORT}`);
  try {
    if(u.pathname==='/relais/collection-visible'){
      if(req.method!=='POST')return send(res,405,{err:'Méthode refusée.'});
      if(req.headers.host!=='127.0.0.1:'+PORT||(req.headers.origin&&req.headers.origin!=='https://kitsu.games'))return send(res,403,{err:'Relais local seulement.'});
      const key=req.headers['x-kitsu-collection-key'];
      if(!validPreviewKey(key))return send(res,403,{err:'Appairage absent ou révoqué.'});
      if(previewInFlight||Date.now()-previewLast<20000)return send(res,429,{err:'Aperçu déjà reçu récemment.'});
      if(req.headers['content-type']!=='application/json')return send(res,415,{err:'JSON attendu.'});
      if(Number(req.headers['content-length'])>256000)return send(res,413,{err:'Aperçu trop grand.'});
      previewInFlight=true;
      try{
        const source=await previewRequestBody(req);
        await moteur();
        if(!validPreviewKey(key))return send(res,403,{err:'Appairage révoqué.'});
        if(!ENG?.G)return send(res,409,{err:'Catalogue indisponible.'});
        const {previewCollection}=await import('./lib/collection-preview.mjs');
        const result=previewCollection(source,ENG.G.CHAR_BY_ID,classeRarete);
        if(!validPreviewKey(key))return send(res,403,{err:'Appairage révoqué.'});
        if(!result.importees)return send(res,422,{err:'Aucune carte reconnue.'});
        writePreviewFile(previewRelayFile(),{t:Date.now(),cartes:result.cartes,ignorees:result.ignorees});
        previewLast=Date.now();
        return send(res,200,{ok:true});
      }catch{return send(res,400,{err:'Aperçu non valide.'});}
      finally{previewInFlight=false;}
    }
    if (req.method === 'OPTIONS') return send(res, 204, '', 'text/plain', CORS);
    if (EXT?.route && await EXT.route({ req, res, u, send, body, ENG, CORS, own, say, D })) return;
    // Pour le script du jeu
    if (u.pathname === '/ping') {
      const versionScript = u.searchParams.get('v');
      const versionRelais = u.searchParams.get('relay');
      if (req.method === 'GET' && req.headers['x-kitsu-script'] === '1') {
        if (versionRelais) relaisVus.record(versionRelais);
        if (versionScript) { scriptsVus.record(versionScript); relaisVus.record(versionScript); }
      }
      return send(res, 200, { ok: true, version: VER, dom: MAN.dom, fils: NPOOL, busy: !!(job && !job.fin) || poolActifs > 0 || !!(lastConseil?.t && Date.now() - lastConseil.t < 30000), poidsT: readJ(D('data', 'poids.json'))?.t || 0, scriptVu: scriptsVus.current(), relaisVu: relaisVus.current() }, 'application/json', CORS);
    }
    if (u.pathname === '/poids') { const p = readJ(D('data', 'poids.json')); return send(res, p ? 200 : 404, p || {}, 'application/json', CORS); }
    const duScript = req.headers['x-kitsu-script'] === '1';
    if (['/sauvegarde', '/equipes', '/jeu', '/raid', '/arene-contre'].includes(u.pathname) && req.method === 'POST' && !duScript) return send(res, 403, { err: 'reserve au script KitsuV2' }, 'application/json', CORS);
    if (u.pathname === '/sauvegarde' && req.method === 'POST') {
      const j = JSON.parse(await body(req));
      const file = D('data', 'sauvegarde.json'), old = readJ(file);
      const validation = validateSnapshot(j, old);
      if (!validation.ok) return send(res, validation.reason === 'stale' ? 409 : 400, { err: validation.reason }, 'application/json', CORS);
      mkdirSync(D('data'), { recursive: true });
      const fields = ['team','gear','puissance','lrx','cardAwakenings','acct','ki','collection','albumsV1','guild','worldboss','pain'];
      if (hashSave(old) !== hashSave(j) || hashJeu(old) !== hashJeu(j) || fields.some(k => JSON.stringify(old?.[k]) !== JSON.stringify(j[k]))) {
        if (old?.owned && Object.keys(old.owned).length) {
          const previous = D('data', 'sauvegarde.precedente.json');
          writeFileSync(previous + '.tmp', JSON.stringify(old));
          renameSync(previous + '.tmp', previous);
        }
        writeFileSync(file + '.tmp', JSON.stringify({ ...j, auto: true }));
        renameSync(file + '.tmp', file);
        say(`sauvegarde mise a jour par le script (${Object.keys(j.owned).length} cartes)`);
      }
      return send(res, 200, { ok: true }, 'application/json', CORS);
    }
    if (u.pathname === '/jeu' && req.method === 'POST') {
      const {observations,battleRecords,...state}=JSON.parse(await body(req));
      storeObserved(observations);
      const battleJournal=await storeBattleRecords(battleRecords);
      if(Object.keys(state).length)jeu={...state,t:Date.now()};
      verifierAlertes();const calibration=arenaLearningState();
      return send(res,200,{ok:true,arenaCalibration:{version:calibration.version,active:calibration.active},battleJournal},'application/json',CORS);
    }
    if (u.pathname === '/arene-contre' && req.method === 'POST') {
      const q = JSON.parse(await body(req));
      const ids = q?.ids;
      if (!Array.isArray(ids) || !ids.length || ids.length > 3 || !ids.every(Number.isSafeInteger)) {
        return send(res, 400, { err: 'Choisis de une à trois cartes adverses.' }, 'application/json', CORS);
      }
      const save = readJ(D('data', 'sauvegarde.json')) || {};
      try { const eng=await moteur(),initial=analyserArene(eng,save,ids,{limit:12});const result=ids.length===3?await nativeCounters(eng.G,save,initial,ids,jobs=>avecPool(pool=>pool.runAll(jobs,W_DEFAUT,{},2))):initial;return send(res,200,result,'application/json',CORS); }
      catch (error) { return send(res, 422, { err: error.message }, 'application/json', CORS); }
    }
    if (u.pathname === '/equipes' && req.method === 'POST') {
      // Classement des trios pour un combat, demande par le guide : 24 tirages par trio sur tous les coeurs.
      const q = JSON.parse(await body(req));
      if (q.conseil) { // trios du calcul Campagne pour ce combat (meilleur et trio du plan), lecture seule
        const c3 = readJ(D('resultats', 'cauchemar3.json')), e = c3?.etages, row = e?.combats?.find(c => c[0] === String(q.fid));
        // 5.28 : avec l'extension privee, trio du calcul Campagne exact pour ce combat (sinon null : public seul).
        let exact = null; try { exact = EXT?.trioExact ? EXT.trioExact({ D, readJ, fid: String(q.fid) }) : null; } catch {}
        // 5.62 : un calcul fait avant la V2 peut proposer un trio que la limite de puissance refuse : on ne le renvoie pas.
        let L = null; try { L = ENG?.G ? limitePuissance(ENG.G, readJ(D('data', 'sauvegarde.json')) || {}, { transcendance: null, sansLimite: false }) : null; } catch {}
        const okT = t => !L || L.ok(t);
        if (exact?.ids && !okT(exact.ids)) exact = null;
        return send(res, 200, { trios: row ? [...new Set([row[2], row[4]])].filter(i => i >= 0).map(i => e.trios[i]).filter(t => Array.isArray(t) && okT(t)) : [], niveaux: c3?.niveaux ?? null, exact, plafond: L?.actif ? L.plafond : null }, 'application/json', CORS);
      }
      if (q.dom && q.dom !== MAN.dom) return send(res, 409, { err: 'version' }, 'application/json', CORS);
      const strict = q.strict === 'filtrer' || q.strict === 'confirmer';
      if (strict && (!/@(?:n|hn|xn)$/.test(String(q.fid)) || !Array.isArray(q.equipes)
        || q.equipes.length > 32 || q.equipes.some(team => !Array.isArray(team) || team.length !== 3))) {
        return send(res, 400, { err: 'lot Cauchemar invalide' }, 'application/json', CORS);
      }
      const t0 = Date.now();
      const seeds = strict
        ? Array.from({ length: 128 }, (_, i) => 1009 + i * 7919).slice(...(q.strict === 'filtrer' ? [0, 4] : [4]))
        : Array.from({ length: q.seeds || 24 }, (_, i) => i + 1);
      const r = await avecPool(pool => pool.runAll(q.equipes.map(team => ({ team, fights: [q.fid], seeds, strict })), q.W, {}, 4));
      return send(res, 200, { ms: Date.now() - t0, res: r }, 'application/json', CORS);
    }
    // Carte qui recoit les parchemins d'XP, pour le script (le moteur du jeu n'est pas charge pour ca : noms lus dans la page).
    // suite (5.37) : 6 premieres montees du plan global (Campagne, Tour, Raid, Arene en prive), dans son ordre : poids d'XP du farm.
    if (u.pathname === '/plan' && req.method === 'GET') {
      const p=await planCalcule(ENG?.G||null);
      const result=p.err?p:{ t: p.t, score: p.score, cible: p.cible && { id: p.cible.id, niveau: p.cible.niveau, xp: p.cible.xp, raison: p.cible.raison }, suite: (p.cartes || []).slice(0, 6).map(c => c.ids), marche: marcheConseil(), invocation: invocationScript(p.invocation), garder: (g => g?.cartes&&!g.provisional ? { ids: g.cartes.map(c => c.id), bonus: g.bonus, palier: g.palier, gardes: g.campagne.gardes, combats: g.campagne.avecTout } : null)((() => { try { return garderCalcule(); } catch { return null; } })()) };
      if(duScript&&u.searchParams.get('dock')==='1'){
        result.dock=coachOverview({plan:result,report:readJc(D('resultats','cauchemar3-global.json')),engineVersion:VER,catalogue:ENG?.G?.CHAR_BY_ID});
      }
      return send(res,200,result,'application/json',CORS);
    }
    if (u.pathname === '/raid' && req.method === 'POST') return send(res, 200, await raidConseil(JSON.parse(await body(req))), 'application/json', CORS);
    if (u.pathname === '/conseil' && req.method === 'POST') {
      const q = JSON.parse(await body(req));
      if (q.dom && q.dom !== MAN.dom) return send(res, 409, { err: 'version', attendu: q.dom, moteur: MAN.dom }, 'application/json', CORS);
      const r = await conseil(q); nConseil++; lastConseil = { t: Date.now(), ms: r.ms, sims: r.sims };
      return send(res, 200, r, 'application/json', CORS);
    }
    // Application (notifications Windows) : secret partage au demarrage
    if (u.pathname === '/app/alertes' && process.env.KITSU_APP_SECRET && req.headers['x-kitsu-app'] === process.env.KITSU_APP_SECRET) { const depuis = +(u.searchParams.get('depuis') || 0); return send(res, 200, alertes.filter(a => a.id > depuis)); }
    // Panneau
    if (u.pathname === '/' || u.pathname === '/index.html') return send(res, 200, readFileSync(path.join(here, 'panneau', 'index.html'), 'utf8').replace('__TOKEN__', TOKEN).replace('<!--EXT-->', EXT?.panneau?.() || ''), 'text/html; charset=utf-8');
    if(u.pathname==='/api/sauvegarde/export'&&req.method==='GET'){
      if(!own(req))return send(res,403,{err:'jeton invalide (recharge le panneau)'});
      const save=coachLocalBackup(readJc(D('data','sauvegarde.json')));
      return send(res,save?200:404,save||{err:'Aucune sauvegarde locale à exporter.'});
    }
    if (u.pathname.startsWith('/api/')) {
      await moteur();
      if (!own(req)) return send(res, 403, { err: 'jeton invalide (recharge le panneau)' });
      if (u.pathname === '/api/brain/diagnostic' && req.method === 'POST') {
        if(brainDiagnosticBusy||(job&&!job.fin))return send(res,409,{err:'Un calcul local est déjà en cours.'});
        const patch=MAN?.dom||VER,save=readJc(D('data','sauvegarde.json'));
        if(!save?.owned)return send(res,409,{err:'Collection non synchronisée'});
        const mode='campaign'; // PvP and cooperative modes require verified contexts.
        brainDiagnosticBusy=true;
        try{
          const {nativeDiagnosticPlans,defaultCampaignFight}=await import('./lib/brain-native.mjs');
          const {runDiagnosticBatch,storeDiagnostic}=await import('./lib/brain-diagnostic.mjs');
          const adapters=await import('./lib/v2search/search.mjs');
          const profile=profileV2(save);
          const fight=defaultCampaignFight(ENG.G,save);
          const spec=nativeDiagnosticPlans(ENG.G,save,{patch,mode,scenario:{fight},adapters,limit:2});
          const result=await runDiagnosticBatch(spec,{validate:config=>adapters.valid(ENG.G,config.team,config.scenario.cap??Infinity,false),
            runAll:jobs=>avecPool(pool=>pool.runAll(jobs,{}, {},4))});
          if(profileV2(readJc(D('data','sauvegarde.json')))!==profile||(MAN?.dom||VER)!==patch)
            return send(res,409,{err:'Collection ou patch modifié pendant le diagnostic'});
          return send(res,200,storeDiagnostic(D('data','brain'),{patch,profile,mode,result}));
        }finally{brainDiagnosticBusy=false}
      }
      if (u.pathname === '/api/brain' && req.method === 'GET') {
        const roster=u.searchParams.get('roster')||'owned';
        if(!['owned','global'].includes(roster))return send(res,400,{err:'Catalogue invalide'});
        const patch=MAN?.dom||VER,save=roster==='owned'?readJc(D('data','sauvegarde.json')):null,journal=roster==='owned'?readJc(D('data','combats-complets.json')):null;
        if(roster==='owned'&&!save?.owned)return send(res,409,{err:'Synchronise ta collection pour ouvrir le cerveau personnel.'});
        const {refreshBrain}=await import('./lib/brain-service.mjs'),{projectBrainGraph}=await import('./lib/brain-view.mjs');
        const cached=brainCache.get(roster);
        let data;
        if(cached&&cached.patch===patch&&cached.engineVersion===VER&&cached.save===save&&cached.journal===journal&&u.searchParams.get('refresh')!=='1')data=cached.data;
        else{
          data=refreshBrain(D('data','brain'),{G:ENG.G,B:ENG.B,SAVE:save||{},patch,roster,journal:journal||[]});
          brainCache.set(roster,{patch,engineVersion:VER,save,journal,data});
        }
        // Detect a new native catalogue even when the personal view opens first.
        if(roster==='owned'&&(brainCache.get('global')?.patch!==patch||brainCache.get('global')?.engineVersion!==VER)){
          const global=refreshBrain(D('data','brain'),{G:ENG.G,B:ENG.B,SAVE:{},patch,roster:'global',journal:[]});
          brainCache.set('global',{patch,engineVersion:VER,save:null,journal:null,data:global});
        }
        const {graph,knowledge,journalExcluded,journalEligible,mechanics}=data;
        const capture=roster==='owned'?(data.capture??=battleJournalCoverage((Array.isArray(journal)?journal:[]).filter(r=>r && r.engineVersion===patch))):null;
        const nativeAudit=brainAudit.status({version:VER,patch});
        const {readPatchChange}=await import('./lib/brain-patches.mjs');
        const patchChange=readPatchChange(D('data','brain'));
        const view=projectBrainGraph(graph,{query:(u.searchParams.get('query')||'').slice(0,120),focus:(u.searchParams.get('focus')||'').slice(0,240),kind:u.searchParams.get('kind')||'all'});
        const {planMechanics}=await import('./lib/brain-mechanics.mjs');
        const focused=view.details?.kind==='card'?Number(view.details.key.split(':')[1]):null;
        const mechanicPlan=planMechanics(mechanics,{focus:focused,limit:12});
        const subjects=new Set(graph.nodes.map(n=>n.key));
        const {brainMotorPlan}=await import('./lib/brain-motors.mjs');
        const suffix=roster==='global'?'-global':'';
        const motors=brainMotorPlan({patch,engineVersion:VER,roster,journal:journal||[],patchChange,
          reports:{campaign:readJc(D('resultats','cauchemar3'+suffix+'.json')),
            ...Object.fromEntries(['arena','tower','raid'].map(mode=>[mode,readJc(D('resultats','optimisation-'+mode+suffix+'.json'))]))},
          profiles:roster==='owned'?{campaign:profileV2(save),...Object.fromEntries(['arena','tower','raid'].map(mode=>[mode,optimizationProfile(save)]))}:{},
          arenaContext:roster==='owned'?arenaContext(save):null});
        const {answerBrain}=await import('./lib/brain-assistant.mjs');
        const {readDiagnostic}=await import('./lib/brain-diagnostic.mjs');
        const question=u.searchParams.get('ask');
        const assistant=question?answerBrain(question.slice(0,300),{graph,motors,mechanics,patchChange,knowledge}):null;
        const diagnostic=roster==='owned'?readDiagnostic(D('data','brain'),{patch,profile:profileV2(save),mode:'campaign',patchChange}):null;
        return send(res,200,{patch,roster,summary:graph.summary,view,journalExcluded,journalEligible,journalStats:data.journalStats,assistant,patchChange,diagnostic,capture,nativeAudit,quarantinedObservations:knowledge.quarantinedObservations,
          motors,mechanics:{summary:mechanics.summary,plan:mechanicPlan},facts:knowledge.facts.filter(f=>subjects.has(f.subject)).length,hypotheses:knowledge.hypotheses.length,
          contradictions:knowledge.contradictions.filter(f=>subjects.has(f.subject)).length,learningReady:false});
      }
      if(u.pathname==='/api/collection/relais'){
        if(req.method==='GET')return send(res,200,{...readJ(previewRelayFile()),actif:!!readJ(previewPairFile())?.hash});
        if(req.method==='POST'){
          const {activer}=JSON.parse(await body(req));
          if(activer!==true&&activer!==false)return send(res,400,{err:'Action non reconnue.'});
          const code=activer?randomBytes(24).toString('hex'):null;
          writePreviewFile(previewPairFile(),{hash:code?previewKeyHash(code).toString('hex'):null});
          writePreviewFile(previewRelayFile(),{cartes:[]});previewLast=0;
          return send(res,200,{code});
        }
      }
      if(u.pathname==='/api/collection/apercu'){
        const f=D('data','collection-apercu.json');
        if(req.method==='GET')return send(res,200,readJ(f)||{cartes:[]});
        if(req.method==='POST'){
          const {source,confirmer}=JSON.parse(await body(req));
          if(!ENG?.G)return send(res,409,{err:'Catalogue du jeu indisponible.'});
          const {previewCollection}=await import('./lib/collection-preview.mjs');
          const result=previewCollection(source,ENG.G.CHAR_BY_ID,classeRarete,readJ(f)?.cartes||[]);
          if(confirmer===true&&result.importees){
            mkdirSync(D('data'),{recursive:true});
            const old=readJ(f);
            if(old){writeFileSync(f+'.precedent.tmp',JSON.stringify(old));renameSync(f+'.precedent.tmp',f+'.precedent');}
            writeFileSync(f+'.tmp',JSON.stringify({cartes:result.cartes,t:Date.now()}));renameSync(f+'.tmp',f);
          }
          return send(res,200,result);
        }
      }
      if(u.pathname==='/api/collection/export'&&req.method==='GET'){
        const report=inventoryExport();return send(res,report?200:404,report||{err:'Aucune collection locale disponible.'});
      }
      if(u.pathname==='/api/garder/calcul'&&req.method==='POST'){
        const q=JSON.parse(await body(req)),save=readJc(D('data','sauvegarde.json'));
        if(!save?.owned)return send(res,409,{err:'Importe ta collection.'});
        if(q.profile&&q.profile!==profileV2(save))return send(res,409,{err:'La collection a changé. Actualise puis relance.'});
        if(brainDiagnosticBusy||(job&&!job.fin))return send(res,409,{err:'Un calcul est déjà en cours.'});
        const options=keepCalculation(save,garderCalcule(),q.force===true);
        return send(res,200,options?{id:lancer('cauchemar3',options),palier:options.palier}:{cached:true});
      }
      if (u.pathname === '/api/etat') { try{inventoryExport()}catch(e){if(!inventoryMirror.warned){inventoryMirror.warned=true;say('Export de collection indisponible : '+e.message)}}return send(res,200,etat()); }
      if (u.pathname === '/api/lancer' && req.method === 'POST') { if(brainDiagnosticBusy)return send(res,409,{err:'Un diagnostic Brain est en cours.'}); const q = JSON.parse(await body(req)); return send(res, 200, { id: lancer(q.action, q.options || {}) }); }
      if (u.pathname === '/api/arreter' && req.method === 'POST') { if (job && !job.fin) { if (job.chaine) job.chaine.arretee = true; job.proc.kill(); say(job.nom + ' : arrete'); } return send(res, 200, { ok: true }); }
      if (u.pathname === '/api/script') return send(res, 200, scriptInfo(false));
      if (u.pathname === '/api/reglages' && req.method === 'POST') { const r = { ...reglages(), ...JSON.parse(await body(req)) }; r.strategicGoal=goalOf(r.strategicGoal); mkdirSync(D('data'), { recursive: true }); writeFileSync(D('data', 'reglages.json'), JSON.stringify(r, null, 1)); say('reglages enregistres'); return send(res, 200, r); }
      // Fiches des cartes pour l'affichage (nom, rarete, serie, adresse du portrait). Les portraits ne sont pas copies :
      // le panneau les affiche depuis leur adresse d'origine, comme le jeu.
      // 5.63 : limite de puissance (V2) : trios acceptes sur le total, pour ton palier et pour chaque palier du guide.
      // 5.63 : guide d'un palier de Transcendance (resultats deja calcules, sans simulation).
      // 5.69 : cartes a garder a la prochaine Transcendance (calcul Campagne et Tour du palier suivant, sans simulation).
      if (u.pathname === '/api/garder') return send(res, 200, garderCalcule());
      if (u.pathname === '/api/arene-observations' && req.method==='GET'){
        const rows=readJ(D('data','combats-observes.json'))||[];
        const h=arenaHistory(rows,VER,arenaLearningState(rows)),name=id=>ENG?.G?.CHAR_BY_ID?.[id]?.n||String(id);
        h.matches=h.matches.map(m=>({...m,teamNames:m.team.map(name),enemyNames:m.enemy?.map(name)||null}));
        h.opponents=h.opponents.map(m=>({...m,enemyNames:m.enemy.map(name)}));
        return send(res,200,h);
      }
      if (u.pathname === '/api/arene-world' && req.method==='GET'){
        const dir=D('resultats','arena-world-history'),key=u.searchParams.get('key');
        if(key){
          if(!/^[a-f0-9]{64}$/.test(key))return send(res,400,{err:'Identifiant invalide'});
          const report=readJ(path.join(dir,key+'.json'));
          return report?.worldArena&&report.analysisKey===key?send(res,200,report):send(res,404,{err:'Classement introuvable'});
        }
        const history=arenaHistoryIndex(dir);
        const latest=readJc(D('resultats','optimisation-arena-global.json'));
        return send(res,200,{installed:VER,history,latest:latest?.worldArena?latest.analysisKey:null});
      }
      if (u.pathname === '/api/arene') return send(res, 200, readJc(D('resultats', 'arene.json')) || {});
      if (u.pathname === '/api/guide') { const S = readJc(D('data', 'sauvegarde.json')); if (!S?.owned) return send(res, 404, { err: 'aucune sauvegarde' });
        let prive = null; if (EXT?.planPrive) { try { prive = await EXT.planPrive({ D, readJ: readJc, S }); } catch {} }
        const reel = Number.isInteger(S?.rb?.n) && S.rb.n > 0 ? S.rb.n : 0, n = u.searchParams.get('palier'), p = n == null || n === '' ? reel : Math.max(0, Math.min(20, Math.round(+n) || 0));
        return send(res, 200, guidePalier({ G: ENG.G, S, n: p, R: f => readJc(D('resultats', f)), jeu, prive })); }
      // 5.68 : albums 2.0 et mini-collections (paliers, recompenses, sources des cartes manquantes). Lu, rien n'est simule.
      // Garde le resultat tant que la sauvegarde et le moteur ne changent pas (~0,8 s de calcul sur 2 000 cartes).
      if (u.pathname === '/api/albums') { const S = readJc(D('data', 'sauvegarde.json')); if (!S?.owned) return send(res, 404, { err: 'aucune sauvegarde' });
        if (ALB.S !== S || ALB.v !== VER) ALB = { S, v: VER, j: albumsDe(ENG.G, S) }; return send(res, 200, ALB.j); }
      if (u.pathname === '/api/puissance') return send(res, 200, puissanceInfo(u.searchParams.get('raretes')));
      if (u.pathname === '/api/collection') { const sv = readJ(D('data', 'sauvegarde.json')); if (!sv?.owned) return send(res, 404, { err: 'aucune sauvegarde' }); return send(res, 200, { t: sv.t || null, owned: sv.owned, lv: Object.fromEntries(Object.entries(sv.lv || {}).map(([k, v]) => [k, v?.l || 1])), stars: sv.stars || {}, lrx: Array.isArray(sv.lrx)?sv.lrx:[], team: sv.team || [], pve: sv.pve?.stars || null, tour: sv.tower?.best ?? null }); }
      if (u.pathname === '/api/campagne/prevision') return send(res, 200, u.searchParams.get('roster')==='global' ? previsionGlobal() : prevision());
      if (u.pathname === '/api/tour/prevision') return send(res, 200, previsionTour(u.searchParams.get('niveaux')));
      if (u.pathname === '/api/investissement' && req.method === 'POST') {
        const q=JSON.parse(await body(req)),p=await planCalcule(ENG.G),iv=p?.invocation;
        if(!iv?.mesure||iv.aRefaire)return send(res,409,{err:'Mesure actuelle requise'});
        if(!['carte','eveil','module'].includes(q?.type))return send(res,400,{err:'Type invalide'});
        const card=iv.catalogue?.cartes?.find(c=>c.id===q.id);
        const mod=iv.moduleComparisons?.find(m=>m.key===q.id);
        const gains=q.type==='module'?mod?.gains:q.type==='eveil'?card?.projection:card;
        if(!gains)return send(res,404,{err:'Action non mesurée'});
        const cost=q.cost==null?null:Number(q.cost);
        if(cost!=null&&(!Number.isFinite(cost)||cost<0))return send(res,400,{err:'Coût invalide'});
        const available=q.available==null?null:Number(q.available);
        if(available!=null&&(!Number.isFinite(available)||available<0))return send(res,400,{err:'Budget invalide'});
        const goal=q.type==='module'?({pve:'campaign',pvp:'pvp',tower:'tower',raid:'raid'}[mod.mode]||iv.strategicGoal):iv.strategicGoal;
        if(q.type==='module'&&mod?.type==='impact')return send(res,400,{err:'Le retrait mesure un impact, pas un investissement'});
        const result=investmentPreview({gains,cost,available,goal,conditional:q.type!=='carte'||!card?.possedee});
        return send(res,200,{...result,gains,goal,unit:q.unit==='gemmes'?'gemmes':q.unit==='essences'?'essences':q.unit==='fragments'?'fragments':'ressources'});
      }
      if(u.pathname==='/api/strategie'){
        const S=readJc(D('data','sauvegarde.json')),p=await planCalcule(ENG.G),iv=p?.invocation;
        const now=Date.now(),fresh=jeu&&now-jeu.t<15*60000?jeu:null,records=readJ(D('data','combats-observes.json'))||[];
        let installed=null,guide=null;try{installed=readFileSync(D('engine','current.txt'),'utf8').trim()}catch{}try{guide=garderCalcule()}catch{}
        const raw=readJc(D('resultats','conseils-ia.json'))?.invocation;
        return send(res,200,{audit:auditPredictions(records,VER),weakness:weaknessReport(records,VER),
          observedCounts:Object.fromEntries(['campaign','arena','tower','raid'].map(mode=>[mode,records.filter(x=>x.version===VER&&x.mode===mode).length])),
          farm:nativeFarm(ENG.G,S,now,fresh?.energie?.v??null),awakening:nativeAwakenings(ENG.G,S,now,fresh?.awakeningStatus),
          calendar:calendar(fresh,now),calendarFresh:!!fresh,transcendence:transcendencePreview(ENG.G,S,guide),
          diagnostic:diagnostic({engine:VER,installed,save:S,script:scriptInfo(),invocation:iv,job,now}),
          regression:iv?.mesure&&!iv.aRefaire?raw?.regression??null:null,experimental:{autoPromotion:false}});
      }
      if(u.pathname==='/api/investissements'&&req.method==='POST'){
        const q=JSON.parse(await body(req)),p=await planCalcule(ENG.G),iv=p?.invocation;
        if(!iv?.mesure||iv.aRefaire)return send(res,409,{err:'Mesure actuelle requise'});
        if(!Array.isArray(q.actions)||q.actions.length>24||!Number.isFinite(q.budget)||q.budget<0)return send(res,400,{err:'Actions ou budget invalides'});
        const actions=[];
        for(const x of q.actions){
          if(!['carte','eveil','module'].includes(x?.type)||!Number.isFinite(x.cost)||x.cost<0)continue;
          const card=iv.catalogue?.cartes?.find(c=>c.id===x.id);
          const mod=iv.moduleComparisons?.find(m=>m.key===x.id&&m.type!=='impact');
          const gains=x.type==='module'?mod?.gains:x.type==='eveil'?card?.projection:card;
          if(!gains)continue;
          actions.push({key:x.type+':'+x.id,label:mod?.label||card?.carte||String(x.id),conflict:x.type==='module'?'module:'+mod.card:'card:'+x.id,cost:x.cost,gains});
        }
        return send(res,200,budgetScenarios(actions,q.budget,goalOf(reglages().strategicGoal)));
      }
      if (u.pathname === '/api/plan') return send(res, 200, await planCalcule(ENG.G,u.searchParams.get('invocation')==='catalogue',true));
      // Repond tout de suite avec l'historique ; s'il manque un instantane, il est pris apres la reponse (le panneau redemande ensuite).
      if (u.pathname === '/api/modele') { const enCours = !MODELE.aJour(); send(res, 200, { historique: MODELE.historique(), adn: MODELE.adn(), enCours }); if (enCours) setImmediate(() => noterModele().catch(e => say('modele : ' + e.message))); return; }
      // Base commune (partage des calculs Campagne) : etat de mon ID, supprimer mes envois, changer d'ID. Les interrupteurs passent par /api/reglages.
      if (u.pathname === '/api/partage') { const reg = PARTAGE.reglagesPartage(), id = PARTAGE.identite(); let base = null, etat = null; try { [base, etat] = await Promise.all([PARTAGE.moi(reg), PARTAGE.etatBase(reg)]); } catch (e) { base = { err: e.message }; } return send(res, 200, { reglages: { utiliser: reg.utiliser, envoyer: reg.envoyer, verifier: reg.verifier, controler: reg.controler }, id: id.id.slice(0, 8), admin: !!id.admin, base, etat, enFile: PARTAGE.enFile(), serveurAttendu: VERSION_SERVEUR, cfJeton: !!(id.admin && readJ(D('data', 'partage.json'))?.cloudflare), journal: PARTAGE.journalPartage().slice(0, 12), ...(id.admin ? await infoIA() : {}) }); }
      if (u.pathname === '/api/partage/supprimer' && req.method === 'POST') { try { return send(res, 200, await PARTAGE.supprimerMesEnvois(PARTAGE.reglagesPartage())); } catch (e) { return send(res, 502, { err: e.message }); } }
      // PC validateur : publier ton IA (data/poids.json) comme IA commune de tous les calculs partages.
      if (u.pathname === '/api/partage/publier-ia' && req.method === 'POST') { if (!PARTAGE.identite().admin) return send(res, 403, { err: 'reserve au PC validateur' }); const p = readJ(D('data', 'poids.json')); if (!p?.W?.nm) return send(res, 400, { err: 'pas d IA entrainee sur ce PC' }); try { return send(res, 200, await PARTAGE.publierIA(PARTAGE.reglagesPartage(), { W: p.W, equipes: p.equipes || {}, version: p.version || '' })); } catch (e) { return send(res, 502, { err: e.message }); } }
      // PC validateur : jeton d'API Cloudflare pour « Mettre a jour le serveur » (garde dans data/partage.json, jamais renvoye).
      if (u.pathname === '/api/partage/cf-jeton' && req.method === 'POST') { if (!PARTAGE.identite().admin) return send(res, 403, { err: 'reserve au PC validateur' }); const j = String(JSON.parse(await body(req)).jeton || '').trim(); if (j && !/^[A-Za-z0-9_-]{30,200}$/.test(j)) return send(res, 400, { err: 'jeton illisible' }); const f = D('data', 'partage.json'), o = readJ(f) || {}; if (j) o.cloudflare = j; else delete o.cloudflare; writeFileSync(f, JSON.stringify(o, null, 1)); return send(res, 200, { ok: true, enregistre: !!j }); }
      if (u.pathname === '/api/partage/changer-id' && req.method === 'POST') return send(res, 200, { id: PARTAGE.changerIdentite().id.slice(0, 8) });
      if (u.pathname === '/api/raids') return send(res, 200, readJ(D('data', 'raids.json')) || []);
      if (u.pathname === '/api/carte-stats') return send(res, 200, carteStats(u.searchParams.get('id'), u.searchParams.get('trio')));
      if (u.pathname === '/api/fiche') { if (FICHE.v !== VER) FICHE = { v: VER, j: fiche(ENG.G, ENG.B) }; return send(res, 200, { version: VER, ...FICHE.j }); }
      if (u.pathname === '/api/cartes') { if (CARTES.v !== VER) { const RL = { C: 'N', U: 'R', R: 'SR', E: 'SSR', L: 'UR', M: 'LR' }; CARTES = { v: VER, c: Object.fromEntries(Object.values(ENG.G.CHAR_BY_ID).map(x => [x.id, [x.n, RL[x.r] || x.r, x.img ? (/^https:\/\//.test(x.img) ? x.img : 'https://kitsu.games/' + x.img.replace(/^\/+/, '')) : '', x.series?.name || '', x.series?.id || 0, x.pw || 0, x.atk || 0, x.def || 0, x.spd0 || 0, x.crit0 || 0, classeRarete(x) || RL[x.r] || x.r, x.mrx && x.lrxBase ? x.lrxBase : null]])), s: Object.fromEntries(Object.values(ENG.G.CHAR_BY_ID).filter(x => x.series?.id).map(x => [x.series.id, [x.series.name || '', /^https:\/\//.test(x.series.banner || '') ? x.series.banner : '', x.series.color || '']])) }; } return send(res, 200, CARTES, 'application/json', { 'Cache-Control': 'max-age=3600' }); }
      if (u.pathname === '/api/poids-historique') { const p = readJ(D('data', 'poids.json')); return send(res, 200, { actuel: p ? { regles: p.t || null, gains: p.gains || {}, equipes: Object.keys(p.equipes || {}).length, imitation: !!p.distillation, restaure: p.restaure || null } : null, copies: listerPoids() }); }
      if (u.pathname === '/api/poids-restaurer' && req.method === 'POST') { if (job && !job.fin) return send(res, 409, { err: 'attends la fin du calcul en cours' }); const { f } = JSON.parse(await body(req)); try { restaurerPoids(f); } catch (e) { return send(res, 400, { err: e.message }); } say('reglages de l\'IA restaures (' + f + ')'); return send(res, 200, { ok: true }); }
      if (u.pathname === '/api/patchs' && req.method === 'GET') {
        const patchs = patchArchive(readJc(D('data', 'patchs.json')) || [], readJc(D('data', 'patch-announcements-read.json')));
        return send(res, 200, { patchs, total: patchs.length, nonLus: patchs.filter(p => !p.vu && !p.vide).length });
      }
      if (u.pathname === '/api/patch-vu' && req.method === 'POST') {
        const f = D('data', 'patchs.json'), all = readJ(f) || [], q = JSON.parse(await body(req) || '{}');
        const announcements = D('data', 'patch-announcements-read.json');
        const seen = readPatchAnnouncements(readJ(announcements), q);
        if (q.tout === true || (q.de && q.vers && q.de !== 'annonce-kitsu')) {
          if (q.tout === true) all.forEach(p => p.vu = true);
          else { const p = all.find(x => x.de === q.de && x.vers === q.vers); if (p) p.vu = true; }
          writeFileSync(f, JSON.stringify(all));
        }
        writeFileSync(announcements, JSON.stringify(seen));
        const archive = patchArchive(all, seen);
        return send(res, 200, { ok: true, total: archive.length, nonLus: archive.filter(p => !p.vu && !p.vide).length });
      }
      if (u.pathname === '/api/alertes-test' && req.method === 'POST') { alertes.push({ id: Date.now(), type: 'test', titre: 'Alerte de test', texte: 'Les notifications KitsuV2 fonctionnent.', t: Date.now() }); return send(res, 200, { ok: true }); }
      if (u.pathname === '/api/script/code') { const f = scriptFile(); return send(res, f ? 200 : 404, f ? readFileSync(f, 'utf8') : 'introuvable', 'text/plain; charset=utf-8'); }
      if (u.pathname === '/api/ouvrir' && req.method === 'POST') { const url = JSON.parse(await body(req)).url; if (/^https:\/\/(github\.com\/(?:Drien95\/kitsu-ai|akasunaxv\/KitsuV2)|kitsu\.games|www\.tampermonkey\.net)\b/.test(url)) exec(process.platform === 'win32' ? `start "" "${url}"` : `xdg-open "${url}"`); return send(res, 200, { ok: true }); }
      if (u.pathname === '/api/resultat') { const f = path.basename(u.searchParams.get('f') || ''); const p = D('resultats', f); if (!existsSync(p)) return send(res, 404, { err: 'introuvable' }); return send(res, 200, readFileSync(p), /\.json$/.test(f) ? 'application/json' : 'text/plain; charset=utf-8'); }
      if (u.pathname === '/api/sauvegarde' && req.method === 'POST') { const b = await body(req); const j = JSON.parse(b); if (!j?.owned || !j.lv || typeof j.owned!=='object' || typeof j.lv!=='object' || Array.isArray(j.owned) || Array.isArray(j.lv) || !Object.keys(j.owned).length) return send(res, 400, { err: "ce n'est pas une sauvegarde complète KitsuV2" }); mkdirSync(D('data'), { recursive: true }); const file=D('data','sauvegarde.json'),old=readJ(file); if(old?.owned){const previous=D('data','sauvegarde.precedente.json');writeFileSync(previous+'.tmp',JSON.stringify(old));renameSync(previous+'.tmp',previous)}writeFileSync(file+'.tmp',b);renameSync(file+'.tmp',file);jCache.delete(file); say(`sauvegarde importee (${Object.keys(j.owned).length} cartes)`); return send(res, 200, { ok: true }); }
      if (u.pathname === '/api/dossier' && req.method === 'POST') { const d = { resultats: 'resultats', data: 'data', moteur: '.' }[JSON.parse(await body(req)).d] || '.'; const p = D(d); mkdirSync(p, { recursive: true }); exec(process.platform === 'win32' ? `explorer "${p}"` : `xdg-open "${p}"`); return send(res, 200, { ok: true }); }
      if (u.pathname === '/api/redemarrer-pool' && req.method === 'POST') { await fermerPool(); ENG = await loadEngine(); VER = ENG.version; MAN = JSON.parse(readFileSync(D('engine', VER, 'manifest.json'), 'utf8')); brainCache.clear(); brainAudit.reset(); say(`moteur recharge : ${VER}`); return send(res, 200, { ok: true, version: VER }); }
    }
    send(res, 404, { err: 'introuvable' });
  } catch (e) { send(res, 500, { err: String(e.message || e) }); }
}).on('error', e => { // un serveur KitsuV2 tourne deja sur ce port (application + KitsuV2.bat) : on s'arrete au lieu de garder ~500 Mo pour rien
  if (e.code === 'EADDRINUSE') { say(`le port ${PORT} est deja pris (KitsuV2 deja lance ?) : ce serveur s'arrete.`); process.exit(0); } throw e;
}).listen(PORT, '127.0.0.1', () => {
  say(`panneau KitsuV2 : http://127.0.0.1:${PORT}  (moteur ${VER}, ${NPOOL} fils pour le conseil, crees a la demande)`);
  if (process.argv.includes('--ouvrir')) exec(process.platform === 'win32' ? `start "" http://127.0.0.1:${PORT}/` : `xdg-open http://127.0.0.1:${PORT}/`);
});
