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
    localStorage.setItem(key, JSON.stringify({ save, historyList }));
  } catch {
    error("Sauvegarde locale impossible. Espace insuffisant.");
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
      for (const r of historyList) if(r.opt.mode!=="campaign") results[r.opt.mode] = r;
      worker.postMessage({ save, restore: true });
    } else worker.postMessage({ save: { owned: {} } });
  }
  if (d.info) {
    info = d.info;
    error("");
    if (save) {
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
    results[r.opt.mode] = r;
    historyList = historyList.filter(
      (x) => x.opt.mode !== r.opt.mode || x.opt.name !== r.opt.name,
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
    (raid?'<label>Groupe<select id="players"><option value="3">3 joueurs</option><option value="2">2 joueurs</option></select></label>':'')+
    (m==='tower'?'<label>Objectif<select id="target"><option value="0">Étage moyen</option>'+[100,125,150,160,170,180,185,190,200].map(n=>opt(n,'Passer le '+n)).join('')+'</select></label>':'')+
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
    "</p><small>MR · LR-X · LR &nbsp; / &nbsp; niveaux 99 et 100 &nbsp; / &nbsp; liens de la sauvegarde &nbsp; / &nbsp; modules optimisés sur les trios présélectionnés</small></section>" +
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
   html+='<section><h2>Contres parmi les finalistes</h2>';
   for(const [j,x] of first.rows.entries()){
    const pick=r.podium.map((t,i)=>({i,p:t.rows[j].points})).sort((a,b)=>b.p-a.p)[0];
    const faces=x.enemies?.map(e=>'<span style="display:inline-grid">'+('<button data-card="'+e.id+'" title="'+esc(e.name)+'">'+image(e)+'</button>')+e.gear.map(icon).join('')+'</span>').join('');
    html+='<div class="row" title="'+esc(x.title)+'">'+(faces||esc(x.title))+'<span>Trio '+(pick.i+1)+'</span><progress max="'+n+'" value="'+pick.p+'"></progress><b>'+pct(pick.p/n)+'</b></div>';
   }
   html+='</section>';
  }
  if(row?.floors?.length){
   const f=[...row.floors].sort((a,b)=>a-b);
   if(r.opt.target)html+='<section><h2>Passer le '+esc(String(r.opt.target))+'</h2>'+r.podium.map((x,i)=>'<div class="row">Trio '+(i+1)+'<b>'+pct(x.targetRate)+'</b></div>').join('')+'</section>';
   html+='<section><h2>Régularité</h2><p>Pire étage '+f[0]+' · médiane '+(f[Math.floor((n-1)/2)]+f[Math.floor(n/2)])/2+' · record '+f.at(-1)+'</p>';
   for(const floor of [...new Set(f)])html+='<div class="row">Étage '+floor+' ou plus <b>'+pct(f.filter(x=>x>=floor).length/n)+'</b></div>';
   html+='</section>';
  }
  if(row?.raid){
   const d=row.raid;
   html+='<section><h2>Partenaires simulés</h2>';
   for(const [k,v] of Object.entries(d.profiles))html+='<div class="row">'+esc(k)+'<b>'+v.wins+' / '+v.n+'</b></div>';
   html+='<p>Dégâts moyens de ton trio '+fmt(Math.round(d.damage/n))+' · '+(d.turns/n).toFixed(1)+' tours</p><p>Sur tous les essais du groupe · '+d.breaks+' ruptures · '+d.guards+' gardes</p>';
   if(d.revives!=null)html+='<p>'+r.opt.players+' joueurs · '+d.revives+' réanimations · '+fmt(d.hpGain)+' PV nets récupérés sur les tours en hausse, hors réanimations</p>';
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
    fmt(r.count) +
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
      "<h1>Modules</h1><p>" +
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
  const prior = results[page]?.opt;
  if (prior) {
    if ($("world")) $("world").value = prior.world;
    if ($("gear")) $("gear").value = prior.gear;
    if ($("diff"))
      $("diff").value = (prior.nightmare ? 0 : 3) + 2 - prior.difficulty;
    if ($('target')) $('target').value=prior.target||0;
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
    const idx = +($("diff")?.value || 0);
    active = {
      mode: page,
      world: $("world")?.value,
      difficulty: 2 - (idx % 3),
      nightmare: idx < 3,
      gear: $("gear")?.value || "off",
      trials: +$("trials").value,
      players:+($('players')?.value||3),target:+($('target')?.value||0),
      name:
        ["world", "diff", "gear"]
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
  worker.postMessage({ start: active });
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
