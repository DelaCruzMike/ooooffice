import {touchScreen} from './device';
import {useEffect,useRef} from 'react';
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {Camera} from '@babylonjs/core/Cameras/camera';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {Vector3,Quaternion} from '@babylonjs/core/Maths/math.vector';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer';
import {Color3,Color4} from '@babylonjs/core/Maths/math.color';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {poolAim} from '../shared/aim';
import {POCKETS,HEAD_STRING,HEAD_SPOT,FOOT_SPOT,BALL_R,type PoolGame} from '../shared/sports';

export const BALL_COLORS=['#f4f1e6','#e2b33c','#2f62b4','#c8403a','#6d3f98','#e07a32','#2f8a55','#8e3a2c','#1d2324','#e2b33c','#2f62b4','#c8403a','#6d3f98','#e07a32','#2f8a55','#8e3a2c'];
export type TablePoint={x:number;z:number};
export type PoolTableProps={game:PoolGame;angle:number;pull:number;aiming:boolean;cue:TablePoint|null;cueValid:boolean;showHand:boolean;callPockets:boolean;called:number|null;legal:(id:number)=>boolean;onPointer?:(kind:'down'|'move'|'up',p:TablePoint)=>void;onWheel?:(delta:number)=>void};
/** Half extents of the wooden frame plus a margin: the camera always fits this box. */
const FIT={x:2.12,z:1.18};

/**
 * Top-down 8-ball table. Screen right is +x (the foot of the table, where the rack sits) and screen up is +z,
 * so table coordinates map linearly to the canvas. On a canvas taller than wide (an upright phone) the table is turned a
 * quarter: screen up is +x, with the rack at the top, and screen right is -z. The cue, guideline and pocket markers are only drawn for the shooter.
 */
