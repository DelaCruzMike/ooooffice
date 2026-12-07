import {lobbyFurniture} from './lobby-art';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import {glass,decorateFloor,cityBackdrop} from './office-life';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/instancedMesh';
import '@babylonjs/core/Materials/multiMaterial';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {FLOORS,floorConfig,floorRooms,floorWalls,floorFurniture,floorSeats,floorAreas,floorAuditorium,isExteriorWall,liftFacing,IT_GLASS_OFFICES,type FloorId} from '../../shared/building';
import {entrance,doorPositions,type Furniture,type Seat,type Snapshot} from '../../shared/world';
import {auditoriumSpec} from '../../shared/department-interiors';
import {DOOR_MS} from '../../shared/elevator';
import type {OfficeArt} from './art';
/** Rooms whose desk chairs are drawn as instances of one chair. */
const CROWD_ROOMS=['sales-production','sales-qa'];
const INSTANCED_DESKS=['callDesk','qaDesk','tlDesk'];
type Placed={x:number;y?:number;z:number;rotation?:number};
/** Builds one piece from parts, merges it into a single multi-material mesh and stamps an instance wherever it is needed. */
function stamp(a:OfficeArt,name:string,build:(root:TransformNode)=>void,items:Placed[]){if(!items.length)return;
 const root=new TransformNode(name,a.scene);build(root);const parts=root.getChildMeshes(false).filter((m):m is Mesh=>m instanceof Mesh);
 const template=Mesh.MergeMeshes(parts,true,true,undefined,false,true);root.dispose();if(!template)return;template.name=name;template.isPickable=false;
 const [first,...rest]=items;template.position.set(first.x,first.y??0,first.z);template.rotation.y=first.rotation??0;
 for(const it of rest){const copy=template.createInstance(name);copy.position.set(it.x,it.y??0,it.z);copy.rotation.y=it.rotation??0;copy.isPickable=false;}}
/**
 * Open-plan desks, built facing local -z (the seat side) with the partition on +z, all with monitors the size of the Social
 * Media editors' (0.85 m wide): callDesk — call-centre cubicle with purple and red panels and two monitors; qaDesk — grey
 * cubicle with four monitors in a 2 x 2 array on a pole; tlDesk — the team lead's bar-height desk at the head of a row, in
 * the row's colours, two monitors facing the lead.
 */
const PURPLE='#4b3f73',RED='#b8463d',CAP='#c9cdc9';
function instancedDesks(a:OfficeArt,furniture:Furniture[],seats:Seat[]){
 const of=(kind:string)=>furniture.filter(f=>f.kind===kind).map(f=>({x:f.x,z:f.z,rotation:f.rotation}));
 const top=(root:TransformNode,w:number,d:number,y:number,color:string)=>{a.box('desk top',0,y,0,w,.04,d,color,root);for(const s of[-1,1])a.box('desk leg panel',s*(w/2-.04),y/2,0,.04,y-.02,d-.08,'#8f9a99',root);a.box('keyboard',0,y+.025,-.17,.5,.02,.16,'#dddccd',root);a.box('mouse',.38,y+.025,-.17,.06,.02,.1,'#3b4648',root);};
 const screen=(root:TransformNode,x:number,y:number,z:number)=>{a.box('monitor casing',x,y,z,.85,.59,.05,'#29383b',root);a.box('monitor screen',x,y,z-.027,.78,.51,.005,'#a6c4c8',root);for(let i=0;i<3;i++)a.box('screen interface',x-.12,y+.14-i*.12,z-.031,.42,.018,.004,i%2?'#e4e8dd':'#5e888c',root);};
 const stand=(root:TransformNode,x:number,desk:number,z:number,h:number)=>{a.box('monitor stand foot',x,desk+.015,z,.3,.03,.22,'#40494a',root);a.box('monitor stem',x,desk+h/2,z+.04,.05,h,.05,'#40494a',root);};
 /** Two-tone panel (purple below, red above) between heights y0 and y1, split at `split`. */
 const panel=(root:TransformNode,x:number,z:number,w:number,d:number,y0:number,split:number,y1:number)=>{a.box('partition lower',x,(y0+split)/2,z,w,split-y0,d,PURPLE,root);a.box('partition upper',x,(split+y1)/2,z,w,y1-split,d,RED,root);a.box('partition cap',x,y1+.01,z,w+(w>d?.02:.03),.03,d+(w>d?.03:.02),CAP,root);};
 stamp(a,'call desk',root=>{const w=2,d=.8,y=.74;top(root,w,d,y,'#d9c6a5');panel(root,0,d/2+.025,w,.05,0,.75,1.5);panel(root,w/2,0,.04,d,0,.75,1.5);
  for(const s of[-1,1]){stand(root,s*.455,y+.02,.2,.3);screen(root,s*.455,1.34,.2);}a.box('headset',-.75,y+.05,-.05,.16,.06,.14,'#2b3132',root);},of('callDesk'));
 stamp(a,'four-monitor QA desk',root=>{const w=2,d=.85,y=.74;top(root,w,d,y,'#d4c8ad');
  a.box('partition',0,.75,d/2+.025,w,1.5,.05,'#9aa7a8',root);a.box('partition cap',0,1.51,d/2+.025,w+.02,.03,.07,CAP,root);a.box('side panel',w/2,.75,0,.04,1.5,d,'#9aa7a8',root);
  a.box('monitor pole',0,(y+2.3)/2,.3,.06,2.3-y,.06,'#40494a',root);a.box('monitor pole foot',0,y+.015,.3,.35,.03,.25,'#40494a',root);for(const row of[0,1])a.box('monitor arm',0,1.34+row*.6,.29,1.2,.05,.04,'#40494a',root);
  for(const row of[0,1])for(const s of[-1,1])screen(root,s*.455,1.34+row*.6,.24);},of('qaDesk'));
 // Team lead: bar-height desk in the rows' colours, the front panel on the row side.
 stamp(a,'team lead desk',root=>{const w=2.2,d=.8,y=1.05;a.box('high desk top',0,y,0,w,.05,d,'#d9c6a5',root);panel(root,0,d/2-.02,w,.04,0,.6,y-.03);for(const s of[-1,1])panel(root,s*(w/2-.02),0,.04,d,0,.6,y-.03);
  for(const s of[-1,1]){stand(root,s*.455,y+.025,.18,.28);screen(root,s*.455,y+.6,.18);}a.box('keyboard',0,y+.035,-.18,.5,.02,.16,'#dddccd',root);a.box('team lead nameplate',.75,y+.07,-.3,.3,.08,.05,'#b79b61',root);},of('tlDesk'));
 // Team leads sit on bar stools with a small backrest (seat cushion at the raised seat height).
 stamp(a,'team lead bar stool',root=>{a.cyl('stool base',0,.02,0,.5,.04,'#40474a',root);a.cyl('stool column',0,.42,0,.07,.78,'#7d8a8c',root);a.cyl('stool footrest',0,.32,0,.42,.03,'#7d8a8c',root);
  a.cyl('stool seat',0,.82,0,.46,.08,'#4c6264',root);for(const s of[-1,1])a.box('stool back post',s*.15,.97,-.2,.03,.26,.03,'#7d8a8c',root);a.box('stool backrest',0,1.1,-.21,.38,.12,.05,'#4c6264',root);},
  seats.filter(s=>s.id.includes('-tl-')).map(s=>({x:s.x,z:s.z,rotation:s.rotation})));}
