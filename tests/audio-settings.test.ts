import test, {type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_AUDIO,MicrophoneProcessor} from '../src/audio-settings';

function audioHarness(t:TestContext) {
 t.mock.timers.enable({apis:['setInterval']});
 const original=Object.getOwnPropertyDescriptor(globalThis,'MediaStream');
 Object.defineProperty(globalThis,'MediaStream',{configurable:true,value:class {constructor(public tracks:unknown[]) {}}});
 t.after(()=>{if(original)Object.defineProperty(globalThis,'MediaStream',original);else Reflect.deleteProperty(globalThis,'MediaStream');});
 let level=0;
 const nodes:{disconnected:boolean;connect:()=>void;disconnect:()=>void}[]=[];
 const gains:{value:number;setValueAtTime:(value:number)=>void;setTargetAtTime:(value:number)=>void}[]=[];
 const connections:number[]=[];
 const tracks:{stopped:boolean;stop:()=>void}[]=[];
 const node=()=>{const n={disconnected:false,connect(){connections.push(gains.at(-1)!.value);},disconnect(){n.disconnected=true;}};nodes.push(n);return n;};
 const context={
  currentTime:10,
  createMediaStreamSource:()=>node(),
  createGain:()=>{const gain={value:1,setValueAtTime(value:number){gain.value=value;},setTargetAtTime(value:number){gain.value=value;}};gains.push(gain);return {...node(),gain};},
  createAnalyser:()=>({...node(),fftSize:0,getFloatTimeDomainData(samples:Float32Array){samples.fill(level);}}),
  createMediaStreamDestination:()=>{const track={stopped:false,stop(){track.stopped=true;}};tracks.push(track);return {...node(),stream:{getAudioTracks:()=>[track]}};}
 } as unknown as AudioContext;
 return {context,nodes,gains,connections,tracks,setLevel:(value:number)=>{level=value;}};
}

test('voice activation closes the gate before audio connections, then opens for speech',async t=>{
 const h=audioHarness(t),settings={...DEFAULT_AUDIO,activation:true,gain:1.7};
 const processor=new MicrophoneProcessor(()=>settings);
 t.after(()=>processor.destroy());
 await processor.init({track:{} as MediaStreamTrack,audioContext:h.context});
 assert.ok(h.connections.length>0);
 assert.ok(h.connections.every(gain=>gain===0),'No connection may start at the default full gain');
 t.mock.timers.tick(25);assert.equal(h.gains[0].value,0);
 h.setLevel(.2);t.mock.timers.tick(25);assert.equal(h.gains[0].value,1.7);
});

test('zero input gain applies before the first sample and live settings still take effect',async t=>{
 const h=audioHarness(t),settings={...DEFAULT_AUDIO,gain:0};
 const processor=new MicrophoneProcessor(()=>settings);
 t.after(()=>processor.destroy());
 await processor.init({track:{} as MediaStreamTrack,audioContext:h.context});
 assert.ok(h.connections.every(gain=>gain===0));
 settings.gain=.4;t.mock.timers.tick(25);assert.equal(h.gains[0].value,.4);
});

test('device restarts release old nodes and tracks and initialize the new input safely',async t=>{
 const h=audioHarness(t),settings={...DEFAULT_AUDIO,gain:.6};
 const processor=new MicrophoneProcessor(()=>settings);
 t.after(()=>processor.destroy());
 await processor.init({track:{} as MediaStreamTrack,audioContext:h.context});
 assert.ok(h.connections.every(gain=>gain===.6));
 settings.activation=true;
 await processor.restart({track:{} as MediaStreamTrack,audioContext:h.context});
 assert.ok(h.nodes.slice(0,4).every(n=>n.disconnected));
 assert.equal(h.tracks[0].stopped,true);
 assert.equal(h.gains[1].value,0);
 settings.gain=.3;h.setLevel(.2);t.mock.timers.tick(25);
 assert.equal(h.gains[1].value,.3);
 assert.equal(h.gains[0].value,.6,'Retired processor timer must not update old nodes');
 await processor.destroy();
 assert.ok(h.nodes.every(n=>n.disconnected));
 assert.ok(h.tracks.every(track=>track.stopped));
 assert.equal(processor.processedTrack,undefined);
});
