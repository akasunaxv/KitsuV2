// Construit le résumé du nouveau moteur et compare le patch précédent.
// Exécuté dans un processus Node séparé pour ne pas modifier les globals Electron.
import { existsSync, readFileSync } from "node:fs";
import { dir as D } from "./lib/chemins.mjs";
import { loadEngine } from "./lib/charger.mjs";
import { BALANCE_SCHEMA, enregistrer, resumer, writeSnapshot } from "./lib/resume.mjs";

import { Worker, isMainThread } from "node:worker_threads";

const current = String(process.argv[2] || "");
const previous = String(process.argv[3] || "") || null;
if (!/^[a-f0-9]{16}$/.test(current))
  throw new Error("Empreinte du moteur courant invalide.");

if (!isMainThread) {
  const snapshot = await loadEngine(current);
  writeSnapshot(D("engine", current, "resume.json"), resumer(snapshot.G, snapshot.B, current));
} else {
if (previous && previous !== current && /^[a-f0-9]{16}$/.test(previous)) {
  const file = D("engine", previous, "resume.json");
  try {
    let schema = null;
    try { schema = JSON.parse(readFileSync(file, "utf8")).schema; } catch {}
    if (schema !== BALANCE_SCHEMA) {
      // Old and current bundles must not share BattleCore or other state kept on globalThis.
      await new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { argv: [previous] });
        worker.once("error", reject);
        worker.once("exit", code => code === 0 ? resolve() : reject(Error("ancien moteur non chargé")));
      });
    }
  } catch (error) {
    console.log("Relevé enrichi précédent indisponible : " + error.message);
  }
}
if (previous && previous !== current && !existsSync(D("engine", previous, "resume.json")))
  throw Error("Résumé précédent absent : comparaison à réessayer.");

const next = await loadEngine(current);
const diff = enregistrer(next.G, next.B, current, previous);
if (diff) {
  console.log(
    "Patch KITSU : " +
      diff.nouvellesCartes.length +
      " nouvelles cartes, " +
      diff.cartesModifiees.length +
      " cartes modifiées, " +
      diff.nouveauxMondes.length +
      " nouveaux mondes.",
  );
} else {
  console.log("Moteur validé · aucun historique précédent comparable.");
}
}
