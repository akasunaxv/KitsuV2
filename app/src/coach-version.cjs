const semver=require('semver');
function coachStatus(version,seen,now=Date.now(),relay=null){
 const valid=x=>typeof x?.v==='string'&&semver.valid(x.v);
 const fresh=x=>valid(x)&&Number.isFinite(x.t)&&x.t<=now+5000&&now-x.t<150000;
 const newest=rows=>rows.sort((a,b)=>semver.rcompare(a.v,b.v))[0]?.v??null;
 const lastScript=newest([seen,relay].filter(valid));
 const script=newest([seen,relay].filter(fresh));
 const active=fresh(seen)&&seen.v===script;
 const status=!script?'absent':!semver.valid(version)?'invalid':semver.eq(script,version)?active?'compatible':'relay-only':semver.lt(script,version)?'update-script':'update-app';
 return {script,lastScript,status};
}
function coachUrl(version){
 if(!semver.valid(version)||!/^\d+\.\d+\.\d+$/.test(version))throw Error('Version invalide');
 return 'https://github.com/akasunaxv/KitsuV2/releases/download/v'+version+'/coach-classique.user.js';
}
module.exports={coachStatus,coachUrl};
