import {floorGroundHeight} from '../../shared/building';
import {wavePose} from '../../shared/camera';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import type {Skeleton} from '@babylonjs/core/Bones/skeleton';
import type {OfficeArt} from './art';
import {SoftBody,ease,frontOf,mix,tone,type Joint,type Ring,type Shade} from './soft-body';
import {groundHeight,type Player} from '../../shared/world';
/** The joints the poses turn. Torso and hips sit at the floor, so anything placed on them uses plain heights. */
const JOINTS:Joint[]=[{name:'torso',parent:-1,at:[0,0,0]},{name:'hips',parent:-1,at:[0,0,0]},{name:'head',parent:0,at:[0,1.65,0]},
 {name:'left shoulder',parent:0,at:[-.29,1.36,0]},{name:'right shoulder',parent:0,at:[.29,1.36,0]},{name:'left elbow',parent:3,at:[0,-.31,0]},{name:'right elbow',parent:4,at:[0,-.31,0]},
 {name:'left hip',parent:-1,at:[-.125,.81,0]},{name:'right hip',parent:-1,at:[.125,.81,0]},{name:'left knee',parent:7,at:[0,-.39,0]},{name:'right knee',parent:8,at:[0,-.39,0]}];
const TORSO=0,HIPS=1,HEAD=2,ARMS=[3,4],ELBOWS=[5,6],LEGS=[7,8],KNEES=[9,10];
const even=(list:[number,number][]):Ring[]=>list.map(([y,r])=>[y,r,r]);
/** What a character is built from: when this text changes, it is built again. */
export const appearanceOf=(p:Player)=>JSON.stringify([p.avatar,p.name,p.department,p.title||p.role,p.approved]);
/**
 * A person: the office's blocky figure with soft corners. One continuous mesh on a small skeleton, so nothing comes
 * apart at the shoulders, elbows and knees; creases and undersides are shaded in the colours themselves.
 */
