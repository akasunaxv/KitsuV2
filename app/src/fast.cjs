// Specialize only the verified offline simulator. Never modify the downloaded asset.
const {createHash}=require('node:crypto');
const supported='1af1935225141d6da3415aee4b7ccf12b610d2d1491e0a750291d46c00547bca';
function specialize(src){
 if(createHash('sha256').update(src).digest('hex')!==supported)return src;
 const patches=[
 ['var E=e2=>e2&&e2.id!=null?qa[e2.id]??qa[Tt(e2.id)]:void 0,',
  'var kvDefinitions=new Map(),E=e2=>{if(e2==null||e2.id==null)return;const id=e2.id;let d=kvDefinitions.get(id);if(d===undefined){d=qa[id]??qa[Tt(id)];if(d)kvDefinitions.set(id,d)}return d},'],
 ['function os(e2,t2,n2){let r2=null;',`var kvStyles,kvStatuses;
 function kvHooks(dict){return new Set(Object.values(dict).flatMap(v=>Object.keys(v||{})))}
 function os(e2,t2,n2){let r2=null;
 kvStyles??=kvHooks(as);kvStatuses??=kvHooks({...cn,...lo});`],
 ['for(let i2 of e2.B.units){let a2=Za(i2),o2=a2&&as[a2][t2];','if(kvStyles.has(t2))for(let i2 of e2.B.units){let a2=Za(i2),o2=a2&&as[a2][t2];'],
 ['for(let i2 of e2.B.units)for(let a2 in i2.status){if(!mo(a2)||!((i2.status[a2]||0)>0))continue;let o2=uo(a2)?.[t2];','if(kvStatuses.has(t2))for(let i2 of e2.B.units)for(let a2 in i2.status){if(!mo(a2)||!((i2.status[a2]||0)>0))continue;let o2=uo(a2)?.[t2];']
 ];
 for(const [a,b] of patches){
  if(!src.includes(a)||src.indexOf(a)!==src.lastIndexOf(a))throw Error('Profil de simulation incompatible');
  src=src.replace(a,()=>b);
 }
 return src;
}
module.exports={specialize};
