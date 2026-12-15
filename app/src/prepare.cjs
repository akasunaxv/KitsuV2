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
    code = fs.readFileSync(file, "utf8");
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
