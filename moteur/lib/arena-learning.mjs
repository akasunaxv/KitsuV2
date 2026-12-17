// Learning from observed matches: only actual played-action predictions are eligible.
// This calibrates probability displays, not the tactical policy or the game.
const clamp=p=>Math.max(0,Math.min(1,p));
const eligible=x=>x?.mode==='arena'&&x.predictionVerified===true&&x.outcomeSource==='server-winner-team'&&x.replayMatches===true&&Number.isFinite(x.prediction)&&x.prediction>=0&&x.prediction<=1&&[0,1].includes(x.win)&&Number.isSafeInteger(x.t);
const opponentKey=x=>Array.isArray(x.enemy)&&x.enemy.length===3&&x.enemy.every(Number.isSafeInteger)?x.enemy.slice().sort((a,b)=>a-b).join(','):null;
const brier=(rows,shift)=>rows.length?rows.reduce((s,x)=>s+(clamp(x.prediction+shift)-x.win)**2,0)/rows.length:null;
export function learnArenaCalibration(rows,version,previous=null){
 const current=(rows||[]).filter(x=>x.version===version&&eligible(x)).sort((a,b)=>a.t-b.t);
 const base=previous?.version===version?previous:{version,active:null,generations:[],evaluatedThrough:0};
 // Never re-use a validation match to promote another generation. A fresh holdout is required.
 const fresh=current.filter(x=>x.t>base.evaluatedThrough);
 const test=base.evaluatedThrough?fresh:current.slice(-Math.max(20,Math.floor(current.length*.3)));
 const train=current.filter(x=>test.length&&x.t<test[0].t);
 if(train.length<30||test.length<20)return base;
 const oldShift=base.active?.shift||0,shift=Math.max(-.15,Math.min(.15,train.reduce((s,x)=>s+x.win-x.prediction,0)/train.length));
 const known=new Set(train.map(opponentKey).filter(Boolean));
 const unseen=test.filter(x=>opponentKey(x)&&!known.has(opponentKey(x)));
 const baseline=brier(test,oldShift),candidate=brier(test,shift),unseenBaseline=brier(unseen,oldShift),unseenCandidate=brier(unseen,shift);
 const unseenCompositions=new Set(unseen.map(opponentKey)).size;
 // A repeated opponent is not evidence of generalisation to several compositions.
 const accepted=unseen.length>=10&&unseenCompositions>=3&&candidate+0.005<baseline&&unseenCandidate<unseenBaseline;
 const generation=(base.generations.at(-1)?.generation||0)+1;
 const snapshot={generation,shift,train:train.length,test:test.length,unseen:unseen.length,unseenCompositions,baseline,candidate,unseenBaseline,unseenCandidate,accepted,through:test.at(-1).t};
 return {...base,active:accepted?snapshot:base.active,generations:[...base.generations,snapshot].slice(-30),evaluatedThrough:snapshot.through};
}
export function arenaHistory(rows,version,model){
 const current=(rows||[]).filter(x=>x.version===version&&x.mode==='arena'&&[0,1].includes(x.win)).sort((a,b)=>b.t-a.t);
 const paired=current.filter(eligible);
 const confirmed=current.filter(x=>x.outcomeSource==='server-winner-team'),compared=confirmed.filter(x=>typeof x.replayMatches==='boolean');
 const groups=new Map();
 for(const row of confirmed){const key=opponentKey(row);if(!key)continue;const x=groups.get(key)||{enemy:row.enemy.slice().sort((a,b)=>a-b),n:0,wins:0,verified:0,predictions:0,verifiedWins:0};x.n++;x.wins+=row.win;if(eligible(row)){x.verified++;x.predictions+=row.prediction;x.verifiedWins+=row.win;}groups.set(key,x);}
 const opponents=[...groups.values()].map(({predictions,...x})=>({...x,winRate:x.wins/x.n,predicted:x.verified?predictions/x.verified:null,verifiedRate:x.verified?x.verifiedWins/x.verified:null})).sort((a,b)=>b.n-a.n||a.winRate-b.winRate).slice(0,30);
 return {version,n:current.length,wins:current.reduce((s,x)=>s+x.win,0),confirmed:confirmed.length,confirmedWins:confirmed.reduce((s,x)=>s+x.win,0),replayCompared:compared.length,replayMismatches:compared.filter(x=>!x.replayMatches).length,verifiedPredictions:paired.length,
   brier:brier(paired,0),opponents,calibration:model?.active||null,generations:model?.generations||[],
   matches:current.slice(0,100).map(x=>({t:x.t,team:x.team,enemy:x.enemy||null,win:x.win,prediction:x.predictionVerified?x.prediction:null,final:x.final,evidenceCount:x.evidence?.length||0,outcomeSource:x.outcomeSource||'replay-only',replayMatches:x.replayMatches??null})),
   reason:'Historique observé ou reconstitué par relecture, explicitement distingué. Seuls les résultats serveur explicites concordants avec la relecture et les actions confirmées servent à la calibration. La calibration ne prouve pas une amélioration causale des actions.'};
}
