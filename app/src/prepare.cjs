const fs = require("node:fs"),
  path = require("node:path");
const root = path.join(__dirname, "../..");
const { version } = require("../package.json");
const { bundleCoachDock } = require("./coach-dock-bundle.cjs");
const coach = fs
  .readFileSync(path.join(root, "coach.user.js"), "utf8")
  .replaceAll("\r","")
  .replace(
    "if (S.lk && Object.keys(S.lk).length) data.lk = S.lk;",
    "if (S.lk && Object.keys(S.lk).length) data.lk = S.lk; if(Array.isArray(S.gear?.items)) data.gear={items:S.gear.items.map(({id,r,lv,uid})=>({id,r,lv,uid})),eq:S.gear.eq||{},shards:S.gear.shards,frags:S.gear.frags};",
  )
  .replace(
    "(S.pve?.team || []).join()]);",
    "(S.pve?.team || []).join(),S.gear?.items,S.gear?.eq,S.gear?.shards,S.gear?.frags]);",
  )
  .replaceAll("5.74.11", version)
  .replaceAll("Sante de KitsuAI", "Santé de KitsuV2")
  .replaceAll("panneau KitsuAI", "panneau KitsuV2")
  .replaceAll("KITSUAI", "KITSUV2")
  .replaceAll("#ff7a2f", "#ff3155")
  .replaceAll(".kitsu-tgt{outline:3px solid #ff3155", ".kitsu-tgt{outline:3px solid #ff7a2f")
  .replaceAll(".kitsu-all{outline:2px dashed #ff3155", ".kitsu-all{outline:2px dashed #ff7a2f")
  .replaceAll(".kitsu-btn{outline:3px solid #ff3155", ".kitsu-btn{outline:3px solid #ff7a2f")
  .replaceAll("Exporter pour le moteur local", "Exporter la sauvegarde JSON")
  .replaceAll("Colle-le dans ta conversation avec Claude (Ctrl+V).", "Conserve ce rapport pour le diagnostic KitsuV2.")
  .replaceAll("47123", "47124")
  .replaceAll("kitsu_ai.user.js", "coach-classique.user.js");
fs.writeFileSync(path.join(root, "coach-classique.user.js"), coach);
fs.writeFileSync(path.join(root, "kitsu_ai.user.js"), coach);
const panel = path.join(root, "moteur/panneau/index.html");
const fox = fs
  .readFileSync(path.join(root, "app/build/fox.svg"), "utf8")
  .replace('width="256" height="256"', 'width="30" height="30"');
fs.writeFileSync(
  panel,
  fs
    .readFileSync(panel, "utf8")
    .replace(
      /(<a class="brand" href="#accueil">)[\s\S]*?<\/a>/,
      "$1" + fox.trim() + "<b>KITSU<em>V2</em></b></a>",
    )
    .replace(
      /<link href="https:\/\/fonts.googleapis.com[^>]*Anton[^>]*>/,
      () =>
        "<style>@font-face{font-family:Anton;src:url(data:font/woff2;base64," +
        fs
          .readFileSync(
            path.join(
              __dirname,
              "../node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2",
            ),
          )
          .toString("base64") +
        ') format("woff2")}</style>',
    )
    .replaceAll("KITSUAI", "KITSUV2")
    .replaceAll(
      "Ouvert dans le navigateur.",
      "Versions dans la fenêtre principale.",
    )
    .replaceAll(
      "download/kitsu_ai.user.js",
      "download/coach-classique.user.js",
    ),
);
const art = JSON.parse(
  fs
    .readFileSync(path.join(root, "app/ui/showcase.js"), "utf8")
    .match(/export const images=(\{[^\n]+\})/)[1],
);
const pathsByUrl = JSON.stringify(art);
for (const [id, file] of Object.entries(art))
  art[id] =
    "data:image/webp;base64," +
    fs.readFileSync(path.join(root, "app/ui", file)).toString("base64");
const extra = fs
  .readFileSync(path.join(__dirname, "dashboard.html"), "utf8")
  .replace("/*__BRAIN_DASHBOARD__*/",()=>fs.readFileSync(path.join(__dirname,"brain-dashboard.js"),"utf8"))
  .replace("/*__LOCAL_COACH__*/",()=>fs.readFileSync(path.join(__dirname,"coach-dock-model.mjs"),"utf8").replace("export function coachDockModel","function coachDockModel")+"\n"+fs.readFileSync(path.join(__dirname,"coach-dock-local.js"),"utf8"))
  .replace("__ART__", () => JSON.stringify(art))
  .replace("__PATHS__", () => pathsByUrl)
  .replace("__CSS__", () =>
    JSON.stringify(
      fs
        .readFileSync(path.join(root, "app/ui/style.css"), "utf8")
        .replace(/@font-face[^}]+}/g, "")
        .replace(":root", ":host"),
    ),
  );
const html = fs
  .readFileSync(panel, "utf8")
  .replace(/<!--v2-start-->[\s\S]*?<!--v2-end-->/g, "")
  .replace(
    "$('majS').textContent = S;",
    "$('majS').textContent = window.v2status?.(S) || S;",
  )
  .replace(
    /<\/body>\s*<\/html>\s*$/,
    () => "<" + "!--v2-start-->" + extra + "<!--v2-end--></body></html>",
  );
