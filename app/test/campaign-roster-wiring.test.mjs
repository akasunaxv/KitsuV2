import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const dashboard=readFileSync(new URL('../src/dashboard.html',import.meta.url),'utf8');
const prepare=readFileSync(new URL('../src/prepare.cjs',import.meta.url),'utf8');

test('Le périmètre global de Campagne est transmis au moteur et rechargé au démarrage',()=>{
 const loadoutAt=dashboard.indexOf('window.v2Loadout=action=>');
 const bootstrapAt=dashboard.indexOf("if(campaignRoster.value==='global')campCharger();");
 assert.ok(loadoutAt>=0,'le chargeur de paramètres KitsuV2 doit exister');
 assert.ok(bootstrapAt>loadoutAt,'le rapport global mémorisé doit être rechargé après installation du chargeur');
 const loadout=dashboard.slice(loadoutAt,bootstrapAt);
 assert.match(loadout,/if\(action==='cauchemar3'\)/);
 assert.match(loadout,/kind:roster==='global'\?'farm':gear\.value/);
 assert.match(loadout,/roster,trials:\+trials\.value,mode:profileMode\.value/);
 assert.match(dashboard,/campaignRoster\.onchange=\(\)=>\{[\s\S]*?campCharger\(\)/);
 assert.match(prepare,/window\.v2Loadout\?\.\('cauchemar3'\)\?\.roster==='global'\?'cauchemar3-global':'cauchemar3'/);
});

test('Le périmètre global ne dépend pas de la progression personnelle',()=>{
 assert.match(dashboard,/toutes les cartes au niveau 99 \(LR-X niveau 100\), zéro étoile et éveil de compte 0/);
 assert.match(dashboard,/if\(request\.roster==='global'\)\{request\.gear='farm';delete request\.cards;\}/);
 assert.match(prepare,/const priorTeams=\[\.\.\.\(ROSTER_MODE==='owned'\?\[SAVE\.team,SAVE\.pve\?\.team\]:\[\]\)/,'le catalogue global ne doit pas être biaisé par le trio personnel');
});
