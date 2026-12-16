import {labels as tacticsLabels} from '../src/tactics.mjs';
import {compatible,sameCollection} from '../src/signature.mjs';
import {restoreModel} from '../src/learner.mjs';
import { images } from "./showcase.js";
const $ = (id) => document.getElementById(id),
  api = window.kitsu;
const esc = (x) =>
  String(x ?? "").replace(
    /[<>&"']/g,
    (k) =>
      ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[
        k
      ],
  );
const pct = (x) => (100 * x).toFixed(1).replace(".", ",") + " %";
const fmt = (n) => n.toLocaleString("fr-FR");
const names = {
  home: "Trios et modules",
  campaign: "Campagne",
  tower: "Tour de l’infini",
  raid: "Raids",
  arena: "Arène",
  gear: "Modules",
  cards: "Collection",
  sync: "Synchronisation",
};
const modes = ["campaign", "tower", "raid", "arena"];
const labels = [
  "3★ en auto",
  "Étage moyen",
  "Victoire en trio",
  "Adversaires simulés",
];
const paths = [
  "M3 11 12 3l9 8v10h-6v-8H9v8H3Z",
  "M5 22V3h14l-4 5 4 5H5",
  "M4 21h16M6 21 8 9 5 6V3h4v3h6V3h4v3l-3 3 2 12M12 17v4",
  "M12 2 3 6v7l9 9 9-9V6ZM8 10l4 4 4-4",
  "M3 3l18 18M21 3 3 21M3 8V3h5m8 0h5v5M3 16l5 5m8 0 5-5",
  "M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10",
  "M3 4h13v16H3ZM18 6h3v12h-3",
  "M4 11a8 8 0 0 1 14-5l2 3h-6m6 4a8 8 0 0 1-14 5l-2-3h6",
];
$("nav").innerHTML = Object.entries(names)
  .map(
    ([id, name], i) =>
      (["Accueil", "Modes de jeu", "", "", "", "Sanctuaire", "", "Outils"][i]
        ? "<span>" +
          ["Accueil", "Modes de jeu", "", "", "", "Sanctuaire", "", "Outils"][
            i
          ] +
          "</span>"
        : "") +
      '<button data-page="' +
      id +
      '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="' +
      paths[i] +
      '"/></svg>' +
      name +
      "</button>",
  )
  .join("");
let page = "home",
  state = {},
  info,
  profile,
  ready = false,
  busy = false,
  paused = false,
  active,
  startTime,
  phase,
  results = {},
  historyList = [],
  queue = [],
  save;
let coachImportPending = false, syncFeedback = "";
let worker = new Worker("./worker.js", { type: "module" });
let engineFiles;
function error(msg) {
  $("alert").textContent = msg;
  $("alert").hidden = !msg;
  if (msg && panelReady) sendPanel();
}
function stop() {
  queue = [];
  busy = false;
  paused = false;
  $("job").hidden = true;
  $("pause").textContent = "Pause";
  render();
}
const workerError = (e) => {
  stop();
  if (coachImportPending) {
    coachImportPending = false;
    syncFeedback = "Échec de l'import : moteur indisponible.";
    render();
  }
  error(e.message || "Erreur du moteur");
};
function load(s) {
  if (busy) {
    error("Attends la fin du calcul avant de changer de collection.");
    return false;
  }
  if (!s?.owned) {
    error("Export invalide, collection absente.");
    return false;
  }
  save = Object.fromEntries(
    [
      "owned",
      "stars",
      "lv",
      "gear",
      "pve",
      "lk",
      "rb",
      "eveil",
      "puissance",
      "lrx",
      "cardAwakenings",
      "t",
      "team",
    ].map((k) => [k, s[k]]),
  );
  if (ready) {
    worker.postMessage({ save });
    return true;
  }
  error("Chargement du moteur avant import…");
  return false;
}
const key = "guide-6.0.0-D8kWxcsn";
function cache() {
  try {
    localStorage.setItem(key, JSON.stringify({ save, historyList, advice }));
  } catch {
    try{localStorage.setItem(key,JSON.stringify({save,historyList}));error('Plan conservé en mémoire seulement. Espace insuffisant.')}
    catch{error("Sauvegarde locale impossible. Espace insuffisant.")}
  }
}
const workerMessage = ({ data: d }) => {
  if (d.error) {
    stop();
    if (coachImportPending) {
      coachImportPending = false;
      syncFeedback = "Échec de l'import : " + d.error;
      render();
    }
    return error(d.error);
  }
  if (d.ready) {
    ready = true;
    $("status").textContent = "● Moteur vérifié";
    if (save) return load(save);
    const last = JSON.parse(localStorage.getItem(key) || "{}");
    if (last.save) {
      save = last.save;
      historyList = last.historyList || [];
      if(last.advice?.signature?.advisor==='6.9.6')advice=last.advice;

      worker.postMessage({ save, restore: true });
    } else worker.postMessage({ save: { owned: {} } });
  }
  if (d.info) {
    info = d.info;
    profile = d.profile;
    error("");
    if (coachImportPending) {
      coachImportPending = false;
      syncFeedback = "Import réussi : " + fmt(Object.keys(save?.owned || {}).length) + " cartes récupérées depuis le Coach.";
    }
    if (save) {
      if(!compatible(advice?.signature,d.profile)||advice?.signature?.advisor!=='6.9.6')advice=null;
      historyList = historyList.filter(r=>sameCollection(r.signature,d.profile));
      cache();
      if (!d.restore && api.seed)
        api
          .seed(save)
          .catch(() => error("Copie initiale vers le panneau impossible."));
      const recent=historyList.filter(r=>compatible(r.signature,d.profile)&&r.signature?.advisor==='6.9.5');
      results={};for(const r of recent)results[r.opt.mode]=r;
      share(recent.at(-1));
    }
    render();flushNativeResults();
  }
  if (d.progress) {
    const { step, i, max, total } = d.progress;
    const p = max ? i / max : 0;
    const label = step.split(" · ")[0];
    if (phase !== label) {
      phase = label;
      startTime = performance.now();
    }
    $("step").textContent =
      (active.advice ? "Sanctuaire" : active.world || names[active.mode]) +
      (queue.length ? " + " + queue.length + " mondes" : "") +
      " · " +
      step +
      " · " +
      fmt(i) +
      " / " +
      fmt(max) +
      " · " +
      pct(p);
    $("progress").value = p;
    const remaining = Math.ceil(
      ((performance.now() - startTime) * (1 - p)) / p / 1000,
    );
    $("eta").textContent =
      fmt(total) +
      " simulations · " +
      (i && remaining > 0
        ? "≈ " +
          (remaining < 60
            ? remaining + " s"
            : Math.ceil(remaining / 60) + " min") +
          " pour cette étape"
        : "Estimation en cours");
  }
  if(d.nativeResult){
    const r=d.nativeResult;
    if(!compatible(r.signature,profile))return;
    if(results[r.opt.mode]?.date===r.date)return;
    results[r.opt.mode]=r;
    historyList=historyList.filter(x=>x.opt.mode!==r.opt.mode||x.opt.name!==r.opt.name||x.signature?.settings!==r.signature.settings);
    historyList.push(r);cache();share(r);if(!busy)render();return;
  }
  if (d.result) {
    const r = d.result;
    if(r.opt.advice){advice=r;cache();stop();return}
    results[r.opt.mode] = r;
    historyList = historyList.filter(
      (x) => x.opt.mode !== r.opt.mode || x.opt.name !== r.opt.name || (x.signature?.settings&&r.signature?.settings&&x.signature.settings!==r.signature.settings),
    );
    historyList.push(r);
    share(r);
    cache();
    if (queue.length) {
      run(queue.shift());
      return;
    }
    if (!panelReady) page = r.opt.mode;
    stop();
  }
};
function bindWorker(){worker.onerror=workerError;worker.onmessage=workerMessage;}
bindWorker();
function cancelWorker(){
 worker.terminate();ready=false;
 worker=new Worker("./worker.js",{type:"module"});bindWorker();stop();
 if(engineFiles)worker.postMessage({files:engineFiles});
}
const pendingNativeResults=new Map();
function flushNativeResults(){
 if(!ready||busy||!save||!profile)return;
 for(const [mode,result] of pendingNativeResults){worker.postMessage({nativeResult:result});pendingNativeResults.delete(mode);}
}
let pendingCoachSave;
api.onCollection(s => { pendingCoachSave = s; });
setInterval(() => {
  flushNativeResults();
  if (!pendingCoachSave || !ready || busy) return;
  const next = pendingCoachSave;
  pendingCoachSave = null;
  // Never replace a newer local import with an older automatic snapshot.
  if (!next?.owned || !next?.lv || Array.isArray(next.owned) || Array.isArray(next.lv)) return;
  if (typeof next.owned !== "object" || typeof next.lv !== "object") return;
  if (!Object.keys(next.owned).length && Object.keys(save?.owned || {}).length) return;
  if (!Number.isFinite(next.t) || next.t <= 0 || (Number.isFinite(save?.t) && next.t <= save.t)) return;
  const keys = ["owned","stars","lv","gear","pve","lk","rb","eveil","puissance","lrx","cardAwakenings","team"];
  if (keys.some(k => JSON.stringify(save?.[k]) !== JSON.stringify(next[k]))) load(next);
}, 2000);
function update(s) {
  state = s;
  $("v").textContent = "KitsuV2   v" + s.version;
  if (page === "sync") render();
  else sendPanel();
}
api.onState(update);
$("versions").onclick = () => go("sync");
$("import").onclick = () => $("file").showPicker();
$("file").onchange = async (e) => {
  try {
    load(JSON.parse(await e.target.files[0].text()));
  } catch {
    error("Fichier JSON illisible.");
  }
  e.target.value = "";
};
function image(c) {
  const u = new URL(c.img || "", "https://kitsu.games/");
  return ["https://kitsu.games", "https://s4.anilist.co"].includes(u.origin)
    ? '<img alt="' +
        esc(c.name) +
        '" src="' +
        esc(images[u.href] || u.href) +
        '">'
    : "";
}
const art = (t) => '<div class="art">' + t.map(image).join("") + "</div>";
const icon = (m) =>
  '<img alt="' +
  esc(m.name) +
  '" src="' +
  esc(
    images["https://kitsu.games/img/sanct/relics/" + m.id + ".webp"] ||
      "../build/icon.png",
  ) +
  '">';
function unit(c, index = "") {
  return (
    '<div class="unit"><button class="card ' +
    esc(c.rarity) +
    '" data-card="' +
    c.id +
    '" data-rank="' +
    index +
    '" title="' +
    esc(c.name) +
    '">' +
    esc(c.name.split(" ")[0]) +
    image(c) +
    "<span>" +
    esc(c.rarity) +
    '</span></button><div class="name">' +
    esc(c.name.split(" (")[0]) +
    "</div>" +
    (c.g || [])
      .map(
        (m, slot) =>
          '<button data-owner="' +
          c.id +
          '" data-rank="' +
          index +
          '" data-slot="' +
          slot +
          '" class="item r' +
          m.r +
          '" data-item="' +
          m.id +
          '" data-r="' +
          m.r +
          '" title="' +
          esc(m.name + " · " + m.grade) +
          '">' +
          icon(m) +
          "+" +
          m.lv +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
function gearInfo(m) {
  return (
    '<div class="row">' +
    icon(m) +
    "<strong>" +
    esc(m.name) +
    "</strong>" +
    esc(m.grade) +
    " +" +
    m.lv +
    "</div><p>" +
    esc(m.desc || "Consulte le Sanctuaire pour les effets.") +
    "</p><small>" +
    esc(m.passive) +
    "</small>"
  );
}
function show(html) {
  $("details").innerHTML = html;
  $("modal").showModal();
}
function go(id) {
  page = id;
  render();
  window.scrollTo(0, 0);
}
const metric = (x, m) =>
  m === "tower"
    ? "Étage " + x.score.toFixed(1)
    : pct(m === "campaign" ? x.coverage : x.score);
function chance(ratio) {
  return '<progress class="chance" max="1" value="' + ratio + '"></progress>';
}
function showcase(m, i) {
  const r = results[m],
    t = r?.podium[0];
  if(!t||m==="campaign")return '<section class="tile"><button class="link" data-page="'+m+'">'+names[m]+'</button><div class="blankTeam"><i></i><i></i><i></i></div><small>Calcul nécessaire</small></section>';
  return (
    '<section class="tile"><div class="between"><button class="link" data-page="' +
    m +
    '">' +
    names[m] +
    "</button><small>" +
    "Local" +
    '</small></div><div class="team">' +
    t.t.map((c) => unit(c, "show-" + m)).join("") +
    '</div><div class="between"><b>' +
    metric(t, m) +
    "</b><small>" +
    esc(r?.opt.name || t.label) +
    "</small></div>" +
    chance(
      m === "campaign" ? t.coverage : m === "tower" ? t.score / 400 : t.score,
    ) +
    "</section>"
  );
}
function home() {
  const n = info?.cards.length || 0;
  return (
    '<section class="hero"><div><div class="tag">◆ &nbsp; KitsuV2 &nbsp; / &nbsp; Guide local</div><h1>Tableau de bord</h1><p>' +
    (n
      ? n +
        " cartes MR, LR-X et LR · Renaissance " +
        info.rb +
        " · Plafond de " +
        info.cap +
        " points."
      : "Relie ta collection pour comparer tes trios, leurs liens et les modules à équiper.") +
    '</p><button class="hot" data-page="' +
    (n ? "campaign" : "sync") +
    '">' +
    (n ? "Préparer la campagne" : "Connecter le jeu") +
    " &nbsp; →</button></div>" +

    '</section><div class="grid">' +
    modes.map(showcase).join("") +
    '</div><div class="pair"><section><h2>Mon sanctuaire</h2><p>' +
    (info?.inventory
      ? info.inventory.length + " modules possédés"
      : "Inventaire non importé") +
    '</p><button data-page="gear">Voir les modules →</button></section><section><h2>Objectif 3 étoiles</h2><p>8 cycles maximum · aucun K.O. · auto du jeu</p><button data-page="campaign">Cauchemar Extrême →</button></section></div>'
  );
}
const opt = (v, l) => '<option value="' + esc(v) + '">' + esc(l) + "</option>";
let advice=null;
const select67=(label,id,options)=>'<label>'+esc(label)+'<select id="'+id+'">'+options+'</select></label>';
function advisorContexts(){
 const selected=new Map();
 for(const [index,r] of historyList.entries()){
  const o=r?.opt,team=r?.podium?.[0]?.t;
  if(!o||!['campaign','tower','raid','arena'].includes(o.mode)||!Array.isArray(team)||team.length!==3)continue;
  if(profile&&!sameCollection(r.signature,profile))continue;
  const key=o.mode==='campaign'?'campaign|'+o.world:o.mode==='raid'?'raid|'+o.world+'|'+(o.players||3):o.mode;
  const rank=o.mode==='campaign'?(o.nightmare?3:0)+Number(o.difficulty||0):index,old=selected.get(key);
  if(!old||rank>old.rank||rank===old.rank&&index>old.index)selected.set(key,{r,rank,index});
 }
 const contexts=[...selected.values()].map(({r})=>{
  const o=r.opt;
  return {mode:o.mode,name:o.name||names[o.mode],ids:r.podium[0].t.map(c=>Number(c.id)),world:o.world,
   difficulty:o.difficulty,nightmare:!!o.nightmare,players:o.players||3,target:o.target||0,
   partners:o.partners,partnerStats:o.partnerStats,enemy:o.enemy,enemyStats:o.enemyStats,enemyGear:o.enemyGear};
 });
 if(!contexts.some(c=>c.mode==='campaign')&&Array.isArray(save?.team)){
  const ids=save.team.map(x=>typeof x==='object'?x?.id:x).map(Number),world=info?.worlds?.find(w=>w.count>0);
  if(ids.length===3&&new Set(ids).size===3&&world)contexts.push({mode:'campaign',name:'Équipe actuelle · Cauchemar Extrême',ids,world:world.id,difficulty:2,nightmare:true,players:3});
 }
 return contexts;
}
function attributes(prefix,i,arena){
 const id=prefix+i;
 const range=(n,start=0)=>Array.from({length:n},(_,k)=>opt(k+start,k+start)).join('');
 const items=opt('', 'Aucun')+info.catalog.flatMap(g=>Array.from({length:g.lv+1},(_,lv)=>opt([g.id,g.r,lv].join('/'),g.name+' · '+g.grade+' +'+lv))).join('');
 return '<div class="flex">'+select67('Niveau',id+'lv',opt(99,99)+opt(100,100)+range(98,1))+
 select67('Étoiles',id+'stars',range(8))+select67('Carte éveillée',id+'awakened',opt(0,'Non')+opt(1,'Oui'))+
 (arena?select67('Éveil du compte',id+'aw',range(6)):'')+select67('Module 1',arena?'eg'+i:id+'first',items)+select67('Module 2',id+'second',items)+'</div>';
}
function readStats(prefix,i){
 const id=prefix+i,v=k=>$(id+k)?.value;
 return {lv:+v('lv'),stars:+v('stars'),awakened:!!+v('awakened'),aw:+v('aw')||0,first:v('first')||'',second:v('second')};
}
function writeStats(prefix,data){
 data?.forEach((row,i)=>Object.entries(row).forEach(([k,x])=>{
  const field=$(prefix+i+k);if(field)field.value=typeof x==='boolean'?+x:x;
 }));
}
function opposition(){
 if(!info)return '';
 const cards=info.opponents.map(c=>opt(c.id,c.name)).join('');
 return '<details><summary>Tester un adversaire précis</summary><p>Saisis les valeurs observées. Les collectifs sont proposés par le moteur. Trois cartes activent l’apprentissage sur toute la durée du duel. Laisse les cartes vides pour le panel simulé.</p>'+
 [0,1,2].map(i=>select67('Adversaire '+(i+1),'enemy'+i,opt('','Panel automatique')+cards)+attributes('foe',i,true)).join('')+'</details>';
}
function mini67(t){
 return '<div class="flex">'+t.map(c=>'<div style="width:92px"><button data-card="'+c.id+'" class="card '+esc(c.rarity)+'">'+image(c)+'</button><div>'+c.g.map(m=>'<span class="item r'+m.r+'" title="'+esc(m.name+' · '+m.grade+' +'+m.lv)+'">'+icon(m)+'</span>').join('')+'</div></div>').join('')+'</div>';
}
function partnerControls(){
 if(!info)return '';
 const options=info.opponents.map(c=>opt(c.id,c.name)).join('');
 return '<details style="width:100%"><summary>Composer le groupe de raid</summary><p>Saisis les statistiques et modules observés. Les valeurs par défaut sont des hypothèses. Laisse les trios vides pour simuler les partenaires.</p>'+
 [1,2].map(n=>'<details><summary>Partenaire '+n+(n===2?' · groupe de trois seulement':'')+'</summary>'+[0,1,2].map(i=>select67('Carte '+(i+1),'partner'+n+'_'+i,opt('', 'Choisir')+options)+attributes('mate',(n-1)*3+i,false)).join('')+'</details>').join('')+'</details>';
}
function learnedView(r,labels){
 const a=r.learned;
 if(!a)return '';
 const team=r.counters[0].t,enemies=r.podium[0].rows[0].enemies;
 const name=(cards,id)=>esc(cards.find(c=>c.id===id)?.name||id);
 const paths=a.paths.map(x=>'<div class="row"><b>'+ (x.d+1)+'</b><strong>'+name(team,x.actor)+'</strong><span>'+labels[x.kind]+(x.target?' → '+name(enemies,x.target):'')+'</span><small>'+x.n+' / 64</small></div>').join('');
 const score=(n,label)=>'<div class="row"><strong>'+label+'</strong><progress style="max-width:45%" value="'+n+'" max="'+a.n+'"></progress><b>'+n+' / '+a.n+'</b></div>';
 return '<section><h2>Arène · apprentissage du duel</h2>'+mini67(team)+'<p>Génération '+a.generation+' · '+fmt(a.examples)+' exemples · '+fmt(a.trials)+' simulations. '+(a.accepted?'Candidate validée lors de cet essai.':'Gain insuffisant pour remplacer la stratégie précédente.')+'</p>'+
 (a.depth?'<p>Jusqu’à '+a.depth+' décisions alliées · '+a.states+' situations · '+a.peers+(a.peers===1?' modèle compatible consulté':' modèles compatibles consultés')+'</p><h3>Stratégie active · '+(a.active?'G'+a.active:'Auto')+'</h3>'+
 (a.snapshots||[]).map(x=>'<button data-restore="'+x.generation+'" '+(busy||a.active===x.generation?'disabled':'')+'>Restaurer G'+x.generation+'</button>').join(''):'')+
 score(a.baseline,'Auto du jeu')+score(a.incumbent,'Stratégie précédente')+score(a.wins,'Candidate')+
 '<p>Les barres décrivent la dernière validation, y compris après restauration. Les tirages sont distincts de l’entraînement. Relance ce duel sans changer les réglages pour entraîner la génération suivante.</p><h3>Décisions retenues</h3><p>Fréquence sur 64 simulations supplémentaires. Les acteurs et les cibles peuvent varier.</p>'+paths+
 '<details><summary>Historique local · '+a.history.length+' générations</summary>'+a.history.map(g=>'<progress max="'+g.n+'" value="'+g.wins+'"></progress><p>G'+g.generation+' · '+g.wins+' / '+g.n+' contre '+g.incumbent+' · '+(g.accepted?'retenue':'écartée')+'</p>').join('')+'</details></section>';
}

function counterView(r){
 if(!r.counters?.length)return '';
 const labels={basic:'Attaque',skill:'Technique',ult:'Ultime',rest:'Repos',auto:'Auto'};
 return learnedView(r,labels)+'<section><h2>Ouvertures et contres</h2><p>Première décision après le module automatique, puis combat auto. Les taux par action sont exploratoires. Les collectifs adverses sont simulés.</p>'+
 r.counters.map(({j,t,p,baseline,n,opening})=>{
 const row=r.podium[0].rows[j];
 return '<details><summary>'+esc(row.title)+' · '+pct(p)+' sur '+n+' essais</summary>'+mini67(t)+
 '<p>Trio du podium '+pct(baseline)+' · '+row.enemies.reduce((s,e)=>s+(e.links?.length||0),0)+' liens retenus en cumul sur les cartes adverses</p>'+
 opening.groups.slice(0,3).map(g=>'<h3>'+esc(t.find(c=>c.id===g.actor)?.name)+' · '+g.n+' ouvertures</h3>'+
 g.actions.map(a=>'<div class="row"><strong>'+labels[a.kind]+(a.target?' → '+esc(row.enemies.find(c=>c.id===a.target)?.name):'')+'</strong><progress value="'+a.wins+'" max="'+g.n+'"></progress>'+pct(a.wins/g.n)+'</div>').join('')).join('')+'</details>';
 }).join('')+'</section>';
}
function workshop(){
 if(!info?.inventory)return '<section><h2>Conseiller automatique</h2><p>Connecte le jeu ou importe une sauvegarde contenant ton inventaire du Sanctuaire.</p></section>';
 const balance=save?.gear||{},contexts=advisorContexts();
 const shards=Number.isFinite(balance.shards)?fmt(balance.shards):'Inconnu';
 const frags=Number.isFinite(balance.frags)?fmt(balance.frags):'Inconnu';
 let html='<section class="advisor-head"><div class="tag">◆ &nbsp; ANALYSE AUTOMATIQUE</div><h2>Conseiller du Sanctuaire</h2><p>Analyse les modules possédés, les équipes déjà calculées et les ressources réelles. Les transferts qui dégradent une autre équipe sont écartés.</p>'+
  '<div class="advisor-stats"><div><small>Modules possédés</small><strong>'+fmt(info.inventory.length)+'</strong></div><div><small>Éclats disponibles</small><strong>'+shards+'</strong></div><div><small>Fragments disponibles</small><strong>'+frags+'</strong></div><div><small>Équipes analysables</small><strong>'+fmt(contexts.length)+'</strong></div></div>'+
  '<div class="flex"><button class="hot" id="run" '+(busy||!contexts.length?'disabled':'')+'>Analyser tout mon inventaire</button><small>'+(contexts.length?contexts.length+' références issues de tes calculs sauvegardés.':'Aucune équipe de référence disponible.')+'</small></div>'+
  (contexts.length?'':'<p>Fais au moins un calcul dans Campagne, Tour, Raids ou Arène. Ton équipe actuelle sera utilisée en secours pour la Campagne si elle est disponible.</p>')+
  '<p class="dim">Aucune modification n’est appliquée au jeu : KitsuV2 prépare uniquement un plan à suivre.</p></section>';
 if(!advice)return html;
 const plan=advice.plan,rows=advice.rows||[],farm=advice.farm||[],used=advice.contexts||[];
 function modeDelta(m){
  return m.mode==='tower'?(m.delta>0?'+':'')+m.delta.toFixed(2)+' étages':(m.delta>0?'+':'')+(100*m.delta).toFixed(2)+' pts';
 }
 function action(a,kind){
  const origin=a.craft?'À fabriquer':a.owner&&a.owner!==a.cardId?'Transférer depuis '+(a.ownerName||('carte '+a.owner)):a.from!=null?'Stock possédé · amélioration ou équipement':'À fabriquer';
  const cost=fmt(a.shards)+' éclats · '+fmt(a.frags)+' fragments';
  const missing='Manque '+(a.missingShards==null?'un solde connu':fmt(a.missingShards)+' éclats')+' · '+(a.missingFrags==null?'un solde connu':fmt(a.missingFrags)+' fragments');
  const status=kind==='farm'?missing:cost;
  return '<div class="row advisor-action"><span class="item r'+a.item.r+'">'+icon(a.item)+'</span><strong>'+esc(a.cardName)+' · emplacement '+(a.slot+1)+'<br>'+esc(a.item.name)+' · '+esc(a.item.grade)+' +'+a.item.lv+'</strong><small>'+esc(origin)+' · '+status+(a.room?'':' · sac plein')+'</small><b>'+(a.effect?pct(a.effect.score)+' impact':'À vérifier')+'</b></div>';
 }
 if(plan){
  html+='<section><h2>Plan recommandé</h2><p>Plan complet re-testé sur '+fmt(advice.total||0)+' simulations. Impact relatif moyen : <strong>'+pct(plan.effect.score)+'</strong>. Budget total : '+fmt(plan.shards)+' éclats · '+fmt(plan.frags)+' fragments.</p>'+
   plan.actions.map(a=>action(a,'plan')).join('')+
   '<h3>Effet mesuré par mode</h3>'+plan.effect.modes.map(m=>'<div class="row"><strong>'+esc(names[m.mode]||m.mode)+'</strong><b>'+modeDelta(m)+'</b><small>'+esc(m.contexts.join(' · '))+'</small></div>').join('')+
   '<p class="dim">Le plan n’est retenu que si son gain est confirmé et qu’aucune équipe suivie ne subit de baisse significative.</p></section>';
 }else{
  html+='<section><h2>Aucun achat immédiat validé</h2><p>Conserve tes ressources tant qu’aucune amélioration globale n’est confirmée sans dégrader une autre équipe.</p></section>';
 }
 if(farm.length){
  html+='<section><h2>Priorités à farmer</h2><p>Ces améliorations ont un gain confirmé, mais ton solde actuel ne suffit pas.</p>'+farm.map(a=>action(a,'farm')).join('')+'</section>';
 }
 if(used.length){
  html+='<details class="archive"><summary>Équipes et modes protégés · '+used.length+'</summary>'+
   used.map(x=>'<div class="row"><strong>'+esc(names[x.mode]||x.mode)+'</strong><small>'+esc(x.label)+' · '+esc((x.team||[]).join(' / '))+'</small></div>').join('')+
   '<p>'+fmt(advice.blockedCount||0)+' variantes écartées car elles étaient incompatibles ou risquaient de dégrader une autre équipe.</p></details>';
 }
 if(rows.length){
  html+='<details class="archive"><summary>Autres améliorations confirmées · '+rows.length+'</summary><p>Les propositions sont classées par impact global mesuré. Les résultats restent des simulations locales.</p>'+rows.map(a=>action(a,a.affordable?'plan':'farm')).join('')+'</details>';
 }else if(!farm.length){
  html+='<p class="dim">Aucune amélioration suffisamment fiable n’a été trouvée dans les contextes disponibles.</p>';
 }
 return html;
}
function tacticsView(t,native){
 if(!t)return '';
 const tower=t.mode==='tower',value=n=>tower?n.toFixed(2)+' étages':pct(n),r=t.record;
 return '<section><h2>Modèle · '+esc(tacticsLabels[t.active])+'</h2><p>Conseil manuel · génération '+t.generation+' · '+fmt(r.total)+' simulations · '+r.n+' essais de validation. Les résultats du podium restent inchangés.</p>'+
 [['Référence',r.baseline],['Précédente',r.incumbent],['Candidate',r.candidate]].map(([label,v])=>'<div class="row"><strong>'+label+'</strong><progress max="'+(tower?400:1)+'" value="'+v+'"></progress><b>'+value(v)+'</b></div>').join('')+
 (native?t.history.filter(x=>x.accepted&&x.pick!==t.active).map(x=>'<button data-restore="'+x.generation+'">Restaurer G'+x.generation+' · '+esc(tacticsLabels[x.pick])+'</button>').join(''):'')+
 '<details><summary>Historique et paramètres appris</summary>'+t.history.map(x=>'<p>G'+x.generation+' · '+esc(tacticsLabels[x.pick])+' · '+value(x.candidate)+' · '+(x.accepted?'retenue':'écartée')+'</p>').join('')+
 '<p>'+r.features.length+' caractéristiques du trio · gains à l’entraînement</p>'+Object.entries(r.samples).map(([k,v])=>'<p>'+esc(tacticsLabels[k])+' · '+value(v.delta)+' sur '+v.n+' essais</p>').join('')+'</details></section>';
}
function mode(m) {
  const r = results[m],
    camp = m === "campaign",
    raid = m === "raid";
  const list = camp ? info?.worlds : raid ? info?.raids : null;
  return (
    '<div class="tag">◆ &nbsp; Calculs sur ce PC</div><h1>' +
    names[m] +
    '</h1><section><h2>Paramètres</h2><div class="flex">' +
    (list
      ? "<label>" +
        (camp ? "Monde" : "Raid") +
        '<select id="world">' +
        (camp ? opt("all", "Tous les mondes") : "") +
        list.map((w) => opt(w.id, w.name)).join("") +
        "</select></label>"
      : "") +
    (camp
      ? '<label>Difficulté<select id="diff">' +
        [
          "Cauchemar Extrême",
          "Cauchemar Difficile",
          "Cauchemar Normal",
          "Extrême",
          "Difficile",
          "Normal",
        ]
          .map((l, i) => opt(i, l))
          .join("") +
        "</select></label>"
      : "") +
    (raid||m==='tower'?select67('Tactiques manuelles','practice',opt('reuse','Conserver le modèle')+opt('train','Entraîner sur le premier trio')):'')+
    ('<label>Modules<select id="gear">' +
      (info?.inventory ? opt("stock", "Optimiser · possédés")+opt("equipped","Déjà équipés uniquement") : "") +
      opt("farm", "À farmer") +
      opt("off", "Sans module") +
      "</select></label>") +
    (m==='arena'?opposition():'')+
    (raid?partnerControls()+'<label>Groupe<select id="players"><option value="3">3 joueurs</option><option value="2">2 joueurs</option></select></label>':'')+
    (m==='tower'?'<label>Objectif<select id="target"><option value="0">Étage moyen</option><option value="-1">Régularité · 9 sur 10</option>'+Array.from({length:400},(_,i)=>opt(i+1,'Atteindre '+(i+1))).join('')+'</select></label>':'')+
    '<label>Essais en finale<select id="trials"><option>64</option><option>128</option><option>256</option></select></label><button class="hot" id="run" ' +
    (busy || !info?.cards.length ? "disabled" : "") +
    ">Lancer le calcul</button></div><p>" +
    {
      campaign:
        "3★ en 8 cycles maximum sans K.O. Classement par proportion de combats à 90 % de 3★ ou plus.",
      tower:
        "PV conservés entre les étages. Plafond de simulation de 400 étages.",
      raid: "Partenaires et modules saisis ou profils simulés si le groupe est vide. Seuls tes modules sont optimisés.",
      arena:
        "Adversaires saisis ou panel automatique au niveau 99 sans étoiles. Résultats simulés hors classé.",
    }[m] +
    "</p><small>MR · LR-X · LR &nbsp; / &nbsp; niveaux 99 et 100 &nbsp; / &nbsp; " + (raid?'collectifs non appliqués par le moteur de raid':'collectifs de la sauvegarde et variante automatique')+" &nbsp; / &nbsp; modules optimisés sur les trios présélectionnés</small></section>" +
    (!r
      ? '<div class="single">' + showcase(m, modes.indexOf(m)) + "</div>"
      : "") +

    (r
      ? podium(r)+tacticsView(r.tactics,r.analysisKey)+(r.proposed?'<p>'+r.proposed+' trios proposés par la mémoire de '+r.trainingSamples+' contextes · validation par simulation.</p>':'')
      : '<section class="hero"><div><div class="tag">◆ &nbsp; ' +
        (save ? "Collection locale" : "Premiers pas") +
        "</div><h2>" +
        (save
          ? info.cards.length + " cartes éligibles"
          : "Connecte ta collection") +
        "</h2><p>" +
        (save
          ? "Le podium apparaîtra après la finale."
          : "Utilise le script ou importe ton fichier JSON.") +
        '</p><button data-page="' +
        (save ? "cards" : "sync") +
        '">' +
        (save ? "Voir mes cartes" : "Connexion") +
        " →</button></div>" +

        "</section>")
  );
}
function impacts(r) {
  if (!r.impacts?.length) return "";
  return (
    "<section><h2>Impact des modules</h2><p>Gain estimé en conservant chaque module, à équipe identique. Les gains ne se cumulent pas.</p>" +
    r.impacts
      .map((x) => {
        const c = r.podium[0].t.find((c) => c.id === x.id);
        return (
          '<div class="row">' +
          icon(x.item) +
          "<strong>" +
          esc(x.item.name) +
          " · " +
          esc(x.item.grade) +
          " +" +
          x.item.lv +
          "<small>" +
          esc(c.name) +
          '</small></strong><b class="' +
          (x.delta > 0 ? "ok" : "") +
          '">' +
          (x.delta > 0 ? "+" : "") +
          (r.opt.mode==="tower"?x.delta.toFixed(2)+" étages":(100*x.delta).toFixed(2)+" pts") + "</b></div>"
        );
      })
      .join("") +
    "</section>"
  );
}
function report(r){
  const first=r.podium[0],mode=r.opt.mode,n=r.opt.trials,row=first.rows[0];
  let html='';
  if(mode==='arena'){
   html+=counterView(r)+'<section><h2>Contres parmi les finalistes</h2>';
   for(const [j,x] of first.rows.entries()){
    const pick=r.podium.map((t,i)=>({i,p:t.rows[j].points})).sort((a,b)=>b.p-a.p)[0];
    const faces=x.enemies?.map(e=>'<span style="display:inline-grid">'+('<button data-card="'+e.id+'" title="'+esc(e.name)+'">'+image(e)+'</button>')+e.gear.map(icon).join('')+'</span>').join('');
    html+='<div class="row" title="'+esc(x.title)+'">'+(faces||esc(x.title))+'<span>Trio '+(pick.i+1)+'</span><progress max="'+n+'" value="'+pick.p+'"></progress><b>'+pct(pick.p/n)+'</b></div>';
   }
   html+='</section>';
  }
  if(row?.floors?.length){
   const f=[...row.floors].sort((a,b)=>a-b);
   if(r.opt.target>0)html+='<section><h2>Atteindre '+esc(String(r.opt.target))+'</h2>'+r.podium.map((x,i)=>'<div class="row">Trio '+(i+1)+'<b>'+pct(x.targetRate)+'</b></div>').join('')+'</section>';
   html+='<section><h2>Régularité</h2><p>Pire étage '+f[0]+' · médiane '+(f[Math.floor((n-1)/2)]+f[Math.floor(n/2)])/2+' · record '+f.at(-1)+'</p>';
   for(const floor of [...new Set(f)])html+='<div class="row">Étage '+floor+' ou plus <b>'+pct(f.filter(x=>x>=floor).length/n)+'</b></div>';
   html+='</section>';
  }
  if(row?.raid){
   const d=row.raid;
   html+='<section><h2>Groupe de raid</h2>';

   for(const [k,v] of Object.entries(d.profiles))html+='<div class="row">'+esc(k)+'<b>'+v.wins+' / '+v.n+'</b></div>';
   html+='<p>Dégâts moyens de ton trio '+fmt(Math.round(d.damage/n))+' · '+(d.turns/n).toFixed(1)+' tours</p><p>Sur tous les essais du groupe · '+d.breaks+' ruptures · '+d.guards+' gardes</p>';
   if(d.revives!=null)html+='<p>'+r.opt.players+' joueurs · '+d.revives+' réanimations · '+fmt(d.hpGain)+' PV nets récupérés sur les tours en hausse, hors réanimations</p>';
   for(const u of d.units||[])html+='<div class="row"><strong>'+(u.owner?'P'+u.owner+' · ':'')+esc(u.name)+'<br><small>Niv. '+u.lv+' · '+u.stars+'★'+(u.awakened?' · éveil':'')+' · '+(u.g||[]).map(m=>esc(m.name)+' +'+m.lv).join(' / ')+'</small></strong><span>'+fmt(Math.round(u.damage/n))+' dégâts moyens</span><small>'+u.breaks+' ruptures · '+u.guards+' gardes au total</small></div>';
   for(const [k,v] of Object.entries(d.failures))html+='<p>Échecs en phase '+esc(k)+' · '+v+'</p>';
   html+='</section>';
  }
  if(r.signature)html+='<details class="archive"><summary>Versions et empreintes</summary><p style="overflow-wrap:anywhere">'+esc(r.policy)+' · '+esc(JSON.stringify(r.signature))+'</p></details>';
  return html;
}
function podium(r) {
  const { mode: m, trials, name } = r.opt,
    a = r.podium[0];
  return (
    "<h2>Podium · " +
    esc(name) +
    "</h2><small>" +
    (r.reusedSearch?'Classement repris du cache · ':'')+fmt(r.count) +
    " trios examinés avant filtrage · " +
    fmt(r.total) +
    " simulations · " +
    trials +
    ' essais par combat en finale</small><div class="podium">' +
    r.podium
      .map(
        (x, i) =>
          '<section><div class="tag">N° ' +
          (i + 1) +
          '</div><div class="team">' +
          x.t.map((c) => unit(c, i)).join("") +
          '</div><div class="metric">' +
          metric(x, m) +
          "</div><small>" +
          (m === "campaign"
            ? "Couverture · " + pct(x.score) + " de 3★ en moyenne"
            : labels[modes.indexOf(m)]) +
          "</small>" +
          chance(
            m === "campaign"
              ? x.coverage
              : m === "tower"
                ? x.score / 400
                : x.score,
          ) +
          "</section>",
      )
      .join("") +
    "</div>" +
    report(r) + impacts(r) +
    "<section><h2>" +
    esc(m === "campaign" ? "Combat par combat" : "Résultats") +
    "</h2>" +
    a.rows
      .map(
        (row, i) =>
          '<div class="row"><small>' +
          (i + 1) +
          "</small><strong>" +
          esc(row.title) +
          "</strong>" +
          (m === "tower"
            ? (row.points / trials).toFixed(1)
            : '<progress value="' +
              row.points +
              '" max="' +
              trials +
              '"></progress>' +
              pct(row.points / trials)) +
          "</div>",
      )
      .join("") +
    "</section>"
  );
}
function sync() {
  return (
    '<div class="tag">◆ &nbsp; Accès local</div><h1>Synchronisation</h1><div class="pair"><section><h2>Connecter le Coach</h2><p>Installe Tampermonkey et le Coach KitsuV2, puis recharge kitsu.games. Le Coach envoie sa sauvegarde au moteur local automatiquement.</p><button id="script">Installer ou mettre à jour le Coach ↗</button><p>En cas de problème, ouvre Santé dans le Coach et utilise Exporter, puis importe le JSON dans KitsuV2.</p></section><section><h2>Versions</h2><div class="row">Application <strong>' +
    esc(state.version) +
    '</strong></div><div class="row">Script <strong>' +
    esc(state.script || (state.lastScript ? "Déconnecté · dernière version vue : "+state.lastScript : "Non détecté")) +
    "</strong></div><p>" +
    esc(
      {
        compatible: "Coach connecté · versions compatibles",
        "update-app": "Mets à jour l’application",
        "update-script": "Mets à jour le script",
        absent: "Coach non connecté récemment. Recharge kitsu.games après installation.",
        invalid: "Version du Coach non reconnue.",
      }[state.status] || state.status,
    ) +
    "</p><p>" +
    esc(state.update) +
    '</p><div class="flex">' +
    (state.phase==='ready'?'<button class="primary" style="background:#d30b34;color:white" id="install" '+(busy?'disabled':'')+'>Installer et redémarrer</button>':'<button id="check" '+(['checking','download','installing'].includes(state.phase)?'disabled':'')+'>'+(state.phase==='error'?'Réessayer':'Vérifier')+'</button>')+
    (state.progress!=null?'<progress max="100" value="'+state.progress+'"></progress>':'')+
    '</div>'+(state.notes?'<details><summary>Nouveautés</summary><p style="white-space:pre-line">'+esc(state.notes)+'</p></details>':'')+'<div class="flex"><button id="release">Télécharger manuellement sur GitHub ↗</button></div></section></div><section><h2>Données locales</h2><button id="fromCoach" '+(coachImportPending?'disabled':'')+'>'+(coachImportPending?'Import en cours…':'Importer depuis le coach')+'</button><p id="syncFeedback" role="status" style="color:#ff7189;min-height:18px">'+esc(syncFeedback)+'</p><p>Le Coach actualise automatiquement la collection locale. L’import manuel reste disponible en secours.</p><p>Les résultats et la collection restent sur ce PC. Un nouvel import remplace les résultats locaux. Si le moteur ne charge pas, vérifie ta connexion puis redémarre.</p><button id="clear" '+
    (busy ? "disabled" : "") +
    ">Effacer les données du guide</button></section>"
  );
}
function share(r) {
  const x = r?.podium?.[0];
  if (!x) return api.guide("");
  const lines = [
    names[r.opt.mode] + " · " + r.opt.name,
    metric(x, r.opt.mode) +
      " · " +
      (r.opt.mode === "campaign" ? "couverture 3★" : "simulation locale"),
  ];
  if(r.tactics)lines.push('Conseil manuel · '+tacticsLabels[r.tactics.active]+' · génération '+r.tactics.generation);
  if(r.learned){
   const ally=r.counters[0].t,enemy=x.rows[0].enemies;
   lines.push('Contre simulé · '+ally.map(c=>c.name).join(' / '));
   for(const c of ally)lines.push(c.name+' · '+(c.g.map(m=>m.name+' '+m.grade+' +'+m.lv).join(', ')||'sans module')+' · '+(c.lk||[]).map(l=>l.split('|').pop()).join(', '));
   lines.push('Décisions les plus fréquentes sur 64 duels simulés. Vérifie la cible et la situation.');
   for(const a of r.learned.paths.filter((x,i,all)=>!i||all[i-1].d!==x.d))lines.push('Décision '+(a.d+1)+' · '+ally.find(c=>c.id===a.actor)?.name+' · '+({basic:'Attaque',skill:'Technique',ult:'Ultime',rest:'Repos',auto:'Auto'})[a.kind]+(a.target?' → '+enemy.find(c=>c.id===a.target)?.name:'')+' · '+a.n+'/64');
   lines.push('Trio du classement');
  }
  for (const c of x.t) {
    lines.push(
      "",
      c.name + " · " + c.rarity,
      ...c.g.map((g) => "◆ " + g.name + " " + g.grade + " +" + g.lv),
    );
    if (c.lk.length) lines.push(c.lk.map((l) => l.split("|").pop()).join(", "));
  }
  const guide=lines.join('\n');
  api.guide(guide.length<=5000?guide:guide.slice(0,4920)+'\nSuite dans KitsuV2 · Arène');
}
function render() {
  $("crumb").innerHTML =
    "KitsuV2 &nbsp; / &nbsp; <strong>" + names[page] + "</strong>";
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.classList.toggle("on", b.dataset.page === page));
  let html;
  if (page === "home") html = home();
  else if (page === "sync") html = sync();
  else if (modes.includes(page)) html = mode(page);
  else if (page === "cards")
    html =
      "<h1>Collection</h1><p>MR, LR-X et LR · " +
      (info?.cards.length || 0) +
      ' cartes importées</p><div class="list">' +
      (info?.cards.map((c) => unit(c)).join("") ||
        '<button data-page="sync">Connecter le jeu</button>') +
      "</div>";
  else {
    const catalogue=info?.catalog?.map(m=>
      '<div class="row"><button class="item r'+m.r+'" data-item="'+m.id+'" data-r="'+m.r+'">'+icon(m)+'</button><strong>'+esc(m.name)+'</strong>'+esc(m.grade)+' +'+m.lv+
      '<small>'+fmt(m.shards)+' éclats · '+fmt(m.frags)+' fragments</small><b>'+((info.inventory?.filter(x=>x.id===m.id&&x.r===m.r).map(x=>'+'+x.lv).join(', ')||'À farmer'))+'</b></div>'
    ).join('')||'Chargement…';
    html='<h1>Modules</h1>'+workshop()+'<details class="archive"><summary>Catalogue complet des modules · '+fmt(info?.catalog?.length||0)+'</summary>'+
     '<p>Référence des coûts uniquement : cette liste n’est pas une recommandation de farm.</p><section>'+catalogue+'</section></details>';
  }
  $("body").innerHTML = html;
  const prior = results[page]?.opt;
  if($('practice'))$('practice').value=prior?.practice?'train':'reuse';
  if(page==='arena'&&prior?.enemy)prior.enemy.forEach((v,i)=>{$('enemy'+i).value=v||'';$('eg'+i).value=prior.enemyGear[i]});
  if (prior) {
    writeStats('foe',prior.enemyStats);writeStats('mate',prior.partnerStats);
    if ($("world")) $("world").value = prior.world;
    if ($("gear")) $("gear").value = prior.gear;
    if ($("diff"))
      $("diff").value = (prior.nightmare ? 0 : 3) + 2 - prior.difficulty;
    if ($('target')) $('target').value=prior.target||0;
    if(page==='raid'&&prior.partners)prior.partners.forEach((v,i)=>$('partner'+(1+Math.floor(i/3))+'_'+i%3).value=v||'');
    if ($('players')) $('players').value=prior.players||3;
    if ($("trials")) $("trials").value = prior.trials;
  } else if ($("world")?.value === "all") $("world").selectedIndex = 1;
  sendPanel();
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if(d.restore!==undefined&&!busy){
    const r=results[page];if(!r)return;
    if(panelReady&&r.analysisKey){
      panel.contentWindow.postMessage({restoreGeneration:{mode:page,generation:+d.restore,date:r.date,key:r.analysisKey}},originPanel);
      return;
    }
    if(!r.learned)return;
    r.learned=restoreModel(r.learned,+d.restore);cache();share(r);render();return;
  }
  if (d.history !== undefined) {
    results[page] = historyList[+d.history];
    share(results[page]);
    render();
    return;
  }
  if (b.id === "cancel" && busy) { cancelWorker(); return; }
  if (b.id === "classic" || b.id === "dashboard")
    return openPanel(b.id === "classic" ? "calculs" : "accueil");
  if (b.id === "fromCoach") {
    if (busy) {
      syncFeedback = "Un calcul est en cours. Attends sa fin avant l'import.";
      render();
      return;
    }
    if (save && !confirm("Remplacer la collection et les résultats du guide par la collection du coach ?")) return;
    coachImportPending = true;
    syncFeedback = "Lecture de la sauvegarde du Coach…";
    render();
    api.readCoach()
      .then((snapshot) => {
        const count = Object.keys(snapshot?.owned || {}).length;
        if (!count || !snapshot?.lv || Array.isArray(snapshot.owned) || Array.isArray(snapshot.lv))
          throw Error("La sauvegarde du Coach est vide ou invalide.");
        if (!ready) throw Error("Le moteur de KitsuV2 n'est pas encore prêt. Redémarre l'application puis réessaie.");
        syncFeedback = "Sauvegarde détectée : " + fmt(count) + " cartes. Import en cours…";
        render();
        if (!load(snapshot)) throw Error("KitsuV2 n'a pas pu démarrer l'import.");
      })
      .catch((e) => {
        coachImportPending = false;
        syncFeedback = "Import impossible : " + e.message;
        render();
        error(e.message);
      });
    return;
  }
  if (b.id === "coach") {
    api.coach();
    return;
  }
  if(d.page==="campaign")return openPanel("campagne");
  if (d.page) return go(d.page);
  if (d.item)
    return show(
      gearInfo(
        (d.slot !== undefined
          ? (d.rank.startsWith("show-")
              ? (
                  results[d.rank.slice(5)]?.podium[0]
                ).t
              : d.rank !== ""
                ? results[page].podium[+d.rank].t
                : info.cards
            ).find((x) => x.id === +d.owner)?.g?.[+d.slot]
          : null) ||
          info?.catalog.find((m) => m.id === d.item && m.r === +d.r),
      ),
    );
  if (d.card) {
    const rank=d.rank||'',id=Number(d.card);
    const roster=rank.startsWith('show-')?results[rank.slice(5)]?.podium?.[0]?.t:rank?results[page]?.podium?.[+rank]?.t:null;
    const c=roster?.find(x=>x.id===id)||info?.cards?.find(x=>x.id===id);
    if(!c)return error('Fiche indisponible pour cette carte.');
    return show(
      "<h2>" +
        esc(c.name) +
        "</h2><p>" +
        c.rarity +
        " · niv. " +
        c.level +
        " → " +
        c.lv +
        " · " +
        c.stars +
        " ★ · " +
        c.power +
        " pts</p>" +
        (c.g || []).map(gearInfo).join("") +
        "<p>" +
        esc(c.lk?.map((x) => x.split("|").pop()).join(" · ")) +
        "</p>",
    );
  }
  if (b.id === "check") api.check();
  if (b.id === "install" && state.phase==="ready" && !busy) api.install().catch(()=>error("Installation impossible."));
  if (b.id === "release") api.downloadRelease(state.availableVersion).catch(()=>api.releases());
  if (b.id === "script") api.script();
  if (
    b.id === "clear" &&
    !busy &&
    confirm("Effacer la collection et les résultats du guide sur ce PC ?")
  ) {
    api.guide("");
    localStorage.removeItem(key);
    location.reload();
  }
  if (b.id === "pause") {
    paused = !paused;
    b.textContent = paused ? "Reprendre" : "Pause";
    worker.postMessage(paused ? { pause: true } : { resume: true });
  }
  if (b.id === "run" && !busy) {
    if(page==='gear'){
      const contexts=advisorContexts();
      if(!contexts.length)return error('Aucune équipe de référence. Lance un calcul dans Campagne, Tour, Raids ou Arène, puis relance le conseiller.');
      queue=[];run({advice:true,name:'Conseiller automatique',contexts});
      return;
    }
    const idx = +($("diff")?.value || 0);
    active = {
      mode: page,practice:$('practice')?.value==='train',
      ...(page==='raid'?{partnerStats:Array.from({length:3*(+$('players').value-1)},(_,i)=>readStats('mate',i)),partners:Array.from({length:3*(+$('players').value-1)},(_,i)=>+$('partner'+(1+Math.floor(i/3))+'_'+i%3).value)}:{}),
      ...(page==='arena'?{enemyStats:[0,1,2].map(i=>readStats('foe',i)),enemy:[0,1,2].map(i=>+$('enemy'+i).value),enemyGear:[0,1,2].map(i=>$('eg'+i).value)}:{}),
      world: $("world")?.value,
      difficulty: 2 - (idx % 3),
      nightmare: idx < 3,
      gear: $("gear")?.value || "off",
      trials: +$("trials").value,
      players:+($('players')?.value||3),target:+($('target')?.value||0),
      name:
        ["world", "diff", "gear","target","players",...(page==="arena"&&$("enemy0").value?["enemy0","enemy1","enemy2","eg0","eg1","eg2"]:[])]
          .map((k) => $(k)?.selectedOptions[0]?.text)
          .filter(Boolean)
          .join(" · ") || names[page],
    };
    b.disabled = true;
    queue =
      active.world === "all"
        ? info.worlds.map((w) => ({
            ...active,
            world: w.id,
            name: active.name.replace("Tous les mondes", w.name),
          }))
        : [active];
    run(queue.shift());
  }
});
let enqueueNative=false;
function run(opt) {
  if(panelReady&&['arena','tower','raid'].includes(opt.mode)&&!opt.advice){
    panel.contentWindow.postMessage({nativeRun:opt,enqueue:enqueueNative},originPanel);
    if($('run'))$('run').disabled=false;
    sendPanel();
    return;
  }
  active = opt;
  busy = true;
  paused = false;
  $("pause").textContent = "Pause";
  phase = null;
  error("");
  $("job").hidden = false;
  $("step").textContent = "Préparation des trios";
  $("progress").value = 0;
  $("eta").textContent = "";
  const previous=active.advice?[advice]:historyList.filter(x=>x.opt.mode===active.mode&&x.opt.name===active.name);
  const peers=active.mode==='arena'&&active.enemy?.every(Boolean)?historyList.filter(x=>x.learned?.active).slice(-12).map(x=>({signature:x.signature,policy:x.learned.policy})):[];
    if(active.practice)for(const x of historyList.filter(r=>r.tactics&&r.opt.mode===active.mode).slice(-12))peers.push({signature:x.signature,tactics:x.tactics});
  worker.postMessage({start:active,previous,peers});
}
const panel = $("panel");
const originPanel = "http://127.0.0.1:47124";
let panelReady = false,
  target = "accueil",
  opening = false;
function sendPanel(where) {
  if (!panelReady) return;
  const teams = modes.map((m) => {
    const r = results[m],
      t = r?.podium[0];
    if(!t||m==="campaign")return {m,personal:false,cards:[],cardsForEngine:[]};
    return {
      m,
      cardsForEngine: r
        ? t.t.map((c) => ({
            id: c.id,
            g: (c.g || []).map(({ id, lv, r }) => ({ id, lv, r })),
          }))
        : [],
      personal: !!r,
      label: r?.opt.name || t.label,
      metric: metric(t, m),
      ratio:
        m === "campaign" ? t.coverage : m === "tower" ? t.score / 400 : t.score,
      cards: t.t.map((c) => ({
        id:c.id,
        name: c.name,
        img: c.img,
        rarity: c.rarity,
        gear: (c.g || []).map((g) => ({
          id: g.id,
          name: g.name,
          lv: g.lv,
          r: g.r,
          grade: g.grade,
        })),
      })),
    };
  });
  panel.contentWindow.postMessage(
    {
      teams,
      where,
      version: state.version,
      script: state.script,
      coachStatus: state.status,
      update: state.update,
      updatePhase: state.phase,
      availableVersion: state.availableVersion,
      page,
      content: page === "home" ? "" : $("body").innerHTML,
      fields: Object.fromEntries(
        [...$("body").querySelectorAll("select")].map((x) => [x.id, x.value]),
      ),
      error: $("alert").textContent,
      busy,
    },
    originPanel,
  );
}
function displayPanel(on) {
  panel.hidden = !on;
  document.body.classList.toggle("dashboard", on);
}
function closePanel() {
  panelReady = false;
  displayPanel(false);
  panel.removeAttribute("src");
}
api.ended?.(() => {
  closePanel();
  error("Panneau interrompu. Clique sur Tableau de bord pour le relancer.");
});
async function openPanel(where) {
  target = where;
  if (panelReady) {
    displayPanel(true);
    sendPanel(where);
    return;
  }
  if (opening) return;
  opening = true;
  try {
    await api.classic(
      save || JSON.parse(localStorage.getItem(key) || "{}").save,
    );
    panel.src = originPanel + "/#" + where;
    setTimeout(() => {
      if (!panelReady && panel.hasAttribute("src")) {
        closePanel();
        error("Panneau indisponible. Réessaie depuis Tableau de bord.");
      }
    }, 15000);
  } catch (e) {
    error(e.message);
  } finally {
    opening = false;
  }
}
window.addEventListener("message", (e) => {
  if (e.origin !== originPanel || e.source !== panel.contentWindow) return;
  const msg = e.data;
  if (msg === "ready") {
    panelReady = true;
    displayPanel(true);
    sendPanel(target);
    if (!save && !JSON.parse(localStorage.getItem(key) || "{}").save)
      api
        .readCoach?.()
        .then(load)
        .catch(() => {});
    return;
  }
  if(msg==="campaign")return go("home");
  if (typeof msg === "string" && Object.hasOwn(names, msg)) {
    go(msg);
  }
  if (
    msg?.type === "button" &&
    msg.page === page &&
    Number.isInteger(msg.index)
  ) {
    const b = $("body").querySelectorAll("button")[msg.index];
    if (!b || b.disabled || b.dataset.page || b.id === "clear" || (b.id==="install"&&msg.action!=="install")) return;
    if (b.id === "run") {
      for (const field of $("body").querySelectorAll("select")) {
        const value = msg.fields?.[field.id];
        if (!Array.from(field.options).some((o) => o.value === value)) return;
        field.value = value;
      }
    }
    enqueueNative=b.id==='run'&&msg.enqueue===true;
    try{b.click()}finally{enqueueNative=false}
    if (b.id === "run") sendPanel();
    return;
  }
  if(msg?.type==='native-result'&&['arena','tower','raid'].includes(msg.result?.opt?.mode)){
    pendingNativeResults.set(msg.result.opt.mode,msg.result);
    flushNativeResults();
    return;
  }
  if (msg === "import-file") {
    $("file").click();
    return;
  }
  if (msg?.type === "download-release") {
    api.downloadRelease(msg.version).catch(()=>api.releases());
    return;
  }
  if (msg === "install-coach") {
    api.coach();
    return;
  }
  if (msg?.type === "gear" && modes.includes(msg.mode)) {
    const card = results[msg.mode]?.podium[0]?.t?.[
      msg.card
    ];
    const g = card?.g?.[msg.slot];
    if (g) show(gearInfo(g));
  }
});
render();
api.state().then(update);
api
  .engine()
  .then((files) => {
    engineFiles=files;worker.postMessage({ files });
    if (api.classic) {
      if (page === "home") openPanel("accueil");
      else api.classic(save || JSON.parse(localStorage.getItem(key) || "{}").save).catch(e => error(e.message));
    }
  })
  .catch((e) => {
    error(e.message);
    $("status").textContent = "Moteur indisponible";
  });
document.addEventListener(
  "error",
  (e) => {
    if (e.target.tagName === "IMG") e.target.hidden = true;
  },
  true,
);