if (!html.includes("<!--v2-start-->")) throw Error("Panneau non reconnu");
fs.writeFileSync(panel, html);
// Keep the historical Git tree intact. Prepare its runtime copy at build time.
const filesRoot = path.join(root, "moteur");
// Shared bounded global-roster sampler used by the native Tower and Raid scripts.
fs.copyFileSync(
  path.join(__dirname, "arena-world.mjs"),
  path.join(filesRoot, "lib/arena-world.mjs"),
);
fs.copyFileSync(
  path.join(__dirname, "equipment.mjs"),
  path.join(filesRoot, "lib/equipment.mjs"),
);
function patch(name, from, to) {
  const file = path.join(filesRoot, name),
    code = fs.readFileSync(file, "utf8").replaceAll("\r","");
  if (code.includes(to)) return;
  if (!code.includes(from)) throw Error("Adaptation impossible " + name);
  fs.writeFileSync(
    file,
    code.replace(from, () => to),
  );
}
patch(
  "serveur.mjs",
  "KITSU_MOTEUR: here }",
  "KITSU_MOTEUR: here, KITSU_GEAR: JSON.stringify(o.v2 || (action==='cauchemar3'?{kind:'off',mode:'deep'}:null)).slice(0,4096), KITSU_GEAR_RB: String(o.palier ?? '') }",
);
patch(
  "serveur.mjs",
  "{ ...d, ...(o[a] || {}) }",
  "{ ...d, ...(o[a] || {}), v2:o.v2 }",
);
patch(
  "lib/charger.mjs",
  "  return { G, B, version: man.version",
  `
  const request = JSON.parse(process.env.KITSU_GEAR || 'null');
  let active=G;
  if (request && request.kind !== 'off') {
    const file=D('data','sauvegarde.json');
    if(existsSync(file)){
      const save=JSON.parse(readFileSync(file,'utf8'));
      const rb=process.env.KITSU_GEAR_RB;
      if(rb)save.rb={...save.rb,n:Number(rb)};
      active=(await import('./equipment.mjs')).equippedEngine(G,save,request,G.powerCap(save));
    }
  }
  return { G:active, B, version: man.version`,
);
patch(
  "lib/journal.mjs",
  "return h53(code + '#' + simCode + '#' + out.join(';'));",
  "return h53((G.v2Equipment || '') + code + '#' + simCode + '#' + out.join(';'));",
);
patch(
  "lib/sim.mjs",
  "if (u.side === 'ally') return u;",
  `if (u.side === 'ally') {
        if(G.v2Equipment && u.gear){
          const item=B.autoGear(st,u);
          if(item)B.castGear(st,u,item.id,item.target);
          if(B.outcome(st))return null;
        }
        return u;
      }`,
);
patch(
  "panneau/index.html",
  "JSON.stringify({ action, options: o })",
  "JSON.stringify({ action, options: { ...o, v2:o.v2 || window.v2Loadout?.(action) } })",
);
patch(
  "serveur.mjs",
  "hashJeu(old) !== hashJeu(j) ||",
  "hashJeu(old) !== hashJeu(j) || JSON.stringify(old?.gear)!==JSON.stringify(j.gear) ||",
);
patch(
  "panneau/index.html",
  "async function lancer(action, confirme, extra = {}) {",
  "async function lancer(action, confirme, extra = {}, enqueue=false) {\n  if(window.v2RouteJob?.(action))return;\n  if(!enqueue&&window.v2Busy)return toast('Termine ou arrête l’optimisation en cours.');",
);
fs.copyFileSync(path.join(__dirname,'raid-strategy.mjs'),path.join(filesRoot,'lib/raid.mjs'));
fs.copyFileSync(path.join(__dirname,"campaign.mjs"),path.join(filesRoot,"lib/campaign.mjs"));
const source=fs.readFileSync(path.join(__dirname,"search.mjs"),"utf8");
const auto=source.slice(source.indexOf("export function auto("),source.indexOf("export function duel("));
if(!auto.includes("perfect:"))throw Error("Politique auto manquante");
fs.writeFileSync(path.join(filesRoot,"lib/auto.mjs"),auto);
patch("lib/worker.mjs","import { parentPort,", "import {auto as autoV2} from './auto.mjs';\nimport { parentPort,");
patch("lib/worker.mjs","if (j.type === 'tower')",`if(j.type==='v2auto'){
        const result={points:0,wins:0,ko:0,late:0,cycles:0}, f=idxV2.fight(j.f);
        for(let i=0;i<j.count;i++){
          const r=autoV2(G,G.setupBattle(f,j.team,j.seed+i).st,false,j.policy==='smart'?pol:null);
          result.points+=Number(r.perfect);result.wins+=Number(r.win);
          result.ko+=Number(r.ko);result.late+=Number(r.turns>8);result.cycles+=r.turns;
        }
        return result;
      }
      if (j.type === 'tower')`);
patch("serveur.mjs","function prevision() {","import {profile as profileV2,optimizationProfile,completion,arenaContext} from './lib/campaign.mjs';\nfunction prevision() {");
patch("serveur.mjs","return { valides, cartes, puissance:", "return { ...completion(COMBATS_DIFF.carte,sv?.pve?.stars), profil:profileV2(sv), gearCount:sv?.gear?.items?.length??null, cartes, puissance:");
patch("serveur.mjs","sauvegarde: sv ? { t: sv.t,", "sauvegarde: sv ? { profil:profileV2(sv), optimisationProfil:optimizationProfile(sv), arenaContext:arenaContext(sv), t: sv.t,");
patch("serveur.mjs","const p = D('resultats', f); if (!existsSync(p))",`const p = D('resultats', f);
        if(/^cauchemar3(?:-global)?(?:-p[0-9]+)?[.]json$/.test(f)){
          const data=readJc(p),sv=readJc(D('data','sauvegarde.json'));
          if(!sv || !data?.modulesV2 || data.modulesV2.fingerprint!==profileV2(sv) || data.version!==VER)return send(res,404,{err:'Calcul nécessaire pour cette collection'});
        }
        if (!existsSync(p))`);
