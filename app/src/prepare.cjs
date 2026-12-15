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
      "$1" + fox.trim() + "<span>KITSU<b>V2</b></span></a>",
    )
    .replace(/<link href="https:\/\/fonts.googleapis.com[^>]*Anton[^>]*>/, () =>
      '<style>@font-face{font-family:Anton;src:url(data:font/woff2;base64,' +
      fs.readFileSync(path.join(__dirname, "../node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2")).toString("base64") +
      ') format("woff2")}</style>')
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
