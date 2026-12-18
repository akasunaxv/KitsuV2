// Display / recommendation identity comes from the game, never from a translated name or image.
export function bannerRoster(G,b,now,{memory=false,quick=false}={}){
  const cards=G.CHAR_BY_ID||{};
  const base=c=>c&&!c.mrx&&!c.lrxBase&&!c.awakenX&&!['MR-X','LR-X','UR-X','SSR-X'].includes(c.appearanceRarity);
  const resolve=v=>cards[v?.id??v];
  const unique=(list,valid)=>{
    if(!Array.isArray(list))throw Error('missing pool');
    return [...new Set(list.map(v=>{
      const c=resolve(v);if(!c||!base(c)||!valid(c))throw Error('unknown card');return c.id;
    }))];
  };
  const tier=(key)=>{
    const explicit=b.poolIds?.[key];
    const list=explicit??G.bannerPool?.(b,key,now)??(key==='M'?G.pityPool?.(b,now):null);
    return unique(list,c=>c.r===key&&c.appearanceRarity!=='MR');
  };
  try{
    const lr=tier('M'),ur=quick?[]:tier('L');let mr=[];
    if(b.mr||memory){
      const ids=b.presentation?.featuredCards;
      if(Array.isArray(ids)){
        const present=ids.map(resolve);
        if(present.some(c=>!c))throw Error('unknown featured card');
        mr=unique(present.filter(c=>c.appearanceRarity==='MR'),c=>c.appearanceRarity==='MR');
      }
      if(!mr.length&&Array.isArray(b.poolIds?.MR))mr=unique(b.poolIds.MR,c=>c.appearanceRarity==='MR');
      // Series-level memoryFeatured fallback is legal ONLY for an actual memory banner.
      if(!mr.length&&memory&&(G.MEMORY_BANNERS||[]).includes(b))mr=unique([G.memoryFeatured?.(b)],c=>c.appearanceRarity==='MR');
      if(!mr.length)throw Error('missing headliner');
    }
    return {lr,ur,mr,available:true};
  }catch{return {lr:[],ur:[],mr:[],available:false};}
}
