// Construit le résumé du nouveau moteur et compare le patch précédent.
// Exécuté dans un processus Node séparé pour ne pas modifier les globals Electron.
import { existsSync, writeFileSync } from "node:fs";
import { dir as D } from "./lib/chemins.mjs";
import { loadEngine } from "./lib/charger.mjs";
import { enregistrer, resumer } from "./lib/resume.mjs";

const current = String(process.argv[2] || "");
const previous = String(process.argv[3] || "") || null;
if (!/^[a-f0-9]{16}$/.test(current))
  throw new Error("Empreinte du moteur courant invalide.");

if (previous && previous !== current) {
  try {
    const file = D("engine", previous, "resume.json");
    if (!existsSync(file)) {
      const old = await loadEngine(previous);
      writeFileSync(file, JSON.stringify(resumer(old.G, old.B, previous)));
    }
  } catch (error) {
    console.log("Résumé précédent indisponible : " + error.message);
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
