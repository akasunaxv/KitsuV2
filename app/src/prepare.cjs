const fs = require("node:fs"),
  path = require("node:path");
const root = path.join(__dirname, "../..");
const { version } = require("../package.json");
const coach = fs
  .readFileSync(path.join(root, "coach.user.js"), "utf8")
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
      /(<a class="brand" href="#accueil">).*?<\/a>/,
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
for (const [id, file] of Object.entries(art))
  art[id] =
    "data:image/webp;base64," +
    fs.readFileSync(path.join(root, "app/ui", file)).toString("base64");
const extra = fs
  .readFileSync(path.join(__dirname, "dashboard.html"), "utf8")
  .replace("__ART__", () => JSON.stringify(art));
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
