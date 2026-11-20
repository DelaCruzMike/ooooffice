import test from 'node:test';
import assert from 'node:assert/strict';
import {OfficeVoice} from '../src/voice-session';
import {roomDefaults} from '../shared/room-settings';
import {makePlayer} from '../shared/world';
function deferred<T=void>(){let resolve!:(value:T)=>void;const promise=new Promise<T>(r=>resolve=r);return {promise,resolve};}
const turn=()=>new Promise<void>(r=>setImmediate(r));
function harness(){
 const rooms:FakeRoom[]=[];const sends:any[]=[];const requests:any[]=[];
 let credentials:Promise<any>|undefined,creation:Promise<any[]>|undefined,publishing:Promise<void>|undefined,shutdown:Promise<void>|undefined,connecting:Promise<void>|undefined,retiring:Promise<void>|undefined;
 const track={kind:'audio',stopped:false,processed:false,async setProcessor(){this.processed=true;},stop(){this.stopped=true;}};
 class FakeRoom{
  handlers=new Map<string,Function>();remoteParticipants=new Map();published=false;enabled=false;disconnected=false;created=0;switches:string[]=[];failDevice=false;
  constructor(..._:any[]){rooms.push(this);}
  on(name:string,fn:Function){this.handlers.set(name,fn);return this;}
  async connect(){await connecting;} async startAudio(){} async disconnect(){await shutdown;this.disconnected=true;this.enabled=false;}
  async switchActiveDevice(_kind:string,id:string){this.switches.push(id);if(this.failDevice)throw new Error('device missing');return true;}
  localParticipant={getTrackPublication:()=>this.published?{}:undefined,setMicrophoneEnabled:async(enabled:boolean)=>{this.enabled=enabled;},createTracks:async()=>{this.created++;return creation?await creation:[track];},publishTrack:async()=>{assert.equal(track.processed,true);await publishing;this.published=true;this.enabled=true;},unpublishTrack:async()=>{this.published=false;this.enabled=false;}};
 }
 const sdk={Room:FakeRoom,RoomEvent:{TrackSubscribed:'track',TrackUnsubscribed:'untrack',ActiveSpeakersChanged:'speakers',LocalTrackUnpublished:'unpublished',Disconnected:'disconnected'},Track:{Kind:{Audio:'audio'},Source:{Microphone:'microphone'}}};
 const voice=new OfficeVoice(()=>{},(type,data)=>sends.push({type,data}),async(_path,body)=>{requests.push(body);if((body as any)?.disconnect){await retiring;return {ok:true};}return credentials?await credentials:{zone:'3:proximity:v0',url:'test',token:'test'};},async()=>sdk as any);
 voice.players=[makePlayer('a','A')];voice.identity='a';
 return {voice,rooms,track,sends,requests,setCredentials:(p:Promise<any>)=>credentials=p,setCreation:(p:Promise<any[]>)=>creation=p,setPublishing:(p:Promise<void>)=>publishing=p,setShutdown:(p:Promise<void>)=>shutdown=p,setConnecting:(p:Promise<void>)=>connecting=p,setRetiring:(p:Promise<void>)=>retiring=p};
}
test('disconnect during credential fetch never opens a stale room',async()=>{
 const h=harness(),gate=deferred<any>();h.setCredentials(gate.promise);
 const pending=h.voice.connect('a',true);await turn();await h.voice.disconnect(false);
 gate.resolve({zone:'3:proximity:v0'});await pending;
 assert.equal(h.rooms.length,0);assert.equal(h.voice.state.wanted,false);assert.equal(h.voice.state.microphone,false);
});
test('zone change invalidates credentials while preserving listening intent',async()=>{
 const h=harness(),gate=deferred<any>();h.setCredentials(gate.promise);
 const pending=h.voice.connect('a');await turn();h.voice.players[0].inElevator=true;h.voice.sync(h.voice.players,'a');
 gate.resolve({zone:'3:proximity:v0'});await pending;
 assert.equal(h.rooms.length,0);assert.equal(h.voice.state.wanted,true);assert.equal(h.voice.state.connected,false);
});
test('push-to-talk release during track capture stops unpublished tracks',async()=>{
 const h=harness();await h.voice.connect('a');const gate=deferred<any[]>();h.setCreation(gate.promise);
 const on=h.voice.microphone(true);await turn();const off=h.voice.microphone(false);gate.resolve([h.track]);await Promise.all([on,off]);
 assert.equal(h.track.stopped,true);assert.equal(h.rooms[0].published,false);assert.equal(h.voice.desiredMicrophone,false);assert.equal(h.voice.state.microphone,false);
});
test('release while publication is pending unpublishes the late track',async()=>{
 const h=harness();await h.voice.connect('a');const gate=deferred();h.setPublishing(gate.promise);
 const on=h.voice.microphone(true);await turn();const off=h.voice.microphone(false);gate.resolve();await Promise.all([on,off]);
 assert.equal(h.rooms[0].published,false);assert.equal(h.track.stopped,true);assert.equal(h.voice.state.microphone,false);
 assert.equal(h.sends.at(-1).data.microphone,false);
});
test('duplicate microphone enables serialize capture into one track',async()=>{
 const h=harness();await h.voice.connect('a');await Promise.all([h.voice.microphone(true),h.voice.microphone(true)]);
 assert.equal(h.rooms[0].created,1);assert.equal(h.voice.state.microphone,true);await h.voice.disconnect(false);
});
test('new conversation waits for old room shutdown and ignores old speaker events',async()=>{
 const h=harness();await h.voice.connect('a');const old=h.rooms[0],gate=deferred();h.setShutdown(gate.promise);
 const close=h.voice.zoneChanged();const connect=h.voice.connect('a');await turn();assert.equal(h.rooms.length,1);
 gate.resolve();await close;await connect;assert.equal(h.rooms.length,2);assert.equal(old.disconnected,true);
 old.handlers.get('speakers')!([{identity:'stale'}]);assert.deepEqual(h.voice.state.speaking,[]);
 await h.voice.disconnect(false);
});
test('entering a muted room silences audio immediately and closes the conversation',async()=>{
 const h=harness();await h.voice.connect('a');let volume=1;h.rooms[0].remoteParticipants.set('b',{identity:'b',setVolume:(v:number)=>volume=v});
 h.voice.roomSettings={lounge:{...roomDefaults.lounge,voice:'muted'}};h.voice.sync(h.voice.players,'a');await turn();
 assert.equal(volume,0);assert.equal(h.voice.room,undefined);assert.equal(h.voice.state.microphone,false);
});

