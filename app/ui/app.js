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
const worker = new Worker("./worker.js", { type: "module" });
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
worker.onerror = (e) => {
  stop();
  error(e.message || "Erreur du moteur");
};
function load(s) {
  if (busy)
    return error("Attends la fin du calcul avant de changer de collection.");
  if (!s?.owned) return error("Export invalide, collection absente.");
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
  if (ready) worker.postMessage({ save });
  else error("Chargement du moteur avant import…");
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
worker.onmessage = ({ data: d }) => {
  if (d.error) {
    stop();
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
      if(last.advice?.signature?.advisor==='6.8.0')advice=last.advice;
      for (const r of historyList) if(r.opt.mode!=="campaign") results[r.opt.mode] = r;
      worker.postMessage({ save, restore: true });
    } else worker.postMessage({ save: { owned: {} } });
  }
  if (d.info) {
    info = d.info;
    error("");
    if (save) {
      if(!d.restore)advice=null;
      if (!d.restore) {
        results = {};
        historyList = [];
      }
      cache();
      if (!d.restore && api.seed)
        api
          .seed(save)
          .catch(() => error("Copie initiale vers le panneau impossible."));
      share(historyList.at(-1));
    }
    render();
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
      (active.world || names[active.mode]) +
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
api.onCollection(load);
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
const triple67=(id,values)=>[0,1,2].map(i=>select67('Carte '+(i+1),id+i,opt('', 'Choisir')+values)).join('');
function opposition(){
 if(!info)return '';
 const cards=info.opponents.map(c=>opt(c.id,c.name)).join('');
 const items=opt('', 'Aucun')+info.catalog.flatMap(g=>Array.from({length:g.lv+1},(_,lv)=>opt([g.id,g.r,lv].join('/'),g.name+' · '+g.grade+' +'+lv))).join('');
 return '<details><summary>Tester un adversaire précis</summary><p>Le choix de trois adversaires active l’apprentissage des trois premières décisions alliées. Trois cartes niveau 99, sans étoiles. Un module par carte, collectifs proposés par le moteur. Laisse les trois cartes vides pour le panel simulé.</p>'+
 [0,1,2].map(i=>'<div class="flex">'+select67('Adversaire '+(i+1),'enemy'+i,opt('','Panel automatique')+cards)+select67('Module','eg'+i,items)+'</div>').join('')+'</details>';
}
function mini67(t){
 return '<div class="flex">'+t.map(c=>'<div style="width:92px"><button data-card="'+c.id+'" class="card '+esc(c.rarity)+'">'+image(c)+'</button><div>'+c.g.map(m=>'<span class="item r'+m.r+'" title="'+esc(m.name+' · '+m.grade+' +'+m.lv)+'">'+icon(m)+'</span>').join('')+'</div></div>').join('')+'</div>';
}
function partnerControls(){
 if(!info)return '';
 const options=info.opponents.map(c=>opt(c.id,c.name)).join('');
 return '<details style="width:100%"><summary>Composer le groupe de raid</summary><p>Un trio par partenaire. Niveau 99, sans étoiles ni modules. Pour des partenaires simulés, laisse tout vide.</p>'+
 [1,2].map(n=>'<h3>Partenaire '+n+(n===2?' · groupe de trois seulement':'')+'</h3><div class="flex">'+triple67('partner'+n+'_',options)+'</div>').join('')+'</details>';
}
function learnedView(r,labels){
 const a=r.learned;
 if(!a)return '';
 const team=r.counters[0].t,enemies=r.podium[0].rows[0].enemies;
 const name=(cards,id)=>esc(cards.find(c=>c.id===id)?.name||id);
 const paths=a.paths.map(x=>'<div class="row"><b>'+ (x.d+1)+'</b><strong>'+name(team,x.actor)+'</strong><span>'+labels[x.kind]+(x.target?' → '+name(enemies,x.target):'')+'</span><small>'+x.n+' / 64</small></div>').join('');
 const score=(n,label)=>'<div class="row"><strong>'+label+'</strong><progress style="max-width:45%" value="'+n+'" max="'+a.n+'"></progress><b>'+n+' / '+a.n+'</b></div>';
 return '<section><h2>Arène · apprentissage du duel</h2>'+mini67(team)+'<p>Génération '+a.generation+' · '+fmt(a.examples)+' exemples · '+fmt(a.trials)+' simulations. '+(a.accepted?'Nouvelle stratégie retenue.':'Gain insuffisant pour remplacer la stratégie précédente.')+'</p>'+
 score(a.baseline,'Auto du jeu')+score(a.incumbent,'Stratégie précédente')+score(a.wins,'Candidate')+
 '<p>La comparaison utilise les mêmes tirages, distincts de l’entraînement. Relance ce duel sans changer les réglages pour entraîner la génération suivante.</p><h3>Décisions retenues</h3><p>Fréquence sur 64 simulations supplémentaires. Les acteurs et les cibles peuvent varier.</p>'+paths+
 '<details><summary>Historique local · '+a.history.length+' générations</summary>'+a.history.map(g=>'<p>G'+g.generation+' · '+g.wins+' / '+g.n+' contre '+g.incumbent+' · '+(g.accepted?'retenue':'écartée')+'</p>').join('')+'</details></section>';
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
 if(!info?.inventory)return '<section><h2>Conseiller du Sanctuaire</h2><p>Importe une sauvegarde contenant les modules pour mesurer les gains.</p></section>';
 const cards=info.cards.map(c=>opt(c.id,c.name)).join('');
 const sets=['Cauchemar Extrême','Cauchemar Difficile','Cauchemar Normal','Extrême','Difficile','Normal'].map((l,i)=>info.worlds.map(w=>opt('campaign/'+w.id+'/'+i,l+' · '+w.name)).join('')).join('')+
 opt('arena/','Arène · panel simulé')+opt('tower/','Tour · étages')+info.raids.flatMap(r=>[2,3].map(n=>opt('raid/'+r.id+'/'+n,r.name+' · '+n+' joueurs'))).join('');
 const balance=save.gear;
 let html='<section><h2>Plan du Sanctuaire</h2><p>'+esc(balance.shards??'Solde inconnu')+' éclats · '+esc(balance.frags??'Solde inconnu')+' fragments</p><div class="flex">'+triple67('ally',cards)+select67('Objectif','objective',sets)+'<button class="hot" id="run" '+(busy?'disabled':'')+'>Comparer</button></div><p>Potentiel 99/100. Compare tes équipements actuels avec les transferts, fabrications et améliorations possibles. Vérifie le déblocage du Sanctuaire en jeu.</p></section>';
 if(!advice)return html;
 const {plan,team,rows,screen,confirm,mode,total,opt:o}=advice;
 const delta=x=>(x>0?'+':'')+(mode==='tower'?x.toFixed(2)+' étages':(100*x).toFixed(2)+' pts');
 function action(a){
  const m=a.item;
  return '<div class="row"><span class="item r'+m.r+'">'+icon(m)+'</span><strong>'+esc(team[a.i].name)+' · '+(a.slot+1)+'<br>'+esc(m.name)+' · '+esc(m.grade)+' +'+m.lv+'</strong><small>'+
   (a.craft?'Fabriquer':(a.owner&&+a.owner!==team[a.i].id?'Transférer depuis '+esc(info.cards.find(c=>c.id===+a.owner)?.name||a.owner)+' · ':'')+'Stock +'+a.from)+
   ' · '+a.shards+' éclats · '+a.frags+' fragments'+(!a.room?' · sac plein':!a.affordable?' · budget insuffisant ou inconnu':'')+'</small><b>'+
   (a.effect?delta(a.effect.delta)+' / '+a.effect.n:delta(a.screen)+' / '+screen+' · préfiltre')+'</b></div>';
 }
 html+='<section><h2>'+esc(o.name)+'</h2><p>'+(advice.reusedSearch?'Résultat repris du cache · ':'')+fmt(total)+' simulations · '+rows.length+' variantes · '+confirm+' essais de confirmation par finaliste</p>'+mini67(team);
 const farm=rows.filter(a=>a.room&&!a.affordable&&a.effect?.positive).slice(0,3);
 const gap=(cost,stock)=>Number.isFinite(stock)?Math.max(0,cost-stock):'inconnu';
 if(farm.length)html+='<details><summary>Objectifs de farm · gains individuels confirmés</summary>'+farm.map(a=>action(a)+'<p>Manque estimé · '+gap(a.shards,balance.shards)+' éclats · '+gap(a.frags,balance.frags)+' fragments</p>').join('')+'</details>';
 if(plan)html+='<h2>Plan mesuré ensemble</h2>'+mini67(plan.team)+'<p>'+plan.shards+' éclats · '+plan.frags+' fragments · '+delta(plan.effect.delta)+' sur '+plan.effect.n+' essais indépendants · '+plan.effect.better+' meilleurs et '+plan.effect.worse+' moins bons</p>'+plan.actions.map(action).join('');
 else html+='<h3>Conserve tes ressources</h3><p>Aucun plan abordable avec un gain suffisamment net sur les essais indépendants.</p>';
 return html+'<details><summary>Coûts et gains individuels · '+rows.length+'</summary><p>Les gains individuels ne s’additionnent pas. Les variantes du préfiltre restent incertaines.</p>'+rows.map(action).join('')+'</details></section>';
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
    ('<label>Modules<select id="gear">' +
      (info?.inventory ? opt("equipped","Équipés")+opt("stock", "Possédés") : "") +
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
      raid: "Partenaires simulés, profils moyens, bons et forts selon le tirage. Stratégie coordonnée du calcul historique. Modules sur tes trois cartes uniquement.",
      arena:
        "Gardiens et trios du catalogue au niveau 99, sans étoiles, avec et sans modules légendaires simulés selon le plafond. Estimation hors classé.",
    }[m] +
    "</p><small>MR · LR-X · LR &nbsp; / &nbsp; niveaux 99 et 100 &nbsp; / &nbsp; " + (raid?'collectifs non appliqués par le moteur de raid':'collectifs de la sauvegarde et variante automatique')+" &nbsp; / &nbsp; modules optimisés sur les trios présélectionnés</small></section>" +
    (!r
      ? '<div class="single">' + showcase(m, modes.indexOf(m)) + "</div>"
      : "") +
    historyPanel(m) +
    (r
      ? podium(r)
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
function historyPanel(m) {
  const list = historyList.filter((r) => r.opt.mode === m);
  if (!list.length) return "";
  return (
    '<details class="archive"><summary>Historique · ' +
    list.length +
    " résultats</summary>" +
    list
      .map(
        (r) =>
          '<div class="row"><strong>' +
          esc(r.opt.name) +
          "</strong><small>" +
          r.opt.trials +
          " essais</small>" +
          metric(r.podium[0], m) +
          '<button data-history="' +
          historyList.indexOf(r) +
          '">Afficher</button></div>',
      )
      .join("") +
    "</details>"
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
   if(r.opt.partners?.some(Boolean))html+='<p>'+r.opt.partners.map(id=>esc(info.opponents.find(c=>c.id===id)?.name||id)).join(' · ')+'</p>';
   for(const [k,v] of Object.entries(d.profiles))html+='<div class="row">'+esc(k)+'<b>'+v.wins+' / '+v.n+'</b></div>';
   html+='<p>Dégâts moyens de ton trio '+fmt(Math.round(d.damage/n))+' · '+(d.turns/n).toFixed(1)+' tours</p><p>Sur tous les essais du groupe · '+d.breaks+' ruptures · '+d.guards+' gardes</p>';
   if(d.revives!=null)html+='<p>'+r.opt.players+' joueurs · '+d.revives+' réanimations · '+fmt(d.hpGain)+' PV nets récupérés sur les tours en hausse, hors réanimations</p>';
   for(const u of d.units||[])html+='<div class="row"><strong>'+esc(u.name)+'</strong><span>'+fmt(Math.round(u.damage/n))+' dégâts moyens</span><small>'+u.breaks+' ruptures · '+u.guards+' gardes au total</small></div>';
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
    '<div class="tag">◆ &nbsp; Accès local</div><h1>Synchronisation</h1><div class="pair"><section><h2>Relier le jeu</h2><p>1. Installe Tampermonkey et le script KitsuV2.</p><button id="script">Installer le script publié ↗</button><p>2. Sur kitsu.games, ouvre le guide avec Alt + K. Saisis ce code puis sélectionne Envoyer. Après un calcul, utilise le nouveau code avec Lire le trio pour afficher le résultat dans le jeu.</p><code>' +
    esc(state.code || "—") +
    '</code><p>Si la connexion est bloquée, utilise Enregistrer dans le guide, puis Importer ma collection.</p></section><section><h2>Versions</h2><div class="row">Application <strong>' +
    esc(state.version) +
    '</strong></div><div class="row">Script <strong>' +
    esc(state.script || "Non détecté") +
    "</strong></div><p>" +
    esc(
      {
        compatible: "Versions compatibles",
        "update-app": "Mets à jour l’application",
        "update-script": "Mets à jour le script",
        absent: "Ouvre le guide pour vérifier sa version.",
      }[state.status] || state.status,
    ) +
    "</p><p>" +
    esc(state.update) +
    '</p><div class="flex">' +
    (state.phase==='ready'?'<button class="primary" style="background:#d30b34;color:white" id="install" '+(busy?'disabled':'')+'>Installer et redémarrer</button>':'<button id="check" '+(['checking','download','installing'].includes(state.phase)?'disabled':'')+'>'+(state.phase==='error'?'Réessayer':'Vérifier')+'</button>')+
    (state.progress!=null?'<progress max="100" value="'+state.progress+'"></progress>':'')+
    '</div>'+(state.notes?'<details><summary>Nouveautés</summary><p style="white-space:pre-line">'+esc(state.notes)+'</p></details>':'')+'<div class="flex"><button id="release">Versions GitHub ↗</button></div></section></div><section><h2>Données locales</h2><button id="fromCoach">Importer depuis le coach</button><p>Le premier import initialise aussi le panneau si sa sauvegarde est vide. Ensuite, le coach actualise le panneau séparément.</p><p>Les résultats et la collection restent sur ce PC. Un nouvel import remplace les résultats locaux. Si le moteur ne charge pas, vérifie ta connexion puis redémarre.</p><button id="clear" ' +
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
  if(r.learned){
   const ally=r.counters[0].t,enemy=x.rows[0].enemies;
   lines.push('Contre simulé · '+ally.map(c=>c.name).join(' / '));
   for(const a of r.learned.paths.slice(0,8))lines.push('Décision '+(a.d+1)+' · '+ally.find(c=>c.id===a.actor)?.name+' · '+({basic:'Attaque',skill:'Technique',ult:'Ultime',rest:'Repos',auto:'Auto'})[a.kind]+(a.target?' → '+enemy.find(c=>c.id===a.target)?.name:'')+' · '+a.n+'/64');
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
  api.guide(lines.join("\n").slice(0, 5000));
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
  else
    html =
      "<h1>Modules</h1>"+workshop()+"<p>" +
      (info?.inventory
        ? "Stock issu du dernier import."
        : "Inventaire inconnu. Les modules affichés viennent du catalogue.") +
      " Coûts du niveau 0 au maximum, hors acquisition.</p><section>" +
      (info?.catalog
        .map(
          (m) =>
            '<div class="row"><button class="item r' +
            m.r +
            '" data-item="' +
            m.id +
            '" data-r="' +
            m.r +
            '">' +
            icon(m) +
            "</button><strong>" +
            esc(m.name) +
            "</strong>" +
            esc(m.grade) +
            " +" +
            m.lv +
            "<small>" +
            m.shards +
            " éclats · " +
            m.frags +
            " fragments</small><b>" +
            ((info.inventory
              ?.filter((x) => x.id === m.id && x.r === m.r)
              .map((x) => "+" + x.lv)
              .join(", ") ??
              "—") ||
              "À farmer") +
            "</b></div>",
        )
        .join("") || "Chargement…") +
      "</section>";
  $("body").innerHTML = html;
  if(page==='gear'&&advice){
   advice.opt.ids.forEach((v,i)=>$('ally'+i).value=v);
   $('objective').value=advice.opt.set;
  }
  const prior = results[page]?.opt;
  if(page==='arena'&&prior?.enemy)prior.enemy.forEach((v,i)=>{$('enemy'+i).value=v||'';$('eg'+i).value=prior.enemyGear[i]});
  if (prior) {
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
  if (d.history !== undefined) {
    results[page] = historyList[+d.history];
    share(results[page]);
    render();
    return;
  }
  if (
    b.id === "cancel" &&
    confirm(
      "Interrompre le calcul en cours ? Les mondes terminés sont conservés.",
    )
  ) {
    location.reload();
    return;
  }
  if (b.id === "classic" || b.id === "dashboard")
    return openPanel(b.id === "classic" ? "calculs" : "accueil");
  if (b.id === "fromCoach") {
    if (
      !busy &&
      (!save ||
        confirm(
          "Remplacer la collection et les résultats du guide par la collection du coach ?",
        ))
    )
      api
        .readCoach()
        .then(load)
        .catch((e) => error(e.message));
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
    const c = (
      d.rank.startsWith("show-")
        ? (results[d.rank.slice(5)]?.podium[0]).t
        : d.rank !== ""
          ? results[page].podium[+d.rank].t
          : info.cards
    ).find((x) => x.id === +d.card);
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
  if (b.id === "release") api.releases();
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
      const ids=[0,1,2].map(i=>+$('ally'+i).value);
      if(ids.includes(0)||new Set(ids).size<3)return error('Sélectionne trois cartes différentes.');
      const set=$('objective').value,[mode,world,n]=set.split('/');
      queue=[];run({advice:true,ids,mode,world,players:mode==='raid'?+n:3,nightmare:+n<3,difficulty:2-(+n%3||0),set,name:$('objective').selectedOptions[0].textContent});
      return;
    }
    const idx = +($("diff")?.value || 0);
    active = {
      mode: page,
      ...(page==='raid'?{partners:Array.from({length:3*(+$('players').value-1)},(_,i)=>+$('partner'+(1+Math.floor(i/3))+'_'+i%3).value)}:{}),
      ...(page==='arena'?{enemy:[0,1,2].map(i=>+$('enemy'+i).value),enemyGear:[0,1,2].map(i=>$('eg'+i).value)}:{}),
      world: $("world")?.value,
      difficulty: 2 - (idx % 3),
      nightmare: idx < 3,
      gear: $("gear")?.value || "off",
      trials: +$("trials").value,
      players:+($('players')?.value||3),target:+($('target')?.value||0),
      name:
        ["world", "diff", "gear","target","players",...(page==="arena"&&$("enemy0").value?["enemy0","enemy1","enemy2","eg0","eg1","eg2"]:[])]
          .map((k) => $(k)?.selectedOptions[0].text)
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
function run(opt) {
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
  worker.postMessage({start:active,previous});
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
      update: state.update,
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
    b.click();
    if (b.id === "run") sendPanel();
    return;
  }
  if (msg === "import-file") {
    $("file").click();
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
    worker.postMessage({ files });
    if (api.classic && page === "home") openPanel("accueil");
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
