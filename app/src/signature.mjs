// Exclude unrelated timestamps and UI state. Never export the save.
export async function fingerprint(s,engine,settings,hash){
 return {engine,advisor:'6.8.0',
  collection:await hash([s.owned,s.lv,s.stars,s.lk,s.rb,s.eveil,s.lrx,s.cardAwakenings,s.puissance]),
  modules:await hash(s.gear||{}),settings:await hash(settings)};
}
export function lookup(history,signature){
 return history?.find(r=>r&&JSON.stringify(r.signature)===JSON.stringify(signature));
}
