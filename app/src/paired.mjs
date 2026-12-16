export function paired(a,b){
 if(!a.length||a.length!==b.length)throw Error('Essais incomparables');
 let sum=0,squares=0,better=0,worse=0;
 for(let i=0;i<a.length;i++){
  const d=b[i]-a[i];sum+=d;squares+=d*d;better+=+(d>0);worse+=+(d<0);
 }
 const n=a.length,delta=sum/n;
 const margin=n>1?1.96*Math.sqrt(Math.max(0,squares-sum*delta)/(n*(n-1))):Infinity;
 return {delta,n,better,worse,margin,positive:delta>margin&&better>=5};
}
