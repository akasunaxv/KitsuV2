// Embed the same evaluator into the browser and its web worker.
module.exports=function coachBrowser(script,search,helpers){
 script=script.replaceAll('\r\n','\n');
 search=search.replaceAll('\r\n','\n');
 helpers=helpers.replaceAll('\r\n','\n');
 const auto=search.slice(search.indexOf('export function auto('),search.indexOf('export function duel(')).replace('export function auto(','function autoV2(');
 const valid=search.slice(search.indexOf('export function valid('),search.indexOf('export function auto(')).replace('export function valid(','function validV2(');
 const core=helpers.slice(helpers.indexOf('export function starsOf('),helpers.indexOf('export async function quickArena(')).replaceAll('export function ','function ');
 if(!auto.includes('perfect:')||!valid.includes('gearTeamClash')||!core.includes('function coachRoll'))throw Error('Moteur partagé introuvable');
 const replace=(a,b)=>{if(!script.includes(a))throw Error('Coach : adaptation impossible '+a.slice(0,90));script=script.replace(a,()=>b)};
 replace('const playOut = (st, pol) =>',auto+'\n'+valid+'\n'+core+`
        const nativeSpec=(ids,S)=>{try{return coachTeam(G,S,teamOf(ids,S),validV2)}catch{return null}};
        const nativeLive=(st,key,arena)=>{
          const u=st.units.find(x=>x.key===key);if(!u)return [];
          const cl=cands(st,u,arena),input=JSON.stringify(clone(st)),jobs=cl.map((c,i)=>({i,kind:c.kind,tgt:c.target?.key}));
          const rows=coachRoll({BC:B},autoV2,{st:input,key,pvp:arena,n:12,seed:83021,cands:jobs});
          if(arena){
            // Refine all near-tied leaders with a fresh seed block; retain explicit counts.
            const valid=rows.filter(r=>r.n>0).sort((a,b)=>b.win/b.n-a.win/a.n);
            if(valid.length){const top=valid.filter(r=>valid[0].win/valid[0].n-r.win/r.n<=.25).slice(0,3);
              const extra=coachRoll({BC:B},autoV2,{st:input,key,pvp:true,n:24,seed:190081,cands:top.map(r=>jobs[r.i])});
              for(const e of extra){const row=rows[e.i];for(const k of ['n','win','s2','s3','hp'])row[k]+=e[k];}
            }
          }
          return rows.filter(r=>r.n>0).map(r=>({c:cl[r.i],n:r.n,v:r.win,w:r.win,s3n:r.s3,mean:arena?r.win/r.n:st.__tower?(r.win+.5*r.hp)/r.n:(r.s2+.5*r.s3+.2*r.win)/r.n,win:r.win/r.n})).sort((a,b)=>b.mean-a.mean);
        };
        const nativeTrial=(j,sd)=>{
          const f=G.EVENT_FIGHTS?.[j.fid]||G.findFight(j.fid);
          const st=G.setupBattle(f,j.team,sd).st,r=autoV2({BC:B},st),stars=starsOf(B,st,r);
          return {st,win:r.win,three:stars===3,s:Number(stars>=2)};
        };
        const playOut = (st, pol) =>`);
 replace('const playOut = ${playOut.toString()};','const autoV2 = ${autoV2.toString()};\n      const starsOf = ${starsOf.toString()};\n      const coachRoll = ${coachRoll.toString()};\n      const nativeLive = ${nativeLive.toString()};\n      const nativeTrial = ${nativeTrial.toString()};\n      const playOut = ${playOut.toString()};'.replaceAll('\\$','$'));
 replace('d.live.arena ? evalArena(d.live.st, d.live.key, d.W) : evalLive(d.live.st, d.live.key, smartPol(d.W))','nativeLive(d.live.st,d.live.key,d.live.arena)');
 replace('const makePolicy = () => arena ? arenaPolicy(W) : smartPol(W);\n          const sync = () => { const t = performance.now(), r = arena ? evalArena(st, key, W) : evalLive(st, key, makePolicy());','const sync = () => { const t = performance.now(), r = nativeLive(st,key,arena);');
 for(const line of ['const f = G.findFight(j.fid); const st = playOut(G.setupBattle(f, j.team, sd).st, pol);','const st = playOut(G.setupBattle(G.findFight(j.fid), j.team, sd).st, pol);']){
  replace(line+'\n              const win = B.outcome(st) === \'win\';\n              const three = win && st.cycle <= 8 && B.allies(st).every(u => u.alive);', 'const trial=(j.native||j.strict)?nativeTrial(j,sd):null;\n              const st=trial?.st||playOut(G.setupBattle(G.findFight(j.fid),j.team,sd).st,pol);\n              const win=trial?trial.win:B.outcome(st)===\'win\';\n              const three=trial?trial.three:win&&st.cycle<=8&&B.allies(st).every(u=>u.alive);');
  replace('if (!j.strict) sc += score(st);','if (!j.strict) sc += trial?trial.s:score(st);');
 }
 replace('if (!res) { const out = await simBatch(list.map(t => ({ fid, team: teamOf(t, S), seeds })), this.W); res = list.map((t, i) => ({ t, w: out[i].w / out[i].n, s: out[i].s / out[i].n, s3: out[i].s3 / out[i].n })); }','if (!res) { const legal=list.map(t=>({t,team:nativeSpec(t,S)})).filter(x=>x.team); const out=await simBatch(legal.map(x=>({fid,team:x.team,seeds,native:true})),this.W); res=legal.map(({t},i)=>({t,w:out[i].w/out[i].n,s:out[i].s/out[i].n,s3:out[i].s3/out[i].n})); }');
 replace("res = list.map((t, i) => ({ t, w: r.res[i].win / r.res[i].n, s: r.res[i].s2 / r.res[i].n, s3: r.res[i].s3 / r.res[i].n, pc: 1 }));","res = list.flatMap((t,i)=>r.res[i].invalid||!r.res[i].n?[]:[{t,w:r.res[i].win/r.res[i].n,s:r.res[i].s2/r.res[i].n,s3:r.res[i].s3/r.res[i].n,pc:1}]);");
 replace("const results = await simBatch(specs.map(team => ({ fid, team, seeds, strict: true })), this.W);\n              return results.map(x => x.n === seeds.length && x.s3 === seeds.length);","const jobs=rows.map(ids=>nativeSpec(ids,S)); const results=await simBatch(jobs.filter(Boolean).map(team=>({fid,team,seeds,strict:true,native:true})),this.W); let index=0; return jobs.map(team=>{if(!team)return false;const x=results[index++];return x.n===seeds.length&&x.s3===seeds.length});");
 replace("source: 'coach-maison'","source: 'kitsuv2-auto'");
 replace('Math.round(calibrate(r.win) * 100)','Math.round(r.win * 100)');
 replace('if (last !== sig) return;\n                  if (arena)',"if (last !== sig) return;\n                  if(!res.length){box.textContent='Aucune action légale simulée';return;}\n                  if (arena)");
 return script;
};
