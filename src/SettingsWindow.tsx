import {useMemo,useRef,useState,type ReactNode} from 'react';
import {Building2,Camera,ChevronDown,Gamepad2,Mic,Monitor,RotateCcw,Search,Settings,User,Volume2,X} from 'lucide-react';
import {DEFAULT_CAMERA,type CameraSettings} from '../shared/camera';
import {DEFAULT_AUDIO,type AudioSettings} from './audio-settings';
import {useAudio} from './audio-panel';
import './settings.css';
/** One line in the settings. `words` are extra words the search finds it by; `only` hides it on a phone or on a computer. */
export type Setting={group:string;label:string;hint?:string;words?:string;control:ReactNode;only?:'keys'|'touch';/** A key or a gesture: shown two in a row. */small?:boolean};
type Category={id:string;name:string;icon:ReactNode;items:Setting[];reset?:()=>void};
const loadCamera=():CameraSettings=>{try{return {...DEFAULT_CAMERA,...JSON.parse(localStorage.getItem('ooooffice.camera-settings')||'{}')};}catch{return DEFAULT_CAMERA;}};
const Switch=({name,on,set}:{name:string;on:boolean;set:(v:boolean)=>void})=><input type="checkbox" role="switch" className="set-switch" aria-label={name} checked={on} onChange={e=>set(e.target.checked)}/>;
const Slider=({name,value,min,max,step,show,set,disabled}:{name:string;value:number;min:number;max:number;step:number;show:string;set:(v:number)=>void;disabled?:boolean})=><span className="set-slider"><input type="range" aria-label={name} min={min} max={max} step={step} value={value} disabled={disabled} onChange={e=>set(Number(e.target.value))}/><output>{show}</output></span>;
const Choice=({name,value,options,set}:{name:string;value:string;options:[string,string][];set:(v:string)=>void})=><span className="set-choice" role="group" aria-label={name}>{options.map(([id,text])=><button key={id} aria-pressed={value===id} onClick={()=>set(id)}>{text}</button>)}</span>;
const percent=(v:number)=>`${Math.round(v*100)}%`;
const KEYS:[string,string,string][]=[['Moving','Walk','W A S D'],['Moving','Run','Left Shift'],['Moving','Jump','Space'],['Moving','Walk, other keys','Arrow keys'],['Actions','Interact, sit, stand up','E'],['Actions','Emotes','Q'],['Actions','Wave, groove, flying kiss','1 2 3'],['Actions','Task dashboard','T'],['Actions','Push to talk','V'],['Looking','Look around','Mouse'],['Looking','Change the camera view','C'],['Looking','Free the mouse','Esc']];
const TOUCHES:[string,string,string][]=[['Moving','Walk','Left thumb'],['Moving','Run, tap again to walk','Run button'],['Moving','Jump','Arrow button'],['Actions','Interact, sit, stand up','Big button'],['Actions','Go to a room','Small map'],['Looking','Look around','Right thumb']];
const controls:Setting[]=[...KEYS.map(([group,label,key]):Setting=>({group,label,only:'keys',small:true,words:'key keyboard hotkey',control:<kbd>{key}</kbd>})),...TOUCHES.map(([group,label,how]):Setting=>({group,label,only:'touch',small:true,words:'touch finger',control:<kbd>{how}</kbd>}))];

