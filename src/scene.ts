import {AmbientAudio} from './ambient-audio';
import {floorWalls,floorFurniture,floorConfig,type FloorId} from '../shared/building';
import {NpcRig} from './render/npc';
import {DEFAULT_CAMERA,lookDelta,type CameraSettings} from '../shared/camera';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3,Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { MultiMaterial } from '@babylonjs/core/Materials/multiMaterial';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { OfficeArt } from './render/art';
import { AvatarRig } from './render/avatar';
import {touchScreen} from './device';
import {adjustSharpness,drawnPixels,startSharpness,viewAngle} from './sharpness';
import { relativeInput,cameraBlocked,doorRect,doorRects,inside,chaseCamera,emptySnapshot,type Snapshot,type Player,type Vec,type MoveInput } from '../shared/world';
export type SceneControls={interact:()=>void;emote:(e:string)=>void;jump:()=>void;onStep:(dt:number,input:MoveInput)=>Player|undefined;onFps:(fps:number)=>void;cameraChanged?:(mode:number)=>void;typing?:boolean;paused?:boolean;/** A dialog fills the screen (phones): the office behind it is drawn only now and then. */covered?:boolean};
export class OfficeScene {
 cameraSettings:CameraSettings=(()=>{try{return {...DEFAULT_CAMERA,...JSON.parse(localStorage.getItem('ooooffice.camera-settings')||'{}')};}catch{return DEFAULT_CAMERA;}})();
 ambientAudio=new AmbientAudio();
 syncLift?:typeof import('./render/building-art')['syncLift'];floorKey='';loadingFloor=false;floorGeneration=0;npcRigs=new Map<string,NpcRig>();
 engine:Engine;scene:Scene;camera:FreeCamera;private sun:DirectionalLight;private staticMeshes:AbstractMesh[]=[];art:OfficeArt;players:Player[]=[];myId='';snapshot=emptySnapshot();keys=new Set<string>();stick:Vec={x:0,z:0};rigs=new Map<string,AvatarRig>();cameraMode=Number(localStorage.getItem('ooooffice.camera')||3);yaw=Math.PI;pitch=.22;sprint=false;private touch:{id:number;x:number;y:number}|null=null;private look:(e:MouseEvent)=>void;private capture:(e:MouseEvent)=>void;private touchDown:(e:PointerEvent)=>void;private touchMove:(e:PointerEvent)=>void;private touchUp:(e?:PointerEvent)=>void;private previous=performance.now();private time=0;private frame=0;private low=false;/** Phones and tablets: sharpness follows the frame rate (see sharpness.ts). */private touchScreen=touchScreen();private sharpness=startSharpness(true,devicePixelRatio);private sharpnessAt=0;private sharpnessFrames=0;private disposed=false;/** Development-only measurements (smoothed scene.render() time and draw calls). */private renderMs=0;private drawCalls=0;private drawCallTotal=0;/** When your own character last moved (for settling onto the server position). */private stoppedAt=0;private down:(e:KeyboardEvent)=>void;private up:(e:KeyboardEvent)=>void;private resize:()=>void;private blur:()=>void;private noWheel:(e:WheelEvent)=>void;
 constructor(public canvas:HTMLCanvasElement,public controls:SceneControls){
 this.engine=new Engine(canvas,true,{stencil:true,preserveDrawingBuffer:!this.touchScreen,powerPreference:'high-performance'});this.engine.setHardwareScalingLevel(this.touchScreen?1/drawnPixels(this.sharpness):Math.max(1,devicePixelRatio/1.5));
 this.scene=new Scene(this.engine);this.scene.clearColor=new Color4(.65,.76,.79,1);this.scene.fogMode=Scene.FOGMODE_LINEAR;this.scene.fogColor=Color3.FromHexString('#afc2c4');this.scene.fogStart=110;this.scene.fogEnd=340;
 this.camera=new FreeCamera('locked chase camera',new Vector3(-5,2.05,12.5),this.scene);this.camera.minZ=.08;this.camera.fov=viewAngle(this.aspect());this.camera.inputs.clear();
 // Soft fill from above plus a warm key light that casts the furniture's shadows (see applyShadows). A touch more
 // contrast than the default keeps the pastel palette from looking washed out.
 const sky=new HemisphericLight('soft office fill',new Vector3(.2,1,-.15),this.scene);sky.intensity=.74;sky.groundColor=Color3.FromHexString('#bfc4b6');this.sun=new DirectionalLight('daylight',new Vector3(-.32,-1,.26),this.scene);this.sun.intensity=.5;this.sun.diffuse=Color3.FromHexString('#f7ecd8');this.sun.autoCalcShadowZBounds=true;
 this.scene.imageProcessingConfiguration.contrast=1.12;this.scene.imageProcessingConfiguration.exposure=1.04;
 // Nothing in the 3D view is clicked or hovered through the scene, so skip Babylon's per-pointer picking.
 this.scene.skipPointerMovePicking=true;this.scene.skipPointerDownPicking=true;this.scene.skipPointerUpPicking=true;
 this.art=new OfficeArt(this.scene);
 // Development only: lets the browser console inspect the scene.
 if(import.meta.env.DEV)(window as unknown as {officeScene?:OfficeScene}).officeScene=this;
 this.cameraMode=[1,2,3].includes(this.cameraMode)?this.cameraMode:3;
 this.look=e=>{if(document.pointerLockElement===canvas&&!controls.paused){this.moveLook(e.movementX,e.movementY);}};this.capture=e=>{if(e instanceof PointerEvent&&e.pointerType==='touch')return;if(!controls.paused){try{const request=canvas.requestPointerLock();request?.then(()=>{canvas.dataset.mouseLook='captured';}).catch((error:Error)=>{canvas.dataset.mouseLook='drag';canvas.dataset.lookError=error.name;});}catch{canvas.dataset.mouseLook='drag';}}};this.touchDown=e=>{if(!this.touch&&!controls.paused&&document.pointerLockElement!==canvas){this.touch={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);}};this.touchMove=e=>{if(this.touch?.id===e.pointerId&&!controls.paused&&document.pointerLockElement!==canvas){const sensitivity=e.pointerType==='touch'?.008:.003;this.moveLook(e.clientX-this.touch.x,e.clientY-this.touch.y,sensitivity);this.touch.x=e.clientX;this.touch.y=e.clientY;}};this.touchUp=e=>{if(!e||this.touch?.id===e.pointerId)this.touch=null;};
 this.down=e=>{if(e.defaultPrevented||controls.typing)return;if((e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]')||controls.paused)return;const key=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(key))e.preventDefault();this.keys.add(key);if(e.code==='ShiftLeft')this.keys.add('sprint');if(!e.repeat){if(key==='c')this.setCamera(this.cameraMode%3+1);if(key==='e')controls.interact();if(e.code==='Space')controls.jump();if(key==='1')controls.emote('wave');if(key==='2')controls.emote('groove');if(key==='3')controls.emote('kiss');}};
 this.up=e=>{this.keys.delete(e.key.toLowerCase());if(e.code==='ShiftLeft')this.keys.delete('sprint');};this.blur=()=>{this.keys.clear();this.stick={x:0,z:0};this.touch=null;};this.resize=()=>{this.engine.resize();this.camera.fov=viewAngle(this.aspect());};this.noWheel=e=>e.preventDefault();document.addEventListener('mousemove',this.look);canvas.addEventListener('click',this.capture);canvas.addEventListener('pointerdown',this.touchDown);canvas.addEventListener('pointermove',this.touchMove);canvas.addEventListener('pointerup',this.touchUp);canvas.addEventListener('pointercancel',this.touchUp);
 window.addEventListener('keydown',this.down);window.addEventListener('keyup',this.up);window.addEventListener('blur',this.blur);window.addEventListener('resize',this.resize);canvas.addEventListener('wheel',this.noWheel,{passive:false});this.engine.runRenderLoop(()=>this.render());
 }
 sync(s:Snapshot,id:string){this.snapshot=s;this.myId=id;const old=this.players.find(p=>p.id===id);if(!old){const initial=s.players.find(p=>p.id===id);if(initial)this.yaw=initial.rotation;}// Your own position is predicted here every frame; the server's copy of you is a round trip behind (about 0.2-0.3 s from
 // Manila to the server, so up to 1-2 m when sprinting). Keep the prediction through that; only a real disagreement (a
 // locked door, a teleport) snaps you to the server. Once you have stood still for a moment, settle onto its position.
 if(old?.moving)this.stoppedAt=performance.now();const settled=performance.now()-this.stoppedAt>700;
 this.players=s.players.map(p=>{const drift=old?Math.hypot(p.x-old.x,p.z-old.z):Infinity;if(old&&old.floor===p.floor&&old.inElevator===p.inElevator&&!old.seat&&!old.bed&&p.id===id&&!p.seat&&!p.bed&&drift<2.5&&Math.abs(p.y-old.y)<.6){const k=settled&&drift>.05?.3:0;return {...p,x:old.x+(p.x-old.x)*k,z:old.z+(p.z-old.z)*k,y:old.y,rotation:old.rotation,vy:old.vy,grounded:old.grounded};}return {...p};});for(const[id,rig]of this.rigs)if(!s.players.some(p=>p.id===id)){rig.dispose();this.rigs.delete(id);}}
 async loadFloor(floor:FloorId,cabin:boolean){const key=cabin?'cabin':floor;if(this.floorKey===key)return;this.floorKey=key;this.loadingFloor=true;this.canvas.setAttribute('aria-busy','true');const generation=++this.floorGeneration;const builders=await import('./render/building-art');if(this.disposed||generation!==this.floorGeneration)return;this.syncLift=builders.syncLift;
 for(const rig of this.rigs.values())rig.dispose();this.rigs.clear();for(const rig of this.npcRigs.values())rig.dispose();this.npcRigs.clear();for(const mesh of [...this.scene.meshes])mesh.dispose();for(const node of [...this.scene.transformNodes])node.dispose();for(const mat of [...this.scene.materials])mat.dispose();for(const tex of [...this.scene.textures])tex.dispose();this.sun.getShadowGenerator()?.dispose();this.art=new OfficeArt(this.scene);if(cabin)builders.buildCabin(this.art);else builders.buildFloor(this.art,floor);this.staticMeshes=[...this.scene.meshes];this.applyShadows();this.loadingFloor=false;this.canvas.setAttribute('aria-busy','false');
 }
 moveLook(x:number,y:number,scale=.003){const d=lookDelta(x,y,this.cameraSettings,scale);this.yaw+=d.yaw;this.pitch=Math.max(-.9,Math.min(1.1,this.pitch+d.pitch));}
 setCameraSettings(s:CameraSettings){this.cameraSettings=s;localStorage.setItem('ooooffice.camera-settings',JSON.stringify(s));}
 setCamera(mode:number){this.cameraMode=mode;localStorage.setItem('ooooffice.camera',String(mode));this.controls.cameraChanged?.(mode);}
 /** Every 2.5 s of undisturbed drawing: a little sharper or a little softer, whichever this phone can keep up with. */
 private followFrameRate(now:number){if(this.controls.covered||this.controls.paused||this.loadingFloor||document.hidden){this.sharpnessAt=0;return;}if(!this.sharpnessAt||now-this.sharpnessAt>6000){this.sharpnessAt=now;this.sharpnessFrames=0;return;}this.sharpnessFrames++;if(now-this.sharpnessAt<2500)return;const next=adjustSharpness(this.sharpness,this.sharpnessFrames*1000/(now-this.sharpnessAt));this.sharpnessAt=now;this.sharpnessFrames=0;if(next.step!==this.sharpness.step)this.engine.setHardwareScalingLevel(1/drawnPixels(next));this.sharpness=next;}
 private aspect(){return this.canvas.clientWidth/Math.max(1,this.canvas.clientHeight);}
 setQuality(low:boolean){const changed=low!==this.low;this.low=low;if(this.touchScreen){this.sharpness=startSharpness(low,devicePixelRatio);this.sharpnessAt=0;}this.engine.setHardwareScalingLevel(this.touchScreen?1/drawnPixels(this.sharpness):low?2:Math.max(1,devicePixelRatio/1.5));if(changed)this.applyShadows();}
 /**
  * Soft shadows from the key light. Everything they fall from is static, so the shadow map is drawn once when the floor
  * loads and reused every frame; people keep their soft contact shadows. Off in Low quality and in the lift car.
  */
 private applyShadows(){this.sun.getShadowGenerator()?.dispose();if(this.low||this.floorKey==='cabin'||!this.staticMeshes.length)return;
  const shadows=new ShadowGenerator(2048,this.sun);shadows.usePercentageCloserFiltering=true;shadows.filteringQuality=ShadowGenerator.QUALITY_MEDIUM;shadows.bias=.0012;shadows.normalBias=.015;shadows.darkness=.1;
  const map=shadows.getShadowMap()!;map.refreshRate=RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  const plain=(m:AbstractMesh)=>{const mat=m.material;if(!mat)return false;const subs=mat instanceof MultiMaterial?mat.subMaterials:[mat];return subs.every(x=>!!x&&(x===this.art.solidMaterial()||x.name.startsWith('screen glow')));};
  // Only the floor itself: the city outside would stretch the shadow map over kilometres and blur every shadow away.
  const b=floorConfig(this.floorKey as FloorId).bounds,onFloor=(m:AbstractMesh)=>{const box=m.getBoundingInfo().boundingBox;return box.minimumWorld.x<b.x+b.w/2+1&&box.maximumWorld.x>b.x-b.w/2-1&&box.minimumWorld.z<b.z+b.d/2+1&&box.maximumWorld.z>b.z-b.d/2-1&&box.maximumWorld.x-box.minimumWorld.x<b.w+30&&box.maximumWorld.z-box.minimumWorld.z<b.d+30;};
  for(const m of this.staticMeshes){if(m.isDisposed()||!m.isEnabled(false)||!onFloor(m))continue;if(plain(m)&&!this.art.moving(m))map.renderList!.push(m);if(m.material&&m.material.alpha>=1&&!m.material.name.startsWith('label-'))m.receiveShadows=true;}}
 render(){if(this.disposed)return;const now=performance.now(),dt=Math.min(.06,(now-this.previous)/1000);this.previous=now;this.time+=dt;
 const forward=Number(this.keys.has('w')||this.keys.has('arrowup'))-Number(this.keys.has('s')||this.keys.has('arrowdown'))-this.stick.z;
 const right=Number(this.keys.has('d')||this.keys.has('arrowright'))-Number(this.keys.has('a')||this.keys.has('arrowleft'))+this.stick.x;
 const yaw=this.yaw+(this.cameraMode===2?Math.PI:0);
 const input:MoveInput=(this.controls.paused||this.controls.typing)?{x:0,z:0}:{...relativeInput(forward,right,yaw,this.keys.has('sprint')||this.sprint),heading:this.cameraMode===1?yaw:undefined};
 const updated=this.controls.onStep(dt,input);const me=this.players.find(p=>p.id===this.myId);if(me&&updated&&me!==updated)Object.assign(me,updated);
 if(me){void this.loadFloor(me.floor,me.inElevator);if(this.loadingFloor){this.scene.render();return;}
 const eye=me.y+(me.seat?1.28:me.bed?.9:1.65),target=new Vector3(me.x,me.y+(me.seat?1.05:me.bed?.4:1.12),me.z);let position:Vector3,lookAt=target;
 if(this.cameraMode===1){position=new Vector3(me.x,eye,me.z);lookAt=position.add(new Vector3(Math.sin(this.yaw)*Math.cos(this.pitch),-Math.sin(this.pitch),Math.cos(this.yaw)*Math.cos(this.pitch)));}
 else if(me.bed){const c=chaseCamera(me);position=new Vector3(c.position.x,c.position.y,c.position.z);lookAt=new Vector3(c.target.x,c.target.y,c.target.z);}
 else{const sign=this.cameraMode===2?1:-1;position=target.add(new Vector3(Math.sin(this.yaw)*3.5*Math.cos(this.pitch)*sign,3.5*Math.sin(this.pitch),Math.cos(this.yaw)*3.5*Math.cos(this.pitch)*sign));position.y=Math.max(.3,Math.min(3.02,position.y));for(let t=.06;t<=1;t+=.025){const q=Vector3.Lerp(target,position,t);if((me.inElevator?(Math.abs(q.x)>1.85||Math.abs(q.z)>1.85):me.floor==='3'?cameraBlocked(q):floorWalls(me.floor).some(w=>inside(q,w,.15)))||Object.entries(this.snapshot.doors).some(([id,d])=>d.closed&&doorRects(id).some(r=>inside(q,r,.12)))){position=Vector3.Lerp(target,position,Math.max(.04,t-.035));break;}}}
 this.camera.position=position;this.camera.setTarget(lookAt);
 }
 for(const p of this.players){let rig=this.rigs.get(p.id);if(rig&&rig.appearance!==JSON.stringify([p.avatar,p.name,p.department,p.role,p.approved])){rig.dispose();this.rigs.delete(p.id);rig=undefined;}if(!rig){rig=new AvatarRig(this.art,p,this.myId);this.rigs.set(p.id,rig);}rig.update(p,this.time,dt,this.myId,me,this.frame);rig.root.setEnabled(!(p.id===this.myId&&this.cameraMode===1)&&rig.root.isEnabled());rig.shadow.setEnabled(!(p.id===this.myId&&this.cameraMode===1)&&rig.shadow.isEnabled());rig.fade(Vector3.Distance(this.camera.position,new Vector3(p.x,p.y+1.1,p.z))<(p.id===this.myId?1.9:.85));}
 if(me){for(const n of this.snapshot.npcs){let rig=this.npcRigs.get(n.id);if(!rig){rig=new NpcRig(this.art,n);this.npcRigs.set(n.id,rig);}rig.update(n,this.time,dt,me,this.frame,this.snapshot.elevator.now);}for(const[id,rig]of this.npcRigs)if(!this.snapshot.npcs.some(n=>n.id===id)){rig.dispose();this.npcRigs.delete(id);}}if(me)this.ambientAudio.update(this.snapshot,me);if(me)this.syncLift?.(this.art,this.snapshot.elevator,me.floor,me.inElevator);this.art.syncSigns();this.art.syncDoors(this.snapshot.doors);this.art.animate(this.time,this.low);if(this.touchScreen)this.followFrameRate(now);if(++this.frame%60===0){this.controls.onFps(Math.round(this.engine.getFps()));if(import.meta.env.DEV)this.canvas.dataset.renderMetrics=JSON.stringify({floor:this.floorKey,low:this.low,fps:this.engine.getFps(),frameMs:this.engine.getDeltaTime(),renderMs:+this.renderMs.toFixed(2),drawCalls:this.drawCalls,meshes:this.scene.meshes.length,activeMeshes:this.scene.getActiveMeshes().length,materials:this.scene.materials.length,textures:this.scene.textures.length});}
 if(this.controls.covered&&this.frame%6)return;if(import.meta.env.DEV){const t0=performance.now();this.scene.render();this.renderMs+=(performance.now()-t0-this.renderMs)*.05;const calls=(this.engine as unknown as {_drawCalls:{current:number}})._drawCalls.current;this.drawCalls=calls-this.drawCallTotal;this.drawCallTotal=calls;}else this.scene.render();
 }
 dispose(){this.disposed=true;this.ambientAudio.dispose();this.engine.stopRenderLoop();window.removeEventListener('keydown',this.down);window.removeEventListener('keyup',this.up);window.removeEventListener('blur',this.blur);window.removeEventListener('resize',this.resize);this.canvas.removeEventListener('wheel',this.noWheel);document.removeEventListener('mousemove',this.look);this.canvas.removeEventListener('click',this.capture);this.canvas.removeEventListener('pointerdown',this.touchDown);this.canvas.removeEventListener('pointermove',this.touchMove);this.canvas.removeEventListener('pointerup',this.touchUp);this.canvas.removeEventListener('pointercancel',this.touchUp);if(document.pointerLockElement===this.canvas)document.exitPointerLock();this.scene.dispose();this.engine.dispose();}
}
