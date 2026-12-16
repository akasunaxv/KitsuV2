// Validate automatic snapshots before replacing a local save.
const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
export function validateSnapshot(next, old) {
  if (!record(next) || !record(next.owned) || !record(next.lv))
    return {ok:false, reason:"invalid"};
  if (!Object.keys(next.owned).length)
    return {ok:false, reason:"empty"};
  if (!Number.isFinite(next.t) || next.t <= 0)
    return {ok:false, reason:"timestamp"};
  if (Number.isFinite(old?.t) && next.t < old.t)
    return {ok:false, reason:"stale"};
  return {ok:true};
}