patch("cauchemar3.mjs","const PART_ON = ROSTER_MODE !== 'global' && !arg('sans-partage')", "const PART_ON = !unifiedCampaign && !G.v2Equipment && ROSTER_MODE !== 'global' && !arg('sans-partage')");
// The source now filters positive owned counts and supports the global catalogue directly.
patch("cauchemar3.mjs","const VALIDES = new Set(","const VALIDES = new Set("+"/* liste filtrée avant la course */");
patch("cauchemar3.mjs","const paquets = DIFF.map",`const validKeys=new Set(camp.flatMap(f=>DIFF.map(([,s])=>f+s)));
for(const f of VALIDES)try{if(!validKeys.has(f)||!G.findFight(f))VALIDES.delete(f)}catch{VALIDES.delete(f)}
const paquets = DIFF.map`);
patch("cauchemar3.mjs","meilleurs: DIRECT ? (() => { try { return JSON.parse(readFileSync(D('resultats', F3), 'utf8')).meilleurs || {}; } catch { return {}; } })() :", "meilleurs: DIRECT ? {} :");
patch("cauchemar3.mjs","// 5.42 : calcul complet fini",`
const {finishCampaign}=await import('./lib/campaign.mjs');
const requestV2={...JSON.parse(process.env.KITSU_GEAR||'null'),specialistsMinutes:+arg('budget-specialistes',60)};
let priorStudies=[];
if(requestV2)try{priorStudies=JSON.parse(readFileSync(D('resultats',F3),'utf8')).modulesV2.worlds.flatMap(w=>w.studies||[])}catch{/* first run */}
out.modulesV2=await finishCampaign({priorStudies,G,SAVE,carte,trios,idsAll:IDS,legal:LIM.actif?LIM.okPositions(IDS):()=>true,cap:LIM.plafond,pool,WA,paquets,mondeDe,MONDES,out,J,h53,sigG,version,log,request:requestV2,check:async()=>{if(PAUSE && Date.now()-T0>PAUSE*60000)await pause()}});
out.duree=Math.round((Date.now()-T0)/1000);
out.combatsSimules+=out.modulesV2.tests;
J.flush();
// 5.42 : calcul complet fini`);
patch("panneau/index.html","badge('nbCamp', C3 ? nbE(C3.fait) + ' / ' + nbE(C3.prevu) : b0 ? fmt(b0.troisEtoiles) + ' %' : '', 'g');",`badge('nbCamp', SY.prev?.total ? nbE(SY.prev.done)+' / '+nbE(SY.prev.total) : '', 'g');
  $('nbCamp').title='Combats à 3★ sur les six difficultés, tous mondes permanents';`);
patch("panneau/index.html","(E.sauvegarde?.t || '');\n  if (k === SY.k)", "(E.sauvegarde?.profil || E.sauvegarde?.t || '');\n  if (k === SY.k)");
patch("panneau/index.html","if (!premier) { COL.j = null;", "if (!premier) { CP.j=null;campCharger(); COL.j = null;");
patch("panneau/index.html","Tous les trios de tes cartes MR, LR-X et LR sont essayés.", "Seules les cartes MR, LR-X et LR sont analysées. Le palier détermine les trios admissibles; la finale compare les modules par monde.");
patch("panneau/index.html","const o = {};\n  if (action === 'tout')","const o = {};\n  if(action==='cauchemar3' && window.v2Check && !window.v2Check(extra?.roster))return;\n  if (action === 'tout')");
patch("panneau/index.html","CP.j = await api('/api/resultat?f=cauchemar3.json')",`const pal=CHX.c3.pal, real=E?.sauvegarde?.rb?.n??CP.prev?.puissance?.palier;
 const prefix=window.v2Loadout?.('cauchemar3')?.roster==='global'?'cauchemar3-global':'cauchemar3';
 const suffix=prefix==='cauchemar3-global'?'':(pal!=null&&pal!==''&&Number(pal)!==Number(real)?'-p'+Number(pal):'');
 CP.j = await api('/api/resultat?f='+prefix+suffix+'.json')`);
patch("panneau/index.html","CHX[k].pal = v; chxSave(); chxMaj(k);","CHX[k].pal = v; chxSave(); chxMaj(k); if(k==='c3')campCharger();");
patch("serveur.mjs","out.actuel = statsUnite(G, B, id, lv, stars); out.max = statsUnite(G, B, id, 99, stars);",`
    const kit={...(B.kitOf?.({id:+id})||B.KITS?.[id]||{})};
    const nativePassive=G.passiveOf?.(+id);
    if(!kit.passif&&nativePassive)kit.passif={nom:nativePassive.name,effet:nativePassive.desc};
    out.skills=['passif','a','s','u'].map(k=>({nom:kit[k]?.nom,effet:kit[k]?.effet}));
    out.awake=!!(sv && (G.cardIsAwakened(sv,+id)||sv.eveil?.cartes?.includes(+id)));
    out.base=statsUnite(G,B,id,1,0);
    out.actuel=statsUnite(G,B,id,lv,stars);
    out.cap=out.awake?100:99;
    out.max=statsUnite(G,B,id,out.cap,stars);
    const stock=sv?.gear?.items||[];
    out.modules=(sv?.gear?.eq?.[id]||[]).map(uid=>stock.find(x=>x.uid===uid)).filter(Boolean).map(m=>[G.GEAR.find(g=>g.id===m.id)?.name,G.GEAR_RAR_NAME[m.r],m.lv]);
    out.collectifs=sv?.lk?.[id]||[];`);
patch("panneau/index.html","const pareil = r.lv >= 99,","const pareil = r.lv >= r.cap,");
patch("panneau/index.html","pareil ? 'niveau 99'","pareil ? 'niveau '+r.cap");
patch("panneau/index.html","pointillés = au 99","pointillés = au ${r.cap}");
patch("panneau/index.html","if (r?.actuel && r.echelle) {",`if(r?.base){
    const label=['Passif','Attaque','Technique','Ultime'];
    h+='<div class="sp"></div><h2>Progression</h2><p>'+esc(r.awake?'Éveillée':'Non éveillée')+' · statistiques individuelles hors trio et modules</p><table><thead><tr><th>Stat</th><th>Base</th><th>Actuel</th><th>Niv. '+r.cap+'</th></tr></thead><tbody>';
    for(const [k,n] of RD_AX)h+='<tr><td>'+esc(n)+'</td>'+[r.base,r.actuel,r.max].map(o=>'<td>'+esc(k==='crit'?Math.round(100*o[k])+' %':String(Math.round(o[k])))+'</td>').join('')+'</tr>';
    h+='</tbody></table><div class="sp"></div><h2>Compétences</h2>';
    r.skills.forEach((s,i)=>{if(s.nom||s.effet)h+='<div class="chg"><div><b>'+label[i]+' · '+esc(s.nom||'')+'</b><p>'+esc(s.effet||'')+'</p></div></div>'});
    if(r.modules.length)h+='<h2>Modules équipés</h2>'+r.modules.map(m=>'<p>'+esc(m[0])+' · '+esc(m[1])+' +'+m[2]+'</p>').join('');
    if(r.collectifs.length)h+='<h2>Collectifs choisis</h2><p>'+r.collectifs.map(x=>esc(String(x).split('|').pop())).join(' · ')+'</p>';
    for(const result of window.v2Teams||[]){
      const member=result.cards?.find(c=>c.id===+id);
      if(!result.personal||!member)continue;
      h+='<h2>'+esc(({arena:'Arène',raid:'Raids',tower:'Tour'})[result.m]||result.m)+' · '+esc(String(result.metric))+'</h2>'+equipeHTML(result.cards.map(c=>c.id),1);
      h+='<p>'+member.gear.map(g=>esc(g.name)+' · '+esc(g.grade)+' +'+g.lv).join(' · ')+'</p>';
    }
    const matchs=(CP.j?.modulesV2?.worlds||[]).filter(w=>w.cards.some(c=>c.id===+id));
    if(matchs.length)h+='<h2>Campagne auto · '+matchs.length+' mondes</h2>'+matchs.map(w=>'<div class="chg">'+esc(w.name)+' · '+w.safe+'/'+w.total+' au seuil de 90 % '+equipeHTML(w.cards.map(c=>c.id),1)+'</div><p>'+w.cards.find(c=>c.id===+id).gear.map(g=>esc(g.name)+' · '+esc(g.grade)+' +'+g.lv).join(' · ')+'</p>').join('');
  }
  if (r?.actuel && r.echelle) {`);