export function SettingsWindow({view,setView,changeCamera,changeAudio,micOn,mic,ptt,setPtt,low,setLow,fps,voice,leaveVoice,office,account,close}:{
 view:number;setView:(v:number)=>void;changeCamera:(s:CameraSettings)=>void;changeAudio:(s:AudioSettings)=>Promise<void>;micOn:boolean;mic:()=>void;ptt:boolean;setPtt:(v:boolean)=>void;low:boolean;setLow:(v:boolean)=>void;fps:number;/** Connected to voice. */voice:boolean;leaveVoice:()=>void;
 /** What depends on where you are and what you may do there. */office:Setting[];account:Setting[];close:()=>void;
}){
 const audio=useAudio(changeAudio),{s}=audio,[camera,setCamera]=useState(loadCamera),[at,setAt]=useState('controls'),[unfolded,setUnfolded]=useState('controls'),[find,setFind]=useState(''),pane=useRef<HTMLDivElement>(null);
 const look=(part:Partial<CameraSettings>)=>{const next={...camera,...part};setCamera(next);changeCamera(next);};
 const outputs='setSinkId' in HTMLMediaElement.prototype,pick=(kind:MediaDeviceKind,value:string,name:string,set:(v:string)=>void,off=false)=><select aria-label={name} disabled={off} value={value} onChange={e=>set(e.target.value)}><option value="default">System default</option>{audio.devices.filter(d=>d.kind===kind&&d.deviceId!=='default').map((d,i)=><option value={d.deviceId} key={d.deviceId}>{d.label||`${kind==='audioinput'?'Microphone':'Speaker'} ${i+1}`}</option>)}</select>;
 const level=(key:'master'|'voice'|'environment'|'music'|'ui',label:string,hint?:string):Setting=>({group:'Volume',label,hint,control:<Slider name={label} min={0} max={1} step={.01} value={s[key]} show={percent(s[key])} set={v=>void audio.update({[key]:v})}/>});
 const {input,gain,activation,threshold,...sound}=DEFAULT_AUDIO;
 const categories:Category[]=[
  {id:'controls',name:'Controls',icon:<Gamepad2 size={18}/>,items:controls},
  {id:'camera',name:'Camera',icon:<Camera size={18}/>,reset:()=>{look(DEFAULT_CAMERA);setView(3);},items:[
   {group:'View',label:'Camera view',words:'first second third person',control:<Choice name="Camera view" value={String(view)} options={[['1','First person'],['2','Front'],['3','Third person']]} set={v=>setView(Number(v))}/>},
   {group:'Looking around',label:'Sensitivity',hint:'How fast the camera turns.',words:'mouse speed',control:<Slider name="Sensitivity" min={.2} max={3} step={.1} value={camera.sensitivity} show={`${camera.sensitivity.toFixed(1)}×`} set={v=>look({sensitivity:v})}/>},
   {group:'Looking around',label:'Invert left and right',control:<Switch name="Invert left and right" on={camera.invertX} set={v=>look({invertX:v})}/>},
   {group:'Looking around',label:'Invert up and down',control:<Switch name="Invert up and down" on={camera.invertY} set={v=>look({invertY:v})}/>}]},
  {id:'microphone',name:'Microphone',icon:<Mic size={18}/>,reset:()=>void audio.update({input,gain,activation,threshold}),items:[
   {group:'Input',label:'Microphone',hint:'Never recorded. Only people who can hear you in the office get your voice.',control:<button className="set-button" onClick={mic}>{micOn?'Turn off':'Turn on'}</button>},
   {group:'Input',label:'Input device',control:pick('audioinput',s.input,'Input device',v=>void audio.update({input:v}))},
   {group:'Input',label:'Input volume',words:'gain',control:<Slider name="Input volume" min={0} max={2} step={.05} value={s.gain} show={percent(s.gain)} set={v=>void audio.update({gain:v})}/>},
   {group:'Input',label:'Test the microphone',hint:audio.testing?'Say something. This test stays on your device.':undefined,control:<span className="set-test">{audio.testing&&<meter min={0} max={1} value={audio.level} aria-label="Microphone test level"/>}<button className="set-button" onClick={()=>void audio.test()}>{audio.testing?'Stop':'Test'}</button></span>},
   {group:'When you are heard',label:'Push to talk',hint:'Hold V to speak while you are listening.',only:'keys',control:<Switch name="Push to talk" on={ptt} set={setPtt}/>},
   {group:'When you are heard',label:'Voice activation',hint:'Only lets sound through while you speak. It never turns your microphone on.',words:'gate noise',control:<Switch name="Voice activation" on={s.activation} set={v=>void audio.update({activation:v})}/>},
   {group:'When you are heard',label:'Activation level',hint:'Higher: you have to speak louder.',words:'threshold',control:<Slider name="Activation level" min={.005} max={.15} step={.005} value={s.threshold} show={percent(s.threshold/.15)} disabled={!s.activation} set={v=>void audio.update({threshold:v})}/>}]},
  {id:'sound',name:'Sound',icon:<Volume2 size={18}/>,reset:()=>void audio.update(sound),items:[
   {group:'Output',label:'Output device',hint:outputs?undefined:'This browser uses the output of your device.',words:'speaker headphones',control:pick('audiooutput',s.output,'Output device',v=>void audio.update({output:v}),!outputs)},
   ...voice?[{group:'Output',label:'Voice connection',hint:'You can hear people around you.',control:<button className="set-button" onClick={leaveVoice}>Disconnect</button>}]:[],
   level('master','Everything'),level('voice','People talking'),level('environment','Games and surroundings'),level('music','Music nearby'),level('ui','Buttons and messages')]},
  {id:'graphics',name:'Graphics',icon:<Monitor size={18}/>,reset:()=>setLow(window.innerWidth<900),items:[
   {group:'Quality',label:'Graphics quality',hint:'Low is lighter: lower resolution and fewer effects far away.',words:'low graphics performance lag',control:<Choice name="Graphics quality" value={low?'low':'high'} options={[['low','Low'],['high','High']]} set={v=>setLow(v==='low')}/>},
   {group:'Quality',label:'Pictures per second',hint:'Right now, behind this window. Below 30 it feels slow.',words:'fps frames',control:<output className="set-value">{fps||'–'}</output>}]},
  ...office.length?[{id:'office',name:'Office',icon:<Building2 size={18}/>,items:office}]:[],
  {id:'account',name:'Account',icon:<User size={18}/>,items:account},
 ];
 const query=find.trim().toLowerCase(),current=categories.find(c=>c.id===at)??categories[0];
 const shown=useMemo(()=>query?categories.map(c=>({...c,items:c.items.filter(i=>[c.name,i.group,i.label,i.hint,i.words].some(t=>t?.toLowerCase().includes(query)))})).filter(c=>c.items.length):[current],[query,categories]);
 const groups=(c:Category)=>[...new Set(c.items.map(i=>i.group))],hides=(items:Setting[])=>items.every(i=>i.only==='keys')?'keys-only':items.every(i=>i.only==='touch')?'touch-only':'';
 const go=(id:string,group?:string)=>{setFind('');setAt(id);setUnfolded(id);requestAnimationFrame(()=>{const target=group?pane.current?.querySelector<HTMLDetailsElement>(`details[data-group="${CSS.escape(group)}"]`):null;if(target){target.open=true;target.scrollIntoView({block:'start',behavior:'smooth'});}else pane.current?.scrollTo({top:0});});};
 return <div className="settings">
  <aside><div className="set-heading"><Settings size={20}/><h2>Settings</h2></div><label className="set-search"><Search size={15}/><input type="search" aria-label="Search the settings" placeholder="Search" value={find} onChange={e=>setFind(e.target.value)}/></label>
   <nav aria-label="Settings">{categories.map(c=>{const open=unfolded===c.id;return <div key={c.id} className={!query&&at===c.id?'on':''}><button aria-expanded={open} onClick={()=>{if(at===c.id&&!query)setUnfolded(open?'':c.id);else go(c.id);}}>{c.icon}<span>{c.name}</span><ChevronDown size={15}/></button>{open&&<ul>{groups(c).map(g=><li key={g} className={hides(c.items.filter(i=>i.group===g))}><button onClick={()=>go(c.id,g)}>{g}</button></li>)}</ul>}</div>;})}</nav></aside>
  <div className="set-pane" ref={pane}>{shown.map(c=><section key={c.id} aria-label={c.name}><header><span>{c.icon}</span><h3>{c.name}</h3>{c.reset&&!query&&<button className="set-button" onClick={c.reset}><RotateCcw size={13}/>Reset to defaults</button>}</header>
   {groups(c).map(g=>{const items=c.items.filter(i=>i.group===g);return <details key={g} open data-group={g} className={hides(items)}><summary>{g}<ChevronDown size={16}/></summary><div className={items.every(i=>i.small)?'set-rows two':'set-rows'}>{items.map(i=><div key={`${i.only??''}${i.label}`} className={`set-row ${i.only?i.only+'-only':''}`}><div><strong>{i.label}</strong>{i.hint&&<small>{i.hint}</small>}</div>{i.control}</div>)}</div></details>;})}</section>)}
   {!shown.length&&<p className="set-none">Nothing is called “{find}”.</p>}{audio.error&&<p role="alert" className="set-error">{audio.error}</p>}</div>
  <button className="set-close" aria-label="Close the settings" onClick={close}><X size={20}/></button>
 </div>;
}
