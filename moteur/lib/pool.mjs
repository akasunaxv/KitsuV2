// Pool de fils : un par coeur logique moins un (11 sur un Ryzen 5 5600X).
// Priorite : les calculs passent en priorite « inactive » (la plus basse de Windows) : le navigateur, les videos et le jeu passent
// toujours devant, et le calcul garde 100 % du processeur quand rien d'autre ne tourne. Le serveur (conseil en combat) reste en
// « inferieure a la normale » pour passer devant un calcul. On ne remonte jamais une priorite deja plus basse (fixee par le serveur).
import { Worker } from 'node:worker_threads';
import os from 'node:os';
export const baisserPriorite = (p = os.constants.priority.PRIORITY_LOW) => { try { if (os.getPriority(0) < p) os.setPriority(0, p); } catch {} };
export async function makePool(n = Math.max(1, (os.availableParallelism?.() || os.cpus().length) - 1), version, prio = os.constants.priority.PRIORITY_LOW) {
  baisserPriorite(prio);
  if (!Number.isSafeInteger(n) || n < 1) throw new RangeError('Nombre de fils invalide');
  const ws = [];
  try {
    await Promise.all(Array.from({ length: n }, () => new Promise((res, rej) => {
      const w = new Worker(new URL('./worker.mjs', import.meta.url), { workerData: { version } });
      ws.push(w);
      w.once('message', m => m.ready ? res(w) : rej(new Error('Worker non initialise')));
      w.on('error', rej);
      w.once('exit', code => rej(new Error('Worker termine pendant initialisation: ' + code)));
    })));
  } catch (e) { await Promise.allSettled(ws.map(w => w.terminate())); throw e; }
  let seq = 0, failure = null; const wait = new Map(), idle = [...ws], queue = [];
  const fail = e => {
    if (failure) return;
    failure = e;
    for (const t of wait.values()) t.rej(e);
    for (const t of queue.splice(0)) t.rej(e);
    wait.clear(); idle.length = 0;
    for (const w of ws) w.terminate().catch(() => {});
  };
  const pump = () => {
    while (!failure && idle.length && queue.length) {
      const w = idle.pop(), t = queue.shift(); wait.set(t.id, t);
      try { w.postMessage({ id: t.id, W: t.W, jobs: t.jobs, opt: t.opt }); }
      catch (e) { fail(e); }
    }
  };
  for (const w of ws) {
    w.on('error', fail);
    w.on('exit', code => fail(new Error('Worker termine: ' + code)));
    w.on('message', m => {
      const r = wait.get(m.id); if (!r || failure) return;
      wait.delete(m.id); idle.push(w);
      m.err ? r.rej(new Error(m.err)) : r.res(m.out); pump();
    });
  }
  const run = (jobs, W, opt) => new Promise((res, rej) => {
    if (failure) return rej(failure);
    queue.push({ id: ++seq, jobs, W, opt, res, rej }); pump();
  });
  const runAll = async (jobs, W, opt, size = 8) => {
    if (!Number.isSafeInteger(size) || size < 1) throw new RangeError('Taille de paquet invalide');
    const parts = []; for (let i = 0; i < jobs.length; i += size) parts.push(run(jobs.slice(i, i + size), W, opt));
    return (await Promise.all(parts)).flat();
  };
  return { n, runAll, close: () => { fail(new Error('Pool ferme')); return Promise.all(ws.map(w => w.terminate())); } };
}