// Some exports contain only raw game state. Also accept the coach's explicit snapshot.
patch('lib/puissance.mjs','const awP = G && L?.force ? awDuPalier(G, S, L.rb) : null;',`const awP = G && (L?.force || (S?.eveil?.aw==null && S?.rb?.n!=null)) ? awDuPalier(G, S, L?.force ? L.rb : S.rb.n) : null;`);
patch('lib/puissance.mjs','  const champs = id => ({ ...(aw ?',`  if(aw && G?.cardIsAwakened)for(const id of Object.keys(S?.owned||{}).map(Number))if(S.owned[id]>0&&G.cardIsAwakened(S,id))ev.add(id);
  const champs = id => ({ ...(aw ?`);
patch('cauchemar3.mjs',"writeFileSync(D('resultats', F3), JSON.stringify(out, null, 1));",`const {storeReport}=await import('./lib/report.mjs');
storeReport(D('resultats',F3),out);`);
fs.copyFileSync(path.join(__dirname,'report.mjs'),path.join(filesRoot,'lib/report.mjs'));
patch("panneau/index.html",
  "const mine = r.liens.filter(l => l.ids.length > 1).sort((a, b) => l2(b) - l2(a) || b.garde - a.garde || b.pct - a.pct), l2 = l => l.ids.includes(+id) ? 1 : 0;",
  "const l2 = l => l.ids.includes(+id) ? 1 : 0; const mine = r.liens.filter(l => l.ids.length > 1).sort((a, b) => l2(b) - l2(a) || b.garde - a.garde || b.pct - a.pct);");
fs.copyFileSync(path.join(__dirname,'race.mjs'),path.join(filesRoot,'lib/race.mjs'));
patch('cauchemar3.mjs','const useCompact = false;', 'const useCompact = unifiedCampaign;');
patch('cauchemar3.mjs',"if (arg('max-trios')) rangs =",`import {sampleRanks,raceLimit,reduceRace} from './lib/race.mjs';
const raceMode=JSON.parse(process.env.KITSU_GEAR||'null')?.mode;
const exhaustiveGlobal=ROSTER_MODE==='global'&&raceMode==='wide'&&!arg('max-trios');
const candidateCount=compact?.size??rangs?.length??NTOT;
const eligibleCount=ROSTER_MODE==='global'?(exhaustiveGlobal?countLegalWorldTeams(NI,legalPosition):null):candidateCount;
if(rosterCoverage)rosterCoverage={...rosterCoverage,eligible:eligibleCount,exhaustive:exhaustiveGlobal};
if(!exhaustiveGlobal&&candidateCount>raceLimit(raceMode)){
 const prior=ROSTER_MODE==='global'?[]:[SAVE.team,SAVE.pve?.team].filter(Array.isArray);
 try{
  const prev=JSON.parse(readFileSync(D('resultats',F3),'utf8')).modulesV2;
  for(const w of prev?.worlds||[])prior.push(w.cards.map(c=>c.id));
 }catch{/* premier calcul */}
 rangs=sampleRanks({index:compact,ranks:rangs,tri:TRI,ids:IDS,limit:raceLimit(raceMode),priority:prior,
  power:id=>{const x=CH[id];return ((x.atk||0)+(x.def||0))*(1+ET(id)*.04)*LV(id)},
  series:id=>CH[id].series?.id});
 log('Recherche approchée · '+rangs.length+' trios présélectionnés sur '+candidateCount);
}
if (arg('max-trios')) rangs =`);
patch('cauchemar3.mjs','alive = eliminer(alive, pi); entonnoir.push',`alive = eliminer(alive, pi);
  alive=reduceRace(alive,raceMode,pi,score,objsAvec([IMOY,2,1,0]));
  entonnoir.push`);
patch('cauchemar3.mjs','raretes: RARETES, trios: T,','raretes: RARETES, trios: T, eligibleCount,');

