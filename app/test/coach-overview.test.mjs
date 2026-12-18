import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {coachOverview,coachLocalBackup} from '../../moteur/lib/coach-overview.mjs';
const world={
 name:'Kingdom',safe:8,total:10,
 cards:[{id:1,name:'Ri Boku',rarity:'LR-X',lv:100,gear:[{name:'Lame Nichirin',grade:'Épique',lv:3,uid:'private'}]},{id:2,name:'Kanki'},{id:3,name:'Kanki (Général brigand)'}],
 details:[{k:2,points:3,title:'Boss'},{k:2,points:1,title:'Spécialiste',alternative:{rescue:true}},{k:2,points:62,title:'Au seuil'}]
};
const report={version:'engine1',date:1700000000000,rosterMode:'global',modulesV2:{n:64,worlds:[world]}};
test('Coach: shows real names and exact global trio with gear, no owned inventory or IDs without names',()=>{
 const p=coachOverview({plan:{garder:{ids:[1,9]},suite:[[99]],cible:{id:5}},catalogue:{5:{n:'Muzan'},99:{n:'Gojo'},777:{n:'Never exported'}},report,engineVersion:'engine1'});
 assert.deepEqual({...p.names},{1:'Ri Boku',5:'Muzan',99:'Gojo'});
 assert.equal(p.campaign.worlds[0].cards[0].level,100);
 assert.deepEqual(p.campaign.worlds[0].cards[0].modules,[{name:'Lame Nichirin',grade:'Épique',level:3}]);
 assert.deepEqual(p.campaign.extreme,[{world:'Kingdom',title:'Boss',stars:3}]);
});
test('Coach: declines old patch, misleading roster and invalid coverage',()=>{
 for(const r of [{...report,version:'old'},{...report,rosterMode:'owned'},{...report,modulesV2:{...report.modulesV2,manifest:{rosterMode:'owned'}}},{...report,modulesV2:{n:64,worlds:[{...world,safe:11}]}}]){
   assert.equal(coachOverview({report:r,engineVersion:'engine1'}).campaign,null);
 }
});
test('Backup: keeps the existing local team and strips unrelated root fields; route requires local token',()=>{
 const p=coachLocalBackup({owned:{1:1},lv:{1:99},team:[1,2,3],token:'no',session:'no'});
 assert.deepEqual(p,{owned:{1:1},lv:{1:99},team:[1,2,3]});
 assert.equal(coachLocalBackup({owned:{},lv:{}}),null);
 const server=readFileSync(new URL('../../moteur/serveur.mjs',import.meta.url),'utf8');
 const route=server.slice(server.indexOf("u.pathname==='/api/sauvegarde/export'"),server.indexOf("if (u.pathname.startsWith('/api/'))"));
 assert.match(route,/if\(!own\(req\)\)return send\(res,403/);
 assert.doesNotMatch(route,/CORS|writeFile/);
});
