import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {AvatarRig} from './avatar';
import type {OfficeArt} from './art';
import {SoftBody} from './soft-body';
import {npcDepartment,type NpcState} from '../../shared/npcs';
import {staffInfo} from '../../shared/staff';
import {makePlayer,DEFAULT_AVATAR,type Avatar,type Player} from '../../shared/world';
import {floorWalls} from '../../shared/building';
export class NpcRig {
 handProp?:TransformNode;beverage?:TransformNode;shaker?:TransformNode;servingGlass?:TransformNode;securityWand?:TransformNode;guitar?:TransformNode;avatar?:AvatarRig;root:TransformNode;label:Mesh;bubble?:Mesh;phrase='';legs:TransformNode[]=[];
 constructor(private a:OfficeArt,public n:NpcState){if(n.profile!=='cat'){const p=this.player(n);this.avatar=new AvatarRig(a,p,'');this.root=this.avatar.root;this.label=this.avatar.label;
 const rig=this.avatar,wear=new SoftBody(),front=(y:number)=>rig.chest(0,y);
 if(n.profile==='guard'||n.profile==='lobby-security'){
  wear.cord([[0,1.425,front(1.42)+.012],[0,1.3,front(1.3)+.01],[0,1.12,front(1.12)+.01],[0,1.07,front(1.07)+.008]],[.02,.021,.032,.008],'#263346',0,{flat:.3}).loft([[.838,.232,.156],[.842,.244,.166],[.878,.244,.167],[.882,.236,.16]],'#222c31',0,{e:3,sides:24}).block(0,.86,.168,.06,.045,.014,'#b9b08c');
  if(n.profile==='lobby-security')wear.block(-.13,1.29,rig.chest(.13,1.29)+.006,.06,.075,.012,'#c7b37a',0,{e:3});
  new SoftBody().loft([[.09,.183,.181,-.008],[.094,.192,.19,-.008],[.15,.19,.188,-.01],[.17,.215,.215,-.004],[.235,.225,.228,-.006],[.262,.19,.195,-.01],[.27,.08,.08,-.01]],'#17191b',0,{e:2.4,sides:26}).block(0,.1,.2,.31,.02,.17,'#0e0f10',0,{e:3,turn:[.22,0,0]}).ball(0,.2,.216,.026,.03,.01,'#c7b37a').mesh('security hat',a.scene,rig.head).material=a.peopleMaterial();
  if(n.profile==='guard'){const baton=new TransformNode('right hand baton grip',a.scene);baton.parent=rig.rightElbow;baton.position.set(0,-.4,.035);baton.rotation.x=Math.PI/2;a.cyl('baton grip',0,0,0,.045,.15,'#161616',baton);a.cyl('baton shaft',0,.27,0,.05,.42,'#161616',baton);}
  else{this.securityWand=new TransformNode('handheld security scanner',a.scene);this.securityWand.parent=rig.rightElbow;this.securityWand.position.set(0,-.42,.04);a.box('scanner handle',0,0,0,.045,.16,.045,'#202a2f',this.securityWand);a.box('scanner paddle',0,-.18,0,.11,.25,.035,'#303f43',this.securityWand);a.box('scanner indicator',0,-.09,.026,.035,.025,.01,'#99ba70',this.securityWand);}}
 else if(n.profile==='custodian'){a.cyl('broom handle',0,-.4,.05,.03,1.05,'#b39864',rig.rightElbow);const broom=a.cyl('walis tambo',0,-.94,.05,.4,.28,'#c5ad65',rig.rightElbow,.07);broom.scaling.z=.35;a.cyl('dustpan handle',0,-.56,.05,.03,.65,'#394e5c',rig.leftElbow);a.box('dustpan',0,-.89,.2,.37,.045,.35,'#4f7998',rig.leftElbow);}
 if(n.profile==='bartender')wear.cord([[0,1.345,front(1.345)],[0,1.33,front(1.33)+.001],[0,1.2,front(1.2)+.001],[0,1.0,front(1)+.003],[0,.8,front(.9)+.012],[0,.6,front(.9)+.018]],[.085,.1,.14,.2,.225,.225],'#31453e',0,{flat:.022,sides:20}).cord([[-.062,1.437,.125],[-.02,1.437,.135],[0,1.437,.137],[.02,1.437,.135],[.062,1.437,.125]],[.026,.014,.012,.014,.026],'#243b33',0,{flat:.6});
 const shape=staffInfo(n.name).body;if(shape?.belly)wear.ball(0,1,.1,.205,.2,.185,p.avatar.shirt,0,{e:2.2,sides:22,shade:(_x,y)=>1-.12*Math.max(0,(.95-y)/.15)});
 if(!wear.empty)wear.mesh('uniform',a.scene,rig.torso).material=a.peopleMaterial();}
 else{this.root=new TransformNode(n.name,a.scene);const color=n.variant===5?'#d5c5a4':n.variant===6?'#d59354':'#24262c',body=a.sphere('cat body',0,.35,0,.65,color,this.root);body.scaling.set(n.variant===7?1.15:.75,.8,1.25);const head=a.sphere('cat head',0,.55,.4,.38,n.variant===5?'#5d4d45':color,this.root);for(const side of[-1,1]){const ear=a.cyl('cat ear',side*.12,.76,.4,.14,.22,color,this.root,0);ear.rotation.z=side*.15;a.sphere('cat eye',side*.085,.59,.57,.045,n.variant===5?'#6ea4ca':'#b4bd78',this.root);for(const z of[-.23,.23]){const leg=new TransformNode('cat leg',a.scene);leg.parent=this.root;leg.position.set(side*.18,.22,z);a.cyl('paw',0,-.08,0,.12,.27,color,leg);this.legs.push(leg);}}a.sphere('cat nose',0,.51,.59,.05,'#9b7773',this.root);const tail=a.cyl('cat tail',0,.47,-.52,.09,.6,color,this.root);tail.rotation.x=.8;if(n.variant===6){a.sphere('white bib',0,.35,.35,.32,'#f2e8d8',this.root);a.sphere('white muzzle',0,.5,.52,.2,'#f2e8d8',this.root);}this.label=a.text(n.name,0,1.05,0,1,.2,'#fff9ed','#48564b',0,this.root);this.label.billboardMode=Mesh.BILLBOARDMODE_ALL;}
 if((n.profile==='ambient'||n.profile==='office'||staffInfo(n.name).base)&&this.avatar){this.handProp=new TransformNode('ambient handheld',a.scene);this.handProp.parent=this.avatar.rightElbow;this.handProp.position.set(0,-.4,.055);a.box('phone or book',0,0,0,.15,.24,.025,'#334d54',this.handProp);a.box('phone display',0,0,.02,.12,.18,.01,'#c3d4ca',this.handProp);this.beverage=this.drinkProp(this.avatar.rightElbow,n.seat?'#b78250':'#f0e8d6');}
 if(n.profile==='bartender'&&this.avatar){
  this.shaker=new TransformNode('cocktail shaker',a.scene);this.shaker.parent=this.avatar.rightElbow;this.shaker.position.set(0,-.4,.03);
  a.cyl('shaker body',0,-.02,0,.12,.24,'#bdc8c6',this.shaker,.1);
  a.cyl('shaker lid',0,.13,0,.085,.07,'#e1e6e1',this.shaker,.06);
  this.servingGlass=this.drinkProp(this.avatar.rightElbow,'#bd8c50');
 }
 if(n.profile==='musician'||staffInfo(n.name).plays){this.guitar=new TransformNode('guitar strap rig',a.scene);this.guitar.parent=this.root;this.guitar.position.set(.28,1.05,.32);const body=a.sphere('guitar body',0,-.12,0,.55,'#b58b56',this.guitar);body.scaling.set(.8,1,.25);const upper=a.sphere('guitar upper bout',0,.12,0,.36,'#b58b56',this.guitar);upper.scaling.z=.3;a.cyl('guitar sound hole',0,-.05,.08,.14,.015,'#3f332a',this.guitar).rotation.x=Math.PI/2;a.box('guitar neck',0,.48,0,.09,.65,.07,'#765338',this.guitar);a.box('guitar headstock',0,.85,0,.14,.18,.07,'#9f7848',this.guitar);for(let i=0;i<6;i++)a.box('guitar string',(i-2.5)*.011,.3,.095,.003,1.1,.003,'#d9d2b5',this.guitar);a.box('guitar strap',-.15,.17,-.04,.06,.9,.04,'#4a4840',this.guitar);}
 // Body shape beyond the avatar options: height, build, a pregnancy bump and a full-sleeve tattoo (see staff.ts).
 const body=staffInfo(n.name).body;if(body&&this.avatar){const g=body.girth??1;this.root.scaling.x*=g;this.root.scaling.z*=1+(g-1)*.8;this.root.scaling.y*=body.height??1;
  if(body.sleeve==='left'){const ink=new SoftBody();for(let i=0;i<7;i++){const y=-.03-i*.036,r=.0615-.0125*Math.min(1,-y/.27);ink.loft([[y-.012,r-.004,r-.004],[y-.011,r,r],[y+.011,r,r],[y+.012,r-.004,r-.004]],i%2?'#3b4e57':'#26343b',0,{e:2.4});if(i%2)for(const side of[-1,1])ink.block(side*r*.7,y-.018,r*.72,.02,.02,.01,'#26343b',0,{sides:8});}ink.mesh('sleeve tattoo',a.scene,this.avatar.leftElbow).material=a.peopleMaterial();}}
 this.a.compactRig(this.root);
 }
 private drinkProp(parent:TransformNode,color:string):TransformNode{
  const cup=new TransformNode('handheld drink',this.a.scene);cup.parent=parent;cup.position.set(0,-.4,.06);
  this.a.cyl('drink cup',0,0,0,.12,.17,'#e1dfcd',cup,.14);
  this.a.cyl('drink surface',0,.089,0,.105,.008,color,cup);
  cup.setEnabled(false);return cup;
 }
 player(n:NpcState):Player{
  const looks:Record<number,Partial<Avatar>>={
   9:{style:'bob',hair:'#342e29',shirt:'#e6e0d3',trousers:'#394b47'},
   10:{style:'curls',skin:'#a97452',shirt:'#627f88',trousers:'#443f39'},
   11:{style:'quiff',skin:'#c5926f',shirt:'#ad805c',trousers:'#34463e'},
   12:{style:'ponytail',skin:'#c49375',shirt:'#748b7e',trousers:'#3e4659'},
   13:{style:'curls',skin:'#b77e5d',shirt:'#a39dba',trousers:'#3a4852'},
   14:{style:'bun',skin:'#b88767',hair:'#302924',shirt:'#e6e0d3',trousers:'#394b47'},
   15:{style:'quiff',skin:'#cc9877',shirt:'#e6e0d3',trousers:'#394b47'},
   16:{style:'quiff',hair:'#292824',shirt:'#f0ebe0',trousers:'#293b35'},
   17:{style:'crop',skin:'#b17c58',shirt:'#e8ece5',trousers:'#293a4b'},
   18:{style:'bob',skin:'#c99576',hair:'#292524',shirt:'#987f92',trousers:'#3d4148'},
   19:{style:'ponytail',skin:'#ae7756',hair:'#46332c',shirt:'#b6a173',trousers:'#394d48'},
   // Chatting & Sales staff: Ronnie (security), Ate Lorna (custodian), Paolo (music).
   20:{style:'crop',skin:'#b98260',hair:'#22201d'},
   21:{style:'bun',skin:'#c08a68',hair:'#3a2f2a'},
   22:{style:'curls',skin:'#b67c5a',hair:'#2b2622',shirt:'#5f7a8a',trousers:'#3a3f47'},
   // Administration & HR (body shapes are in staff.ts).
   23:{style:'bob',skin:'#d1a27f',hair:'#1f1b19',shirt:'#ece6da',trousers:'#2e3440',top:'buttondown',cosmetics:{outerwear:'blazer',outerColor:'#4a3f5c',bottomStyle:'skirt',shoeStyle:'heels'}},
   24:{skin:'#c99272',hair:'#6b4a32',shirt:'#b7706a',trousers:'#2f2b33',top:'tshirt',bottom:'shorts',cosmetics:{hairstyle:'long',bottomStyle:'skirt',legTattoo:'stars',shoeStyle:'sandals'}},
   25:{skin:'#c58f6c',hair:'#e3c35b',shirt:'#2f3f4a',trousers:'#2b2b2b',top:'polo',cosmetics:{hairstyle:'messy',wristAccessory:'watch'}},
   26:{style:'crop',skin:'#b98261',hair:'#1d1a18',shirt:'#5f7f9a',trousers:'#2d3540',top:'buttondown'},
   27:{skin:'#d2a27e',hair:'#141212',shirt:'#c9a6b6',trousers:'#3a3440',top:'tshirt',cosmetics:{hairstyle:'long',bottomStyle:'skirt',shoeStyle:'casual'}},
   28:{style:'bob',skin:'#c48e6b',hair:'#1b1816',shirt:'#8aa18c',trousers:'#303638',top:'buttondown'},
   29:{skin:'#d6a37f',hair:'#4a382c',shirt:'#6e7f6a',trousers:'#2f3a3c',top:'tshirt',cosmetics:{hairstyle:'long'}},
   30:{style:'crop',skin:'#b07a58',hair:'#2a221d',shirt:'#e1ddd0',trousers:'#2d3a46',top:'buttondown',cosmetics:{facialHair:'beard'}},
   31:{style:'curls',skin:'#c99474',hair:'#3a2a22',shirt:'#c58d5a',trousers:'#36404a',accessory:'glasses',top:'tshirt'},
   32:{style:'ponytail',skin:'#c28c69',hair:'#231d1a'},
  };
  const avatar:Avatar={...DEFAULT_AVATAR,shirt:n.profile==='guard'?'#ebede5':'#7899a2',trousers:'#283449',accessory:'none',top:'buttondown',shoes:'office',...looks[n.variant]};
  return {...makePlayer(n.id,n.name,avatar),floor:n.floor,x:n.x,z:n.z,y:n.y,rotation:n.rotation,moving:n.animation==='walk',seat:n.seat??null,department:npcDepartment(n)};
 }
 /**
  * Office staff at their desks, and guards and custodians sitting down in their rooms: typing, reading a document, on
  * the phone, a coffee, chatting or looking round. Shorter people sit a little higher so they still reach the chair.
  */
 private updateStaffPose(n:NpcState,time:number){
  if(!this.avatar)return;const info=staffInfo(n.name),rig=this.avatar,s=time/1000,h=info.body?.height??1;
  // Guards and custodians on their feet carry nothing but a coffee at the station.
  if(info.base&&!n.seat){this.handProp?.setEnabled(false);this.beverage?.setEnabled(n.animation==='coffee');if(n.animation==='coffee'){rig.rightArm.rotation.x=-.9;rig.rightElbow.rotation.x=-1.1+Math.sin(s*1.2)*.3;}return;}
  if(n.profile!=='office'&&!(n.seat&&info.base))return;
  if(n.seat)this.root.position.y+=(1-h)*.81;
  this.handProp?.setEnabled(n.animation==='phone'||n.animation==='read');this.handProp?.scaling.setAll(n.animation==='read'?1.4:1);this.beverage?.setEnabled(n.animation==='coffee');
  if(n.animation==='type'){rig.leftArm.rotation.x=rig.rightArm.rotation.x=-1.05;rig.leftElbow.rotation.x=-.55+Math.sin(s*8)*.06;rig.rightElbow.rotation.x=-.55+Math.cos(s*8)*.06;rig.head.rotation.x=.16;}
  else if(n.animation==='read'){rig.rightArm.rotation.x=-1.1;rig.rightElbow.rotation.x=-.65;rig.leftArm.rotation.x=-.95;rig.leftElbow.rotation.x=-.55;rig.head.rotation.x=.2;}
  else if(n.animation==='phone'){rig.rightArm.rotation.x=-.85;rig.rightArm.rotation.z=-.2;rig.rightElbow.rotation.x=-2.15;rig.head.rotation.z=-.08+Math.sin(s*1.3)*.03;}
  else if(n.animation==='coffee'){rig.rightArm.rotation.x=-.9;rig.rightElbow.rotation.x=-1.1+Math.sin(s*1.2)*.3;}
  else if(n.animation==='chat'){rig.head.rotation.y=Math.sin(s*.9+n.variant)*.5;rig.leftArm.rotation.x=-.75;rig.leftArm.rotation.z=.12+Math.sin(s*2.4)*.1;rig.leftElbow.rotation.x=-.75+Math.sin(s*2.4)*.15;}
  else if(n.animation==='look')rig.head.rotation.y=Math.sin(s*.5+n.variant)*.45;
 }
 private updateLobbyPose(n:NpcState,time:number){
  if(!this.avatar||n.floor!=='G')return;const rig=this.avatar,seconds=time/1000;
  if(n.profile==='receptionist'){
   if(n.animation==='type'){
    rig.leftArm.rotation.x=rig.rightArm.rotation.x=-1.05;
    rig.leftElbow.rotation.x=-.55+Math.sin(seconds*8)*.06;
    rig.rightElbow.rotation.x=-.55+Math.cos(seconds*8)*.06;
    rig.head.rotation.x=.16;
   }else if(n.animation==='chat'){
    rig.leftArm.rotation.x=-.85;rig.leftElbow.rotation.x=-.65;
    rig.leftArm.rotation.z=.2+Math.sin(seconds*2)*.1;
    rig.head.rotation.z=Math.sin(seconds*2)*.035;
   }else rig.head.rotation.y=Math.sin(seconds*.7+n.variant)*.2;
  }
  if(n.profile==='bartender'){
   const shake=n.animation==='shake',serve=n.animation==='serve';
   this.shaker?.setEnabled(shake);this.servingGlass?.setEnabled(serve);
   if(shake){
    rig.rightArm.rotation.set(-1.05+Math.sin(seconds*13)*.18,0,-.45);
    rig.leftArm.rotation.set(-1.05+Math.sin(seconds*13)*.18,0,.45);
    rig.rightElbow.rotation.x=rig.leftElbow.rotation.x=-1.1;
    rig.head.rotation.z=Math.sin(seconds*6.5)*.025;
   }else if(serve){
    rig.rightArm.rotation.x=-1.35;rig.rightElbow.rotation.x=-.15;
    rig.leftArm.rotation.x=-.5;rig.head.rotation.x=.08;
   }else{
    rig.rightArm.rotation.x=-.9;rig.rightElbow.rotation.x=-.2;
    rig.rightArm.rotation.z=Math.sin(seconds*3)*.18;
    rig.head.rotation.x=.15;
   }
  }
  if(n.profile==='lobby-security'){
   const check=n.animation==='check',phase=(time-(n.activityAt||time))/1000;
   this.securityWand?.setEnabled(!check||phase<2.1);
   if(check){
    // A downward handheld scan, then two open-handed pat-down motions.
    const sweep=(Math.sin(seconds*3)+1)/2;
    rig.rightArm.rotation.x=-1.4+sweep*.55;rig.rightElbow.rotation.x=-.2;
    rig.leftArm.rotation.x=phase<2.1?-.65:-1.15+Math.sin(seconds*5)*.1;
    rig.leftElbow.rotation.x=phase<2.1?-.4:-.3;
    rig.leftArm.rotation.z=.15;rig.rightArm.rotation.z=-.15;
    rig.head.rotation.x=.12+sweep*.1;
   }else{rig.rightArm.rotation.x=-.1;rig.head.rotation.y=Math.sin(seconds*.4)*.18;}
  }
  if(n.profile==='ambient'){
   this.handProp?.setEnabled(n.animation==='phone'||n.animation==='read');
   this.handProp?.scaling.setAll(n.animation==='read'?1.4:1);
   this.beverage?.setEnabled(n.animation==='coffee');
   if(n.animation==='phone'||n.animation==='read'){rig.rightArm.rotation.x=-1.1;rig.rightElbow.rotation.x=-.65;rig.head.rotation.x=.1;}
   if(n.animation==='coffee'){rig.rightArm.rotation.x=-.9;rig.rightElbow.rotation.x=-1.1+Math.sin(seconds*1.2)*.3;}
   if(n.animation==='chat'){
    rig.head.rotation.y=(n.variant===18?-.75:.75)+Math.sin(seconds*1.5)*.1;
    rig.leftArm.rotation.x=-.75;rig.leftArm.rotation.z=.12+Math.sin(seconds*2.4)*.1;
    rig.leftElbow.rotation.x=-.75+Math.sin(seconds*2.4)*.15;
   }
  }
 }
 update(n:NpcState,t:number,dt:number,me:Player,frame:number,time:number){this.n=n;if(this.avatar){this.avatar.update(this.player(n),t,dt,'',me,frame);if(n.profile==='guard'){this.avatar.rightArm.rotation.x=-.15;this.avatar.rightElbow.rotation.x=-.15;if(n.animation==='shout'){this.root.rotation.z=Math.sin(time/160)*.035;this.avatar.head.rotation.z=Math.sin(time/200)*.06;this.avatar.leftArm.rotation.x=-1.2;}else this.root.rotation.z=0;}if(n.profile==='custodian'){this.avatar.leftArm.rotation.x=-.15;this.avatar.rightArm.rotation.x=-.2;this.avatar.rightArm.rotation.z=n.animation==='sweep'?-.2+Math.sin(t*3)*.25:-.1;this.avatar.rightElbow.rotation.x=0;this.avatar.leftElbow.rotation.x=0;}if(this.guitar){const playing=n.animation==='play';this.guitar.rotation.z=playing?-.8:-.15;this.guitar.position.x=playing?.08:.28;this.avatar.leftArm.rotation.x=playing?-1.1:-.15;this.avatar.leftArm.rotation.z=playing?-.45:0;this.avatar.leftElbow.rotation.x=playing?-.8:0;this.avatar.rightArm.rotation.x=playing?-.75:-.15;this.avatar.rightElbow.rotation.x=playing?-.9+Math.sin(time/100)*.12:0;}if(n.profile==='ambient'){this.handProp?.setEnabled(n.animation==='phone'||n.animation==='read'||n.animation==='coffee');this.avatar.rightArm.rotation.x=n.animation==='phone'||n.animation==='read'?-1.1:n.animation==='coffee'?-.9:0;}this.updateLobbyPose(n,time);this.updateStaffPose(n,time); }else{this.root.position=Vector3.Lerp(this.root.position,new Vector3(n.x,n.y,n.z),Math.min(1,dt*12));this.root.rotation.y=n.rotation;this.root.scaling.y=n.animation==='sleep'?.55:n.animation==='sit'?.8:1;this.legs.forEach((l,i)=>l.rotation.x=n.animation==='walk'?Math.sin(t*8+i*Math.PI)*.4:0);}
 const distance=Math.hypot(me.x-n.x,me.z-n.z);let visible=distance<12;for(let s=.05;s<1&&visible;s+=.05){const x=me.x+(n.x-me.x)*s,z=me.z+(n.z-me.z)*s;if(floorWalls(n.floor).some(w=>Math.abs(w.x-x)<w.w/2&&Math.abs(w.z-z)<w.d/2))visible=false;}this.label.setEnabled(visible);this.root.setEnabled(distance<30);
 if(n.bubble&&n.bubble!==this.phrase){this.bubble?.dispose();this.bubble=undefined;this.phrase=n.bubble;if(n.bubble){this.bubble=this.a.text(n.bubble,0,2.35,0,3,.35,'#33493c','#f6f2df',0,this.root);this.bubble.billboardMode=Mesh.BILLBOARDMODE_ALL;}}if(this.bubble){this.bubble.setEnabled(visible&&Boolean(n.bubble));this.bubble.visibility=Math.min(1,Math.max(0,(n.bubbleUntil-time)/700));}}
 dispose(){this.avatar?.dispose();if(!this.avatar)this.root.dispose();this.bubble?.dispose();}
}