patch('cauchemar3.mjs',"const ANCIENS = nettoyerAnciens(D('cache'),","const ANCIENS = unifiedCampaign ? [] : nettoyerAnciens(D('cache'),");
patch('cauchemar3.mjs','let alive = DIRECT ? [] : [...Array(T).keys()]; const entonnoir = [];',`
if(unifiedCampaign){
 const {finishCampaign,projectCampaign}=await import('./lib/campaign.mjs');
 const {storeReport}=await import('./lib/report.mjs');
 const request={...GEAR_REQUEST,nativeSelection:true,selectionLimited:!!arg('max-trios'),specialistsMinutes:+arg('budget-specialistes',60)};
 if(ROSTER_MODE==='global')request.kind='farm';
 const MONDES=G.ALL_WORLDS.filter(w=>w.id!=='halloween').map(w=>({id:w.id,nom:w.name||w.title||w.id}));
 const mondeDe=new Map();
 for(const w of G.ALL_WORLDS)for(const f of w.fights)for(const [,suffix] of DIFF)mondeDe.set(f.id+suffix,w.id);
 let previous=null;
 try{previous=JSON.parse(readFileSync(D('resultats',F3),'utf8'))}catch{/* premier calcul */}
 const previousScope=previous?.rosterMode||'owned',compatiblePrevious=previousScope===ROSTER_MODE;
 const priorStudies=compatiblePrevious?(previous?.modulesV2?.worlds?.flatMap(w=>w.studies||[])||[]):[];
 const priorTeams=[...(ROSTER_MODE==='global'?[]:[SAVE.team,SAVE.pve?.team]),...(compatiblePrevious?(previous?.modulesV2?.worlds||[]).map(w=>w.cards.map(c=>c.id)):[]),...(compatiblePrevious?(previous?.modulesV2?.globalValidated||[]).map(w=>w.cards.map(c=>c.id)):[])];
 const out={version,signatureCombat:sigG,date:new Date().toISOString(),niveaux:NIV,rosterMode:ROSTER_MODE,rosterCoverage,cartes:IDS.length,raretes:RARETES,trios:T,eligibleCount,
  puissance:LIM.actif?{plafond:LIM.plafond,transcendances:LIM.rb,palierChoisi:LIM.force,triosTotal:NTOT}:null,
  eveil:EV.aw||0,combats:Object.fromEntries(DIFF.map(([d],i)=>[d,NCOMB[i]])),difficultes:DIFF.map(d=>d[0]),mondes:MONDES,
  mode:'auto-unified',valides:VALIDES.size,partage:{coupe:'Politique auto KitsuV2 : scores historiques non interchangeables'}};
 try{
  if(!T)throw Error('Aucun trio admissible pour cette collection.');
  log(ROSTER_MODE==='global'&&request.mode==='wide'&&!request.selectionLimited?'Balayage exhaustif : tous les trios légaux sur les combats représentatifs':'Moteur KitsuV2 : recherche structurée et validation automatiques, sans course historique');
  out.modulesV2=await finishCampaign({priorStudies,priorTeams,G,SAVE,carte,trios,idsAll:IDS,legal:legalPosition,cap:LIM.plafond,pool,WA,paquets,mondeDe,MONDES,out,J,h53,sigG,version,log,request,rosterMode:ROSTER_MODE,check:async()=>{if(PAUSE&&Date.now()-T0>PAUSE*60000)await pause()}});
  Object.assign(out,projectCampaign(out));
  out.duree=Math.round((Date.now()-T0)/1000);out.combatsSimules=out.modulesV2.tests;out.paquetsRepris=out.modulesV2.reused;
  out.vitesse=Math.round(out.combatsSimules/Math.max(1,(Date.now()-T0)/1000));
  const {motorProvenance}=await import('./lib/brain-motors.mjs');
  // signatureCombat is a native combat signature, not a byte-level engine hash.
  // The evaluator identity stays unknown until the independent engine audit.
  const {engineDir}=await import('./lib/charger.mjs');
  const manifest=JSON.parse(readFileSync(engineDir(version)+'/manifest.json','utf8'));
  out.brainProvenance=motorProvenance({mode:'campaign',roster:ROSTER_MODE,patch:manifest.dom||version,engineVersion:version,
   profile:out.modulesV2.fingerprint,createdAt:out.date,newTrials:out.modulesV2.tests,reusedTrials:out.modulesV2.reused});
  J.flush();mkdirSync(D('resultats'),{recursive:true});storeReport(D('resultats',F3),out);
  log('Calcul KitsuV2 terminé · '+out.combatsSimules+' essais nouveaux · '+out.paquetsRepris+' repris');
 }finally{J.flush();eveil.fin();await pool.close()}
 process.exit(0);
}
let alive = DIRECT ? [] : [...Array(T).keys()]; const entonnoir = [];`);

patch('cauchemar3.mjs','const sigColl = h53(IDS.map(id => cleCarte(id)).join(\',\'));',`const sigColl = h53(IDS.map(id => cleCarte(id)).join(',')+(Number.isFinite(raceLimit(raceMode))?'|'+raceMode+'|'+h53(TRI.join(',')):''));
`.trim());
patch('cauchemar3.mjs',"const cands = [...new Set([...classes.slice(0, NCE).map(x => x.t), ...prets, ...scriptSet, ...(cur != null ? [cur] : [])])];",`const nbC=raceMode==='quick'?10:raceMode==='deep'?40:Infinity;
  const cands = [...new Set([...classes.slice(0,Math.min(NCE,nbC)).map(x=>x.t),...prets.slice(0,nbC),...[...scriptSet].slice(0,nbC),...(cur!=null?[cur]:[])])];`);
patch('panneau/index.html',"const T = chxTriosOk('c3', P), D = P.dernier;",`const selectedMode=$('v2profile')?.value,allowedV2=chxTriosOk('c3',P);
  const T=Math.min(allowedV2,({quick:768,wide:768,deep:6144})[selectedMode]||Infinity),D=P.dernier;`);
patch('panneau/index.html',"const total = direct ? sDirect : s1 + sSuite + sFinale + mCand + sCamp + b * 60, R = chxRender('c3', P, total)",`const validation=(selectedMode==="wide"?allowedV2*nd*2/vit:0)+parTrio*(+$('v2trials')?.value||64)/vit;
  const total = validation+(direct ? sDirect : s1 + sSuite + sFinale + mCand + sCamp + b * 60), R = chxRender('c3', P, total)`);
