import {resolveVoice} from '../shared/building';
import {loadAudio,MicrophoneProcessor,type AudioSettings} from './audio-settings';
import type {Room as VoiceRoom,RemoteParticipant} from 'livekit-client';
import type {Player} from '../shared/world';
type VoiceRequest=(path:string,body?:unknown)=>Promise<any>;
export type VoiceState = { connected: boolean; microphone: boolean; deafened: boolean; busy: boolean; speaking: string[]; error: string; wanted: boolean };
export class OfficeVoice {
  audio=loadAudio();
  async configureAudio(settings:AudioSettings){
    const room=this.room;
    const work=this.microphoneWork.catch(()=>{}).then(async()=>{
      const previous=this.audio;
      this.audio={...settings,input:previous.input,output:previous.output};this.updateVolumes();
      try{
        if(room&&this.room===room){
          if(previous.input!==settings.input&&await room.switchActiveDevice('audioinput',settings.input)===false)throw new Error('Input device could not be selected.');
          if(this.room!==room)return;
          this.audio.input=settings.input;
          if(previous.output!==settings.output&&'setSinkId' in HTMLMediaElement.prototype&&await room.switchActiveDevice('audiooutput',settings.output)===false)throw new Error('Output device could not be selected.');
          if(this.room!==room)return;
        }
        this.audio={...settings};this.update({error:''});
      }catch(error){
        this.update({error:'Could not switch audio device. Check its connection and try again.'});throw error;
      }finally{localStorage.setItem('ooooffice.audio',JSON.stringify(this.audio));this.updateVolumes();}
    });
    this.microphoneWork=work;await work;
  }
  room?: VoiceRoom;
  state: VoiceState = { connected: false, microphone: false, deafened: false, busy: false, speaking: [], error: '', wanted: false };
  zone = '';doors:import('../shared/world').Doors={};roomSettings:import('../shared/room-settings').RoomSettingsMap={};
  identity = '';
  players: Player[] = [];
  volumes = new Map<string, number>();
  /** Account ids of people this person has hidden: never heard. */
  hidden = new Set<string>();
  elements = new Set<HTMLMediaElement>();
  desiredMicrophone = false;retryAfter=0;transitionVolume=1;
  private generation=0;
  private pendingZone='';
  private microphoneWork:Promise<void>=Promise.resolve();
  private closing:Promise<void>=Promise.resolve();
  constructor(public changed: (s: VoiceState) => void, public send: (type: string, data: unknown) => void, private request:VoiceRequest, private sdk=()=>import('livekit-client')) {}
  private current(generation:number){return generation===this.generation&&this.state.wanted;}
  private assertCurrent(generation:number){if(!this.current(generation))throw new Error('Voice connection cancelled.');}
  update(patch: Partial<VoiceState>) { Object.assign(this.state, patch); this.changed({ ...this.state }); }
  async connect(id: string, microphone = false) {
    if (this.state.busy) return;
    let attemptRoom:VoiceRoom|undefined;
    const generation=++this.generation;
    this.pendingZone=this.players.find(p=>p.id===id)?resolveVoice(this.players.find(p=>p.id===id)!,this.doors,this.roomSettings):'';
    this.transitionVolume=0;
    this.identity = id; this.desiredMicrophone = microphone; this.update({ busy: true, error: '', wanted: true });
    try {
      await this.closeRoom();this.assertCurrent(generation);
      const me=this.players.find(p=>p.id===id);const result = await this.request('/voice', { sessionId: id, microphone,zone:me?resolveVoice(me,this.doors,this.roomSettings):undefined });
      this.assertCurrent(generation);
      const { Room: VoiceRoom, RoomEvent, Track } = await this.sdk();
      this.assertCurrent(generation);
      const room = new VoiceRoom({ adaptiveStream: true, dynacast: true, audioCaptureDefaults: {deviceId:this.audio.input,echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); attemptRoom=room;this.room = room; this.zone = result.zone;
      room.on(RoomEvent.TrackSubscribed, (track, _publication, participant) => {
        if (this.room!==room||!this.current(generation)) {track.detach().forEach(el=>el.remove());return;}
        if (track.kind === Track.Kind.Audio) { participant.setVolume(0);const element = track.attach(); element.dataset.participant = participant.identity; this.elements.add(element); document.body.appendChild(element); this.updateVolumes(); }
      });
      room.on(RoomEvent.TrackUnsubscribed, track => track.detach().forEach(el => { this.elements.delete(el); el.remove(); }));
      room.on(RoomEvent.ActiveSpeakersChanged, speakers => {if(this.room===room)this.update({ speaking: speakers.map(p => p.identity) });});
      room.on(RoomEvent.LocalTrackUnpublished, () => {if(this.room===room)this.update({ microphone: false });});
      room.on(RoomEvent.Disconnected, () => { if (this.room === room) this.update({ connected: false, microphone: false, speaking: [] }); });
      await room.connect(result.url, result.token); this.assertCurrent(generation);await room.startAudio();this.assertCurrent(generation);if(this.audio.output!=='default'&&'setSinkId' in HTMLMediaElement.prototype)await room.switchActiveDevice('audiooutput',this.audio.output);
      this.assertCurrent(generation);
      if (this.desiredMicrophone) await this.setMicrophoneEnabled(room, true);
      if (!this.desiredMicrophone || !this.state.wanted) await this.setMicrophoneEnabled(room, false);
      this.assertCurrent(generation);
      const enabled = this.desiredMicrophone && this.state.wanted;
      this.transitionVolume=0;this.update({ connected: true, microphone: enabled, error: '' });for(let i=1;i<=4&&this.room===room;i++){this.transitionVolume=i/4;this.updateVolumes();await new Promise(r=>setTimeout(r,25));} this.assertCurrent(generation);this.send('voice:state', { microphone: this.desiredMicrophone }); this.updateVolumes();
    } catch (e) {
      await this.closeRoom();if(attemptRoom&&this.room!==attemptRoom)await attemptRoom.disconnect();if(!this.current(generation)){await this.request('/voice',{sessionId:id,disconnect:true}).catch(()=>{});return;}if((e as {status?:number}).status===409){this.retryAfter=Date.now()+1200;this.update({connected:false,microphone:false,error:'Updating conversation…'});return;}this.desiredMicrophone = false;
      this.update({ connected: false, microphone: false, wanted: false, error: (e as Error).message || 'Voice is unavailable. You can still use text chat.' });
      // Retire unused credentials if permission or transport setup failed.
      await this.request('/voice', { sessionId: id, disconnect: true }).catch(() => {});
    } finally { this.pendingZone='';this.update({ busy: false });if(this.current(generation)&&this.state.connected)await this.microphone(this.desiredMicrophone); }
  }
  private async setMicrophoneEnabled(room: VoiceRoom, enabled: boolean) {
    const { Track } = await this.sdk();
    const participant = room.localParticipant;
    if(enabled&&(!this.desiredMicrophone||!this.state.wanted||this.room!==room))return;
    if (!enabled || participant.getTrackPublication(Track.Source.Microphone)) {
      await participant.setMicrophoneEnabled(enabled);
      if(enabled&&(!this.desiredMicrophone||!this.state.wanted||this.room!==room))await participant.setMicrophoneEnabled(false);
      return;
    }
    // createTracks assigns the room's AudioContext before processors are attached.
    // Process before publication so the voice gate applies to the first transmitted sample.
    const tracks = await participant.createTracks({ audio: true, video: false });
    try {
      for (const track of tracks) {
        if (track.kind === Track.Kind.Audio) {
          await (track as import('livekit-client').LocalAudioTrack).setProcessor(new MicrophoneProcessor(() => this.audio));
        }
        if (!this.desiredMicrophone || !this.state.wanted || this.room !== room) {
          tracks.forEach(t => t.stop());
          return;
        }
        await participant.publishTrack(track);
        if(!this.desiredMicrophone||!this.state.wanted||this.room!==room){await participant.unpublishTrack(track);track.stop();}
      }
    } catch (error) {
      tracks.forEach(track => track.stop());
      throw error;
    }
  }
  async microphone(enabled: boolean) {
    this.desiredMicrophone = enabled;
    if (this.state.busy) {if(!enabled&&this.room)await this.room.localParticipant.setMicrophoneEnabled(false).catch(()=>{});return;}
    if (!this.state.connected) { if (enabled) return this.connect(this.identity, true); return; }
    const room=this.room;
    const work=this.microphoneWork.catch(()=>{}).then(async()=>{
      if(!room||this.room!==room||!this.state.wanted)return;
      try {
        await this.setMicrophoneEnabled(room,this.desiredMicrophone);
        if(this.room!==room||!this.state.wanted)return;
        const enabled=this.desiredMicrophone;
        this.update({microphone:enabled,error:''});this.send('voice:state',{microphone:enabled});
      } catch {
        if(this.room!==room)return;
        this.desiredMicrophone=false;
        this.update({microphone:false,error:'Microphone access was denied or no microphone is available. Listening and text chat still work.'});
        this.send('voice:state',{microphone:false});
      }
    });
    this.microphoneWork=work;await work;
  }
  async zoneChanged() { ++this.generation;this.pendingZone='';this.transitionVolume=0;this.update({ connected: false, microphone: false,speaking:[] });await this.closeRoom(); }
  sync(players: Player[], id: string) {
    this.players = players; this.identity = id; this.updateVolumes();
    const me = players.find(p => p.id === id);
    const next=me?resolveVoice(me,this.doors,this.roomSettings):'muted';
    if((this.room&&next!==this.zone)||(this.state.busy&&this.pendingZone&&next!==this.pendingZone)){
      void this.zoneChanged();return;
    }
    if (me && this.state.wanted && !this.state.busy && Date.now()>=this.retryAfter && resolveVoice(me,this.doors,this.roomSettings)!=='muted' && (!this.state.connected || resolveVoice(me,this.doors,this.roomSettings) !== this.zone)) void this.connect(id, this.desiredMicrophone);
  }
  updateVolumes() {
    const me = this.players.find(p => p.id === this.identity);
    if (!me) return;
    for (const participant of this.room?.remoteParticipants.values() || []) {
      const p = this.players.find(p => p.id === participant.identity);
      const distance = p ? Math.hypot(p.x - me.x, p.z - me.z) : Infinity;
      const nearby = this.zone.includes(':proximity:') ? Math.max(0, Math.min(1, (14 - distance) / 10)) : 1;
      const allowed=resolveVoice(me,this.doors,this.roomSettings)===this.zone;
      const volume = this.state.deafened||!allowed||p&&this.hidden.has(p.userId) ? 0 : this.transitionVolume * nearby * this.audio.master * this.audio.voice * (this.volumes.get(participant.identity) ?? 1);
      (participant as RemoteParticipant).setVolume(volume);
    }
  }
  setVolume(id: string, volume: number) { this.volumes.set(id, volume); this.updateVolumes(); }
  deafen() { this.update({ deafened: !this.state.deafened }); this.updateVolumes(); }
  async closeRoom() {
    const room=this.room;this.room=undefined;
    this.elements.forEach(el=>el.remove());this.elements.clear();
    if(room){
      for(const participant of room.remoteParticipants.values())participant.setVolume(0);
      const previous=this.closing;
      this.closing=(async()=>{
        await previous;
        try{await room.localParticipant.setMicrophoneEnabled(false);}catch{/* disconnect still stops tracks */}
        await room.disconnect();
      })();
    }
    await this.closing;
  }
  async disconnect(notify = true) {
    ++this.generation;this.pendingZone='';this.desiredMicrophone=false;
    this.update({wanted:false,connected:false,microphone:false,speaking:[]});
    const id=this.identity,closed=this.closeRoom();
    // A subsequent connect must wait for credential retirement too, otherwise
    // a delayed disconnect request can revoke the new conversation's token.
    const retired=closed.then(async()=>{
      if(notify&&id)try{await this.request('/voice',{sessionId:id,disconnect:true});}
      catch(e){this.update({error:(e as Error).message});}
    });
    this.closing=retired;
    await retired;this.send('voice:state',{microphone:false});this.zone='';
  }
  async forcedMute(text: string) { await this.disconnect(false); this.update({ error: text }); }
}