export default function PoolTable(props:PoolTableProps){const canvas=useRef<HTMLCanvasElement>(null),state=useRef(props),view=useRef({right:FIT.x,top:FIT.z,upright:false}),pressed=useRef<number|null>(null);state.current=props;
 useEffect(()=>{if(!canvas.current)return;const engine=new Engine(canvas.current,true,{preserveDrawingBuffer:true});if(touchScreen())engine.setHardwareScalingLevel(1/Math.min(2,devicePixelRatio));const scene=new Scene(engine);scene.clearColor=new Color4(0,0,0,0);scene.detachControl();
  const camera=new FreeCamera('pool camera',new Vector3(0,6,0),scene);camera.rotation.set(Math.PI/2,0,0);camera.mode=Camera.ORTHOGRAPHIC_CAMERA;camera.minZ=.1;camera.maxZ=20;camera.inputs.clear();
  const hemi=new HemisphericLight('pool fill',new Vector3(0,1,0),scene);hemi.intensity=.78;hemi.groundColor=new Color3(.25,.25,.25);
  const sun=new DirectionalLight('pool key',new Vector3(-.35,-1,.45),scene);sun.intensity=.55;
  const mats=new Map<string,StandardMaterial>(),mat=(color:string,alpha=1,shine=0,glow=false)=>{const key=`${color}${alpha}${shine}${glow}`;let m=mats.get(key);if(!m){m=new StandardMaterial(key,scene);m.diffuseColor=Color3.FromHexString(color);m.specularColor=new Color3(shine,shine,shine);m.specularPower=48;m.alpha=alpha;if(glow){m.emissiveColor=Color3.FromHexString(color);m.disableLighting=true;}mats.set(key,m);}return m;};
  const box=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,m:StandardMaterial,parent?:TransformNode)=>{const b=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);b.position.set(x,y,z);b.material=m;b.isPickable=false;if(parent)b.parent=parent;return b;};
  const disc=(name:string,x:number,y:number,z:number,r:number,m:StandardMaterial,parent?:TransformNode)=>{const d=MeshBuilder.CreateDisc(name,{radius:r,tessellation:28},scene);d.rotation.x=Math.PI/2;d.position.set(x,y,z);d.material=m;d.isPickable=false;if(parent)d.parent=parent;return d;};
  const ring=(name:string,diameter:number,thickness:number,m:StandardMaterial)=>{const t=MeshBuilder.CreateTorus(name,{diameter,thickness,tessellation:40},scene);t.material=m;t.isPickable=false;return t;};

  // Table: walnut frame, felt, cushions that match the physics rails, pockets, sights, head string and spots.
  box('frame',0,0,0,4.1,.08,2.25,mat('#6a4630',1,.15));box('frame inlay',0,.041,0,4.02,.002,2.17,mat('#7d5539',1,.1));
  box('felt',0,.046,0,3.62,.01,1.72,mat('#2f7d5c'));
  const cushion=mat('#256548');for(const z of[-1,1])for(const x of[-1,1])box('long cushion',x*.9,.058,z*.895,1.48,.012,.07,cushion);for(const x of[-1,1])box('short cushion',x*1.845,.058,0,.07,.012,1.38,cushion);
  for(const [i,p] of POCKETS.entries()){disc('pocket rim',p.x,.064,p.z,i%3===1?.108:.118,mat('#3b2a1f'));disc('pocket',p.x,.066,p.z,i%3===1?.088:.098,mat('#0d1311'));}
  const sight=mat('#efe6cf',1,0,true);for(const z of[-1,1])for(const x of[-1.35,-.9,-.45,.45,.9,1.35])disc('sight',x,.043,z*1.03,.014,sight);for(const x of[-1,1])for(const z of[-.43,0,.43])disc('sight',x*1.975,.043,z,.014,sight);
  box('head string',HEAD_STRING,.052,0,.006,.002,1.7,mat('#e8efe4',.3,0,true));disc('head spot',HEAD_SPOT.x,.052,HEAD_SPOT.z,.012,mat('#e8efe4',.45,0,true));disc('foot spot',FOOT_SPOT.x,.052,FOOT_SPOT.z,.012,mat('#e8efe4',.45,0,true));
  const kitchen=box('kitchen',(-1.8+HEAD_STRING)/2,.053,0,1.8+HEAD_STRING,.002,1.7,mat('#f6f0c8',.12,0,true));

  // Balls: glossy spheres painted like real ones (stripes are white with a coloured band, every object ball carries its
  // number on opposite sides). Each ball turns as it travels, so you can see it roll.
  const shadow=new StandardMaterial('ball shadow',scene);{const tex=new DynamicTexture('ball shadow tex',{width:64,height:64},scene,false),ctx=tex.getContext() as CanvasRenderingContext2D,grad=ctx.createRadialGradient(32,32,6,32,32,31);grad.addColorStop(0,'rgba(0,0,0,.5)');grad.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);tex.update();tex.hasAlpha=true;shadow.diffuseTexture=tex;shadow.opacityTexture=tex;shadow.disableLighting=true;shadow.emissiveColor=Color3.Black();}
  /**
   * The ball's surface as an equirectangular map: at the equator a pixel is the same angle across and down, so the number
   * circles stay round. The sphere maps the canvas turned half way round at the number, so the digits are drawn turned
   * too and read upright when the ball rests number up.
   */
  const skin=(id:number)=>{const tex=new DynamicTexture('ball skin '+id,{width:256,height:128},scene,true),ctx=tex.getContext() as CanvasRenderingContext2D;
   ctx.fillStyle=id>8?'#f4f1e6':BALL_COLORS[id];ctx.fillRect(0,0,256,128);if(id>8){ctx.fillStyle=BALL_COLORS[id];ctx.fillRect(0,40,256,48);}
   if(id>0)for(const u of[64,192]){ctx.fillStyle='#fbf8ee';ctx.beginPath();ctx.arc(u,64,17,0,Math.PI*2);ctx.fill();ctx.fillStyle='#1c2220';ctx.font=`700 ${id>9?18:22}px sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.save();ctx.translate(u,64);ctx.rotate(Math.PI);ctx.fillText(String(id),0,1);ctx.restore();}
   tex.update();const m=new StandardMaterial('ball '+id,scene);m.diffuseTexture=tex;m.specularColor=new Color3(.55,.55,.55);m.specularPower=48;return m;};
  const nodes=new Map<number,{root:TransformNode;spin:TransformNode}>();let rest=Quaternion.Identity();
  for(let id=0;id<16;id++){const root=new TransformNode('ball '+id,scene),spin=new TransformNode('ball spin '+id,scene);spin.parent=root;
   const s=MeshBuilder.CreatePlane('shadow',{size:BALL_R*3},scene);s.rotation.x=Math.PI/2;s.position.set(.012,-BALL_R+.003,-.016);s.material=shadow;s.parent=root;s.isPickable=false;
   const body=MeshBuilder.CreateSphere('ball body',{diameter:BALL_R*2,segments:18},scene);body.material=skin(id);body.parent=spin;body.isPickable=false;
   // Resting pose: turn the ball so one number faces the camera above the table.
   if(id===1){const uv=body.getVerticesData(VertexBuffer.UVKind)!,pos=body.getVerticesData(VertexBuffer.PositionKind)!;let best=0,dist=Infinity;for(let i=0;i<uv.length/2;i++){const d=Math.hypot(uv[i*2]-.25,uv[i*2+1]-.5);if(d<dist){dist=d;best=i;}}
    const from=new Vector3(pos[best*3],pos[best*3+1],pos[best*3+2]).normalize();rest=new Quaternion();Quaternion.FromUnitVectorsToRef(from,Vector3.Up(),rest);}
   root.position.set(0,.106,0);nodes.set(id,{root,spin});}
  for(const {spin} of nodes.values())spin.rotationQuaternion=rest.clone();
  /** Rolling without slipping: a move of d turns the ball by |d| / r about the horizontal axis at right angles to the move. */
  const placed=new Set<number>();
  const roll=(spin:TransformNode,dx:number,dz:number)=>{const d=Math.hypot(dx,dz);if(d<1e-5)return;
   const turn=Quaternion.RotationAxis(new Vector3(dz/d,0,-dx/d),d/BALL_R);spin.rotationQuaternion=turn.multiply(spin.rotationQuaternion!);};

  // Shooter overlays: cue stick, guideline, ghost ball, object/deflection lines, ball-in-hand ring and pocket call markers.
  const white=mat('#ffffff',.9,0,true),warn=mat('#ff6b5b',.95,0,true),gold=mat('#f5c542',.95,0,true);
  const line=(name:string)=>{const l=box(name,0,.16,0,.007,.002,1,white);return l;};const aimLine=line('aim line'),objectLine=line('object line'),tangentLine=line('deflection line');
  const ghost=ring('ghost ball',BALL_R*2,.007,white);const ghostWarn=ring('ghost warn',BALL_R*2,.009,warn);const cross=[box('x1',0,.161,0,.007,.002,BALL_R*1.4,warn),box('x2',0,.161,0,.007,.002,BALL_R*1.4,warn)];
  const hand=ring('ball in hand',BALL_R*2.9,.01,white),handBad=ring('ball in hand blocked',BALL_R*2.9,.012,warn);
  const markers=POCKETS.map(p=>{const m=ring('pocket call',.27,.014,gold);m.position.set(p.x,.17,p.z);return m;}),calledDot=disc('called pocket',0,.172,0,.07,gold);
  const cueRoot=new TransformNode('cue stick',scene),stick=new TransformNode('cue pull',scene);stick.parent=cueRoot;const seg=(name:string,from:number,length:number,d0:number,d1:number,color:string)=>{const c=MeshBuilder.CreateCylinder(name,{height:length,diameterTop:d0,diameterBottom:d1,tessellation:14},scene);c.rotation.x=Math.PI/2;c.position.z=-(from+length/2);c.material=mat(color,1,.3);c.parent=stick;c.isPickable=false;return c;};
  seg('cue tip',0,.012,.019,.019,'#4f86c6');seg('ferrule',.012,.025,.02,.02,'#f2ede0');seg('shaft',.037,.95,.021,.03,'#e7c99a');seg('joint',.987,.03,.031,.031,'#2c2c2c');seg('butt',1.017,.5,.031,.04,'#5a2f1d');seg('wrap',1.2,.25,.041,.041,'#232323');cueRoot.position.y=.2;

  const place=(m:Mesh,from:TablePoint,dir:TablePoint,length:number)=>{m.setEnabled(length>.004);m.position.x=from.x+dir.x*length/2;m.position.z=from.z+dir.z*length/2;m.rotation.y=Math.atan2(dir.x,dir.z);m.scaling.z=length;};
  // Development only: lets the browser console inspect the table.
  if(import.meta.env.DEV)(window as unknown as {poolScene?:Scene}).poolScene=scene;
  engine.runRenderLoop(()=>{const s=state.current,g=s.game,t=performance.now()/1000;
   for(const b of g.balls){const {root:n,spin}=nodes.get(b.id)!;const at=b.id===0&&s.cue?s.cue:b;n.setEnabled(b.pocket===null||b.id===0&&!!s.cue);if(b.id===0&&s.cue)n.position.set(at.x,.106,at.z);else{const gap=Math.hypot(at.x-n.position.x,at.z-n.position.z);
     // A ball that appears or is re-racked jumps into place, numbers up; otherwise it glides and rolls the way it moves.
     if(!placed.has(b.id)||gap>1.2){n.position.set(at.x,.106,at.z);spin.rotationQuaternion=rest.clone();placed.add(b.id);}else{const dx=(at.x-n.position.x)*.45,dz=(at.z-n.position.z)*.45;n.position.x+=dx;n.position.z+=dz;roll(spin,dx,dz);}}}
   const cue=s.cue||g.balls[0],aim=s.aiming?poolAim(g,s.angle,cue):null,dir={x:Math.cos(s.angle),z:Math.sin(s.angle)};
   const ok=!!aim&&(aim.hit===null||s.legal(aim.hit));
   aimLine.setEnabled(!!aim);ghost.setEnabled(!!aim&&ok);ghostWarn.setEnabled(!!aim&&!ok);for(const c of cross)c.setEnabled(!!aim&&!ok);objectLine.setEnabled(false);tangentLine.setEnabled(false);
   if(aim){place(aimLine,cue,dir,Math.max(0,aim.distance-BALL_R));for(const m of[ghost,ghostWarn])m.position.set(aim.x,.16,aim.z);cross.forEach((c,i)=>{c.position.set(aim.x,.161,aim.z);c.rotation.y=(i?1:-1)*Math.PI/4;});
    if(ok&&aim.object&&aim.tangent){const ball=g.balls.find(b=>b.id===aim.hit)!,share=Math.hypot(aim.object.x,aim.object.z),side=Math.hypot(aim.tangent.x,aim.tangent.z);
     if(share>.01)place(objectLine,ball,{x:aim.object.x/share,z:aim.object.z/share},.12+.5*share);if(side>.01)place(tangentLine,aim,{x:aim.tangent.x/side,z:aim.tangent.z/side},.08+.28*side);}}
   cueRoot.setEnabled(s.aiming);cueRoot.position.x=cue.x;cueRoot.position.z=cue.z;cueRoot.rotation.y=Math.atan2(dir.x,dir.z);stick.position.z=-(BALL_R+.015+s.pull*.42);
   const pulse=1+Math.sin(t*5)*.06;hand.setEnabled(s.showHand&&s.cueValid);handBad.setEnabled(s.showHand&&!s.cueValid);for(const h of[hand,handBad]){h.position.set(cue.x,.165,cue.z);h.scaling.setAll(pulse);}
   kitchen.setEnabled(s.showHand&&g.inHand==='kitchen');
   markers.forEach((m,i)=>{m.setEnabled(s.callPockets&&s.called!==i);m.scaling.setAll(1+Math.sin(t*4+i)*.08);});calledDot.setEnabled(s.callPockets&&s.called!==null);if(s.called!==null){const p=POCKETS[s.called];calledDot.position.set(p.x,.172,p.z);}
   scene.render();});
  const resize=()=>{engine.resize();const aspect=engine.getRenderWidth()/Math.max(1,engine.getRenderHeight());const upright=aspect<1,across=upright?FIT.z:FIT.x,down=upright?FIT.x:FIT.z,right=aspect>across/down?down*aspect:across,top=right/aspect;
   if(upright!==view.current.upright){camera.rotation.y=upright?Math.PI/2:0;rest=Quaternion.RotationAxis(Vector3.Up(),upright?Math.PI/2:-Math.PI/2).multiply(rest);placed.clear();}Object.assign(camera,{orthoLeft:-right,orthoRight:right,orthoTop:top,orthoBottom:-top});view.current={right,top,upright};};
  resize();const observer=new ResizeObserver(resize);observer.observe(canvas.current);return()=>{observer.disconnect();scene.dispose();engine.dispose();};},[]);
 const point=(e:React.PointerEvent<HTMLCanvasElement>)=>{const r=e.currentTarget.getBoundingClientRect(),{right,top,upright}=view.current,across=((e.clientX-r.left)/r.width*2-1)*right,up=(1-(e.clientY-r.top)/r.height*2)*top;return upright?{x:up,z:-across}:{x:across,z:up};};
 return <canvas ref={canvas} className="pool-canvas" style={{touchAction:'none'}} aria-label="Eight-ball table seen from above"
  onPointerDown={e=>{if(!props.onPointer)return;e.currentTarget.setPointerCapture(e.pointerId);pressed.current=e.pointerId;props.onPointer('down',point(e));}}
  onPointerMove={e=>{if(props.onPointer&&pressed.current===e.pointerId)props.onPointer('move',point(e));}}
  onPointerUp={e=>{if(pressed.current!==e.pointerId)return;pressed.current=null;props.onPointer?.('up',point(e));}}
  onPointerCancel={e=>{if(pressed.current!==e.pointerId)return;pressed.current=null;props.onPointer?.('up',point(e));}}
  onWheel={e=>props.onWheel?.(e.deltaY)}/>;
}