patch('panneau/index.html',"tile('Trios à tester', n(T), chxTriosSous('c3', P))","tile('Trios présélectionnés', n(T), n(allowedV2)+' admissibles · élimination progressive')");
patch('panneau/index.html',"['c4', 'Spécialistes Cauchemar', b * 60, 'aucun']","['c4', 'Spécialistes auto', b * 60, 'aucun'],['c2','Validation auto hors alternatives',validation]");
patch('panneau/index.html','Le calcul va jusqu’au bout, même long. Rien n’est manqué.','Pas de pause programmée. La sélection dépend du mode choisi.');
patch('panneau/index.html','il ira au bout, rien n’est manqué.','fin estimée avant la pause.');
patch('panneau/index.html','Toutes tes raretés sont essayées : rien n’est écarté d’avance.','Toutes les raretés disponibles sont admissibles.');
patch('panneau/index.html','chacun cherché sur tous tes trios, sans course','recherche sur les trios présélectionnés');
patch('panneau/index.html','function campProgres(L) {',`function campProgres(L) {
  const stageV2=[...L].reverse().find(l=>/Balayage auto|Validation auto/.test(l))||'';
  const survey=stageV2.match(/Balayage auto ([0-9]+)\\/([0-9]+)(.*)/);
  if(survey)return {pct:Math.floor(100*survey[1]/Math.max(1,+survey[2])),txt:survey[0]};
  const phase=[...L].reverse().map(l=>l.match(/Validation auto ([0-9]+)\\/([0-9]+)(.*)/)).find(Boolean);
  if(phase)return {pct:Math.floor(100*phase[1]/Math.max(1,+phase[2])),txt:'Finale auto · '+phase[1]+' / '+phase[2]+phase[3]};`);
patch('panneau/index.html',"pct: 98, txt: 'Plan, liens actifs et diagnostic : presque fini.'","pct: 98, txt: 'Préparation de la validation automatique.'");
patch('serveur.mjs','const okT = t => !L || L.ok(t);',`const okT = t => !L || L.ok(t);
        const {fightGuide,guideChoices}=await import('./lib/report.mjs');
        const autoPlan=fightGuide(c3,String(q.fid),profileV2(readJ(D('data','sauvegarde.json'))),VER);
        const autoTeams=guideChoices(autoPlan).map(p=>p.team.map(c=>c.id)).filter(okT);`);
patch('serveur.mjs','{ trios: row ? [...new Set([row[2], row[4]])].filter(i => i >= 0).map(i => e.trios[i]).filter(t => Array.isArray(t) && okT(t)) : [], niveaux:',`{ autoPlan, trios: autoTeams, niveaux:`);
const enhancedCoach=require('./coach-browser.cjs')(coach,source,fs.readFileSync(path.join(__dirname,'coach-engine.mjs'),'utf8'))
 .replace("if (!ids.length || new Set(ids).size !== ids.length)", "if (ids.length!==3 || new Set(ids).size !== ids.length)")
 .replace("Sélectionne de une à trois cartes différentes.", "Sélectionne trois cartes différentes.")
 .replace("localAsk('/arene-contre', { ids }, 12000)", "localAsk('/arene-contre', { ids }, 25000)")
 .replace("trio.score + ' pts'", "trio.score + ' % de victoire (' + trio.wins + '/' + trio.n + ')'")
 .replace("output.replaceChildren(list, 'Niveaux adverses estimés à 99.');", "output.replaceChildren(list, 'Analyse rapide : ' + result.trios + ' trios · adversaires estimés niveau 99 sans modules · ' + (result.inventoryKnown?'modules équipés synchronisés':'inventaire absent, simulation sans modules'));")
 .replace("return fid + '|' + (base ?", "return 'auto-v2|' + JSON.stringify([S.gear,S.lk,S.eveil,S.rb]) + '|' + fid + '|' + (base ?")
 .replace("if (r?.res?.length === list.length) res = list.flatMap", "if (r?.source==='kitsuv2-auto' && r.res?.length === list.length) res = list.flatMap")
 .replace("if (r?.res?.length === rows.length) return r.res.map", "if (r?.source==='kitsuv2-auto' && r.res?.length === rows.length) return r.res.map")
 .replace("Calcul du PC · ", "KitsuV2 auto · ")
 .replace('const ex = c.exact, exIds',`this._autoV2={fid,plan:c.autoPlan};
            const ex = c.exact, exIds`);
const anchor="              };\n              setTimeout(chunk, 0);\n            }), 300);";
const at=enhancedCoach.indexOf(anchor,enhancedCoach.indexOf('const exR = res.find'));
if(at<0)throw Error('Affichage du guide introuvable');
const scriptV2=enhancedCoach.slice(0,at)+`
                const record=this._autoV2;
                if(record?.fid===W.f.id&&record.plan){
                  const plan=record.plan;
                  const pairs=[['Auto KitsuV2',plan.main],[plan.strong?'Alternative · avantage net':'Alternative à vérifier',plan.alternative]];
                  if(plan.strong&&plan.alternative?.points>plan.control&&plan.alternative.points*10>=9*plan.n)pairs.reverse();
                  for(const [label,p] of pairs){
                    if(!p||!p.team.every(c=>S.owned?.[c.id]))continue;
                    const box=document.createElement('details'),head=document.createElement('summary');
                    head.textContent=(plan.rescue&&p===plan.alternative?'Spécialiste confirmé':label)+' · '+p.points+'/'+plan.n+' à 3★ · équipement simulé';
                    box.append(head);
                    if(p===plan.main&&plan.tactic){const note=document.createElement('p');note.textContent='Conseil manuel · '+plan.tactic;box.append(note);}
                    for(const c of p.team){
                      const line=document.createElement('div');
                      line.textContent=short(c.id)+' · niv. '+c.level+' · '+(c.gear.join(', ')||'sans module')+' · '+c.links.map(x=>String(x).split('|').pop()).join(', ');
                      box.append(line);
                    }
                    tb.append(box);
                  }
                }
`+enhancedCoach.slice(at);
if(scriptV2.match(/@version\s+(\S+)/)?.[1]!==version||!scriptV2.includes("__v: '"+version+"'")||!scriptV2.includes("window.KitsuAI.__v === '"+version+"'"))throw Error('Version du Coach incohérente');
for(const name of ['coach-classique.user.js','kitsu_ai.user.js'])fs.writeFileSync(path.join(root,name),bundleCoachDock(scriptV2,fs.readFileSync(path.join(root,'coach-dock.browser.js'),'utf8'),version));
fs.copyFileSync(path.join(__dirname,'rescue.mjs'),path.join(filesRoot,'lib/rescue.mjs'));
fs.copyFileSync(path.join(__dirname,'sweep.mjs'),path.join(filesRoot,'lib/sweep.mjs'));
patch('lib/worker.mjs',"if(j.type==='v2auto'){",`if(j.type==='survey'){
        let perfect=0,hard=0,wins=0,cycles=0;
        for(const [i,id] of j.fights.entries()){
          const r=autoV2(G,G.setupBattle(idxV2.fight(id),j.team,3000+i).st);
          perfect+=+r.perfect;wins+=+r.win;cycles+=Math.min(50,r.turns);
          if(id.endsWith('@xn'))hard+=+r.perfect;
        }
        return [perfect*10000+wins*100-cycles,hard, wins*1000-cycles];
      }
      if(j.type==='v2auto'){`);