export class AvatarRig {
 root:TransformNode;torso:TransformNode;head:TransformNode;leftArm:TransformNode;rightArm:TransformNode;leftElbow:TransformNode;rightElbow:TransformNode;leftLeg:TransformNode;rightLeg:TransformNode;leftKnee:TransformNode;rightKnee:TransformNode;heart:TransformNode;headset:TransformNode;shadow:Mesh;label:Mesh;body:Mesh;private skeleton:Skeleton;private faded=false;appearance:string;
 constructor(public art:OfficeArt,p:Player,myId:string){
 const c=p.avatar.cosmetics||{},a={...p.avatar,style:c.hairstyle&&c.hairstyle!=='legacy'?'crop':p.avatar.style,top:c.topStyle&&c.topStyle!=='legacy'?'tshirt':p.avatar.top},scene=art.scene;this.appearance=appearanceOf(p);
 this.root=new TransformNode(`person-${p.id}`,scene);this.root.position.set(p.x,p.y,p.z);this.height=p.y;this.root.rotation.y=p.rotation;
 this.root.scaling.set(c.build==='slim'?.9:c.build==='broad'?1.1:1,c.height==='short'?.95:c.height==='tall'?1.05:1,1);
 const nodes:TransformNode[]=[];for(const j of JOINTS){const n=new TransformNode(j.name,scene);n.parent=j.parent<0?this.root:nodes[j.parent];n.position.set(...j.at);nodes.push(n);}
 [this.torso,,this.head,this.leftArm,this.rightArm,this.leftElbow,this.rightElbow,this.leftLeg,this.rightLeg,this.leftKnee,this.rightKnee]=nodes;
 const b=new SoftBody(JOINTS),sides=[0,1] as const,out=(s:number)=>s?1:-1;
 this.clothes(b,a,c,sides,out);this.face(b,a,c);this.hair(b,a,c);
 // ID card on its lanyard, lying on the chest.
 const chest=this.chest,cardY=1.1,cardZ=Math.max(chest(0,cardY+.09),chest(.07,cardY))+(c.outerwear&&c.outerwear!=='none'?.03:.014);
 for(const s of sides){const line:[number,number,number][]=[0,.2,.4,.6,.8,1].map(t=>{const x=out(s)*(.012+.088*t),y=cardY+.1+(1.452-cardY-.1)*t;return [x,y,Math.max(chest(x,y)+.008,t<.4?cardZ-.004:0)];});line.push([out(s)*.098,1.462,.0]);b.cord(line,.0115,'#7952b3',TORSO,{flat:.35});}
 b.block(0,cardY,cardZ,.165,.215,.014,p.approved?'#f3efe1':'#d7d3c9',TORSO).block(0,cardY+.112,cardZ,.03,.03,.016,'#aab2b4',TORSO);
 const built=b.person(`${p.id} body`,scene,this.root,nodes);this.body=built.mesh;this.skeleton=built.skeleton;this.body.material=art.peopleMaterial();
 art.text(`${p.name}\n${p.approved?p.department:'Visitor'}\n${p.approved?p.title||p.role:'Awaiting approval'}`,0,cardY,cardZ+.0085,.15,.17,'#35443e','',Math.PI,this.torso);
 if(c.topStyle==='jersey')art.text('07',0,1.27,chest(.05,1.27)+.012,.17,.15,'#fff9e7','',Math.PI,this.torso);
 // Switched on and off, so separate from the body.
 this.headset=new TransformNode('call-center headset',scene);this.headset.parent=this.head;const set=new SoftBody(),arc:[number,number,number][]=[];for(let i=0;i<=12;i++){const q=i/12*Math.PI;arc.push([Math.cos(q)*.205,.01+Math.sin(q)*.262,-.01]);}
 set.cord(arc,.021,'#303c42',0,{flat:1.7});for(const s of sides){set.ball(out(s)*.2,-.005,-.005,.045,.09,.08,'#26343b',0,{e:3});}set.cord([[.21,-.05,.03],[.19,-.1,.13],[.09,-.115,.2]],.011,'#38494d').ball(.08,-.113,.203,.018,.015,.015,'#20292d');set.mesh('headset',scene,this.headset).material=art.peopleMaterial();this.headset.setEnabled(false);
 this.heart=new TransformNode('flying kiss',scene);this.heart.parent=this.root;const love=new SoftBody();for(const s of sides)love.ball(out(s)*.036,.028,0,.055,.055,.035,'#d9686a');love.block(0,-.012,0,.115,.115,.062,'#d9686a',0,{e:3.4,turn:[0,0,Math.PI/4]}).mesh('heart',scene,this.heart).material=art.peopleMaterial();this.heart.setEnabled(false);
 const shadow=MeshBuilder.CreateGround('character contact shadow',{width:.8,height:.8},scene);shadow.material=art.shadowMaterial();shadow.isPickable=false;this.shadow=shadow;
 this.label=art.text(p.id===myId?'You':p.name,0,2.04,0,1.45,.25,'#eef0e3','#3d5148',0,this.root);this.label.billboardMode=Mesh.BILLBOARDMODE_ALL;
 }
 /** How far forward the clothes come at a point of the chest: buttons, lapels and the ID card lie on it. */
 chest=(_x:number,_y:number)=>.2;
 private clothes(b:SoftBody,a:Player['avatar'],c:NonNullable<Player['avatar']['cosmetics']>,sides:readonly number[],out:(s:number)=>number){
 const long=a.top==='hoodie'||a.top==='buttondown'||c.topStyle==='sweater'||c.topStyle==='office'||Boolean(c.outerwear&&c.outerwear!=='none'),tank=c.topStyle==='tank',crop=c.topStyle==='crop',wide=c.topStyle==='oversized'?1.06:c.topStyle==='sweater'||a.top==='hoodie'?1.025:1,hem=crop?1.02:c.topStyle==='oversized'?.8:.85;
 const jacket=c.outerwear&&c.outerwear!=='none'?c.outerColor||'#46546a':'',top=jacket||a.shirt,cream='#e5e1d3';
 // Torso: squared shoulders that slope into the neck; darker under the arms and at the hem.
 const shape:Ring[]=[[hem-.004,.232,.148],[hem+.006,.25,.163],[Math.max(.95,hem+.03),.249,.165],[1.08,.262,.174],[1.2,.29,.188],[1.3,.308,.192],[1.36,.306,.182],[1.405,.275,.158],[1.437,.19,.122],[1.458,.105,.09]].map(([y,w,d])=>[y,w*wide,d*wide]) as Ring[];
 this.chest=(x,y)=>frontOf(shape,3,x,y);
 const cloth:Shade=(x,y,z)=>(1-.2*ease((Math.abs(x)-.2)/.09)*ease((1.34-y)/.1))*(1-.12*ease((hem+.07-y)/.07))*(1-.14*ease((y-1.41)/.04))*(z<0?.96:1);
 b.loft(shape,a.shirt,TORSO,{e:3,sides:24,shade:cloth});
 if(crop)b.loft([[.84,.2,.135],[.94,.205,.14],[1.06,.215,.15]],a.skin,TORSO,{e:2.8,shade:(_x,y)=>1-.25*ease((y-.98)/.05)});
 b.loft([[1.39,.072,.07],[1.47,.066,.063],[1.6,.067,.064,.004]],a.skin,TORSO,{e:2.3,shade:(_x,y,z)=>1-.3*ease((y-1.46)/.06)*(z>-.03?1:.6)});
 const ring=(y:number,r:number,thick:number,color:string,flat=1)=>b.cord(Array.from({length:18},(_,i):[number,number,number]=>{const q=i/18*Math.PI*2;return [Math.cos(q)*r,y+(Math.sin(q)>0?-.012*Math.sin(q):.008),Math.sin(q)*r*.92];}),thick,color,TORSO,{closed:true,flat});
 const collared=a.top==='polo'||a.top==='buttondown'||c.topStyle==='office';
 if(collared){b.loft([[1.43,.112,.1],[1.455,.1,.09],[1.492,.086,.08],[1.497,.076,.07]],cream,TORSO,{e:2.4});for(const s of sides)b.block(out(s)*.058,1.437,.108,.085,.022,.07,cream,TORSO,{e:4,turn:[.75,0,out(s)*-.5]});b.block(0,1.24,this.chest(0,1.24)+.001,.034,a.top==='polo'?.16:.0,.01,tone(a.shirt,.88),TORSO);
  for(let i=0;i<(a.top==='polo'?2:5);i++){const y=1.355-i*(a.top==='polo'?.07:.088);b.ball(0,y,this.chest(0,y)+.003,.0125,.0125,.007,cream,TORSO,{sides:8});}}
 else ring(1.452,tank?.112:.098,.013,tone(a.shirt,.86));
 if(a.top==='hoodie'){b.ball(0,1.43,-.13,.165,.1,.095,tone(a.shirt,.94),TORSO,{e:2.4,sides:16,shade:(_x,y)=>.82+.18*ease((y-1.36)/.12)});ring(1.462,.118,.03,a.shirt);for(const s of sides)b.cord([1.4,1.33,1.25,1.2].map(y=>[out(s)*(.06+(1.4-y)*.06),y,this.chest(.06,y)+.012]),.0065,'#e4e1d0',TORSO);b.block(0,.98,this.chest(0,.98)+.004,.27,.15,.03,tone(a.shirt,.93),TORSO,{e:5});}
 if(jacket){// One shell round the back and sides, open at the front; a blazer has its collar folded back along the opening.
  const open=(y:number)=>.075+.035*ease((1.43-y)/.5);
  b.wrap(shape.slice(0,-1).map(([y,w,d]):Ring=>[y<hem+.02?y-.014:y,w,d]),.016,open,jacket,TORSO,{shade:cloth});
  for(const s of sides){const x=out(s);if(c.outerwear==='blazer')b.cord([[x*.082,1.437,this.chest(.09,1.43)+.02],[x*.118,1.375,this.chest(.118,1.37)+.02],[x*.135,1.31,this.chest(.135,1.31)+.02],[x*.108,1.22,this.chest(.108,1.22)+.02],[x*.09,1.14,this.chest(.09,1.14)+.018]],[.02,.034,.04,.024,.006],tone(jacket,1.16),TORSO,{flat:.22,sides:10});}
 }
 // Arms in one piece from shoulder to wrist; the elbow bends inside it.
 for(const s of sides){const bend=(_x:number,y:number):[number,number]=>[ELBOWS[s],ease((-.31+.075-y)/.15)],inner:Shade=x=>1-.16*ease((-x*out(s)+.01)/.07);
  b.loft(even([[.05,.02],[.042,.05],[0,.068],[-.15,.066],[-.25,.061],[-.31,.059],[-.37,.06],[-.46,.056],[-.58,.047],[-.63,.045]]),a.skin,ARMS[s],{e:2.4,bend,shade:inner});
  if(!tank)b.loft(long?even([[.062,.02],[.055,.05],[.034,.078],[-.015,.094],[-.13,.088],[-.24,.08],[-.31,.077],[-.38,.077],[-.5,.068],[-.572,.066],[-.585,.061],[-.578,.05]]):even([[.062,.02],[.055,.05],[.034,.078],[-.015,.094],[-.1,.092],[-.2,.091],[-.232,.092],[-.242,.086],[-.232,.066]]),top,ARMS[s],{e:2.7,bend,shade:(x,y,z)=>(inner(x,y,z) as number)*(y<(long?-.54:-.205)?.9:1)});
  // Hands: palm, curled fingers and a thumb.
  const e=ELBOWS[s];b.ball(0,-.35,.008,.034,.058,.047,a.skin,e,{e:2.8}).ball(out(s)*-.006,-.413,.014,.029,.046,.041,a.skin,e,{e:3,turn:[.12,0,out(s)*-.16],shade:(_x,y)=>1-.08*ease((-.42-y)/.03)}).ball(out(s)*-.012,-.367,.056,.0155,.036,.0165,a.skin,e,{turn:[-.45,0,0]});}
 // Hips and legs.
 const bottom=a.bottom||'trousers',skirt=c.bottomStyle==='skirt',leg=a.trousers;
 b.loft([[.71,.09,.08],[.722,.15,.105],[.76,.205,.128],[.82,.232,.15],[.9,.226,.148],[.94,.2,.13]],leg,HIPS,{e:2.8,sides:22,shade:(x,y)=>(1-.3*ease((y-.83)/.04))*(1-.25*ease((.76-y)/.05)*ease((.09-Math.abs(x))/.09))});
 for(const s of sides){const bend=(_x:number,y:number):[number,number]=>[KNEES[s],ease((-.39+.085-y)/.17)],inner:Shade=(x,y)=>1-.2*ease((-x*out(s)-.01)/.09)*ease((y+.5)/.3);
  const bare=bottom==='shorts';
  if(bare)b.loft(even([[-.18,.05],[-.22,.082],[-.32,.08],[-.39,.077],[-.47,.079],[-.6,.066],[-.7,.054],[-.75,.05]]),a.skin,LEGS[s],{e:2.4,bend,shade:inner});
  b.loft(bare?even([[.1,.03],[.09,.076],[.05,.112],[0,.121],[-.15,.117],[-.27,.113],[-.315,.114],[-.325,.107],[-.31,.075]]):even([[.1,.03],[.09,.076],[.05,.112],[0,.121],[-.14,.113],[-.28,.098],[-.39,.09],[-.48,.088],[-.62,.079],[-.7,.077],[-.712,.07],[-.7,.05]]),leg,LEGS[s],{e:2.8,sides:20,bend,shade:(x,y,z)=>(inner(x,y,z) as number)*(bare&&y<-.29?.9:1)});
  if(bottom==='jeans'){b.cord([[-.05,.045,.115],[0,.02,.124],[.05,.045,.113]].map(([x,y,z]):[number,number,number]=>[x,y,z]),.004,'#a5ae9b',LEGS[s]);b.cord([[out(s)*.121,.02,0],[out(s)*.113,-.15,0],[out(s)*.099,-.28,0]],.0035,'#a5ae9b',LEGS[s]);if(!bare)b.loft(even([[-.7,.08],[-.698,.084],[-.655,.084],[-.652,.08]]),mix(leg,'#ffffff',.14),LEGS[s],{e:2.8,sides:20,bend});}
  if(c.bottomStyle==='cargo')b.block(out(s)*.115,-.2,.0,.045,.15,.14,tone(leg,.93),LEGS[s]).block(out(s)*.121,-.14,.0,.045,.04,.15,tone(leg,.84),LEGS[s]);
  if(c.bottomStyle==='joggers')b.loft(even([[-.345,.06],[-.34,.074],[-.3,.079],[-.285,.076]]),tone(leg,.84),KNEES[s],{e:2.6});
  // Shoes: a rounded toe on a sole.
  const k=KNEES[s],shoe=c.shoeColor||(c.shoeStyle==='boots'||c.shoeStyle==='heels'?'#544333':a.shoes==='office'?'#373632':'#dfdfd0'),sandal=c.shoeStyle==='sandals',dark=a.shoes==='office'||c.shoeStyle==='boots'||c.shoeStyle==='heels';
  b.loft([[-.425,.078,.142,.055],[-.42,.088,.153,.055],[-.392,.089,.154,.055],[-.386,.08,.146,.055]],dark?tone(shoe,.62):'#8d9a90',k,{e:2.7,sides:20});
  b.loft([[-.392,.08,.145,.055],[-.365,.084,.147,.053],[-.337,.079,.132,.044],[-.315,.071,.1,.02],[-.29,.066,.074,0],[-.262,.062,.064,-.004],[-.255,.05,.05,-.004]],sandal?a.skin:shoe,k,{e:2.6,sides:20,shade:(_x,y,z)=>1-.12*ease((-.37-y)/.02)-.08*ease((.02-z)/.1)});
  if(sandal){for(const z of[.1,.02])b.cord([-.082,-.05,0,.05,.082].map((x):[number,number,number]=>[x,-.335+(z<.05?.02:0)-Math.pow(Math.abs(x)/.082,3)*.05,z]),.013,shoe==='#dfdfd0'?'#8a6a4c':shoe,k,{flat:1.4});}
  else if(!dark)for(let i=0;i<3;i++)b.cord([[-.03,-.317-i*.0105,.095+i*.022],[0,-.311-i*.0105,.097+i*.022],[.03,-.317-i*.0105,.095+i*.022]],.0045,tone(shoe,.8),k,{sides:6});
  if(c.shoeStyle==='casual')b.block(0,-.31,.075,.13,.03,.05,'#ad9677',k);
  if(c.shoeStyle==='boots')b.loft(even([[-.3,.07],[-.29,.086],[-.17,.092],[-.155,.09],[-.16,.07]]),shoe,k,{e:2.6});
  if(c.shoeStyle==='heels')b.block(0,-.415,-.075,.055,.06,.05,tone(shoe,.75),k);
  if(!bare&&!skirt)continue;if(skirt&&!bare)continue;this.tattoo(b,c.legTattoo,k,-.15,.07);}
 if(skirt){// The hem goes with the legs, so it lies over the lap when sitting.
  b.loft([[.535,.262,.15],[.528,.282,.166],[.545,.284,.167],[.66,.27,.162],[.77,.25,.158],[.8,.246,.157],[.835,.238,.155],[.86,.231,.152],[.92,.222,.142]],leg,HIPS,{e:2.5,sides:28,bend:(x,y)=>[x<0?LEGS[0]:LEGS[1],.98*ease((.845-y)/.05)],shade:(x,y,z)=>(1-.09*(Math.sin(Math.atan2(z,x)*9)+1)*ease((.86-y)/.2))*(1-.25*ease((y-.86)/.04))});}
 if(c.bottomStyle==='joggers')for(const s of sides)b.cord([[out(s)*.012,.865,.162],[out(s)*.026,.8,.165],[out(s)*.03,.755,.158]],.006,'#dedbd0',HIPS);
 if(c.neckAccessory&&c.neckAccessory!=='none'){ring(1.445,.11,.0065,'#d7b45e');if(c.neckAccessory==='pendant')b.ball(0,1.375,this.chest(0,1.375)+.012,.02,.024,.009,'#d7b45e',TORSO);}
 if(c.wristAccessory&&c.wristAccessory!=='none'){b.loft(even([[-.29,.048],[-.286,.054],[-.258,.055],[-.254,.05]]),c.wristAccessory==='watch'?'#3a3f42':'#c6ac72',ELBOWS[0],{e:2.4});if(c.wristAccessory==='watch')b.block(-.054,-.272,0,.014,.05,.05,'#c9cfd0',ELBOWS[0],{e:4}).block(-.06,-.272,0,.008,.038,.038,'#293e48',ELBOWS[0],{e:4});}
 if(!long){this.tattoo(b,c.leftArmTattoo,ELBOWS[0],-.13,.052);this.tattoo(b,c.rightArmTattoo,ELBOWS[1],-.13,.052);}this.tattoo(b,c.neckTattoo,TORSO,1.485,.06);
 }
 private tattoo(b:SoftBody,slot:string|undefined,joint:number,y:number,z:number){if(!slot||slot==='none')return;for(let i=0;i<3;i++)b.block((i-1)*.022,y+i*.024,z,slot==='bands'?.075:.022,.011,.012,'#34433d',joint,{sides:8,turn:[0,0,slot==='chevron'?(i%2?-.7:.7):slot==='stars'?Math.PI/4:0]});}
 private face(b:SoftBody,a:Player['avatar'],c:NonNullable<Player['avatar']['cosmetics']>){
 const e=c.headShape==='round'?2.2:c.headShape==='square'?3.8:2.8,jaw=(c.headShape==='round'?.01:c.headShape==='square'?.02:0)+(c.face==='angular'?-.012:0),w=c.face==='wide'?1.07:1,chin=c.face==='angular'?.018:0;
 const skull:Ring[]=([[-.212,.05,.055,.036],[-.203,.088+chin*.4,.092,.03],[-.176,.118+jaw,.126,.02],[-.12,.141+jaw,.148,.012],[-.04,.156,.157,.007],[.04,.161,.16,.005],[.12,.159,.158,0],[.185,.138,.138,-.006],[.222,.085,.085,-.006]] as Ring[]).map(([y,x,d,z])=>[y,x*w,d,z]);
 const at=(x:number,y:number)=>frontOf(skull,e,x,y);
 // Warmer cheeks, nose and chin; a little shade under the jaw and below the hairline.
 const skin:Shade=(x,y,z)=>{const cheek=ease(1-Math.hypot((Math.abs(x)-.092)/.055,(y+.052)/.05))*(z>.05?1:0),dim=(1-.22*ease((-.17-y)/.04))*(1-.13*ease((y-.045)/.045));return [dim,dim*(1-.085*cheek),dim*(1-.095*cheek)];};
 b.loft(skull,a.skin,HEAD,{e,sides:26,shade:skin});
 const lip=c.makeup==='rose'?'#bc686f':c.makeup==='plum'?'#754563':mix(a.skin,'#7a3a34',.55),iris=c.eyeTint||{blue:'#456c9e',green:'#43744f',gray:'#7c8a90',brown:'#3d2820'}[c.eyeColor||'brown'],brow=c.eyebrows==='bold'?.0125:c.eyebrows==='fine'?.005:.0085;
 for(const s of[-1,1]){
  b.ball(s*.163*w,-.012,-.004,.024,.043,.031,a.skin,HEAD,{turn:[0,s*-.3,0],shade:x=>Math.abs(x)>.172*w?[1,.93,.92]:[.88,.8,.78]});
  b.cord([[s*.036,.0505,at(.036,.05)+.003],[s*.052,.0555,at(.052,.055)+.004],[s*.07,.0575,at(.07,.057)+.004],[s*.087,.0545,at(.087,.054)+.003],[s*.102,.047,at(.102,.047)+.003]],[brow*.75,brow,brow,brow*.8,brow*.45],a.hair,HEAD,{flat:.7});
  b.ball(s*.067,.004,at(.067,.004)-.001,.0155,.02,.0085,iris,HEAD,{e:2.4}).ball(s*.067+.0055,.0115,at(.067,.01)+.0062,.0046,.0052,.003,'#ffffff',HEAD,{sides:8});
  if(c.makeup&&c.makeup!=='none')b.cord([[s*.048,.024,at(.048,.024)+.002],[s*.067,.029,at(.067,.029)+.002],[s*.09,.024,at(.09,.024)+.002]],.004,lip,HEAD,{sides:6});}
 const nose=c.nose==='wide'?[.029,.025]:c.nose==='small'?[.0145,.019]:[.02,.028];b.ball(0,-.032,at(0,-.032)+.006,nose[0],nose[1],.0215,a.skin,HEAD,{e:2.2,shade:(_x,y)=>y<-.04?[.93,.84,.82]:[1,.95,.94]});
 const lift=c.mouth==='smile'?.014:.0055,half=c.mouth==='smile'?.042:.034,thick=c.mouth==='full'?.0095:.0058;b.cord([-1,-.5,0,.5,1].map((t):[number,number,number]=>[t*half,-.106+lift*t*t,at(t*half,-.106)+.001]),[thick*.5,thick,thick*1.05,thick,thick*.5],lip,HEAD,{flat:.8});
 if(c.facialHair&&c.facialHair!=='none'){const shade=c.facialHair==='stubble'?mix(a.skin,a.hair,.32):a.hair,grow=c.facialHair==='stubble'?.002:.011;
  if(c.facialHair!=='mustache')b.loft(([[-.215,.05,.06,.038],[-.206,.09,.096,.03],[-.176,.119+jaw,.128,.02],[-.135,.139+jaw,.146,.013],[-.124,.13+jaw,.137,.012]] as Ring[]).map(([y,x,d,z])=>[y-(c.facialHair==='beard'?.008:0),x*w+grow,d+grow,z]),shade,HEAD,{e,sides:26});
  if(c.facialHair!=='stubble')b.cord([-1,-.5,0,.5,1].map((t):[number,number,number]=>[t*.05,-.08-.006*t*t,at(t*.05,-.077)+.004]),[.006,.0125,.011,.0125,.006],a.hair,HEAD,{flat:.7});
  if(c.facialHair==='beard')for(const s of[-1,1])b.cord([[s*.158*w,.03,.03],[s*.156*w,-.05,.045],[s*.142*w,-.13,.05]],[.012,.016,.02],a.hair,HEAD,{flat:1.6});}
 // Glasses, masks, hats, earrings.
 const specs=a.accessory==='glasses'||c.faceAccessory==='glasses'||c.faceAccessory==='sunglasses';
 if(specs){const dark=c.faceAccessory==='sunglasses',z=at(.03,.005)+.016;for(const s of[-1,1]){const rim=Array.from({length:16},(_,i):[number,number,number]=>{const q=i/16*Math.PI*2,k=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),.7);return [s*.07+k(Math.cos(q))*.05,.004+k(Math.sin(q))*.036,z-Math.abs(s*.07+Math.cos(q)*.05)*.1];});b.cord(rim,.0055,'#2c3a34',HEAD,{closed:true});if(dark)b.block(s*.07,.004,z-.007,.094,.066,.006,'#1d2529',HEAD,{e:4});b.cord([[s*.12,.012,z-.012],[s*.166*w,.01,.02],[s*.168*w,-.002,-.02]],.005,'#2c3a34',HEAD);}b.cord([[-.02,.012,z-.002],[0,.016,z],[.02,.012,z-.002]],.005,'#2c3a34',HEAD);}
 if(c.faceAccessory==='mask')b.loft([[-.19,.09,.1,.036],[-.17,.128+jaw,.138,.026],[-.1,.15+jaw,.158,.014],[-.03,.12,.158,.02],[-.022,.1,.145,.022]],a.shirt,HEAD,{e,sides:26});
 if(a.accessory==='cap'||c.headAccessory==='cap'||c.headAccessory==='hat'){const hat=c.headAccessory==='hat';b.loft([[.09,.18,.178,-.008],[.095,.188,.187,-.008],[.17,.188,.186,-.01],[.235,.165,.165,-.012],[.275,.1,.1,-.012],[.285,.03,.03,-.012]],a.shirt,HEAD,{e:2.5,sides:24});if(hat)b.loft([[.088,.27,.28,-.005],[.094,.285,.295,-.005],[.106,.28,.29,-.005]],tone(a.shirt,.9),HEAD,{e:2.2,sides:28}).loft([[.106,.19,.19,-.008],[.108,.194,.192,-.008],[.14,.194,.192,-.008],[.142,.19,.188,-.008]],tone(a.shirt,.6),HEAD,{e:2.5,sides:24});else b.block(0,.103,.215,.29,.022,.2,tone(a.shirt,.9),HEAD,{e:3,turn:[.1,0,0]});}
 if(c.headAccessory==='beanie')b.loft([[.07,.178,.176,-.008],[.074,.19,.188,-.008],[.13,.191,.189,-.008],[.136,.186,.184,-.008]],tone(a.shirt,.86),HEAD,{e:2.5,sides:24}).loft([[.13,.183,.181,-.01],[.2,.176,.175,-.012],[.265,.13,.13,-.014],[.3,.06,.06,-.014],[.305,.02,.02,-.014]],a.shirt,HEAD,{e:2.4,sides:24}).ball(0,.32,-.014,.034,.032,.034,tone(a.shirt,1.15),HEAD);
 for(const s of[-1,1])if(c.earAccessory&&c.earAccessory!=='none'){if(c.earAccessory==='studs')b.ball(s*.186*w,-.045,.004,.0095,.0095,.0095,'#d7b45e',HEAD,{sides:8});else b.cord(Array.from({length:14},(_,i):[number,number,number]=>{const q=i/14*Math.PI*2;return [s*.183*w,-.085+Math.sin(q)*.032,.002+Math.cos(q)*.032];}),.0048,'#d7b45e',HEAD,{closed:true,sides:6});}
 if(c.piercing==='nose')b.ball(.021,-.04,at(.021,-.04)+.014,.0055,.0055,.0055,'#d5d6cb',HEAD,{sides:8});if(c.piercing==='eyebrow')b.ball(.094,.06,at(.094,.06)+.006,.006,.006,.006,'#d5d6cb',HEAD,{sides:8});
 if(c.faceTattoo&&c.faceTattoo!=='none')this.tattoo(b,c.faceTattoo,HEAD,-.05,at(.02,-.04)+.002);
 }
 private hair(b:SoftBody,a:Player['avatar'],c:NonNullable<Player['avatar']['cosmetics']>){
 const h=a.hair,style=c.hairstyle&&c.hairstyle!=='legacy'?c.hairstyle:a.style,covered=a.accessory==='cap'||['cap','hat','beanie'].includes(c.headAccessory||''),glow:Shade=(_x,y,z)=>.84+.2*ease((y-.02)/.2)+(z>.05&&y>.15?.05:0);
 const long=style==='bob'||style==='long'||style==='braids';
 if(style==='buzz'){const s=mix(h,a.skin,.22);b.loft([[.082,.15,.15,-.006],[.088,.165,.164,-.004],[.15,.156,.156,-.006],[.2,.134,.134,-.008],[.232,.08,.08,-.008]],s,HEAD,{e:2.8,sides:24}).loft([[-.06,.12,.06,-.09],[-.05,.15,.08,-.086],[.09,.164,.095,-.074]],s,HEAD,{e:2.7});return;}
 // The top, the back of the head and short sides.
 if(!covered)b.loft([[.076,.15,.15,-.01],[.084,.173,.172,-.008],[.13,.178,.176,-.011],[.19,.163,.162,-.014],[.232,.12,.122,-.015],[.252,.055,.056,-.015]],h,HEAD,{e:2.6,sides:26,shade:glow});
 b.loft([[long?-.13:-.095,.125,.07,-.082],[long?-.12:-.085,.15,.088,-.086],[0,.172,.105,-.08],[.1,.177,.112,-.072]],h,HEAD,{e:2.6,sides:20,shade:glow});
 for(const s of[-1,1])b.block(s*.158,.05,.03,.022,.09,.05,h,HEAD,{e:3.4,shade:()=>.9});
 if(style==='bob')for(const s of[-1,1])b.ball(s*.158,-.045,-.03,.038,.15,.105,h,HEAD,{e:3,shade:glow});
 if(style==='long'){b.loft([[-.34,.1,.03,-.115],[-.325,.15,.045,-.115],[-.15,.182,.062,-.108],[.1,.176,.085,-.09]],h,HEAD,{e:2.8,sides:20,shade:glow});for(const s of[-1,1])b.cord([[s*.163,.1,.01],[s*.18,-.03,.0],[s*.186,-.17,-.015],[s*.172,-.3,-.03]],[.028,.036,.038,.02],h,HEAD,{flat:1.9,shade:glow});}
 if(style==='braids')for(const s of[-1,1]){for(let i=0;i<7;i++)b.ball(s*(.178+.004*Math.sin(i*2)),.0-i*.058,-.045+(i%2?.01:-.01),.038-i*.002,.036,.036-i*.002,h,HEAD,{shade:(_x,y)=>.86+.14*ease((y+.02+i*.058+.036)/.06)});b.ball(s*.178,-.4,-.045,.022,.012,.022,'#c98b7f',HEAD).ball(s*.178,-.425,-.045,.018,.028,.018,h,HEAD);}
 if(covered)return;
 // A soft fringe, swept to one side, so the hairline is not a straight edge.
 if(['crop','bob','ponytail','bun','long','braids'].includes(style)){const low=style==='crop'?.012:0;b.cord([[-.15,.075+low,.085],[-.105,.098+low,.15],[-.02,.122,.176],[.075,.118,.165],[.145,.086,.1]],[.018,.034,.042,.036,.016],h,HEAD,{sides:12,flat:.8,shade:glow});}
 if(style==='quiff')for(const [x,k] of [[-.095,.8],[-.035,1],[.03,1.04],[.092,.84]])b.cord([[x,.11,.142],[x*1.02,.18,.186],[x,.245,.17*1],[x*.9,.262,.09],[x*.8,.232,-.02]],[.03*k,.046*k,.052*k,.046*k,.03*k],h,HEAD,{sides:12,shade:glow});
 if(style==='ponytail'){b.ball(0,.1,-.195,.034,.034,.026,'#c98b7f',HEAD);b.cord([[0,.1,-.19],[0,.1,-.245],[0,.02,-.275],[0,-.11,-.262],[0,-.22,-.24]],[.03,.056,.064,.05,.012],h,HEAD,{sides:12,shade:glow});}
 if(style==='bun')b.ball(0,.262,-.07,.088,.08,.085,h,HEAD,{shade:(_x,y)=>.82+.2*ease((y-.2)/.12)}).cord(Array.from({length:12},(_,i):[number,number,number]=>{const q=i/12*Math.PI*2;return [Math.cos(q)*.062,.206,-.066+Math.sin(q)*.062];}),.012,tone(h,.7),HEAD,{closed:true});
 if(style==='curls')for(let i=0;i<22;i++){const q=i*2.4,r=Math.sqrt((i+.5)/22),up=.2+.06*(1-r*r)-(r>.8?.045:0);b.ball(Math.sin(q)*.165*r,up,-.02+Math.cos(q)*.155*r,.06,.054,.06,h,HEAD,{sides:10,shade:(_x,y)=>.8+.24*ease((y-up+.045)/.09)});}
 if(style==='sidepart'){b.loft([[.15,.16,.15,.0],[.19,.172,.165,.004],[.238,.14,.14,.0],[.262,.07,.075,-.004]],h,HEAD,{e:2.4,sides:22,shade:glow});b.cord([[-.075,.19,.165],[-.085,.245,.06],[-.08,.235,-.08]],.006,tone(h,.55),HEAD);b.cord([[-.06,.17,.155],[.05,.185,.168],[.15,.13,.12]],[.03,.045,.025],h,HEAD,{flat:.8,shade:glow});}
 if(style==='messy')for(let i=0;i<13;i++){const q=i*2.4,r=Math.sqrt((i+.5)/13);b.ball(Math.sin(q)*.13*r,.225-.03*r*r,-.005+Math.cos(q)*.13*r,.042,.062,.042,h,HEAD,{sides:10,turn:[Math.cos(q)*r*.9,0,-Math.sin(q)*r*.9],shade:(_x,y)=>.8+.26*ease((y-.19)/.09)});}
 if(style==='mohawk')b.loft([[.2,.03,.15,-.02],[.25,.034,.16,-.02],[.31,.026,.14,-.02],[.335,.012,.09,-.02]],h,HEAD,{e:2.4,sides:20,shade:glow});
 if(c.highlight)for(const s of[-1,1])b.cord([[s*.075,.125,.17],[s*.08,.2,.13],[s*.07,.245,.02],[s*.075,.215,-.1]],[.008,.012,.012,.007],c.highlight,HEAD,{flat:.7});
 }
 update(p:Player,t:number,dt:number,myId:string,me:Player|undefined,frame:number){
 this.shadow.position.set(p.x,(p.floor==='3'?groundHeight(p):floorGroundHeight(p,p.floor))+.065,p.z);this.shadow.setEnabled(!p.bed);this.shadow.visibility=.5/(1+Math.max(0,p.y-(p.floor==='3'?groundHeight(p):floorGroundHeight(p,p.floor))));
 const distance=me?Math.hypot(me.x-p.x,me.z-p.z):0;this.root.setEnabled(distance<28||p.id===myId);if(!this.root.isEnabled()){this.shadow.setEnabled(false);return;}this.label.setEnabled(p.id!==myId&&distance<14);
 // Other people and staff arrive ten times a second: glide over the whole gap instead of hopping. You are exactly where your own prediction puts you, like the camera.
 const follow=p.id===myId?1:Math.min(1,dt*8);this.root.position.x+=(p.x-this.root.position.x)*follow;this.root.position.z+=(p.z-this.root.position.z)*follow;
 const angle=Math.atan2(Math.sin(p.rotation-this.root.rotation.y),Math.cos(p.rotation-this.root.rotation.y));this.root.rotation.y+=angle*Math.min(1,dt*16);
 // Stairs: other people glide from step to step. Your own height is already smooth (prediction.ts); jumps are followed exactly.
 const rise=p.y-this.height;this.height=p.id===myId||!p.grounded||p.seat||p.bed||Math.abs(rise)>.45?p.y:this.height+rise*Math.min(1,dt*12);this.root.position.y=this.height;
 // Far away, joints move every third frame, by the time that has passed since; the height keeps following in between.
 this.waited+=dt;if(distance>18&&frame%3){this.root.position.y+=this.bob;return;}const since=Math.min(.1,this.waited);this.waited=0;this.root.rotation.x=0;this.root.rotation.z=0;
 this.pose(p,t);this.alive(p,t+this.offset,since);this.smooth(since);this.bob=this.root.position.y-this.height;
 }
 /** Where every joint should be for what this person is doing. */
 private pose(p:Player,t:number){
 const walk=p.moving&&p.grounded?Math.sin(t*10)*.54:0;
 this.leftArm.rotation.set(walk,0,.08);this.rightArm.rotation.set(-walk,0,-.08);this.leftElbow.rotation.set(-.12-Math.abs(walk)*.25,0,0);this.rightElbow.rotation.copyFrom(this.leftElbow.rotation);
 this.leftLeg.rotation.set(-walk,0,0);this.rightLeg.rotation.set(walk,0,0);this.leftKnee.rotation.set(Math.max(0,walk)*.8,0,0);this.rightKnee.rotation.set(Math.max(0,-walk)*.8,0,0);
 this.headset.setEnabled(p.avatar.cosmetics?.headAccessory==='headphones'||p.avatar.accessory==='headset'||p.room==='csr'&&Boolean(p.seat));
 this.head.rotation.set(0,0,0);this.heart.setEnabled(false);
 if(!p.grounded){this.leftLeg.rotation.x=-.3;this.rightLeg.rotation.x=.18;this.leftKnee.rotation.x=.5;this.rightKnee.rotation.x=.3;this.leftArm.rotation.z=.4;this.rightArm.rotation.z=-.4;}
 if(p.seat){this.root.position.y=p.y-.31;this.leftLeg.rotation.x=this.rightLeg.rotation.x=-Math.PI/2;this.leftKnee.rotation.x=this.rightKnee.rotation.x=Math.PI/2;this.leftArm.rotation.x=this.rightArm.rotation.x=-.4;this.leftElbow.rotation.x=this.rightElbow.rotation.x=-.7;}
 if(p.bed){this.root.position.y=p.y;this.root.rotation.x=-Math.PI/2;this.leftArm.rotation.z=.18;this.rightArm.rotation.z=-.18;return;}
 const e=Math.max(0,(Date.now()-p.emoteAt)/1000);
 if(p.emote==='wave'){const pose=wavePose(e);this.rightArm.rotation.set(0,0,pose.shoulder);this.rightElbow.rotation.set(0,0,pose.elbow);}
 if(p.emote==='salute'){this.rightArm.rotation.set(-.5,0,.9);this.rightElbow.rotation.x=-1.8;}
 if(p.emote==='clap'){const clap=Math.sin(e*10)*.16;this.leftArm.rotation.set(-.9,0,-.2-clap);this.rightArm.rotation.set(-.9,0,.2+clap);this.leftElbow.rotation.x=this.rightElbow.rotation.x=-1.3;}
 if(p.emote==='kiss'){this.rightArm.rotation.x=e<.9?-1.15:-.7;this.rightElbow.rotation.x=e<.9?-1.25:-.15;this.heart.setEnabled(e>.7&&e<2.35);this.heart.position.set(.1,1.7+(e-.7)*.12,.4+Math.max(0,e-.7)*.65);this.heart.scaling.setAll(.6+Math.min(1,e)*.6);}
 if(['groove','shuffle','disco'].includes(p.emote)){const disco=p.emote==='disco',shuffle=p.emote==='shuffle',beat=Math.sin(e*(shuffle?10:6));this.root.position.y=p.y+Math.abs(beat)*.07;this.root.rotation.z=beat*.07;this.leftArm.rotation.z=.55+beat*.3;this.rightArm.rotation.z=disco?2.3:-.55-beat*.3;this.leftElbow.rotation.x=-1;this.rightElbow.rotation.x=disco?-.2:-1;this.leftLeg.rotation.x=beat*(shuffle?.5:.15);this.rightLeg.rotation.x=-beat*(shuffle?.5:.15);this.root.rotation.y+=disco?Math.sin(e*3)*.2:0;}
 }
 private offset=Math.random()*6;private phase=0;private speed=0;private waited=0;private bob=0;private height=0;private last=new Vector3();private shown=new Map<TransformNode,Vector3>();
 /** The walk, breathing and small shifts of weight on top of the plain poses. */
 private alive(p:Player,t:number,dt:number){
  const at=this.root.position,step=Math.hypot(at.x-this.last.x,at.z-this.last.z)/Math.max(dt,.001);this.last.copyFrom(at);this.speed+=(Math.min(step,9)-this.speed)*Math.min(1,dt*8);
  const breath=Math.sin(t*1.5),dancing=['groove','shuffle','disco'].includes(p.emote);this.torso.rotation.set(breath*.008,0,0);if(p.bed)return;
  if(p.seat){this.torso.rotation.x+=.03;return;}
  if(dancing){this.torso.rotation.z=-Math.sin(t*6)*.05;return;}
  if(!p.grounded)return;
  if(p.moving){// Knees lift as the leg swings through, the shoulders turn against the hips, and running leans in.
   const fast=Math.min(1,Math.max(0,(this.speed-3)/5)),reach=.44+fast*.3;this.phase+=dt*(8.6+fast*3.4);const s=Math.sin(this.phase),q=Math.cos(this.phase);
   for(const [hip,knee,a,b] of [[this.leftLeg,this.leftKnee,s,q],[this.rightLeg,this.rightKnee,-s,-q]] as const){const swing=Math.max(0,b);hip.rotation.set(-a*reach-.05-swing*.16,0,0);knee.rotation.set(.1+Math.pow(swing,1.4)*(.75+fast*.6)+Math.max(0,-a)*.1,0,0);}
   // The body stays at one height: the camera does too, so even a small bounce looks like shaking.
   this.torso.rotation.set(.02+fast*.12,s*.1,-q*.018);this.head.rotation.x-=fast*.1;this.head.rotation.y-=s*.06;
   const arm=.4+fast*.4,bend=.24+fast*.95;if(p.emote!=='clap'){this.leftArm.rotation.set(s*arm,0,.06);this.leftElbow.rotation.set(-bend-Math.max(0,-s)*.28,0,0);}if(!p.emote){this.rightArm.rotation.set(-s*arm,0,-.06);this.rightElbow.rotation.set(-bend-Math.max(0,s)*.28,0,0);}
   return;}
  const sway=Math.sin(t*.45);this.torso.rotation.z=sway*.012;this.torso.rotation.y=Math.sin(t*.31)*.025;this.head.rotation.y+=Math.sin(t*.23)*.06;
  if(!p.emote){this.leftArm.rotation.x=breath*.014;this.rightArm.rotation.x=-breath*.014;this.leftElbow.rotation.x=this.rightElbow.rotation.x=-.13;}
 }
 /** Joints glide to the next pose instead of jumping: sitting down, waving, coming to a stop. */
 private smooth(dt:number){const k=1-Math.exp(-dt*15);for(const n of[this.torso,this.head,this.leftArm,this.rightArm,this.leftElbow,this.rightElbow,this.leftLeg,this.rightLeg,this.leftKnee,this.rightKnee]){let v=this.shown.get(n);if(!v)this.shown.set(n,v=n.rotation.clone());v.addInPlace(n.rotation.subtract(v).scaleInPlace(k));n.rotation.copyFrom(v);}}
 private fall?:Mesh;
 /** The shadow this person throws on the floor, in the direction of the room's light: the same shape pressed flat. */
 cast(on:boolean,p:{x:number;z:number;y:number;floor:Player['floor']},light:Vector3){
  if(!on||!this.root.isEnabled()||this.faded){this.fall?.setEnabled(false);return;}
  if(!this.fall){this.fall=new Mesh('floor shadow',this.art.scene);this.body.geometry!.applyToMesh(this.fall);this.fall.skeleton=this.skeleton;this.fall.numBoneInfluencers=2;this.fall.material=this.art.fallMaterial();this.fall.isPickable=false;}
  this.fall.setEnabled(true);const ground=(p.floor==='3'?groundHeight(p):floorGroundHeight(p,p.floor))+.068,x=light.x/-light.y,z=light.z/-light.y;
  this.fall.freezeWorldMatrix(this.root.computeWorldMatrix(true).multiply(Matrix.FromValues(1,0,0,0,x,0,z,0,0,0,1,0,-x*ground,ground,-z*ground,1)));}
 fade(value:boolean){if(value===this.faded)return;this.faded=value;for(const mesh of this.root.getChildMeshes())mesh.visibility=value?.13:1;}
 dispose(){this.shadow.dispose();this.fall?.dispose();this.skeleton.dispose();this.root.dispose();}
}
