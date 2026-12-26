import type {Furniture,Seat,Vec} from './world.js';

// Arrival-facing left is +X. Keep navigation, NPC anchors and rendered furniture in one plan.
export const LOBBY_LAYOUT={
 bounds:{x:0,z:0,w:32,d:30},
 // Past the security gate: the camera follows 3.5 m behind and needs clear floor there, or it ends up inside your own body.
 spawn:{x:0,z:8.4} as Vec,
 landing:{x:0,z:-11.9} as Vec,
 receptionist:{x:-9,z:-13.6} as Vec,
 receptionists:[{x:-12.2,z:-13.6},{x:-9,z:-13.6},{x:-5.8,z:-13.6}],
 bartender:{x:14.35,z:-5} as Vec,
 barGuests:[{x:11.65,z:-7.8},{x:11.65,z:-5.2}],
 security:{x:2.1,z:12.3} as Vec,
 securityCheck:{x:0,z:12.3} as Vec,
 coffee:{x:-12.2,z:11.7} as Vec,
 chandelier:{x:0,z:0} as Vec,
};
export const LOBBY_FURNITURE:Furniture[]=[];
export const LOBBY_SEATS:Seat[]=[];
function prop(id:string,kind:string,x:number,z:number,w:number,d:number,h:number,extra:Partial<Furniture>={}){
 const f:Furniture={id:`lobby-${id}`,room:'G:hallway',kind,x,z,w,d,h,...extra};LOBBY_FURNITURE.push(f);return f;
}
function bench(id:string,x:number,z:number,rotation:number){
 const f=prop(id,'lobbyBench',x,z,4.6,1.15,1.05,{rotation});
 for(let i=-1;i<=1;i++)LOBBY_SEATS.push({id:`${f.id}-seat-${i}`,room:f.room,x:x+i*1.25,z,rotation,y:0,kind:'shared'});
}
// Fitted reception: three staff stations, no unused passage behind the desk.
prop('reception','reception',-9,-13.3,12.4,3.2,1.15,{solid:false});
prop('reception-front','lobbyCounterCollision',-9,-12.2,12.4,1,1.15);
prop('reception-back','lobbyCounterCollision',-9,-14.65,12.4,.45,1);
for(const side of[-1,1])prop(`reception-side-${side}`,'lobbyCounterCollision',-9+side*5.75,-13.3,.9,3.2,1.15);
prop('lift-core','lobbyLiftCore',0,-13.6,5.8,2.6,3.4);
// Reserve a real working niche behind the bar so the bartender stands inside the counter.
prop('bar','cocktailBar',14.2,-5,3.4,11.8,1.15,{solid:false});
prop('bar-front','lobbyCounterCollision',13.05,-5,1.15,11.8,1.15);
prop('bar-back','lobbyCounterCollision',15.6,-5,.18,11.8,3.6);
for(const end of[-1,1])prop(`bar-end-${end}`,'lobbyCounterCollision',14.2,-5+end*5.4,3.4,1,1.15);
prop('aquarium','aquarium',-14.65,-4.4,2.5,10,3.1,{rotation:Math.PI/2});
for(const z of[-10.4,-7.8,-5.2,-2.6]){
 const f=prop(`stool-${z}`,'lobbyStool',11.65,z,.75,.75,.85);
 LOBBY_SEATS.push({id:`${f.id}-seat`,room:f.room,x:f.x,z:f.z,rotation:Math.PI/2,y:.3,kind:'shared'});
}
// Eight intimate seating groups along the sides. The entire middle stays open for circulation.
export const LOBBY_GROUPS=[-7.9,-2,3.9,9.8].flatMap(z=>[-6.6,6.6].map(x=>({x,z})));
for(const [i,c] of LOBBY_GROUPS.entries()){
 prop(`rug-${i}`,'lobbyRug',c.x,c.z,7.2,5.6,.025,{solid:false});
 bench(`bench-${i}-north`,c.x,c.z-1.8,0);
 bench(`bench-${i}-south`,c.x,c.z+1.8,Math.PI);
 prop(`reading-table-${i}`,'lobbyReadingTable',c.x,c.z,3.3,1.1,.5);
 prop(`side-table-${i}`,'lobbySideTable',c.x+Math.sign(c.x)*3.05,c.z,.65,.65,.6);
}
prop('coffee','lobbyCoffee',-14.3,11.7,3.1,5.8,2.6);
// Only the scanner posts collide: players can walk through the arch for the guard's check.
const scan=LOBBY_LAYOUT.securityCheck;
prop('security-arch','lobbyScanner',scan.x,scan.z,3.4,.75,3,{solid:false});
for(const side of[-1,1])prop(`scanner-post-${side}`,'lobbyCounterCollision',scan.x+side*1.55,scan.z,.3,.75,3);
prop('security-tray','lobbySecurityTray',3.5,13.6,1.5,1.6,.95);
for(const [i,[x,z]] of [[-14.4,4.6],[-14.4,7],[14.4,4.6],[14.4,10.8],[14.4,13.8],[5.3,-13.8],[10,-13.8]].entries())prop(`plant-${i}`,'planter',x,z,1,1,1.8);
for(const [i,[x,z]] of [[-12.3,1.6],[12.4,1.6],[-11.4,13.7],[11.4,13.7]].entries())prop(`bin-${i}`,'bin',x,z,.65,.65,.8);