fs.copyFileSync(path.join(__dirname,'queue.mjs'),path.join(filesRoot,'lib/queue.mjs'));
patch('serveur.mjs','let job = null; const history = [];',`import {queue as makeQueue} from './lib/queue.mjs';
import {renameSync as replaceQueue,writeFileSync as saveQueue} from 'node:fs';
const qfile=D('data','attente.json');
const waitList=makeQueue({read:()=>readJ(qfile),save:items=>{
 mkdirSync(D('data'),{recursive:true});saveQueue(qfile+'.new',JSON.stringify(items),{mode:0o600});replaceQueue(qfile+'.new',qfile);
},busy:()=>job&&!job.fin,start:(a,o)=>lancer(a,o),profile:()=>profileV2(readJ(D('data','sauvegarde.json')))});
let job = null; const history = [];`);
patch('serveur.mjs',"if (u.pathname === '/api/etat')",`if(u.pathname==='/api/attente'&&req.method==='POST')return send(res,200,waitList.command(JSON.parse(await body(req))));
      if (u.pathname === '/api/etat')`);
patch('serveur.mjs','historique: history, resultats:', 'attente:waitList.state(), historique: history, resultats:');
patch('serveur.mjs',"if (action === 'telecharger') { try", "waitList.finish(code,job.pause); if (action === 'telecharger') { try");
patch('serveur.mjs',"code: chaine.arretee ? 1 : 0, chaine }; noterModele()", "code: chaine.arretee ? 1 : 0, chaine }; waitList.finish(job.code,job.pause); noterModele()");
patch('panneau/index.html',"if (!confirme && est && est.total", "if (!enqueue && !confirme && est && est.total");
patch('panneau/index.html',"try { await api('/api/lancer', { method: 'POST', body: JSON.stringify({ action, options: { ...o, v2:",`if(enqueue)return window.v2Enqueue(action,{...o,v2:window.v2Loadout?.(action)});
  try { await api('/api/lancer', { method: 'POST', body: JSON.stringify({ action, options: { ...o, v2:`);

patch('serveur.mjs', "cmd: ['cauchemar3.mjs'], opts: o => ['--niveaux'", "cmd: ['cauchemar3.mjs'], opts: o => [...(o.v2?.replay===true?['--rejouer-valides']:[]),'--niveaux'");
patch('panneau/index.html','const V = P.valides || {}, nV =', "const V = $('v2scope')?.value==='all'?{}:P.valides||{}, nV =");

patch('lib/worker.mjs','const S = makeSim(G, B);',`import {campaignIndex} from './sweep.mjs';
const idxV2=campaignIndex(G);
const S = makeSim(G, B);`);
patch('lib/worker.mjs','const out = jobs.map(j => {',`const out = jobs.map(j => {
      idxV2.focus(j.type==='survey'||j.type==='v2auto'?j.team:null);`);

// Native optimization tasks use the same local scheduler and journal as historical analyses.
const searchRoot=path.join(filesRoot,'lib','v2search');
fs.mkdirSync(searchRoot,{recursive:true});
for(const f of ['search','roster','learner','paired','opening','tower','raid','raid-strategy','tactics','arena-world','arena-insights','score-cache'])fs.copyFileSync(path.join(__dirname,f+'.mjs'),path.join(searchRoot,f+'.mjs'));
fs.copyFileSync(path.join(__dirname,'native-search.mjs'),path.join(filesRoot,'optimiser-v2.mjs'));

fs.copyFileSync(path.join(__dirname,'fast.cjs'),path.join(filesRoot,'lib/fast.cjs'));
patch('lib/charger.mjs',"const MEMO_V = '/*kitsuai-memo-collectifs v1*/';",`import fastV2 from './fast.cjs';
const MEMO_V = '/*kitsuv2-index-v2*/';`);
patch('lib/charger.mjs',"const m = memoriserCollectifs(source);",`const m = memoriserCollectifs(fastV2.specialize(source));`);

for(const name of ['tactics.mjs','paired.mjs','team-memory.mjs','team-memory-store.mjs'])fs.copyFileSync(path.join(__dirname,name),path.join(filesRoot,'lib',name));

patch('lib/charger.mjs',"if (existsSync(f) && readFileSync(f, 'utf8').startsWith(MEMO_V)) return path.basename(f);","// Only reuse a byte-identical local derivative.");
patch('lib/charger.mjs',"const tmp = f + '.' + Math.random()", "if (existsSync(f) && readFileSync(f, 'utf8')===m.code) return path.basename(f);\n    const tmp = f + '.' + Math.random()");
// Retire old projections at the producer. Keep old data readable for migration.
for(const [fn,id] of [['campRender','c3body'],['twRender','twBody'],['rdRender','rdBody']]){
 patch('panneau/index.html','function '+fn+'() {','function '+fn+'() {\n  if (!document.getElementById("'+id+'")) return;');
}
fs.copyFileSync(path.join(__dirname,'restore.mjs'),path.join(filesRoot,'lib/restore.mjs'));
patch('serveur.mjs',"if(u.pathname==='/api/attente'&&req.method==='POST')",`if(u.pathname==='/api/restaurer-generation'&&req.method==='POST'){
        const request=JSON.parse(await body(req));
        const {restoreGeneration}=await import('./lib/restore.mjs');
        if(job&&!job.fin)return send(res,409,{err:'Attends la fin du calcul.'});
        const sv=readJ(D('data','sauvegarde.json'));
        const profile=request.mode==='campaign'?profileV2(sv):optimizationProfile(sv);
        try{return send(res,200,restoreGeneration({dir:D(),version:VER,profile,request}))}
        catch(e){return send(res,409,{err:e.code?'Fichiers indisponibles. Relance le calcul.':e.message})}
      }
      if(u.pathname==='/api/attente'&&req.method==='POST')`);

