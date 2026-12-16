// Exclude unrelated timestamps and UI state. Never export the save.
export async function fingerprint(s,engine,settings,hash){
 return {engine,advisor:settings?.advice?'6.9.6':'6.9.5',
  collection:await hash([s.owned,s.lv,s.stars,s.lk,s.rb,s.eveil,s.lrx,s.cardAwakenings,s.puissance]),
  modules:await hash(s.gear||{}),settings:await hash(settings?.advice?{...settings,rates:undefined}:{...settings,practice:undefined})};
}
export function lookup(history,signature){
 return history?.find(r=>r&&JSON.stringify(r.signature)===JSON.stringify(signature));
}
export function sameCollection(a,b){
 return !!a&&!!b&&a.collection===b.collection&&JSON.stringify(a.engine)===JSON.stringify(b.engine);
}
export function compatible(a,b){
 return sameCollection(a,b)&&a.modules===b.modules;
}
