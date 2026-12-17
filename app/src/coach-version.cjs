const semver=require('semver');
function coachStatus(version,seen,now=Date.now()){
 const lastScript=typeof seen?.v==='string'&&semver.valid(seen.v)?seen.v:null;
 const script=lastScript&&Number.isFinite(seen?.t)&&seen.t<=now+5000&&now-seen.t<150000?lastScript:null;
 const status=!script?'absent':!semver.valid(version)?'invalid':semver.eq(script,version)?'compatible':semver.lt(script,version)?'update-script':'update-app';
 return {script,lastScript,status};
}
function coachUrl(version){
 if(!semver.valid(version)||!/^\d+\.\d+\.\d+$/.test(version))throw Error('Version invalide');
 return 'https://github.com/akasunaxv/KitsuV2/releases/download/v'+version+(version==='6.13.1'?'-beta.2':'')+'/coach-classique.user.js';
}
module.exports={coachStatus,coachUrl};
