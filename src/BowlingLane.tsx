import {touchScreen} from './device';
import {useEffect,useRef} from 'react';
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera';
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {Vector3,Quaternion} from '@babylonjs/core/Maths/math.vector';
import {Color3,Color4} from '@babylonjs/core/Maths/math.color';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {BowlingGame} from '../shared/sports';

/**
 * Bowling lane seen from behind the bowler, as in classic bowling games. Values are in screen terms:
 * `x` and `angle` are positive to the right. The camera looks down -z, so screen right is world -x.
 * While the ball rolls the camera follows it down to the pins.
 */
export default function BowlingLane({game,x,angle,showArrow,onPointer}:{game:BowlingGame;x:number;angle:number;showArrow:boolean;onPointer?:(kind:'down'|'move'|'up',dx:number)=>void}){const canvas=useRef<HTMLCanvasElement>(null),state=useRef({game,x,angle,showArrow});state.current={game,x,angle,showArrow};const press=useRef<{id:number;x:number}|null>(null);
 useEffect(()=>{if(!canvas.current)return;const engine=new Engine(canvas.current,true,{preserveDrawingBuffer:true});if(touchScreen())engine.setHardwareScalingLevel(1/Math.min(2,devicePixelRatio));const scene=new Scene(engine);scene.clearColor=new Color4(.09,.12,.12,1);scene.detachControl();
  const camera=new ArcRotateCamera('lane camera',Math.PI/2,1.31,5.4,new Vector3(0,.2,1.1),scene);camera.inputs.clear();camera.minZ=.05;
  const hemi=new HemisphericLight('lane fill',new Vector3(0,1,.2),scene);hemi.intensity=.7;hemi.groundColor=new Color3(.2,.2,.22);const key=new DirectionalLight('lane key',new Vector3(.2,-1,-.5),scene);key.intensity=.6;
  const mats=new Map<string,StandardMaterial>(),mat=(color:string,shine=0,glow=false,alpha=1)=>{const k=color+shine+glow+alpha;let m=mats.get(k);if(!m){m=new StandardMaterial(k,scene);m.diffuseColor=Color3.FromHexString(color);m.specularColor=new Color3(shine,shine,shine);m.specularPower=64;m.alpha=alpha;if(glow){m.emissiveColor=Color3.FromHexString(color);m.disableLighting=true;}mats.set(k,m);}return m;};
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,m:StandardMaterial,parent?:TransformNode)=>{const b=MeshBuilder.CreateBox('lane part',{width:w,height:h,depth:d},scene);b.position.set(x,y,z);b.material=m;b.isPickable=false;if(parent)b.parent=parent;return b;};
  // Lane: maple boards, foul line, approach dots, targeting arrows, pin deck, gutters, kickbacks and the pit.
  box(0,-.1,0,2.06,.2,10.4,mat('#d9b47a',.35));for(let i=-19;i<=19;i+=2)box(i*.0515,.0005,0,.003,.001,10.4,mat('#c49b62'));
  box(0,-.098,6.6,2.6,.2,3,mat('#c9a56f',.2));box(0,.002,4.45,2.06,.004,.03,mat('#b8403a',0,true));
  for(const [i,dx] of [-.6,-.3,0,.3,.6].entries()){const d=MeshBuilder.CreateDisc('approach dot '+i,{radius:.025,tessellation:12},scene);d.rotation.x=Math.PI/2;d.position.set(dx,.003,3.35);d.material=mat('#5a3f2a');}
  for(let i=-3;i<=3;i++){const a=MeshBuilder.CreateDisc('target arrow',{radius:.07,tessellation:3},scene);a.rotation.set(Math.PI/2,0,-Math.PI/2);a.scaling.x=1.6;a.position.set(i*.26,.003,1.4+Math.abs(i)*.18);a.material=mat('#5a3f2a');}
  box(0,.001,-3.1,2.06,.002,1.9,mat('#e6c896',.3));for(const s of[-1,1]){box(s*1.17,-.07,0,.24,.06,10.4,mat('#4b5654',.3));box(s*1.32,.25,-3.4,.06,.7,2.4,mat('#2f3a3a'));}
  box(0,-.3,-4.6,2.6,.2,1.2,mat('#15191a'));box(0,.6,-5.2,2.7,1.3,.1,mat('#20302d'));box(0,1.15,-5.13,2.7,.18,.02,mat('#6f8a57',0,true));
  // Pins: lathe-turned with two red neck bands, centred where the physics puts each pin.
  const profile=[[0,-.28],[.032,-.28],[.06,-.24],[.083,-.13],[.084,-.08],[.07,.0],[.042,.08],[.036,.12],[.046,.18],[.044,.23],[.025,.27],[0,.28]].map(([r,y])=>new Vector3(r,y,0));
  const nodes=new Map<number,TransformNode>();for(const p of game.pins){const root=new TransformNode('pin '+p.id,scene),body=MeshBuilder.CreateLathe('pin',{shape:profile,tessellation:18},scene);body.material=mat('#f4f1e8',.6);body.parent=root;for(const y of[.085,.115]){const band=MeshBuilder.CreateCylinder('band',{diameter:.084-(y-.085)*.4,height:.014,tessellation:18},scene);band.position.y=y;band.material=mat('#c23a32',.4);band.parent=root;}root.position.set(p.x,p.y,p.z);nodes.set(p.id,root);}
  // Ball with finger holes, and the aiming arrow on the lane.
  const ball=new TransformNode('bowling ball',scene),sphere=MeshBuilder.CreateSphere('ball',{diameter:.42,segments:20},scene);sphere.material=mat('#3e5d9c',.8);sphere.parent=ball;for(const [hx,hy] of [[-.05,.04],[.05,.04],[0,-.06]]){const h=MeshBuilder.CreateCylinder('finger hole',{diameter:.045,height:.03,tessellation:10},scene);h.rotation.x=Math.PI/2;h.position.set(hx,.06+hy,.2);h.material=mat('#141a24');h.parent=ball;}ball.position.set(0,.21,4.1);
  const arrow=new TransformNode('aim arrow',scene),glow=mat('#ffe27a',0,true,.9);box(0,.006,-.95,.035,.004,1.5,glow,arrow);const head=MeshBuilder.CreateDisc('arrow head',{radius:.12,tessellation:3},scene);head.rotation.set(Math.PI/2,0,-Math.PI/2);head.position.set(0,.007,-1.78);head.material=glow;head.parent=arrow;
  let follow=1.1;
  engine.runRenderLoop(()=>{const s=state.current,g=s.game,rolling=g.phase==='rolling';
   for(const p of g.pins){const n=nodes.get(p.id)!;n.setEnabled(!p.down);n.position.copyFrom(Vector3.Lerp(n.position,new Vector3(p.x,p.y,p.z),.45));n.rotationQuaternion=Quaternion.Slerp(n.rotationQuaternion||Quaternion.Identity(),new Quaternion(p.qx,p.qy,p.qz,p.qw),.45);}
   const target=rolling?g.ball:{x:-s.x,y:.21,z:4.1},prevZ=ball.position.z;ball.position.copyFrom(Vector3.Lerp(ball.position,new Vector3(target.x,Math.max(.21,target.y),target.z),.45));ball.rotation.x=rolling?ball.rotation.x+(ball.position.z-prevZ)/.21:0;ball.setEnabled(!rolling||Math.abs(g.ball.x)<1.3);
   arrow.setEnabled(s.showArrow&&!rolling);arrow.position.set(-s.x,.0,3.9);arrow.rotation.y=s.angle;
   follow+=((rolling?Math.max(-2.4,Math.min(1.1,g.ball.z-2.2)):1.1)-follow)*.06;camera.target.set(0,.2,follow);camera.radius+=((rolling?4.6:5.4)-camera.radius)*.06;
   scene.render();});
  const resize=()=>engine.resize();const observer=new ResizeObserver(resize);observer.observe(canvas.current);return()=>{observer.disconnect();scene.dispose();engine.dispose();};},[]);// eslint-disable-line react-hooks/exhaustive-deps
 return <canvas ref={canvas} className="bowling-canvas" style={{touchAction:'none'}} aria-label="Bowling lane"
  onPointerDown={e=>{if(!onPointer)return;e.currentTarget.setPointerCapture(e.pointerId);press.current={id:e.pointerId,x:e.clientX};onPointer('down',0);}}
  onPointerMove={e=>{if(!onPointer||press.current?.id!==e.pointerId)return;const r=e.currentTarget.getBoundingClientRect();onPointer('move',(e.clientX-press.current.x)/r.width);}}
  onPointerUp={e=>{if(!onPointer||press.current?.id!==e.pointerId)return;const r=e.currentTarget.getBoundingClientRect(),dx=(e.clientX-press.current.x)/r.width;press.current=null;onPointer('up',dx);}}/>;
}
