import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app=readFileSync(new URL('../ui/app.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../ui/index.html',import.meta.url),'utf8');

test('le Coach local est accessible depuis la synchronisation et la barre latérale',()=>{
  assert.match(app,/id="openCoach"/);
  assert.match(app,/if \(b\.id === "coach" \|\| b\.id === "openCoach"\) return openPanel\("accueil"\);/);
  assert.match(html,/<button id="coach">✦ Coach intégré<\\/button>/);
  assert.match(app,/Ouvrir le Coach dans KitsuV2/);
});

test('l’installation Tampermonkey reste une action distincte du tableau de bord local',()=>{
  assert.match(app,/<button id="script">Installer ou mettre à jour le script du jeu ↗<\\/button>/);
  assert.match(app,/if \(b\.id === "script"\) api\.script\(\);/);
});