test('connection completing after disconnect is retired without microphone publication',async()=>{
 const h=harness(),gate=deferred();h.setConnecting(gate.promise);
 const pending=h.voice.connect('a',true);await turn();await h.voice.disconnect(false);gate.resolve();await pending;
 assert.equal(h.rooms[0].disconnected,true);assert.equal(h.rooms[0].created,0);assert.equal(h.voice.state.connected,false);
});
test('temporary privacy conflict keeps intent and backs off rather than reconnecting immediately',async()=>{
 const h=harness();h.setCredentials(Promise.reject(Object.assign(new Error('changing'),{status:409})));
 await h.voice.connect('a',true);assert.equal(h.voice.state.wanted,true);assert.equal(h.voice.state.connected,false);
 assert.ok(h.voice.retryAfter>Date.now());h.voice.sync(h.voice.players,'a');assert.equal(h.requests.length,1);
});
test('failed device selection keeps the previous input and permits retrying the same device',async t=>{
 const storage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null,setItem:()=>{}}});
 t.after(()=>{if(storage)Object.defineProperty(globalThis,'localStorage',storage);else Reflect.deleteProperty(globalThis,'localStorage');});
 const h=harness();await h.voice.connect('a');const room=h.rooms[0];room.failDevice=true;
 const settings={...h.voice.audio,input:'headset'};
 await assert.rejects(h.voice.configureAudio(settings));assert.equal(h.voice.audio.input,'default');
 room.failDevice=false;await h.voice.configureAudio(settings);assert.equal(h.voice.audio.input,'headset');
 assert.deepEqual(room.switches,['headset','headset']);await h.voice.disconnect(false);
});
test('processor setup failure stops captured tracks and keeps listening available',async()=>{
 const h=harness();await h.voice.connect('a');h.track.setProcessor=async()=>{throw new Error('processor failed');};
 await h.voice.microphone(true);assert.equal(h.track.stopped,true);assert.equal(h.rooms[0].published,false);
 assert.equal(h.voice.state.connected,true);assert.equal(h.voice.state.microphone,false);assert.equal(h.voice.desiredMicrophone,false);
 await h.voice.disconnect(false);
});

test('reconnect waits for server credential retirement before requesting a new token',async()=>{
 const h=harness();await h.voice.connect('a');const gate=deferred();h.setRetiring(gate.promise);
 const disconnect=h.voice.disconnect();await turn();const reconnect=h.voice.connect('a');await turn();
 assert.equal(h.requests.filter(r=>!r.disconnect).length,1);
 gate.resolve();await disconnect;await reconnect;
 assert.equal(h.requests.filter(r=>!r.disconnect).length,2);assert.equal(h.voice.state.connected,true);
 await h.voice.disconnect(false);
});
