import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {LOBBY_LAYOUT} from '../../shared/lobby';
import type {Furniture} from '../../shared/world';
import type {OfficeArt} from './art';

const brass='#b79b61',stone='#e1d9c6',oak='#846747',ink='#314a47';
export function lobbyFurniture(a:OfficeArt,f:Furniture):boolean{
 if(!f.id.startsWith('lobby-'))return false;
 const {x,z,w,d}=f;
 if(f.kind==='lobbyLiftCore'||f.kind==='lobbyCounterCollision')return true; // Visible geometry is built by the elevator and counter.
 if(f.kind==='reception'){
  a.box('reception back cabinetry',x,.5,z-1.35,w,1,.45,oak);
  a.box('reception stone counter',x,.53,z+1.1,w,1.06,1,stone);
  a.box('reception brass plinth',x,.12,z+1.11,w,.16,1.02,brass);
  a.box('reception marble top',x,1.1,z+1.08,w+.08,.12,1.08,'#f0eadc');
  for(const side of[-1,1])a.box('reception return',x+side*(w/2-.45),.53,z,.9,1.06,d,stone);
  for(let i=0;i<30;i++)a.box('counter oak flute',x-w/2+.25+i*.41,.64,z+1.615,.13,.65,.035,oak);
  a.text('WELCOME  /  RECEPTION',x,.72,z+1.65,4,.28,'#f7edd7',ink,Math.PI);
  for(const dx of[-3.2,0,3.2]){a.box('reception work surface',x+dx,.76,z,.9,.08,.6,oak);a.box('reception monitor',x+dx,1.12,z,.8,.5,.07,ink);a.box('monitor stand',x+dx,.87,z,.07,.25,.07,brass);}
  a.cyl('reception vase',x-4.7,1.3,z+1.1,.22,.3,brass);a.sphere('reception flowers',x-4.7,1.58,z+1.1,.42,'#dbcfb6');return true;
 }
 if(f.kind==='cocktailBar'){
  a.box('bar wall backing',x+1.4,1.8,z,.18,3.6,d,oak);
  a.box('bar smoky mirror',x+1.28,2,z,.04,2.4,d-1,'#789c96',undefined,.55);
  for(const y of[1.4,2.15,2.9]){a.box('bar brass shelf',x+1.05,y,z,.65,.08,d-1,brass);for(let i=0;i<Math.floor((d-1)/.65);i++){const bz=z-d/2+.8+i*.65;a.cyl('cocktail bottle',x+1.04,y+.2,bz,.14,.34,['#496b51','#a06c4f','#d0b782'][i%3]);a.cyl('bottle neck',x+1.04,y+.41,bz,.06,.13,brass);}}
  a.box('bar fluted front',x-1.15,.53,z,.9,1.06,d,ink);
  a.box('bar polished stone top',x-1.12,1.12,z,1.15,.12,d+.04,stone);
  for(let i=0;i<Math.floor(d/.32);i++)a.box('bar oak flute',x-1.62,.55,z-d/2+.17+i*.32,.035,.85,.12,oak);
  for(const end of[-1,1])a.box('bar return counter',x, .53,z+end*(d/2-.5),w,1.06,1,ink);
  a.box('bar foot rail',x-2.04,.23,z,.06,.06,d-1,brass);
  a.text('THE LOBBY BAR',x+1.16,3.45,z,5,.43,'#f4e6c1',ink,Math.PI/2);
  for(const bz of[z-3,z,z+3]){a.cyl('cocktail glass stem',x-1.15,1.27,bz,.035,.2,brass);a.cyl('cocktail glass bowl',x-1.15,1.4,bz,.12,.13,'#d8b479',undefined,.23);}
  return true;
 }
 if(f.kind==='lobbyStool'){
  a.cyl('stool weighted foot',x,.06,z,.65,.12,ink);a.cyl('stool brass stem',x,.4,z,.07,.7,brass);a.cyl('bar stool cushion',x,.77,z,.72,.16,'#a57a5f');a.box('bar stool back',x-.3,1.05,z,.12,.48,.65,'#a57a5f');return true;
 }
 if(f.kind==='lobbyBench'){
  const root=new TransformNode('upholstered lobby bench',a.scene);root.position.set(x,0,z);root.rotation.y=f.rotation||0;
  a.box('bench oak frame',0,.23,0,w,.26,1.15,oak,root);
  a.box('bench upholstery back',0,.8,-.48,w,.65,.18,'#637e71',root);
  for(let i=-1;i<=1;i++)a.box('individual linen cushion',i*1.25,.48,0,1.2,.22,.96,'#b9c1a9',root);
  for(const side of[-1,1]){a.box('bench arm',side*(w/2-.1),.63,0,.2,.45,1.15,oak,root);a.box('bench brass leg',side*(w/2-.5),.1,0,.14,.2,.8,brass,root);}
  for(const side of[-1,1]){const pillow=a.box('accent cushion',side*(w/2-.65),.76,-.25,.54,.46,.2,'#c49a72',root);pillow.rotation.z=side*.15;}
  return true;
 }
 if(f.kind==='lobbyRug'){a.box('woven rug border',x,.022,z,w,.035,d,'#9f8d74');a.box('woven rug field',x,.043,z,w-.22,.015,d-.22,f.id.includes('island')?'#798c7c':'#c5b8a0');return true;}
 if(f.kind==='lobbyReadingTable'){
  a.box('low table oak base',x,.23,z,w-.55,.4,d-.3,oak);a.box('low table travertine top',x,.48,z,w,.12,d,stone);
  for(const [i,title] of ['DESIGN','WEEKENDER','THE DAILY'].entries()){
   const px=x+(i-1)*.96,pz=z+(i===1?.14:-.12),paper=i===2;
   a.box(paper?'folded newspaper':'magazine pages',px,.557,pz,.73,.035,.82,'#f2eddd');
   a.box('printed cover',px,.578,pz,.71,.008,.8,paper?'#e2dfce':i?'#67887e':'#b67e5b');
   const label=a.text(title,px,.586,pz-.23,.62,.13,paper?ink:'#fff4d8');label.rotation.x=Math.PI/2;
   if(paper)for(let row=0;row<7;row++)for(const col of[-1,1])a.box('newspaper column',px+col*.17,.586,pz-.08+row*.06,.24,.006,.013,'#899184');
   else a.box('magazine cover art',px,.586,pz+.08,.49,.006,.32,i?'#c4bb94':'#e5c8a1');
  }
  return true;
 }
 if(f.kind==='lobbySideTable'||f.kind==='lobbyFlowerTable'){
  const big=f.kind==='lobbyFlowerTable';a.cyl('round pedestal table',x,.3,z,big?1.1:.35,.6,oak);a.cyl('stone circular top',x,.63,z,w,.1,stone);
  a.cyl('arrangement vase',x,big?.97:.82,z,big?.45:.16,big?.6:.28,brass);
  if(big)for(let i=0;i<9;i++){const angle=i*2.4,dx=Math.cos(angle)*.4,dz=Math.sin(angle)*.4;a.tube('flower stem',new Vector3(x,1,z),new Vector3(x+dx,1.6+(i%3)*.12,z+dz),.025,'#71835b');a.sphere('white flower',x+dx,1.6+(i%3)*.12,z+dz,.3,i%2?'#e7dbc5':'#c9b899');}
  else a.sphere('table flower',x,1.03,z,.25,'#ded7bc');return true;
 }
 if(f.kind==='lobbyCoffee'){
  const root=new TransformNode('corner coffee station',a.scene);root.position.set(x,0,z);root.rotation.y=Math.PI/2;
  a.box('coffee walnut cabinet',0,.5,0,d,1,w,oak,root);a.box('coffee stone countertop',0,1.05,0,d+.05,.12,w+.05,stone,root);
  for(let i=0;i<5;i++){const dx=-d/2+.6+i*1.1;a.box('coffee cabinet door',dx,.52,w/2+.02,1,.84,.04,'#997858',root);a.box('cabinet pull',dx,.8,w/2+.05,.28,.035,.03,brass,root);}
  a.box('coffee wall panel',0,1.95,-w/2+.14,d,1.3,.1,ink,root);
  a.text('COFFEE & ESPRESSO',0,2.25,-w/2+.21,d-.5,.45,'#efe3c8','',Math.PI,root);
  a.box('espresso machine',-1.35,1.55,.25,1.15,.95,.9,'#273a3c',root);
  a.box('machine display',-1.35,1.7,.72,.68,.3,.025,'#7eaca8',root);
  a.box('drip tray',-1.35,1.13,.77,.88,.08,.42,'#a6afaa',root);
  for(const dx of[-1.6,-1.1]){a.box('espresso spout',dx,1.45,.78,.07,.18,.18,brass,root);a.cyl('fresh coffee cup',dx,1.26,.77,.17,.2,'#eee3ca',root);}
  for(const dx of[.1,.8]){a.cyl('coffee urn',dx,1.47,.2,.46,.74,ink,root);a.cyl('urn lid',dx,1.87,.2,.5,.09,brass,root);a.box('urn dispenser',dx,1.35,.48,.07,.1,.2,brass,root);}
  for(let i=0;i<4;i++)a.cyl('stacked paper cups',1.65,1.16+i*.08,.3,.2,.14,'#e9ddc6',root);
  a.box('pastry tray',2.25,1.14,.7,.7,.04,.6,brass,root);for(const dx of[2.1,2.4]){const pastry=a.sphere('morning pastry',dx,1.25,.7,.23,'#c39960',root);pastry.scaling.x=1.3;}
  return true;
 }
 if(f.kind==='lobbyScanner'){
  for(const side of[-1,1]){a.box('metal detector upright',x+side*1.55,1.45,z,.3,2.9,.75,ink);a.box('detector brass trim',x+side*1.55,1.45,z+.39,.16,2.75,.035,brass);a.box('scanner green status',x+side*1.55,2.5,z+.42,.09,.18,.025,'#99bd74');a.box('detector foot',x+side*1.55,.04,z,.45,.08,1.05,ink);}
  a.box('metal detector lintel',x,2.9,z,3.4,.3,.75,ink);
  a.text('WELCOME  ·  SECURITY',x,2.91,z+.39,2.75,.2,'#f2e9ce','',Math.PI);
  a.box('entrance runner',x,.018,z,2.65,.025,3,'#637570');
  return true;
 }
 if(f.kind==='lobbySecurityTray'){
  a.box('screening table',x,.86,z,w,.12,d,stone);for(const dx of[-.58,.58])for(const dz of[-.65,.65])a.box('screening table leg',x+dx,.42,z+dz,.07,.84,.07,ink);
  a.box('bag conveyor belt',x,.96,z,1.12,.1,d,'#34474b');
  for(let i=0;i<7;i++){const roller=a.cyl('conveyor roller',x,1.015,z-.65+i*.22,.07,1.08,'#98a6a1');roller.rotation.z=Math.PI/2;}
  for(const side of[-1,1])a.box('bag scanner housing',x+side*.57,1.37,z,.25,.78,.95,ink);
  a.box('scanner canopy',x,1.8,z,1.4,.17,.95,ink);
  for(const end of[-1,1])for(let i=0;i<8;i++)a.box('scanner curtain',x-.42+i*.12,1.42,z+end*.49,.105,.53,.025,'#445653');
  a.box('scanner screen mount',x+.82,1.28,z,.1,.65,.1,brass);
  a.box('security scanner display',x+.82,1.6,z,.42,.3,.07,ink);
  a.box('xray monitor image',x+.82,1.6,z+.04,.36,.23,.01,'#789e94');
  a.box('belongings tray',x,1.08,z+.66,.72,.1,.38,'#7a9492');
  a.text('BAG SCAN',x,1.82,z+.5,1.3,.3,'#e9ddc6','',Math.PI);return true;
 }
 if(f.kind==='aquarium'){
  const before=new Set([...a.scene.meshes,...a.scene.transformNodes]);const firstFish=a.fish.length;
  a.aquarium({...f,x:0,z:0,w:d,d:w});
  const root=new TransformNode('right wall aquarium',a.scene);root.position.set(x,0,z);root.rotation.y=Math.PI/2;root.scaling.y=1.8;
  for(const node of [...a.scene.meshes,...a.scene.transformNodes])if(node!==root&&!before.has(node)&&!node.parent)node.parent=root;
  a.fish.slice(firstFish).forEach((fish,i)=>{fish.position.x=(i-2)*1.7;fish.metadata.x=fish.position.x;});return true;
 }
 return false;
}

