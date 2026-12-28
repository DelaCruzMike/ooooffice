import test from 'node:test';
import assert from 'node:assert/strict';
import {FLOORS} from '../shared/building';
import {receptionAnswer,receptionWelcome} from '../shared/reception';

const preview={currentFloor:'G',localPreview:true} as const;
test('reception describes the actual directory without advertising unfinished offices as ready',()=>{
 const answer=receptionAnswer('Which floors are open?',preview);
 assert.equal(answer.topic,'directory');
 for(const floor of FLOORS)assert.ok(answer.text.includes(floor.name));
 // Every department floor is open now, Sales included.
 for(const name of ['HR','Floor 2','Sales','fourth floor'])assert.doesNotMatch(receptionAnswer(`Where is ${name}?`,preview).text,/Under preparation/);
 assert.equal(receptionAnswer('Where is the fourth floor?',preview).topic,'departments');
 assert.doesNotMatch(receptionAnswer('What is on floor two?',preview).text,/Social Media/);
 assert.match(receptionAnswer('Where are IT and social media?',preview).text,/Floor 1.*IT \/ Engineering[\s\S]*Floor 3.*Social Media/);
});
test('reception distinguishes current location, named floors and unknown questions',()=>{
 assert.match(receptionWelcome(preview),/ground floor.*Lobby/);
 assert.match(receptionAnswer('Which floor am I on?',{...preview,currentFloor:'3'}).text,/Floor 3.*Social Media/);
 assert.equal(receptionAnswer('Where is the engineering room?',preview).topic,'departments');
 assert.equal(receptionAnswer('What is the salary policy?',preview).topic,'fallback');
});
test('reception explains that the lobby is open and upstairs needs a company login, without suggesting it can approve',()=>{
 const visitor=receptionAnswer('Do I need to log in?',preview).text;assert.match(visitor,/open to everyone, no login needed/);assert.match(visitor,/pick your company, and sign in/);
 const live=receptionAnswer('Can I get access?',{...preview,localPreview:false});
 assert.match(live.text,/administrator reviews/);assert.match(live.text,/cannot grant approval/);
});
test('the concierge routes local amenity and navigation questions',()=>{
 for(const [question,topic] of [['How do I use the elevator?','elevator'],['Where can I get coffee?','coffee'],['Where is the bar?','bar'],['Can the guard scan me?','security'],['Where is the aquarium?','aquarium'],['Where can I sit?','seating'],['Where is the pantry?','amenities'],['How do I sprint?','controls']] as const)assert.equal(receptionAnswer(question,preview).topic,topic,question);
 assert.equal(receptionAnswer('Is there coffee on this floor?',preview).topic,'coffee');
});
