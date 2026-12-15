const fs = require("node:fs"),
  path = require("node:path");
const root = path.join(__dirname, "../..");
const { version } = require("../package.json");
const coach = fs
  .readFileSync(path.join(root, "coach.user.js"), "utf8")
  .replace(
    "if (S.lk && Object.keys(S.lk).length) data.lk = S.lk;",
    "if (S.lk && Object.keys(S.lk).length) data.lk = S.lk; if(Array.isArray(S.gear?.items)) data.gear={items:S.gear.items.map(({id,r,lv,uid})=>({id,r,lv,uid})),eq:S.gear.eq||{}};",
  )
  .replace(
    "(S.pve?.team || []).join()]);",
    "(S.pve?.team || []).join(),S.gear?.items,S.gear?.eq]);",
  )
  .replaceAll("5.74.11", version)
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
    "$('majS').textContent = window.v2status?.() || S;",
  )
  .replace(
    /<\/body>\s*<\/html>\s*$/,
    () => "<" + "!--v2-start-->" + extra + "<!--v2-end--></body></html>",
  );
if (!html.includes("<!--v2-start-->")) throw Error("Panneau non reconnu");
fs.writeFileSync(panel, html);
// Keep the historical Git tree intact. Prepare its runtime copy at build time.
const filesRoot = path.join(root, "moteur");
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
  "KITSU_MOTEUR: here, KITSU_GEAR: JSON.stringify(o.v2 || null).slice(0,4096), KITSU_GEAR_RB: String(o.palier ?? '') }",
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
  "return h53(code + '#' + out.join(';'));",
  "return h53((G.v2Equipment || '') + code + '#' + out.join(';'));",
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
  "JSON.stringify({ action, options: { ...o, v2:window.v2Loadout?.(action) } })",
);
patch(
  "serveur.mjs",
  "hashJeu(old) !== hashJeu(j) ||",
  "hashJeu(old) !== hashJeu(j) || JSON.stringify(old?.gear)!==JSON.stringify(j.gear) ||",
);
patch(
  "panneau/index.html",
  "async function lancer(action, confirme) {",
  "async function lancer(action, confirme) {\n  if(window.v2Busy)return toast('Termine ou arrête l’optimisation en cours.');",
);
if (
  fs
    .readFileSync(path.join(filesRoot, "lib/raid.mjs"), "utf8")
    .replaceAll("\r", "") !==
  fs
    .readFileSync(path.join(__dirname, "raid-strategy.mjs"), "utf8")
    .replaceAll("\r", "")
)
  throw Error(
    "La stratégie Raids doit rester identique dans les deux moteurs.",
  );
fs.copyFileSync(path.join(__dirname,"campaign.mjs"),path.join(filesRoot,"lib/campaign.mjs"));
const source=fs.readFileSync(path.join(__dirname,"search.mjs"),"utf8");
const auto=source.slice(source.indexOf("export function auto("),source.indexOf("function versus("));
if(!auto.includes("perfect:"))throw Error("Politique auto manquante");
fs.writeFileSync(path.join(filesRoot,"lib/auto.mjs"),auto);
patch("lib/worker.mjs","import { parentPort,", "import {auto as autoV2} from './auto.mjs';\nimport { parentPort,");
patch("lib/worker.mjs","if (j.type === 'tower')",`if(j.type==='v2auto'){
        const result={points:0,wins:0,ko:0,late:0,cycles:0}, f=G.findFight(j.f);
        for(let i=0;i<j.count;i++){
          const r=autoV2(G,G.setupBattle(f,j.team,j.seed+i).st);
          result.points+=Number(r.perfect);result.wins+=Number(r.win);
          result.ko+=Number(r.ko);result.late+=Number(r.turns>8);result.cycles+=r.turns;
        }
        return result;
      }
      if (j.type === 'tower')`);
