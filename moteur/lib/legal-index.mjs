// Cumulative legal counts for each pair (a,b). No allocation per possible trio.
// The cursor serves the sequential scoring pass, binary search handles random probes.
export function legalIndex(n,legal){
 if(!Number.isSafeInteger(n)||n<0||n>65536)throw RangeError('Nombre de cartes invalide');
 const start=new Uint32Array(n+1);
 let pairs=0;
 for(let a=0;a<n;a++){start[a]=pairs;pairs+=Math.max(0,n-a-2)}
 start[n]=pairs;
 const end=new Float64Array(pairs);
 let size=0,k=0;
 for(let a=0;a<n-2;a++)for(let b=a+1;b<n-1;b++){
  for(let c=b+1;c<n;c++)if(legal(a,b,c))size++;
  end[k++]=size;
 }
 function upper(arr,x){
  let lo=0,hi=arr.length;
  while(lo<hi){const mid=Math.floor((lo+hi)/2);if(arr[mid]<=x)lo=mid+1;else hi=mid}
  return lo;
 }
 let last=-2,a=0,b=0,c=0,pair=-1;
 function at(i,out=[]){
  if(!Number.isSafeInteger(i)||i<0||i>=size)throw RangeError('Rang de trio invalide');
  if(i===last+1&&i<end[pair]){
   do{c++}while(c<n&&!legal(a,b,c));
  }else{
   pair=upper(end,i);a=upper(start,pair)-1;b=a+1+pair-start[a];
   let skip=i-(pair?end[pair-1]:0);
   for(c=b+1;c<n;c++)if(legal(a,b,c)&&skip--===0)break;
  }
  if(c>=n)throw Error('Règles de trio incohérentes');
  last=i;out[0]=a;out[1]=b;out[2]=c;return out;
 }
 return {size,at,bytes:start.byteLength+end.byteLength};
}
