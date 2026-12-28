import {useEffect,useRef,useState} from 'react';
import {loadAudio,type AudioSettings} from './audio-settings';
/** Sound settings with the list of devices and the microphone test, for the settings window. */
export function useAudio(change:(s:AudioSettings)=>Promise<void>){
 const[s,set]=useState(loadAudio),[devices,setDevices]=useState<MediaDeviceInfo[]>([]),[error,setError]=useState(''),[testing,setTesting]=useState(false),[level,setLevel]=useState(0);
 const cleanup=useRef<()=>void>(()=>{}),generation=useRef(0),now=useRef(s);now.current=s;
 const refresh=()=>navigator.mediaDevices?.enumerateDevices().then(setDevices).catch(e=>setError(e.message)),stop=()=>{generation.current++;cleanup.current();cleanup.current=()=>{};};
 useEffect(()=>{void refresh();navigator.mediaDevices?.addEventListener('devicechange',refresh);return()=>{stop();navigator.mediaDevices?.removeEventListener('devicechange',refresh);};},[]);
 async function update(part:Partial<AudioSettings>){if(part.input!==undefined){stop();setTesting(false);}const next={...now.current,...part};set(next);localStorage.setItem('ooooffice.audio',JSON.stringify(next));try{await change(next);setError('');}catch(e){setError((e as Error).message);}}
 async function test(){
  stop();if(testing){setTesting(false);return;}const request=generation.current;
  try{const stream=await navigator.mediaDevices.getUserMedia({audio:{deviceId:s.input==='default'?undefined:{exact:s.input}}});if(request!==generation.current){stream.getTracks().forEach(t=>t.stop());return;}
   const ctx=new AudioContext(),source=ctx.createMediaStreamSource(stream),analyser=ctx.createAnalyser();analyser.fftSize=512;source.connect(analyser);const samples=new Float32Array(512);
   const timer=setInterval(()=>{analyser.getFloatTimeDomainData(samples);setLevel(Math.min(1,Math.sqrt(samples.reduce((v,x)=>v+x*x,0)/512)*now.current.gain*5));},50);
   cleanup.current=()=>{clearInterval(timer);source.disconnect();stream.getTracks().forEach(t=>t.stop());void ctx.close();};setTesting(true);setError('');void refresh();
  }catch(e){setError((e as Error).message);}
 }
 return {s,devices,error,testing,level,update,test};
}