patch("serveur.mjs","function prevision() {","import {profile as profileV2,completion} from './lib/campaign.mjs';\nfunction prevision() {");
patch("serveur.mjs","return { valides, cartes, puissance:", "return { ...completion(COMBATS_DIFF.carte,sv?.pve?.stars), profil:profileV2(sv), gearCount:sv?.gear?.items?.length??null, cartes, puissance:");
patch("serveur.mjs","sauvegarde: sv ? { t: sv.t,", "sauvegarde: sv ? { profil:profileV2(sv), t: sv.t,");
patch("serveur.mjs","const p = D('resultats', f); if (!existsSync(p))",`const p = D('resultats', f);
        if(/^cauchemar3(?:-p[0-9]+)?[.]json$/.test(f)){
          const data=readJc(p),sv=readJc(D('data','sauvegarde.json'));
          if(!sv || !data?.modulesV2 || data.modulesV2.fingerprint!==profileV2(sv) || data.version!==VER)return send(res,404,{err:'Calcul nécessaire pour cette collection'});
        }
        if (!existsSync(p))`);
patch("cauchemar3.mjs","const PART_ON = !arg('sans-partage')", "const PART_ON = !G.v2Equipment && !arg('sans-partage')");
patch("cauchemar3.mjs","Object.keys(SAVE.owned || {}).map(Number).filter(id => RARETES", "Object.keys(SAVE.owned || {}).map(Number).filter(id => SAVE.owned[id]>0 && RARETES");
patch("cauchemar3.mjs","const VALIDES = new Set(","const VALIDES = new Set("+"/* liste filtrée avant la course */");
patch("cauchemar3.mjs","const paquets = DIFF.map",`const validKeys=new Set(camp.flatMap(f=>DIFF.map(([,s])=>f+s)));
for(const f of VALIDES)try{if(!validKeys.has(f)||!G.findFight(f))VALIDES.delete(f)}catch{VALIDES.delete(f)}
const paquets = DIFF.map`);
patch("cauchemar3.mjs","meilleurs: DIRECT ? (() => { try { return JSON.parse(readFileSync(D('resultats', F3), 'utf8')).meilleurs || {}; } catch { return {}; } })() :", "meilleurs: DIRECT ? {} :");
patch("cauchemar3.mjs","// 5.42 : calcul complet fini",`
const {finishCampaign}=await import('./lib/campaign.mjs');
const requestV2=JSON.parse(process.env.KITSU_GEAR||'null');
out.modulesV2=await finishCampaign({G,SAVE,carte,trios,cap:LIM.plafond,pool,WA,paquets,mondeDe,MONDES,out,J,h53,sigG,version,log,request:requestV2,check:async()=>{if(PAUSE && Date.now()-T0>PAUSE*60000)await pause()}});
out.duree=Math.round((Date.now()-T0)/1000);
out.combatsSimules+=out.modulesV2.tests;
J.flush();
// 5.42 : calcul complet fini`);
patch("panneau/index.html","badge('nbCamp', C3 ? nbE(C3.fait) + ' / ' + nbE(C3.prevu) : b0 ? fmt(b0.troisEtoiles) + ' %' : '', 'g');",`badge('nbCamp', SY.prev?.total ? nbE(SY.prev.done)+' / '+nbE(SY.prev.total) : '', 'g');
  $('nbCamp').title='Combats à 3★ sur les six difficultés, tous mondes permanents';`);
patch("panneau/index.html","(E.sauvegarde?.t || '');\n  if (k === SY.k)", "(E.sauvegarde?.profil || E.sauvegarde?.t || '');\n  if (k === SY.k)");
patch("panneau/index.html","if (!premier) { COL.j = null;", "if (!premier) { CP.j=null;campCharger(); COL.j = null;");
patch("panneau/index.html","Tous les trios de tes cartes SSR, UR et LR sont essayés.", "Les raretés cochées et le plafond du palier déterminent les trios admissibles. La finale automatique compare les modules par monde sur les combats qui restent.");
patch("panneau/index.html","const o = {};\n  if (action === 'tout')","const o = {};\n  if(action==='cauchemar3' && window.v2Check && !window.v2Check())return;\n  if (action === 'tout')");
patch("panneau/index.html","CP.j = await api('/api/resultat?f=cauchemar3.json')",`const pal=CHX.c3.pal, real=E?.sauvegarde?.rb?.n??CP.prev?.puissance?.palier;
 const suffix=pal!=null&&pal!==''&&Number(pal)!==Number(real)?'-p'+Number(pal):'';
 CP.j = await api('/api/resultat?f=cauchemar3'+suffix+'.json')`);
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