fs.copyFileSync(path.join(__dirname,'coach-engine.mjs'),path.join(filesRoot,'lib/coach-engine.mjs'));
patch('lib/worker.mjs',"import {auto as autoV2} from './auto.mjs';", "import {auto as autoV2} from './auto.mjs';\nimport {coachFight,coachRoll} from './coach-engine.mjs';\nimport {duel as duelV2} from './v2search/search.mjs';\nimport {climb as invocationClimb} from './v2search/tower.mjs';\nimport {playRaid as invocationRaid} from './v2search/raid.mjs';");
patch('lib/worker.mjs',"if (j.type === 'roll') return roll(j);",`if(j.type==='coachFight')return coachFight(G,autoV2,j);
      if(j.type==='coachRoll')return coachRoll(G,autoV2,j);
      if(j.type==='invocationTower')return {n:j.seeds.length,floors:j.seeds.reduce((sum,seed)=>sum+invocationClimb(G,B,j.team,seed),0)};
      if(j.type==='invocationRaid')return {n:j.seeds.length,win:j.seeds.reduce((sum,seed)=>sum+Number(invocationRaid(G,j.team,j.raid,seed,false,3,j.partners)),0)};
      if(j.type==='coachDuel')return {n:j.seeds.length,win:j.seeds.reduce((sum,seed)=>sum+Number(autoV2(G,duelV2(G,j.team,j.enemy,seed),true).win),0)};
      if (j.type === 'roll') return roll(j);`);
patch('serveur.mjs',"async function conseil0(pool, { st, key, cands, W, budget, objectif }) {","async function conseil0(pool, { st, key, cands, W, budget, objectif }) {\n  const pvp=objectif==='arene';");
patch('serveur.mjs',"const val = troisEtoiles ?", "const val = pvp ? r=>r.win/Math.max(1,r.n) : troisEtoiles ?");
patch('serveur.mjs',"jobs.push({ type: 'roll', st, key,", "jobs.push({ type: 'coachRoll', pvp, st, key,");
patch('serveur.mjs',"seed: seed + p * 1000003 + round * 7", "seed: seed + p * 1000003 + round * 10000019");
patch('serveur.mjs',"const out = stats.map(r =>", "const out = stats.filter(r=>r.n>0).map(r =>");
patch('serveur.mjs',"return { ms: Date.now() - t0, sims: stats.reduce", "return { source:'kitsuv2-auto', ms: Date.now() - t0, sims: stats.reduce");
patch('serveur.mjs',"if (q.dom && q.dom !== MAN.dom) return send(res, 409, { err: 'version' }, 'application/json', CORS);\n      const strict", "if (q.dom && q.dom !== MAN.dom) return send(res, 409, { err: 'version' }, 'application/json', CORS);\n      await moteur();\n      const strict");
patch('serveur.mjs',"const r = await avecPool(pool => pool.runAll(q.equipes.map(team => ({ team, fights: [q.fid], seeds, strict })), q.W, {}, 4));\n      return send(res, 200, { ms: Date.now() - t0, res: r }, 'application/json', CORS);",`
      const {coachTeam}=await import('./lib/coach-engine.mjs'),{valid}=await import('./lib/v2search/search.mjs');
      const save=readJ(D('data','sauvegarde.json'))||{};
      if(!Array.isArray(q.equipes)||q.equipes.length>512||seeds.length>128)return send(res,400,{err:'Lot invalide'},'application/json',CORS);
      const teams=q.equipes.map(team=>{try{return coachTeam(ENG.G,save,team,valid)}catch{return null}});
      const jobs=teams.filter(Boolean).map(team=>({type:'coachFight',team,fights:[q.fid],seeds,strict}));
      const rows=jobs.length?await avecPool(pool=>pool.runAll(jobs,{}, {},4)):[];
      let i=0;const r=teams.map(t=>t?rows[i++]:{n:0,invalid:true});
      return send(res,200,{source:'kitsuv2-auto',inventoryKnown:Array.isArray(save.gear?.items),ms:Date.now()-t0,res:r},'application/json',CORS);`);
// /arene-contre is now implemented natively in serveur.mjs via nativeCounters.
// Keep that route; the coachDuel worker adapter above supplies its simulation jobs.

patch('panneau/index.html',"if (SCRV.v !== (sc.version || null) || SCRV.vu !== (vu?.v || null)) { SCRV = { v: sc.version || null, vu: vu?.v || null }; majSide(MAJDISPO); }","const liveScript=vu&&Date.now()-vu.t<150000?vu.v:null; if (SCRV.v !== (sc.version || null) || SCRV.vu !== liveScript) { SCRV = { v: sc.version || null, vu: liveScript }; majSide(MAJDISPO); }");

// Brain remains local, uses the native engine, and never reads legacy analysis reports.
for(const name of ['brain.mjs','brain-evidence.mjs','brain-service.mjs','brain-view.mjs','brain-motors.mjs','brain-mechanics.mjs','brain-experiments.mjs','brain-patches.mjs','brain-native.mjs','brain-assistant.mjs','brain-diagnostic.mjs'])fs.copyFileSync(path.join(__dirname,name),path.join(filesRoot,'lib',name));

patch('lib/worker.mjs',"import {climb as invocationClimb} from './v2search/tower.mjs';","import {climb as invocationClimb} from './v2search/tower.mjs';\nimport {runNativeSample} from './brain-native.mjs';\nimport {valid as brainNativeValid} from './v2search/search.mjs';");
patch('lib/worker.mjs',"if(j.type==='coachFight')return coachFight(G,autoV2,j);",`if(j.type==='brainNativeSample')return runNativeSample(G,B,j,{valid:brainNativeValid,auto:autoV2,duel:duelV2,climb:invocationClimb,playRaid:invocationRaid});
      if(j.type==='coachFight')return coachFight(G,autoV2,j);`);
