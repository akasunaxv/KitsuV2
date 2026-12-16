import {fingerprint,lookup,compatible} from "../src/signature.mjs";
import { inspect, search, sanctuary } from "../src/search.mjs";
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
      const urls = {};
      for (const [name, source] of Object.entries(data.files).sort(([a], [b]) =>
        b.localeCompare(a),
      )) {
        let code = source;
        for (const [f, url] of Object.entries(urls))
          code = code.replaceAll("./" + f, url);
        urls[name] = URL.createObjectURL(
          new Blob([code], { type: "text/javascript" }),
        );
      }
      const m = await import(
        urls[Object.keys(urls).find((f) => f.startsWith("clock-"))]
      );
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
      if(previous&&data.start.advice){postMessage({result:{...previous,opt:data.start,reusedSearch:true}});return}
      const peers=(data.peers||[]).filter(p=>compatible(p.signature,signature)&&p.signature.settings!==signature.settings);
      job = (data.start.advice?sanctuary:search)(G, s, data.start,previous,peers);
    }
    if ((data.start || data.resume) && job && !running) {
      running = true;
      tick();
    }
  } catch (e) {
    postMessage({ error: e.message });
  }
};
