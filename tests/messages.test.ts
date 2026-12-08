import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {PLAYER_ACTIONS} from '../shared/engine';

// Colyseus disconnects a client that sends a message the server has not registered, so every message the website
// can send must be one the live server listens for. (Talking to staff and resigning at chess once kicked people out.)
const SERVER_HANDLERS=['input','sync','auth:refresh','voice:state','avatar'];
const PREVIEW_ONLY=['room:settings','test:building']; // sent only in the no-login local preview, never to the server
test('every message the website sends is one the server accepts',()=>{
 const sources=readdirSync('src',{recursive:true}).map(String).filter(f=>/\.tsx?$/.test(f)).map(f=>readFileSync('src/'+f,'utf8')).join('\n');
 const sent=new Set([...sources.matchAll(/(?:\bsend|\baction|actionsRef\.current)\(\s*'([a-z0-9:-]+)'/g)].map(m=>m[1]));
 assert.ok(sent.size>25,`found ${sent.size} message types`);
 const accepted=new Set<string>([...PLAYER_ACTIONS,...SERVER_HANDLERS,...PREVIEW_ONLY]);
 const missing=[...sent].filter(t=>!accepted.has(t));
 assert.deepEqual(missing,[],`the server would disconnect anyone sending: ${missing.join(', ')}`);
 for(const t of ['npc:talk','game:resign'])assert.ok(sent.has(t)&&(PLAYER_ACTIONS as readonly string[]).includes(t),t);
 // The server registers the shared list (not a copy of it).
 assert.match(readFileSync('server/OfficeRoom.ts','utf8'),/for \(const type of PLAYER_ACTIONS\) this\.onMessage\(type,/);
});
