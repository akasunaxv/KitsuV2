// Independent view: this report must never be treated as a full save.
export function previewCollection(source,catalog,rarity,previous=[]){
  if(source?.format!=='inventaire_partiel_non_restauration'||!Array.isArray(source.cartes)||source.cartes.length>2500)throw new Error('Choisis le JSON d’inventaire partiel.');
  const result=new Map(previous.map(c=>[c.id,c]));
  const found=new Set();
  for(const row of source.cartes){
    const id=String(row?.id);
    if(!/^\d{1,12}$/.test(id)||found.has(id))continue;
    const c=catalog[id];
    if(!c||c.prototype||!['MR','LR-X','LR'].includes(row.rarete)||rarity(c)!==row.rarete)continue;
    const old=result.get(id);
    const int=(v,lo,hi)=>/^(0|[1-9]\d{0,2})$/.test(String(v))&&+v>=lo&&+v<=hi?+v:null;
    result.set(id,{id,nom:String(c.n||c.name||c.nom||id).slice(0,200),rarete:row.rarete,niveau:int(row.niveau,1,100)??old?.niveau??null,etoiles:int(row.etoiles,0,7)??old?.etoiles??null});
    found.add(id);
  }
  return {importees:found.size,ignorees:source.cartes.length-found.size,cartes:[...result.values()]};
}
