import test from 'node:test';
import assert from 'node:assert/strict';
import {dartHit} from '../shared/aim';
import {swayAmount} from '../src/DartsPanel';

test('darts: the board names each hit, and a held aim settles before the arm tires',()=>{
 assert.deepEqual(dartHit(0,0),{score:50,label:'Bull'});assert.deepEqual(dartHit(0,-.6),{score:60,label:'T20'});assert.deepEqual(dartHit(0,.97),{score:6,label:'D3'});assert.deepEqual(dartHit(1.1,0),{score:0,label:'Miss'});
 assert.ok(swayAmount(0)>swayAmount(1.5)&&swayAmount(4)>swayAmount(1.5),'steadiest between about 1 and 2.5 seconds');
});
