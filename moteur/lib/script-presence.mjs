const VERSION = /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/;
const DEFAULT_TTL = 150_000;

function compareVersions(a, b) {
  const aa = a.match(VERSION).slice(1).map(Number);
  const bb = b.match(VERSION).slice(1).map(Number);
  for (let i = 0; i < 3; i++) {
    if (aa[i] !== bb[i]) return aa[i] - bb[i];
  }
  return 0;
}

export function createScriptPresence(ttl = DEFAULT_TTL) {
  const seen = new Map();

  function prune(now) {
    for (const [version, timestamp] of seen) {
      if (!Number.isFinite(timestamp) || now - timestamp >= ttl || timestamp > now + 5_000) {
        seen.delete(version);
      }
    }
  }

  return {
    record(version, now = Date.now()) {
      if (typeof version !== 'string' || !VERSION.test(version) || !Number.isFinite(now)) return false;
      prune(now);
      seen.set(version, Math.max(now, seen.get(version) ?? now));
      return true;
    },

    current(now = Date.now()) {
      prune(now);
      const active = [...seen.entries()].sort(([va, ta], [vb, tb]) =>
        compareVersions(vb, va) || tb - ta
      );
      if (!active.length) return null;
      const [v, t] = active[0];
      return { v, t };
    },
  };
}