/** Lift-core feature sign on each department floor: title and level line. */
const FEATURE_SIGNS:Partial<Record<FloorId,[string,string]>>={'1':['IT DEPARTMENT','LEVEL 01  ·  ENGINEERING & OPERATIONS'],'2':['ADMINISTRATION\n& HR','LEVEL 02  ·  PEOPLE & OPERATIONS'],'3':['SOCIAL MEDIA','LEVEL 03  ·  SOCIAL MEDIA & MARKETING'],'4':['CHATTING\n& SALES','LEVEL 04  ·  CHATTING & SALES']};
export function buildFloor(a:OfficeArt,floor:FloorId){const f=floorConfig(floor),b=f.bounds,height=floor==='G'?7:3.4;
 // Slab and ceiling follow the floor's own outline; open-air rooms such as the veranda have no ceiling.
 const areas=floorAreas(floor),outdoor=(r:object)=>(r as {roomType?:string}).roomType==='veranda';
 for(const r of areas){a.box('stone floor',r.x,-.1,r.z,r.w,.2,r.d,'#c0c9c4');if(!outdoor(r))a.overhead('ceiling',r.x,height,r.z,r.w,.15,r.d,'#e3e5de');}
 // Name placards hang beside doors; open rooms (Commons, veranda) have no door, so no floating title.
 // Floor 3 keeps its original floor finish: wood in the manager's office, warm stone in the Commons and on the veranda,
 // light stone in the pantry and the same grey everywhere else (no per-room colours).
 const finish=(r:{id:string;color:string;roomType?:string})=>floor==='3'?(r.id==='operations'?'#7f6c52':r.id==='lounge'?'#aa9778':r.id==='smoking'?'#af9b75':r.id==='pantry'?'#c9c9b9':'#929c9b'):floor==='2'||floor==='4'?(r.roomType==='veranda'?'#af9b75':r.roomType==='pantry'?'#c9c9b9':r.roomType==='lounge'?'#aa9778':'#929c9b'):r.color;
 for(const r of floorRooms(floor)){a.box('room carpet',r.x,.012,r.z,r.w-.2,.025,r.d-.2,finish(r));if(r.enclosed)a.placard(r);
  // An open-plan room with a main entrance gets its name beside that opening (not one open along its whole side).
  else if(r.walled&&r.roomType!=='veranda'){const main=r.openings?.find(o=>o.side===r.side&&o.offset===0&&o.width<(r.side==='north'||r.side==='south'?r.w:r.d)-.5);if(main)a.placard({...r,doorOffset:2-main.width/2-1.1});}}
 const office=floor!=='G';
 for(const w of floorWalls(floor)){const outside=isExteriorWall(floor,w),core=Boolean(f.liftWall&&Math.abs(w.x-f.liftWall.x)<=f.liftWall.w/2+.01&&Math.abs(w.z-f.liftWall.z)<=f.liftWall.d/2+.01);
 // A wall can belong to two neighbouring rooms; it is only see-through when every owner is glazed.
 const owners=floorRooms(floor).filter(r=>(r.enclosed||r.walled)&&(w.w>w.d?Math.abs(Math.abs(w.z-r.z)-r.d/2)<.1&&Math.abs(w.x-r.x)+w.w/2<=r.w/2+.1:Math.abs(Math.abs(w.x-r.x)-r.w/2)<.1&&Math.abs(w.z-r.z)+w.d/2<=r.d/2+.1)).map(r=>r.id),open=['it-pantry','it-veranda','it-common','lounge','smoking','hr-veranda','sales-common','sales-veranda'];
 const balcony=office&&outside&&floorRooms(floor).some(r=>r.roomType==='veranda'&&(w.w>w.d?Math.abs(Math.abs(w.z-r.z)-r.d/2)<.1&&Math.abs(w.x-r.x)+w.w/2<=r.w/2+.1:Math.abs(Math.abs(w.x-r.x)-r.w/2)<.1&&Math.abs(w.z-r.z)+w.d/2<=r.d/2+.1));
 // Floor 4 rooms copy the IT offices: a solid lower wall with a glass band above. The locker room's walls stay solid.
 const lockers=floor==='4'&&owners.includes('sales-lockers'),ribbon=floor==='4'&&owners.length>0;
 if(core)a.box('lift core wall',w.x,(height-.2)/2,w.z,w.w,height-.2,w.d,'#e1e3da');
 else if(lockers)a.box('wall',w.x,(height-.2)/2,w.z,w.w,height-.2,w.d,'#e1e3da');
 // The veranda is an open balcony: a waist-high glass guardrail with a handrail along the building edge.
 else if(balcony){glass(a,w.x,w.z,w.w,w.d,1.05);a.box('balcony handrail',w.x,1.1,w.z,w.w+(w.w>w.d?.1:.12),.07,w.d+(w.w>w.d?.12:.1),'#7d8f8c');}
 else if(office&&(outside||owners.length&&owners.every(id=>open.includes(id))))glass(a,w.x,w.z,w.w,w.d,height-.2);
 else if(ribbon||floor==='1'&&owners.length&&owners.every(id=>IT_GLASS_OFFICES.includes(id)||open.includes(id))){const solid=(height-.2)*.6;a.box('solid lower partition',w.x,solid/2,w.z,w.w,solid,w.d,'#d6d7cb');glass(a,w.x,w.z,w.w,w.d,(height-.2)*.4,solid);}
 else if(floor==='G'&&outside&&w.z>0)glass(a,w.x,w.z,w.w,w.d,height-.2);else a.box('wall',w.x,(height-.2)/2,w.z,w.w,height-.2,w.d,'#e1e3da');}
 decorateFloor(a,floor);if(floor==='G'||office)cityBackdrop(a,floor);
 // Desks on the big open-plan floors are drawn once and repeated (instances); everything else piece by piece.
 for(const p of floorFurniture(floor))if(!INSTANCED_DESKS.includes(p.kind))special(a,p);instancedDesks(a,floorFurniture(floor),floorSeats(floor));
 const roomOf=(id:string)=>floorRooms(floor).find(r=>r.id===id),auditorium=floorAuditorium(floor);
 const crowd=floorSeats(floor).filter(s=>s.kind==='desk'&&CROWD_ROOMS.includes(s.room)&&!s.id.includes('-tl-'));stamp(a,'agent chair',root=>{const c=a.chair(0,0,0,0,false,false,'office');c.parent=root;},crowd);
 for(const s of floorSeats(floor)){if(s.kind==='desk'&&CROWD_ROOMS.includes(s.room))continue;const type=roomOf(s.room)?.roomType;if(type==='pantry'||s.id.includes('-sofa-')||s.id.includes('-bench-')||s.id.startsWith('lobby-'))continue;a.chair(s.x,s.z,s.rotation,s.y,s.kind==='desk'&&['it-manager','operations','hr-manager','hr-vp-rj','hr-vp-dingdong','sales-manager'].includes(s.room),s.id.includes('-guest-'),s.room===auditorium?.id?'auditorium':type==='veranda'?'outdoor':s.room.includes('meeting-small')?'conference':'office');}
 if(office){
 const hall=auditorium,veranda=floorRooms(floor).find(r=>r.roomType==='veranda');
 // Raised rows run wall to wall and the last one to the back wall, so there is no gap to drop into; aisles are ramps.
 if(hall){const spec=auditoriumSpec(hall),start=spec.firstRow-spec.pitch/2,back=hall.d/2-.09,top=(spec.rows-1)*spec.rise,len=(spec.rows-1)*spec.pitch;
  const edges=[-hall.w/2+.09,...spec.aisles.flatMap(x=>[x-spec.aisleWidth/2,x+spec.aisleWidth/2]),hall.w/2-.09];
  for(let row=1;row<spec.rows;row++){const z0=start+row*spec.pitch,z1=row===spec.rows-1?back:z0+spec.pitch,h=row*spec.rise;
   for(let i=0;i<edges.length;i+=2)a.box('auditorium tier',hall.x+(edges[i]+edges[i+1])/2,h/2,hall.z+(z0+z1)/2,edges[i+1]-edges[i],h,z1-z0,'#9b9e91');}
  for(const ax of spec.aisles){const n=Math.ceil(len/.2);for(let i=0;i<n;i++){const h=(i+.5)/n*top;a.box('auditorium ramp',hall.x+ax,h/2,hall.z+spec.firstRow+(i+.5)*len/n,spec.aisleWidth-.04,Math.max(.01,h),len/n+.01,'#aab3a2');}
   a.box('auditorium ramp landing',hall.x+ax,top/2,hall.z+(spec.firstRow+len+back)/2,spec.aisleWidth-.04,top,back-spec.firstRow-len,'#aab3a2');}}
 // Open pergola over the veranda balcony.
 // Posts stand clear of any doorway cut into the veranda's walls.
 if(veranda)for(const side of[-1,1])for(const dz of[-veranda.d/2+.4,0,veranda.d/2-.4])if(!veranda.openings?.some(o=>o.side===(side<0?'west':'east')&&Math.abs(o.offset-dz)<o.width/2+.3))a.box('pergola post',veranda.x+side*(veranda.w/2-.4),1.55,veranda.z+dz,.12,3.1,.12,'#a3a896');
 if(veranda){for(const side of[-1,1])a.box('pergola beam',veranda.x+side*(veranda.w/2-.4),3.13,veranda.z,.14,.14,veranda.d,'#adb09b');for(let z=veranda.z-veranda.d/2+1;z<veranda.z+veranda.d/2;z+=1.5)a.box('pergola slat',veranda.x,3.14,z,veranda.w-.4,.12,.13,'#b2b39d');}
 // Feature sign on the lift core in the lobby's brand language: framed panel, petal emblem, one big title.
 {const title=FEATURE_SIGNS[floor]!,sign=new TransformNode('department feature sign',a.scene);sign.position.set(f.liftWall!.x+.1,0,f.liftWall!.z-6.1);sign.rotation.y=-Math.PI/2;
  a.box('sign panel',0,2.15,-.03,3.8,1.75,.05,'#2f4a44',sign);
  for(const dy of[-.9,.9])a.box('sign brass frame',0,2.15+dy,-.06,3.9,.06,.04,'#b79b61',sign);for(const dx of[-1.93,1.93])a.box('sign brass frame',dx,2.15,-.06,.06,1.86,.04,'#b79b61',sign);
  for(const dx of[-.23,.23])for(const dy of[-.23,.23]){const petal=a.sphere('brand petal',-1.42+dx,2.2+dy,-.09,.44,'#e7d5a8',sign);petal.scaling.set(1,1,.25);}
  // Text textures are 4:1, so label planes keep that ratio to render at full size.
  a.text(title[0],.58,2.47,-.075,5,1.25,'#f7ebcf','',0,sign);a.box('sign brass rule',.58,2.12,-.065,2.4,.025,.012,'#b79b61',sign);
  a.text(title[1],.58,1.86,-.075,2.6,.65,'#d9cba5','',0,sign);
  a.box('sign wash light',0,3.18,-.16,3.2,.05,.14,'#f8f2d8',sign);}
 }

 for(const r of areas.filter(r=>!outdoor(r))){const nx=Math.max(1,Math.round(r.w/8)),nz=Math.max(1,Math.round(r.d/8));for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)a.overhead('ceiling light',r.x-r.w/2+(i+.5)*r.w/nx,height-.25,r.z-r.d/2+(j+.5)*r.d/nz,2.3,.06,.4,'#f8f2d8');}
 // An unfinished floor says so on the far wall of its lift hall, facing the lift.
 if(!f.prepared)a.text(`${f.name}\nFloor under preparation`,b.x+b.w/2-.15,1.8,b.z,8,1.1,'#405950','',Math.PI/2);
 a.batch();for(const r of floorRooms(floor).filter(r=>r.enclosed))for(const [i,e] of doorPositions(r).entries()){const door=new TransformNode(`door-${r.id}${i?`-${i+1}`:''}`,a.scene);door.position.set(e.x,0,e.z);if(r.side==='east'||r.side==='west')door.rotation.y=Math.PI/2;door.metadata={closedRotation:door.rotation.y};a.box('door panel',0,1.35,0,2,2.7,.12,'#7a8e8b',door);a.box('glass inset',0,1.68,.07,1.6,1.5,.025,'#bfd5cf',door,.55);a.doors.set(i?`${r.id}#${i+1}`:r.id,door);}
 elevatorLanding(a,floor);
}
function special(a:OfficeArt,f:Furniture){if(lobbyFurniture(a,f))return;const{x,z}=f;
 if(f.kind==='liftCore')return; // Collision only: the elevator landing draws the shell.

 if(f.kind==='hyeriStandee'){const mesh=MeshBuilder.CreatePlane('Hyeri life-size cutout',{width:1.1,height:1.85},a.scene);mesh.position.set(x,.96,z);mesh.rotation.y=-Math.PI/4;const mat=new StandardMaterial('Hyeri printed standee',a.scene);const tex=new Texture(`${import.meta.env.BASE_URL}assets/hyeri-standee.png`,a.scene);tex.hasAlpha=true;mat.diffuseTexture=tex;mat.useAlphaFromDiffuseTexture=true;mat.backFaceCulling=false;mesh.material=mat;mesh.onDisposeObservable.add(()=>{tex.dispose();mat.dispose();});a.box('standee foot',x,.04,z,.7,.08,.45,'#424c4b');return;}
 if(f.kind==='lockerBench'){for(const dz of[-.85,.85])a.box('bench steel leg',x,.23,z+dz,.8,.46,.08,'#384d50');for(let i=0;i<5;i++)a.box('oak bench slat',x-.4+i*.2,.48,z,.16,.08,2.5,'#b69b72');return;}
 if(f.kind==='bandCorner'){const m=f.flip?-1:1,X=(dx:number)=>x+m*dx; /* flip mirrors the lab left-to-right */
 a.box('music corner rug',x,.025,z,3.5,.04,4,'#52626a');
 // Electronic drum rack, rubber pads, cymbal triggers and stool.
 for(const dx of[-.65,.65]){a.cyl('drum rack upright',X(dx),.55,z+.6,.05,1.1,'#65787c');a.box('drum rack foot',X(dx),.05,z+.6,.15,.1,.8,'#33474d');}a.box('drum rack crossbar',x,.8,z+.6,1.4,.06,.06,'#65787c');
 for(const [dx,dz,y] of [[-.5,.55,1],[.4,.6,1.1],[0,.1,.8],[-.7,1,.95]]){a.cyl('electronic drum pad',X(dx),y,z+dz,.45,.08,'#25353d');}
 for(const dx of[-.85,.85]){a.cyl('cymbal stand',X(dx),.7,z+1,.035,1.4,'#77878a');a.cyl('electronic cymbal',X(dx),1.4,z+1,.55,.035,'#25353d');}a.cyl('drummer stool',x,.5,z-.45,.5,.12,'#39484b');a.cyl('stool stem',x,.25,z-.45,.07,.5,'#718183');
 // Keyboard with black/white keys on a metal stand.
 a.box('electric keyboard',x,.95,z-1.45,2,.15,.45,'#273a40');for(let i=0;i<21;i++){a.box('white piano key',X(-.94+i*.09),1.04,z-1.35,.082,.035,.25,'#e9e7da');if(i%7!==2&&i%7!==6)a.box('black piano key',X(-.90+i*.09),1.07,z-1.47,.045,.045,.15,'#192a30');}for(const dx of[-.65,.65])a.box('keyboard stand',X(dx),.45,z-1.45,.06,.9,.3,'#566b70');
 // Electric guitar on a stand, neck, frets, pickups and amplifier.
 a.sphere('guitar lower body',X(1.25),.55,z,.5,'#9d5554');a.sphere('guitar upper body',X(1.25),.75,z,.36,'#9d5554');a.box('guitar neck',X(1.25),1.15,z,.1,.75,.07,'#b7a381');a.box('guitar headstock',X(1.25),1.6,z,.16,.22,.08,'#ad9472');for(let i=0;i<8;i++)a.box('guitar fret',X(1.25),.85+i*.09,z+.045,.105,.015,.015,'#d6d8ce');a.box('guitar pickup',X(1.25),.65,z+.22,.15,.18,.04,'#293c42');a.box('guitar stand',X(1.25),.05,z,.6,.1,.5,'#34464c');a.box('guitar amplifier',X(1.2),.3,z-1.25,.7,.6,.45,'#273b40');a.box('amp grille',X(1.2),.3,z-1,.6,.4,.02,'#6d7c78');
 a.text('AFTER HOURS / SOUND LAB',x,2.3,z+1.8,3,.75,'#e8e2cc','#405458',0);for(let i=0;i<4;i++)a.box('acoustic panel',X(-1.65),1.65,z-1.3+i*.8,.08,.9,.55,i%2?'#657680':'#7e8b83');return;}
 // Kitchen counters and fridges face +z when unturned; a rotation turns them to face the room from any wall.
 if(['counter','fridge'].includes(f.kind)&&f.rotation){const before=new Set([...a.scene.meshes,...a.scene.transformNodes]),quarter=Math.abs(Math.sin(f.rotation))>.5;a.buildFurniture({...f,x:0,z:0,rotation:0,w:quarter?f.d:f.w,d:quarter?f.w:f.d});const root=new TransformNode(`turned ${f.kind}`,a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation;for(const node of [...a.scene.meshes,...a.scene.transformNodes])if(node!==root&&!before.has(node)&&!node.parent)node.parent=root;return;}
 // An aquarium standing along a side wall: build it in its own frame, then turn it to face the room.
 if(f.kind==='aquarium'&&f.d>f.w){const before=new Set([...a.scene.meshes,...a.scene.transformNodes]);a.aquarium({...f,x:0,z:0,w:f.d,d:f.w});const root=new TransformNode('side-wall aquarium',a.scene);root.position.set(x,0,z);root.rotation.y=Math.PI/2;for(const node of [...a.scene.meshes,...a.scene.transformNodes])if(node!==root&&!before.has(node)&&!node.parent)node.parent=root;return;}
 // Game tables turned a quarter (long side north-south): draw in their own frame, then rotate into place.
 if(['billiards','connect4'].includes(f.kind)&&f.d>f.w){const before=new Set([...a.scene.meshes,...a.scene.transformNodes]);a.buildFurniture({...f,x:0,z:0,w:f.d,d:f.w});const root=new TransformNode(`turned ${f.kind}`,a.scene);root.position.set(x,0,z);root.rotation.y=Math.PI/2;for(const node of [...a.scene.meshes,...a.scene.transformNodes])if(node!==root&&!before.has(node)&&!node.parent)node.parent=root;return;}
 if(f.kind==='tvStand'){for(const side of[-1,1]){a.box('tv stand post',x+side*f.w/2,.6,z,.08,1.2,.08,'#3b4a4b');a.box('tv stand foot',x+side*f.w/2,.03,z,.14,.06,.7,'#3b4a4b');}return;}
 if(f.kind==='ashtrayBin'){a.cyl('steel ashtray bin',x,.5,z,.6,1,'#657777');a.cyl('steel rim',x,1.02,z,.65,.08,'#bdc7c2');a.cyl('ash grate',x,1.065,z,.52,.015,'#34474b');a.box('bin opening',x,.65,z+.3,.38,.24,.03,'#24383b');return;}
 if(f.kind==='cctvWall'){// Screens face local +z; a rotation turns the wall to face its room.
  const root=new TransformNode('CCTV wall',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;const cols=Math.max(2,Math.floor(Math.max(f.w,f.d)/2.65));
  for(let row=0;row<3;row++)for(let col=0;col<cols;col++){const sx=(col-(cols-1)/2)*2.65,sy=.65+row*.85;a.box('CCTV display frame',sx,sy,0,2.5,.78,.09,'#293d45',root);a.box('CCTV floor schematic',sx,sy,.055,2.35,.65,.02,'#5b7d80',root);for(let i=0;i<4;i++)a.box('CCTV schematic room',sx-.8+i*.5,sy,.07,.38,.3,.01,i%2?'#9cb5ac':'#c4c4a5',root);a.text(`CAM ${row*cols+col+1} · PREVIEW`,sx,sy-.23,.085,2,.15,'#f0ecd7','',Math.PI,root);}return;}
 // Security control panel: a waist-high console whose sloped top carries the switches and lights (all built on the slope,
 // so nothing floats), with a status display on a stand behind. The operator stands on the local +z side.
 if(f.kind==='controlPanel'){const root=new TransformNode('security control panel',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;const w=Math.max(f.w,f.d),d=Math.min(f.w,f.d);
  a.box('console cabinet',0,.42,0,w,.84,d,'#3a4648',root);a.box('console kick plate',0,.05,d/2-.02,w,.1,.04,'#2b3436',root);
  // The sloped top rises from the operator's side toward the back.
  const slope=new TransformNode('console slope',a.scene);slope.parent=root;slope.position.set(0,.9,0);slope.rotation.x=.32;
  a.box('console face',0,0,0,w-.04,.06,d-.04,'#253235',slope);
  for(let i=0;i<24;i++){const col=i%12,row=Math.floor(i/12);a.box('console key',-w/2+.22+col*(w-.44)/11,.045,.18-row*.2,.1,.03,.08,['#c9d1c6','#e0b44a','#7fae6e','#c8503f'][(i*7)%4],slope);}
  for(let i=0;i<6;i++)a.sphere('status light',-w/2+.35+i*(w-.7)/5,.05,-.22,.06,i%3?'#7fe08a':'#f0c048',slope);
  a.box('radio base',w/2-.32,.09,-.05,.36,.12,.22,'#1e2526',slope);a.box('radio handset',w/2-.32,.17,-.05,.07,.05,.2,'#111717',slope);
  a.box('display stand',0,1.25,-d/2+.12,.08,.5,.08,'#2b3436',root);a.box('panel display',0,1.62,-d/2+.12,w*.6,.5,.06,'#2a3a3e',root);a.box('panel display screen',0,1.62,-d/2+.16,w*.56,.43,.01,'#5b8f88',root);return;}
 // Guards' coffee station: a small counter with a coffee machine, mugs and a toaster.
 if(f.kind==='coffeeStation'){const root=new TransformNode('coffee station',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;const w=Math.max(f.w,f.d),d=Math.min(f.w,f.d);
  a.box('coffee counter',0,.45,0,w,.9,d,'#7a6a55',root);a.box('counter top',0,.92,0,w+.04,.04,d+.04,'#d8d2c0',root);
  a.box('coffee machine',-w/2+.3,1.14,-.05,.32,.42,.3,'#2f3536',root);a.box('coffee pot',-w/2+.3,1.02,.1,.14,.16,.12,'#5c4632',root);
  a.box('toaster',.15,1.03,-.02,.32,.18,.2,'#c9ccc4',root);for(const s of[-1,1])a.box('toaster slot',.15+s*.07,1.125,-.02,.05,.01,.15,'#3b3f3c',root);
  for(let i=0;i<3;i++)a.cyl('mug',w/2-.45+i*.14,1,.12,.09,.1,['#c8503f','#e8dfc9','#4f86c6'][i],root);a.box('sugar tin',w/2-.15,1,-.1,.1,.12,.1,'#b79b61',root);return;}
 // Upholstered armchair; it faces local +z.
 if(f.kind==='armchair'){const root=new TransformNode('armchair',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;
  a.box('armchair base',0,.25,0,.82,.3,.8,'#6b5a4a',root);a.box('armchair cushion',0,.45,.04,.62,.14,.64,'#a68d6c',root);a.box('armchair back',0,.78,-.33,.82,.7,.16,'#6b5a4a',root);
  for(const s of[-1,1])a.box('armchair arm',s*.36,.56,0,.12,.32,.8,'#6b5a4a',root);for(const sx of[-1,1])for(const sz of[-1,1])a.box('armchair foot',sx*.34,.05,sz*.32,.06,.1,.06,'#3e342b',root);return;}
 // Key board: a wall-mounted board with rows of hooks and labelled keys.
 if(f.kind==='keyBoard'){const root=new TransformNode('key board',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;const w=Math.max(f.w,f.d);
  a.box('key board frame',0,1.65,0,w,.9,.05,'#8d6f4c',root);a.box('key board face',0,1.65,.03,w-.08,.82,.01,'#e6dcc0',root);a.text('KEYS',0,2.0,.04,.8,.2,'#405950','',Math.PI,root);
  for(let row=0;row<3;row++)for(let i=0;i<8;i++){const kx=-w/2+.2+i*(w-.4)/7,ky=1.82-row*.26;a.box('key hook',kx,ky,.05,.02,.02,.05,'#8b8f8a',root);a.box('key tag',kx,ky-.08,.06,.06,.08,.01,['#c8503f','#4f86c6','#e0b44a','#7fae6e'][(row*8+i)%4],root);a.box('key',kx,ky-.03,.065,.015,.06,.005,'#c9b26a',root);}return;}
 // Cleaning-supply shelving: steel shelves of bottles, paper rolls and folded cloths.
 if(f.kind==='cleaningShelf'){const root=new TransformNode('cleaning shelf',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;const w=Math.max(f.w,f.d),d=Math.min(f.w,f.d);
  for(const s of[-1,1])a.box('shelf upright',s*(w/2-.03),1.05,0,.05,2.1,d,'#8b9393',root);
  for(let row=0;row<4;row++){const y=.15+row*.55;a.box('steel shelf',0,y,0,w,.04,d,'#a3aaa9',root);
   for(let i=0;i<Math.floor(w/.22);i++){const px=-w/2+.18+i*.22,kind=(row*5+i)%4;if(kind===0)a.cyl('cleaner bottle',px,y+.16,0,.1,.28,['#4f86c6','#7fae6e','#e0b44a'][i%3],root);else if(kind===1)a.cyl('paper roll',px,y+.12,0,.12,.2,'#f1ece0',root);else if(kind===2)a.box('folded cloths',px,y+.06,0,.18,.09,d*.6,'#c8503f',root);else a.cyl('spray bottle',px,y+.14,0,.08,.24,'#e8dfc9',root);}}return;}
 // Stacked storage bins with coloured lids and labels.
 if(f.kind==='storageBins'){const root=new TransformNode('storage bins',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;const w=Math.max(f.w,f.d),d=Math.min(f.w,f.d),cols=Math.max(1,Math.floor(w/.6));
  for(let c=0;c<cols;c++)for(let r=0;r<2;r++){const bx=-w/2+.3+c*(w-.6)/Math.max(1,cols-1),by=.25+r*.5;a.box('storage bin',bx,by,0,.55,.46,d,'#c9cfc9',root,.85);a.box('bin lid',bx,by+.24,0,.57,.03,d+.02,['#4f86c6','#7fae6e','#e0b44a','#c8503f'][(c+r)%4],root);a.box('bin label',bx,by,d/2+.005,.2,.08,.005,'#f4ead3',root);}return;}
 // Janitor's cart: mop bucket with wringer, a mop, a trash bag hoop and a caddy of supplies.
 if(f.kind==='janitorCart'){const root=new TransformNode('janitor cart',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;const w=Math.max(f.w,f.d),d=Math.min(f.w,f.d);
  a.box('cart frame',0,.45,0,w,.08,d,'#e0b44a',root);a.box('cart shelf',0,.12,0,w,.05,d,'#e0b44a',root);for(const sx of[-1,1])for(const sz of[-1,1])a.cyl('cart wheel',sx*(w/2-.08),.05,sz*(d/2-.08),.1,.1,'#2b3132',root);
  a.cyl('mop bucket',-w/2+.25,.62,0,.38,.32,'#c8503f',root);a.box('wringer',-w/2+.25,.83,0,.3,.1,.14,'#5c6466',root);a.cyl('mop handle',-w/2+.22,1.25,.1,.04,1.3,'#b69b72',root);
  a.cyl('trash bag',w/2-.25,.8,0,.38,.7,'#2f3536',root);a.box('supply caddy',0,.56,0,.3,.14,d*.6,'#4f86c6',root);a.cyl('caddy bottle',.05,.7,0,.08,.2,'#7fae6e',root);return;}
 // Armory rack: a steel cage on the wall holding M16 rifles upright, stocks down, behind a locked mesh door.
 if(f.kind==='gunRack'){const root=new TransformNode('armory rifle rack',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;const w=Math.max(f.w,f.d),d=Math.min(f.w,f.d),guns=Math.max(3,Math.floor(w/.42));
  a.box('rack back',0,1.05,-d/2+.03,w,2.1,.05,'#4b5556',root);a.box('rack base',0,.1,0,w,.2,d,'#3d4647',root);a.box('rack top',0,2.06,0,w,.08,d,'#3d4647',root);for(const s of[-1,1])a.box('rack side',s*w/2,1.05,0,.06,2.1,d,'#3d4647',root);
  a.box('rack barrel rail',0,1.55,-.05,w-.1,.05,.12,'#2b3132',root);
  for(let i=0;i<guns;i++){const gx=-w/2+.3+i*(w-.6)/Math.max(1,guns-1),g=new TransformNode('M16 rifle',a.scene);g.parent=root;g.position.set(gx,0,0);
   a.box('rifle stock',0,.38,0,.07,.32,.09,'#1c2021',g);a.box('rifle receiver',0,.78,0,.06,.5,.1,'#23292a',g);a.box('rifle magazine',0,.68,.09,.04,.24,.08,'#1c2021',g);a.box('rifle carry handle',0,1.06,0,.03,.12,.05,'#23292a',g);
   a.box('rifle handguard',0,1.25,0,.075,.34,.075,'#2c3334',g);a.cyl('rifle barrel',0,1.6,0,.025,.38,'#1a1e1f',g);a.box('rifle front sight',0,1.66,0,.025,.08,.04,'#1a1e1f',g);}
  const mesh=a.box('locked mesh door',0,1.05,d/2-.02,w-.08,2,.02,'#9aa6a6',root,.22);mesh.isPickable=false;a.box('padlock',w/2-.18,1.1,d/2+.01,.08,.1,.04,'#c7a64a',root);
  a.text('ARMORY · AUTHORIZED ONLY',0,2.32,d/2+.06,1.8,.45,'#f4ead3','#7a2e28',Math.PI,root);return;}
 if(f.kind==='weaponLocker'){const root=new TransformNode('weapons locker',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;const w=Math.max(f.w,f.d),d=Math.min(f.w,f.d);
  a.box('steel locker body',0,(f.h||1.9)/2,0,w,f.h||1.9,d,'#55605f',root);for(const s of[-1,1])a.box('locker door seam',s*.002,(f.h||1.9)/2,d/2+.005,.01,(f.h||1.9)-.1,.01,'#3a4342',root);
  for(const s of[-1,1])a.box('locker handle',s*.12,1.05,d/2+.03,.03,.25,.04,'#c9c9b9',root);for(let i=0;i<4;i++)a.box('locker vent',0,1.65-i*.06,d/2+.006,w*.6,.02,.01,'#3a4342',root);a.box('keypad',w/2-.15,1.25,d/2+.02,.1,.14,.03,'#1e2526',root);return;}
 if(f.kind==='lamp'){a.cyl('bed lamp',x,.65,z,.035,1.3,'#697c76');a.cyl('warm lampshade',x,1.3,z,.35,.3,'#e3d6ad');return;}
 if(f.kind==='printer'){const root=new TransformNode('office printer',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;a.box('printer cabinet',0,.4,0,1.2,.8,.8,'#8e9f98',root);a.box('office printer',0,1,0,.9,.4,.65,'#d1d8cf',root);a.box('paper tray',0,1.05,.4,.7,.08,.3,'#3f5659',root);a.box('printer control panel',.28,1.22,.22,.28,.03,.14,'#3f5659',root);return;}
 if(f.kind==='reception'){a.box('reception stone base',x,.5,z,f.w,1,f.d,'#b7beb2');a.box('oak reception top',x,1.08,z,f.w+.15,.15,f.d+.1,'#a58c67');return;}
 if(f.kind==='rack'){a.box('rack enclosure',x,1.25,z,1.2,2.5,1.4,'#34434b');for(let i=0;i<9;i++){a.box('rack panel',x,.25+i*.24,z+.72,1.05,.19,.04,'#607279');for(let j=0;j<5;j++){const led=a.box('status LED',x-.4+j*.1,.25+i*.24,z+.75,.035,.035,.025,j%2?'#a9d98c':'#c3dd96');a.effects.push(led);}a.box('cable tray',x,.25+i*.24,z-.74,1.1,.08,.06,'#809d9b');}a.text('RACK / NETWORK',x,2.32,z+.76,1,.18);return;}
 if(f.kind==='stockShelf'){a.box('shelf back',x,1.2,z,f.w,2.4,.1,'#647b80');for(let i=0;i<4;i++){a.box('storage shelf',x,.15+i*.6,z+.3,f.w,.06,.8,'#aebbb7');for(let j=0;j<3;j++){a.box('equipment bin',x+(j-1)*.6,.36+i*.6,z+.3,.5,.35,.55,i%2?'#b8a382':'#819ca4');a.text(['CABLES','PARTS','SPARES'][j],x+(j-1)*.6,.36+i*.6,z+.59,.45,.12);}}return;}
 if(f.kind==='catTower'){a.box('cat tower base',x,.08,z,1.4,.16,1.4,'#a69c85');for(let i=0;i<3;i++){a.cyl('scratch post',x+(i%2?.35:-.35),.32+i*.52,z,.15,.6,'#bda780');a.box('cat platform',x,.53+i*.52,z,1.1,.12,.85,'#c1bbaa');}return;}
 if(['food','waterBowl'].includes(f.kind)){a.cyl('cat bowl',x,.08,z,.45,.16,'#c6c1ac');a.cyl('bowl contents',x,.17,z,.32,.015,f.kind==='food'?'#8c6444':'#85b6c8');return;}
 if(f.kind==='litter'||f.kind==='catBed'){a.box(f.kind,x,.12,z,f.w,.24,f.d,f.kind==='litter'?'#c5bda7':'#ac9ab7');a.box('soft inset',x,.25,z,f.w-.15,.03,f.d-.15,'#d7cdbb');return;}
 if(f.kind==='cooling'){a.box('cooling unit',x,2.4,z,4,.6,.5,'#bdc7c6');for(let i=0;i<8;i++)a.box('cooling vent',x,2.2+i*.04,z+.27,3.7,.015,.02,'#61777c');return;}
 if(f.kind==='inventory')return; // The desk monitor is the computer; its prompt appears when you walk up to it.
 if(f.kind==='roundTable'){const top=(f.h||.75)-.01;a.cyl('round table top',x,top,z,f.w,.06,'#b9a88a');a.cyl('round table pedestal',x,top/2,z,.12,top-.02,'#5f6b66');a.cyl('round table base',x,.03,z,Math.min(.7,f.w*.8),.05,'#5f6b66');return;}
 // Editors' big wall screen: program monitor, media bin and a timeline of coloured clips under a red playhead.
 if(f.kind==='editWall'){const root=new TransformNode('editing wall screen',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;const w=Math.max(f.w,f.d),h=2,y=1.75;
  a.box('edit wall frame',0,y,0,w+.12,h+.12,.1,'#253235',root);a.box('edit wall panel',0,y,.056,w,h,.012,'#22313a',root);
  a.box('program monitor',-w*.2,y+.45,.064,w*.5,.85,.01,'#5f8f96',root);a.box('program monitor horizon',-w*.2,y+.3,.07,w*.5,.3,.01,'#c9a46a',root);
  for(let i=0;i<6;i++)a.box('media bin thumbnail',w*.17+(i%3)*w*.11,y+.65-Math.floor(i/3)*.38,.064,w*.09,.3,.01,['#7fae6e','#c8844f','#6a9fb5','#9b7bb0','#c9b26a','#7f9fa8'][i],root);
  const clips=['#c8844f','#6a9fb5','#9b7bb0','#7fae6e'];for(let t=0;t<3;t++){let cx=-w/2+.12,i=t;while(cx<w/2-.4){const len=.35+((i*37+t*11)%7)*.12;a.box('timeline clip',cx+len/2,y-.42-t*.2,.066,len-.04,.15,.01,clips[i%4],root);cx+=len;i++;}}
  a.box('timeline playhead',.25,y-.62,.072,.02,.68,.01,'#e0473b',root);return;}
 if(f.kind==='bulletin'){const root=new TransformNode('team bulletin board',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;const w=Math.max(f.w,f.d),h=1.7,y=1.72;
  a.box('bulletin oak frame',0,y,0,w+.16,h+.16,.06,'#8d6f4c',root);a.box('bulletin cork',0,y,.035,w,h,.02,'#c9a676',root);
  a.text('TEAM BOARD',0,y+h/2-.24,.052,1.6,.4,'#f4ead3','#405950',Math.PI,root);
  const cards=['#f1e7c9','#b7cfcc','#d0bdca','#e6cfa3','#c7d6b5'];
  for(let i=0;i<12;i++){const col=i%6,row=Math.floor(i/6),px=-w/2+.6+col*(w-1.2)/5,py=y+.12-row*.62;const card=a.box('pinned note',px,py,.05,.6+(i*7%3)*.08,.4+(i*5%3)*.06,.01,cards[i%5],root);card.rotation.z=(i*37%7-3)*.03;a.sphere('push pin',px,py+.17,.064,.07,i%2?'#b4553f':'#4f7a8a',root);}
  return;}
 if(f.kind==='projectionScreen'){const root=new TransformNode('meeting projection screen',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;const w=Math.max(f.w,f.d),top=2.85,h=2.1;
  a.box('screen roller housing',0,top+.08,0,w+.3,.16,.18,'#2f3b3c',root);a.box('projection surface',0,top-h/2,.03,w,h,.02,'#f2f1ea',root);
  for(const side of[-1,1])a.box('screen border',side*(w/2-.04),top-h/2,.045,.08,h,.01,'#262f30',root);a.box('screen weight bar',0,top-h-.03,.04,w,.06,.05,'#2f3b3c',root);
  // A projected slide, so the screen reads as in use.
  a.box('projected slide',0,top-h/2,.044,w-.7,h-.45,.005,'#e3ebe6',root);a.text('ooooffice  ·  WEEKLY SYNC',0,top-.42,.05,3.3,.825,'#405950','',Math.PI,root);
  for(let i=0;i<6;i++){const bar=.25+(i*13%7)*.12;a.box('projected chart bar',-1.4+i*.56,top-h+.45+bar/2,.05,.32,bar,.004,['#7e9f8f','#c49a6c','#8ea8aa'][i%3],root);}
  // Ceiling projector over the table, aimed at the screen.
  a.box('projector ceiling mount',0,3.27,4.4,.06,.26,.06,'#5d6c62',root);a.box('ceiling projector',0,3.08,4.4,.5,.16,.42,'#e3e5de',root);const lens=a.cyl('projector lens',0,3.08,4.18,.12,.06,'#2f3b3c',root);lens.rotation.x=Math.PI/2;
  return;}
 a.buildFurniture(f);
}
function liftDoors(a:OfficeArt,parent:TransformNode,z:number){for(const side of[-1,1]){const m=a.box('lift sliding panel',side*.55,1.4,z,1.08,2.8,.07,'#aab7b6',parent);m.metadata={liftDoor:side};}}
/** The lobby elevator is the building standard: every floor draws this same car and landing. */
export function elevatorLanding(a:OfficeArt,floor:FloorId){const f=floorConfig(floor),e=f.landing,root=new TransformNode('lift landing',a.scene);root.position.set(e.x,0,e.z);if(liftFacing(floor)==='east')root.rotation.y=Math.PI/2;
 // Lobby finish carried up to each landing: limestone apron with brass edging in front of the doors.
 if(floor!=='G'){a.box('limestone lift landing',0,.008,1.55,6.2,.016,2.9,'#d9d3bf',root);for(const side of[-1,1])a.box('brass landing inlay',side*2.65,.018,1.55,.045,.008,2.9,'#b79b61',root);a.box('brass landing inlay',0,.018,2.98,5.35,.008,.045,'#b79b61',root);}
 a.box('lift back enclosure',0,1.7,-2.5,5.8,3.4,.25,'#7b8582',root);
 for(const side of[-1,1]){a.box('lift enclosure side',side*2.8,1.7,-1.1,.25,3.4,3,'#b5b5a8',root);a.box('stone elevator surround',side*2,1.7,.1,1.4,3.4,.5,'#c4bca8',root);a.box('brass surround trim',side*1.42,1.5,.39,.065,3,.06,'#b5a580',root);a.box('interior handrail',side*1.8,1,-1,.07,.07,2.4,'#afbcba',root);}
 a.box('lift canopy',0,3.3,-.9,5.8,.2,3.4,'#b5b5a8',root);a.box('lift interior floor',0,.025,-1,5.4,.05,3,'#a4a296',root);a.box('lift illuminated ceiling',0,3.15,-1.2,2.4,.05,1,'#f5eacb',root);a.box('lift threshold',0,.04,.35,2.8,.08,.6,'#9caeac',root);
 a.box('lift indicator',0,3,.42,1.1,.25,.07,'#273d41',root);a.text(`${f.id}  ▲ ▼`,0,3,.47,.9,.18,'#dce9bd','',Math.PI,root);for(const side of[-1,1])a.box('lift jamb',side*1.3,1.5,0,.3,3,.3,'#627475',root);a.box('lift lintel',0,2.95,0,2.9,.15,.3,'#627475',root);liftDoors(a,root,.18);
 if(floor==='G')a.text(`${f.id} — ${f.name}`,2,2.5,.38,1.2,.45,'#405950','',Math.PI,root);a.box('call panel',1.8,1.25,.43,.25,.55,.12,'#384d50',root);a.text('CALL',1.8,1.3,.50,.25,.18,'#edf0e6','',Math.PI,root);
}
export function buildCabin(a:OfficeArt){a.box('cabin floor',0,-.08,0,4,.16,4,'#c2b398');for(const x of[-2,2]){a.box('oak cabin wall',x,1.5,0,.12,3,4,'#b59d79');a.box('hand rail',x*.96,1,0,.06,.06,3.5,'#8b9b9c');}a.box('back wall',0,1.5,-2,4,3,.12,'#b59d79');for(const x of[-1.65,1.65])a.box('front cabin wall',x,1.5,2,.7,3,.1,'#9aa9a8');a.text('ooooffice\nBUILDING ELEVATOR',0,2,-1.92,2.4,.6,'#edf0e6','',Math.PI);a.box('ceiling light',0,2.95,0,2,.06,1.3,'#f5ebcc');for(let i=0;i<5;i++)a.cyl('floor button',1.9,1.8-i*.18,.6,.12,.03,'#d9d9c7').rotation.z=Math.PI/2;a.batch();liftDoors(a,new TransformNode('cabin entrance',a.scene),2);}
export function syncLift(a:OfficeArt,s:Snapshot['elevator'],floor:FloorId,cabin:boolean){const phase=cabin||s.floor===floor?s.phase:'idle';const progress=Math.max(0,Math.min(1,(s.now-s.at)/DOOR_MS));const open=phase==='open'?1:phase==='opening'?progress:phase==='closing'?1-progress:0;for(const mesh of a.scene.meshes)if(mesh.metadata?.liftDoor)mesh.position.x=mesh.metadata.liftDoor*(.55+open*1.1);}