export function decorateLobby(a:OfficeArt){
 // Stone finishes frame an uninterrupted entrance-to-lift promenade.
 const bounds=LOBBY_LAYOUT.bounds,rear=-bounds.d/2;
 a.box('lobby limestone floor',0,.003,0,bounds.w-.2,.012,bounds.d-.2,'#d9d3bf');
 for(let x=-12;x<=12;x+=4)a.box('stone tile seam',x,.012,0,.022,.006,bounds.d-.4,'#bab6a6');
 for(let z=-14;z<=14;z+=4)a.box('stone tile seam',0,.012,z,bounds.w-.4,.006,.022,'#bab6a6');
 for(const x of[-2.65,2.65])a.box('brass walkway inlay',x,.016,0,.045,.008,bounds.d-.4,brass);
 a.box('reception full height backing',-9,3.25,rear+.18,12.5,6.5,.14,oak);
 for(let i=0;i<38;i++)a.box('reception vertical slat',-15.1+i*.33,3.25,rear+.3,.11,6.5,.08,'#aa8a60');
 // Oversized four-petal brand emblem and wordmark on the reception wall.
 for(const dx of[-.38,.38])for(const dy of[-.38,.38]){const petal=a.sphere('ooooffice brand petal',-4.6+dx,4.35+dy,rear+.45,.7,'#e7d5a8');petal.scaling.set(1,1,.22);}
 a.text('ooooffice.',-10.15,4.4,rear+.4,24,5,'#f7ebcf','',Math.PI);
 a.text('ABOVE THE EVERYDAY',-9,3.25,rear+.4,6,1.4,'#f7ebcf','',Math.PI);
 a.text('LOBBY  /  G',0,4,rear+.25,4,.5,ink,'',Math.PI);
 // The chandelier is overhead; the entire floor beneath it stays clear.
 const c=LOBBY_LAYOUT.chandelier;
 a.cyl('chandelier ceiling rose',c.x,6.82,c.z,1,.12,brass);
 for(const [radius,y,count] of [[2.25,4.95,20],[1.4,4.25,12]]){
  const ring=MeshBuilder.CreateTorus('brass chandelier ring',{diameter:radius*2,thickness:.065,tessellation:48},a.scene);ring.position.set(c.x,y,c.z);ring.material=a.mat(brass);
  for(let i=0;i<count;i++){const angle=i/count*Math.PI*2,px=c.x+Math.cos(angle)*radius,pz=c.z+Math.sin(angle)*radius;
   if(i%4===0)a.tube('chandelier suspension',new Vector3(c.x,6.8,c.z),new Vector3(px,y,pz),.025,brass);
   const length=.35+(i%3)*.16;a.cyl('glass chandelier drop',px,y-length/2,pz,.13,length,'#f1e1b9');a.sphere('chandelier pearl',px,y-length,pz,.2,'#fff0cd');
  }
 }
 for(const x of[-11.4,11.4])for(const z of[3.8,10]){a.cyl('lounge lamp foot',x,.06,z,.65,.12,brass);a.cyl('lounge lamp stem',x,1.15,z,.055,2.2,brass);a.cyl('linen lamp shade',x,2.2,z,.8,.55,'#ece0c3',undefined,.55);}
 a.text('ARRIVE. SETTLE IN. CONNECT.',0,5.3,LOBBY_LAYOUT.bounds.d/2-.2,8,.45,ink);
}
