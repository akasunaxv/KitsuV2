import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import bundle from '../src/coach-dock-bundle.cjs';
import status from '../src/coach-version.cjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');

test('Published installer keeps the same userscript identity, adds the dock, and removes the three-link notice',()=>{
 const source=read('../../coach.user.js');
 const dock=read('../../coach-dock.browser.js');
 const version=JSON.parse(read('../package.json')).version;
 const output=bundle.bundleCoachDock(source,dock,version);
 assert.doesNotThrow(()=>new Script(output));
 assert.equal(output.match(/@name[^\n]+/)[0],source.match(/@name[^\n]+/)[0]);
 assert.equal(output.match(/@namespace[^\n]+/)[0],source.match(/@namespace[^\n]+/)[0]);
 assert.match(output,/^\/\/ @updateURL.*releases\/latest\/download\/coach-classique.user.js$/m);
 assert.match(status.coachUrl(version),/\/coach-classique.user.js$/);
 assert.match(output,/mountBrowserDock\(\{version:"[0-9.]+",port:47124/);
 assert.match(output,/@grant +GM_getValue\b/);
 assert.match(output,/@grant +GM_setValue\b/);
 assert.doesNotMatch(output,/kitsuCoachRelayStatus/);
 assert.match(output,/attributeFilter:\['data-kitsu-coach-ready'\]/);
});
