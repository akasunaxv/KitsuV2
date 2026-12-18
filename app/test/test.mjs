import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { bridge } from "../src/bridge.cjs";
import { compatibility } from "../src/compat.cjs";
import { auto, combinations, valid } from "../src/search.mjs";
const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const { version, build } = JSON.parse(read("../package.json"));
test("Version Windows, Tampermonkey et canal de distribution", () => {
  const script = read("../../kitsu_v2.user.js");
  assert.equal(script.match(/@version\s+([\d.]+)/)[1], version);
  assert.ok(
    script.includes("version='" + version + "'") ||
      script.includes('version = "' + version + '"'),
  );
  assert.equal(build.productName, "KitsuV2");
  assert.equal(build.publish[0].provider, "generic");
  assert.equal(build.publish[0].url, "https://github.com/akasunaxv/KitsuV2/releases/latest/download/");
  assert.doesNotMatch(
    script,
    /\.click\s*\(|dispatchEvent|localStorage\.(setItem|clear|removeItem)|XMLHttpRequest/,
  );
  for (const match of script.matchAll(/fetch\(([^,]+)/g))
    assert.match(match[1], /^endpoint\s*\+/);
});
test("Les versions incompatibles indiquent le composant à mettre à jour", () => {
  const validate = (appVersion, scriptVersion) =>
    compatibility({
      appVersion,
      scriptVersion,
      appAcceptsScript: "^" + appVersion,
      scriptAcceptsApp: "^" + scriptVersion,
    });
  assert.equal(validate("5.74.11", "6.0.0"), "update-app");
  assert.equal(validate("6.0.0", "5.74.11"), "update-script");
  assert.equal(validate(version, version), "compatible");
});
test("Liaison locale restreinte et code à usage unique", async (t) => {
  let state = {};
  const srv = bridge(0, (o) => Object.assign(state, o));
  t.after(() => srv.close());
  await once(srv, "listening");
  const root = "http://127.0.0.1:" + srv.address().port;
  const q = "?script=" + version + "&accepts=%5E6.0.0";
  assert.equal((await fetch(root + "/health" + q)).status, 403);
  const headers = { Origin: "https://kitsu.games", "X-Pair": state.code };
  assert.equal(
    (await (await fetch(root + "/health" + q, { headers })).json()).status,
    "compatible",
  );
  const sync = () =>
    fetch(root + "/sync" + q, {
      method: "POST",
      headers,
      body: '{"owned":{"7":1}}',
    });
  assert.equal((await sync()).status, 200);
  assert.equal(state.collection.owned[7], 1);
  assert.equal((await sync()).status, 403);
});
test("63 cartes donnent 39 711 trios avant application du plafond", () => {
  assert.equal([...combinations(Array.from({ length: 63 }))].length, 39711);
  const t = [1, 2, 3].map((id) => ({ id, base: id }));
  assert.equal(valid({ teamPowerSum: () => 63 }, t, 62), false);
  assert.equal(valid({}, [t[0], t[1], t[0]], 62), false);
});
test("Trois étoiles exigent un succès en huit cycles au plus sans K.O. même réanimé", () => {
  const run = (cycle, ev) => {
    const B = {
      nextActor: () => ({ alive: true, side: "ally" }),
      startTurn: () => ({ ev }),
      autoGear: () => null,
      autoChoice: () => ({}),
      needsTarget: () => false,
      act: (s) => {
        s.done = true;
        return [];
      },
      outcome: (s) => (s.done ? "win" : null),
      allies: () => Array(3).fill({ alive: true }),
    };
    return auto({ BC: B }, { cycle }).perfect;
  };
  assert.equal(run(8, []), true);
  assert.equal(run(9, []), false);
  assert.equal(run(8, [{ t: "ko", dst: { side: "ally" } }]), false);
});
test("Le dernier trio exige un nouveau code de liaison", async (t) => {
  let state = {};
  const srv = bridge(
    0,
    (o) => Object.assign(state, o),
    () => "Trio de test",
  );
  t.after(() => srv.close());
  await once(srv, "listening");
  const url =
    "http://127.0.0.1:" +
    srv.address().port +
    "/guide?script=" +
    version +
    "&accepts=%5E6.0.0";
  const headers = { Origin: "https://kitsu.games", "X-Pair": state.code };
  const response = await fetch(url, { headers, method: "POST" });
  assert.deepEqual(await response.json(), { guide: "Trio de test" });
  assert.equal((await fetch(url, { headers, method: "POST" })).status, 403);
});
