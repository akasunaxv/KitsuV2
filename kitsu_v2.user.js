// ==UserScript==
// @name         KitsuV2 · Guide
// @namespace    https://github.com/akasunaxv/KitsuV2
// @version      6.5.0
// @match        https://kitsu.games/*
// @grant        none
// @noframes
// @updateURL    https://github.com/akasunaxv/KitsuV2/releases/latest/download/kitsu_v2.user.js
// @downloadURL  https://github.com/akasunaxv/KitsuV2/releases/latest/download/kitsu_v2.user.js
// ==/UserScript==
(() => {
  "use strict";
  const version = "6.5.0";
  const endpoint = "http://127.0.0.1:47123/";
  const params =
    "?script=" + version + "&accepts=%5E" + version.split(".")[0] + ".0.0";
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;right:14px;top:82px;z-index:2147483645";
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `<style>section{font:14px system-ui;color:#faf8f3;background:#101118f5;border:1px solid #ff5947;border-radius:14px;padding:10px;box-shadow:0 10px 24px #0006}summary{font-weight:900;color:#ff7964;cursor:pointer}div{width:242px}button,a,input{display:inline-block;padding:8px;margin:3px;border:0;border-radius:7px;background:#282c39;color:white;cursor:pointer}input{width:80px}button:first-of-type{background:#d93532}small{color:#c8bfdc}</style>
<section><details><summary>◆ KitsuV2 · Alt+K</summary><div>
<p id="info"></p><small>La synchronisation envoie la collection et la progression au PC. Aucun identifiant de connexion.</small>
<p>Code affiché dans KitsuV2</p><input inputmode="numeric" maxlength="6" placeholder="000000"><button>Envoyer</button>
<a download="KitsuV2.json">Enregistrer</a><button id="read">Lire le trio</button><button>Diagnostic</button><div id="team" style="white-space:pre-line;max-height:34vh;overflow:auto;color:#ffddad"></div><p id="status"></p></div></details></section>`;
  document.body.append(host);
  const q = (x) => root.querySelector(x),
    status = (t) => (q("#status").textContent = t);
  function snapshot() {
    const s = JSON.parse(localStorage.getItem("shokan_save_v1") || "null");
    if (!s?.owned) throw Error("Ouvre ta collection, puis réessaye.");
    const data = {};
    for (const k of [
      "t",
      "owned",
      "lv",
      "stars",
      "team",
      "lk",
      "rb",
      "eveil",
      "puissance",
      "gear",
      "lrx",
      "cardAwakenings",
    ])
      if (s[k] !== undefined) data[k] = s[k];
    data.pve = { stars: s.pve?.stars || {} };
    q("#info").textContent =
      Object.values(s.owned).filter((n) => n > 0).length +
      " cartes · " +
      (s.gear?.items?.length ?? "Inventaire absent") +
      " · R" +
      (s.rb?.n ?? 0);
    return data;
  }
  let url;
  async function refresh() {
    try {
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(
        new Blob([JSON.stringify(snapshot())], { type: "application/json" }),
      );
      q("a").href = url;
      const r = await fetch(endpoint + "health" + params, {
        signal: AbortSignal.timeout(3500),
      });
      const x = await r.json();
      status(
        "Script " +
          version +
          " · Appli " +
          x.version +
          " · " +
          ({
            compatible: "compatibles",
            "update-app": "mets à jour l’application",
            "update-script": "mets à jour le script",
          }[x.status] || "versions à vérifier"),
      );
    } catch (e) {
      status(
        e.message.includes("collection")
          ? e.message
          : "Appli inaccessible. Utilise Enregistrer puis Importer dans KitsuV2.",
      );
    }
  }
  q("details").ontoggle = () => {
    if (q("details").open) refresh();
  };
  q("button:last-of-type").onclick = refresh;
  q("#read").onclick = async () => {
    q("#team").textContent = "";
    try {
      const r = await fetch(endpoint + "guide" + params, {
        method: "POST",
        headers: { "X-Pair": q("input").value },
      });
      if (!r.ok) return status("Vérifie le code du guide.");
      const x = await r.json();
      q("input").value = "";
      q("#team").textContent = x.guide || "Lance un calcul sur le PC.";
      status("Dernier podium choisi dans KitsuV2");
    } catch {
      status("Application inaccessible.");
    }
  };
  q("button").onclick = async () => {
    try {
      const r = await fetch(endpoint + "sync" + params, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Pair": q("input").value,
        },
        body: JSON.stringify(snapshot()),
      });
      status(
        r.ok
          ? "Collection envoyée au PC."
          : r.status === 429
            ? "Attends une minute."
            : "Vérifie le code et les versions.",
      );
      if (r.ok) q("input").value = "";
    } catch {
      status("Enregistre le fichier puis importe-le dans KitsuV2.");
    }
  };
  addEventListener("keydown", (e) => {
    if (e.altKey && e.code === "KeyK") q("details").open = !q("details").open;
  });
})();
