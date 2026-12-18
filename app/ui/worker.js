import {fingerprint,lookup,compatible} from "../src/signature.mjs";
import { inspect, search } from "../src/search.mjs";
// Isolate the browser-only engine and supply an empty in-memory page.
const el = () =>
  new Proxy(function () {}, {
    get: (_, k) => (k === Symbol.toPrimitive ? () => "" : el()),
    apply: () => el(),
    set: () => true,
  });
const storage = {
  getItem: () => null,
  setItem() {},
  removeItem() {},
  length: 0,
};
Object.assign(self, {
  window: self,
  document: {
    hidden: true,
    head: el(),
    body: el(),
    documentElement: el(),
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    getElementsByTagName: () => [],
    createElement: el,
    createTreeWalker: () => ({ nextNode: () => null }),
    addEventListener() {},
    removeEventListener() {},
    createTextNode: el,
  },
  localStorage: storage,
  sessionStorage: storage,
  matchMedia: () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }),
  requestAnimationFrame: () => 0,
  Image: function () {
    return el();
  },
  Audio: function () {
    return el();
  },
});
async function hash(value){
 const bytes=await self.crypto.subtle.digest('SHA-256',new self.TextEncoder().encode(JSON.stringify(value)));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
let engine,signature,G,
  s,
  job,
  running = false;
function tick() {
  if (!running) return;
  try {
    const p = job.next();
    if (p.done) {
      running = false;
      job = null;
      postMessage({ result: {...p.value,signature} });
      return;
    }
    postMessage({ progress: p.value });
    setTimeout(tick, 0);
  } catch (e) {
    running = false;
    job = null;
    postMessage({ error: e.message });
  }
}
self.onmessage = async ({ data }) => {
  try {
    if (data.files) {
      engine=await Promise.all(Object.keys(data.files).sort().map(async name=>[name,await hash(data.files[name])]));
      const urls = {}, creating = new Set();
      async function moduleUrl(name) {
        if (urls[name]) return urls[name];
        if (creating.has(name))
          throw Error("Dépendance circulaire dans le moteur : " + name);
        const source = data.files[name];
        if (typeof source !== "string")
          throw Error("Module du moteur absent : " + name);
        creating.add(name);
        let code = source;
        const imports = [
          ...code.matchAll(
            /(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["']([^"']+\.js(?:\?[^"']*)?)["']/g,
          ),
        ];
        for (const match of imports) {
          const specifier = match[1];
          let dependency;
          try {
            dependency = new URL(specifier, "https://kitsu.games/assets/")
              .pathname.split("/")
              .pop();
          } catch {
            continue;
          }
          if (Object.hasOwn(data.files, dependency)) {
            const url = await moduleUrl(dependency);
            code = code.replaceAll(specifier, url);
          }
        }
        creating.delete(name);
        urls[name] = URL.createObjectURL(
          new Blob([code], { type: "text/javascript" }),
        );
        return urls[name];
      }
      const names = Object.keys(data.files);
      const engineName =
        names.find((name) => name.startsWith("clock-kitsu-engine-")) ||
        names.find((name) => name.startsWith("clock-"));
      if (!engineName) throw Error("Module de combat Kitsu introuvable.");
      const m = await import(await moduleUrl(engineName));
      G = Object.values(m).find((x) => x?.BC && x?.setupBattle);
      if (!G) throw Error("Moteur incompatible");
      postMessage({ ready: true });
    }
    if (data.save) {
      s = data.save;
      postMessage({ info: inspect(G, s), restore: data.restore, profile:await fingerprint(s,engine,{},hash) });
    }
    if(data.nativeResult&&s){
      const fingerprintSave=await hash([s.owned,s.lv,s.stars,s.lk,s.rb?.n,s.eveil,s.gear,s.lrx,s.cardAwakenings,s.puissance]);
      if(data.nativeResult.fingerprint===fingerprintSave)postMessage({nativeResult:{...data.nativeResult,signature:await fingerprint(s,engine,data.nativeResult.opt,hash)}});
    }
    if (data.pause) running = false;
    if (data.start) {
      signature=await fingerprint(s,engine,data.start,hash);
      const previous=lookup(data.previous,signature);

      const peers=(data.peers||[]).filter(p=>compatible(p.signature,signature)&&p.signature.settings!==signature.settings);
      job = search(G, s, data.start,previous,peers);
    }
    if ((data.start || data.resume) && job && !running) {
      running = true;
      tick();
    }
  } catch (e) {
    postMessage({ error: e.message });
  }
};
