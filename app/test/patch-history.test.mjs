import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Script } from "node:vm";

const dataRoot = mkdtempSync(join(tmpdir(), "kitsuv2-patch-history-"));
process.env.KITSU_DATA = dataRoot;
const { enregistrer, resumer } = await import("../../moteur/lib/resume.mjs");
after(() => rmSync(dataRoot, { recursive: true, force: true }));

test("le journal conserve plus de 30 patchs et évite les doublons", () => {
  const catalogue = { CHAR_BY_ID:{1:{id:1,n:"Témoin"}}, ALL_WORLDS:[] };
  const snapshot = version => resumer(catalogue, {}, version);
  mkdirSync(join(dataRoot, "engine", "old"), { recursive: true });
  mkdirSync(join(dataRoot, "engine", "new"), { recursive: true });
  mkdirSync(join(dataRoot, "data"), { recursive: true });
  writeFileSync(join(dataRoot, "engine", "old", "resume.json"), JSON.stringify(snapshot("old")));
  writeFileSync(join(dataRoot, "engine", "new", "resume.json"), JSON.stringify(snapshot("new")));
  const previous = Array.from({ length: 35 }, (_, i) => ({ de: "old-" + i, vers: "v-" + i, date: i, vu: true }));
  writeFileSync(join(dataRoot, "data", "patchs.json"), JSON.stringify(previous));

  enregistrer(catalogue, {}, "new", "old");
  const file = join(dataRoot, "data", "patchs.json");
  const first = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(first.length, 36);
  assert.equal(first[0].de, "old");
  assert.equal(first[0].vers, "new");
  assert.equal(first.filter(p => p.de === "old" && p.vers === "new").length, 1);
  assert.ok(first.some(p => p.vers === "v-0"));

  enregistrer(catalogue, {}, "new", "old");
  const second = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(second.length, 36);
  assert.equal(second.filter(p => p.de === "old" && p.vers === "new").length, 1);
});


test("le JavaScript intégré au panneau reste syntaxiquement valide", () => {
  const html = readFileSync(new URL("../../moteur/panneau/index.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, attrs]) => !/\bsrc\s*=/.test(attrs) && !/\btype\s*=\s*["']application\/json["']/i.test(attrs));
  assert.ok(scripts.length > 0, "aucun script intégré trouvé");
  for (const [, , source] of scripts) new Script(source, { filename: "moteur/panneau/index.html" });
});
