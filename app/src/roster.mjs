export function observed(G,id,stats={},items=[]){
 const {lv=99,stars=0,awakened=false,aw=0}=stats;
 if(!Number.isInteger(lv)||lv<1||lv>(awakened?100:99)||!Number.isInteger(stars)||stars<0||stars>7||
 typeof awakened!=='boolean'||!Number.isInteger(aw)||aw<0||aw>G.AWAKEN_MAX)throw Error('Niveau, étoiles ou éveil invalide.');
 const slots=G.gearSlots(awakened);
 if(items[1]&&!items[0])throw Error('Complète le premier emplacement de module.');
 const g=items.filter(Boolean).map(item=>{
  const [key,r,n]=item.split('/'),m=G.GEAR.find(x=>x.on&&x.id===key);
  if(!m||![1,2,3].includes(+r)||!Number.isInteger(+n)||+n<0||+n>G.gearLvMax(+r))throw Error('Module ou amélioration invalide.');
  return {id:key,name:m.name,r:+r,lv:+n,grade:G.GEAR_RAR_NAME[r]};
 });
 if(g.length>slots)throw Error('Deuxième emplacement indisponible sur cette carte.');
 return {id,lv,stars,awakened,aw,slots,base:G.baseCardId(id),g};
}
