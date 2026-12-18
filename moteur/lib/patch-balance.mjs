export const BALANCE_SCHEMA = 2;
const UNKNOWN = Symbol('unsupported');
const BAD_KEY = /(?:__proto__|prototype|constructor|nonce|credential|cookie|secret|token|password|session|authorization|url|image|sprite|texture|asset|video|audio)/i;
const BAD_VALUE = /https?:|javascript:|data:|=>|\bfunction\s*\(|\bBearer\s|[<>\u0000-\u001f]/i;
const FACETS = [
  ['atk','ATK'], ['def','DEF'], ['hp','PV de base'], ['hp0','PV de base (hp0)'], ['hpK','Coefficient de PV'],
  ['spd0','VIT'], ['crit0','Critique'], ['res0','Résistance'], ['pw','Puissance'], ['type','Type'],
  ['appearanceRarity','Rareté visuelle'], ['awakenX','Éveil X'],
];
const validID = id => (typeof id === 'number' && Number.isSafeInteger(id) && id > 0) || (typeof id === 'string' && /^[1-9]\d{0,14}$/.test(id));
const get = (o,k) => Object.getOwnPropertyDescriptor(o || {}, k)?.value;
const primitive = v => typeof v === 'string' ? (v.length <= 512 && !BAD_VALUE.test(v) ? v.trim() : UNKNOWN)
  : (typeof v === 'number' && Number.isFinite(v)) || typeof v === 'boolean' || v === null ? v : UNKNOWN;
// Traverse plain, own data only: never call methods or getters, retain code, or stringify a host object.
function snapshot(root) {
  const values = {}, opaque = [], seen = new WeakSet();
  let budget = 400;
  const visit = (v, path, depth) => {
    if (--budget < 0 || depth > 7) { opaque.push(path); return; }
    const scalar = primitive(v);
    if (scalar !== UNKNOWN) { if (path) values[path] = scalar; return; }
    if (!v || typeof v !== 'object' || seen.has(v)) { opaque.push(path); return; }
    const array = Array.isArray(v);
    if (array ? v.length > 64 : ![Object.prototype, null].includes(Object.getPrototypeOf(v))) { opaque.push(path); return; }
    seen.add(v);
    const keys = Object.keys(v).filter(k => /^[a-z\d_-]{1,32}$/i.test(k) && !BAD_KEY.test(k)).sort();
    for (const k of keys) {
      const field = Object.getOwnPropertyDescriptor(v,k);
      const child = path ? path + '.' + k : k;
      if (field && 'value' in field) visit(field.value, child, depth + 1);
      else opaque.push(child);
    }
    seen.delete(v);
  };
  if (root != null) visit(root, '', 0);
  return { values, opaque };
}
const section = (v, supported, complete = false) => supported ? { ...snapshot(v), complete } : null;
export function balanceSource(G, B) {
  const kits = get(B,'KITS'), passives = get(G,'PASSIVES'), links = get(G,'LINKS');
  const groups = new Map(), duplicate = new Set();
  for (const l of Array.isArray(links) ? links : []) {
    const ids = get(l,'ids');
    const name = primitive(get(l,'name')), series = primitive(get(l,'series'));
    const id = primitive(get(l,'id'));
    if (!Array.isArray(ids) || !ids.length || typeof name !== 'string' || !name) continue;
    const label = typeof series === 'string' || typeof series === 'number' ? series + ' · ' + name : name;
    const key = typeof id === 'string' || typeof id === 'number' ? 'id:' + id : 'name:' + label.normalize('NFC');
    if (groups.has(key)) duplicate.add(key);
    groups.set(key,{ label, ids:[...new Set(ids.filter(validID).map(String))].sort(), stat: primitive(get(l,'stat')), pct: primitive(get(l,'pct')) });
  }
  for (const key of duplicate) groups.delete(key);
  const linksByCard = new Map();
  for (const [key,l] of groups) for (const id of l.ids) {
    if (!linksByCard.has(id)) linksByCard.set(id,{});
    linksByCard.get(id)[key] = l;
  }
  const linkSupported = Array.isArray(links);
  const card = c => {
    const id = String(get(c,'id'));
    const stats = Object.fromEntries(FACETS.map(([k,label]) => [label,primitive(get(c,k))]).filter(([,v])=>v !== UNKNOWN));
    const nativeKit = get(kits,id), passiveID = get(c,'passive') ?? get(c,'passiveId') ?? get(c,'pass');
    const pass = typeof passiveID === 'string' || typeof passiveID === 'number' ? get(passives,passiveID) : passiveID;
    const variant = get(c,'lrxBase') ?? get(c,'baseId');
    const nativeLinks = { ...(linksByCard.get(id) || {}), ...(validID(variant) ? linksByCard.get(String(variant)) || {} : {}) };
    return {
      stats: { values: stats, opaque: [], complete: false },
      kit: section(nativeKit, nativeKit && typeof nativeKit === 'object', true),
      passif: section(pass, pass && typeof pass === 'object', true),
      links: linkSupported ? nativeLinks : null,
    };
  };
  return { card, coverage: { kits: !!kits, passives: !!passives, collectives: linkSupported, ambiguousCollectives: [...duplicate].sort() } };
}
const UNKNOWN_AT = (section,path) => section.opaque.some(p => !p || p === path || path.startsWith(p + '.') || p.startsWith(path + '.'));
const own = (o,k) => Object.hasOwn(o,k);
const safe = v => typeof v === 'string' || typeof v === 'boolean' || typeof v === 'number';
export function balanceChanges(before, after, { ignoreLinks = false, excludedLinks = new Set() } = {}) {
  const out = [];
  if (!before || !after) return out;
  for (const [key, label] of [['stats',''],['kit','Capacité'],['passif','Passif']]) {
    const a=before[key], b=after[key]; if (!a || !b) continue;
    for (const path of [...new Set([...Object.keys(a.values),...Object.keys(b.values)])].sort()) {
      if (UNKNOWN_AT(a,path) || UNKNOWN_AT(b,path)) continue;
      const hasA=own(a.values,path), hasB=own(b.values,path);
      if ((!hasA || !hasB) && !(a.complete && b.complete)) continue;
      const old=hasA ? a.values[path] : null, next=hasB ? b.values[path] : null;
      if (old === next && hasA === hasB) continue;
      out.push({ quoi: label ? label + ' · ' + path : path, avant: old, apres: next });
    }
  }
  if (!ignoreLinks && before.links && after.links) {
    for (const key of [...new Set([...Object.keys(before.links),...Object.keys(after.links)])].sort()) {
      if (excludedLinks.has(key)) continue;
      const a=before.links[key], b=after.links[key], label=(b || a).label;
      if (!a || !b) { out.push({ quoi:'Collectif · ' + label, avant: a ? 'Membre' : 'Non membre', apres: b ? 'Membre' : 'Non membre' }); continue; }
      for (const [k, field] of [['stat','statistique'],['pct','bonus']]) {
        if (safe(a[k]) && safe(b[k]) && a[k] !== b[k]) out.push({ quoi:'Collectif · ' + label + ' · ' + field, avant:a[k], apres:b[k] });
      }
    }
  }
  return out;
}
