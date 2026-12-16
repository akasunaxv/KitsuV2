import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import coachBrowser from '../src/coach-browser.cjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('Le navigateur et son worker embarquent exactement le moteur auto partagé',()=>{
 const script=coachBrowser(read('../../coach.user.js'),read('../src/search.mjs'),read('../src/coach-engine.mjs'));
 assert.doesNotThrow(()=>new Function(script));
 assert.ok(script.includes('function autoV2('));
 assert.ok(script.includes('nativeLive(d.live.st,d.live.key,d.live.arena)'));
 assert.ok(script.includes('nativeSpec(t,S)'));
 assert.ok(script.includes('source: \'kitsuv2-auto\''));
});

test('Le générateur accepte aussi les sources Windows CRLF',()=>{
 const win=p=>read(p).replaceAll('\r\n','\n').replaceAll('\n','\r\n');
 const script=coachBrowser(win('../../coach.user.js'),win('../src/search.mjs'),win('../src/coach-engine.mjs'));
 assert.doesNotThrow(()=>new Function(script));
 assert.ok(script.includes('nativeLive(d.live.st,d.live.key,d.live.arena)'));
});
