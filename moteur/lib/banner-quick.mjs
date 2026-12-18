export const quickBannerBudget=Object.freeze({base:96,perCard:24,fights:24,finalists:1,gear:12});
export function browseBannerPools({lr=[],ur=[],mr=[]},quick){
 return quick?[[lr,'LR'],[mr,'MR']]:[[lr,'LR'],[ur,'UR'],[mr,'MR']];
}
export function keepBannerReports(full,quick,{version,profile,collection,palier}){
 const inv=quick?.invocation;
 if(inv?.searchRevision!==4||inv.scope!=='active-banners'||inv.version!==version||inv.profile!==profile||inv.collection!==collection||inv.palier!==palier)return full;
 const fullInv=full?.invocation;
 if(fullInv?.searchRevision===4&&fullInv.version===version&&fullInv.profile===profile&&fullInv.collection===collection&&fullInv.palier===palier&&Date.parse(fullInv.date)>=Date.parse(inv.date))return full;
 return {...full,invocation:inv};
}
export function quickPanel(rows,n){
 return rows.length<=n?rows:Array.from({length:n},(_,i)=>rows[Math.floor((i+.5)*rows.length/n)]);
}
