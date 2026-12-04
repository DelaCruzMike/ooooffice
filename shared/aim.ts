import {BALL_R,POOL_FELT,type PoolGame} from './sports.js';
/**
 * Pool guideline: where the cue ball first touches something along `angle`. Returns the ghost-ball centre (x, z),
 * the travel distance, and the ball it hits (null for a cushion). For a ball hit, `object` is the direction the object
 * ball leaves in and `tangent` the cue ball's deflection, each scaled by how much of the shot it carries.
 */
export function poolAim(game:PoolGame,angle:number,from:{x:number;z:number}=game.balls[0]){const cue=from,dx=Math.cos(angle),dz=Math.sin(angle),touch=BALL_R*2;let distance=8,hit:number|null=null;
 for(const b of game.balls){if(!b.id||b.pocket!==null)continue;const x=b.x-cue.x,z=b.z-cue.z,along=x*dx+z*dz,perp=x*x+z*z-along*along;if(along<=0||perp>touch*touch)continue;const t=along-Math.sqrt(Math.max(0,touch*touch-perp));if(t>=0&&t<distance){distance=t;hit=b.id;}}
 for(const [position,direction,edge] of [[cue.x,dx,POOL_FELT.x-BALL_R-.005],[cue.z,dz,POOL_FELT.z-BALL_R-.005]])if(Math.abs(direction)>1e-6){const t=((direction>0?edge:-edge)-position)/direction;if(t>0&&t<distance){distance=t;hit=null;}}
 const x=cue.x+dx*distance,z=cue.z+dz*distance,ball=hit===null?undefined:game.balls.find(b=>b.id===hit);
 if(!ball)return {x,z,distance,hit,object:null,tangent:null};
 const nx=(ball.x-x)/touch,nz=(ball.z-z)/touch,share=dx*nx+dz*nz;
 return {x,z,distance,hit,object:{x:nx*share,z:nz*share},tangent:{x:(dx-nx*share),z:(dz-nz*share)}};}
export function dartLanding(x:number,y:number,power:number,timing:number){return {x:x+timing*.055,y:y+(.72-power)*.32};}
/** Dartboard sector order clockwise from the top. Board units: 1 is the outer edge of the double ring. */
export const DART_SECTORS=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
/** Where a dart at (x, y) scores, with its board name: "Bull", "25", "T20", "D16", "7" or "Miss". y grows downward. */
export function dartHit(x:number,y:number){const radius=Math.hypot(x,y);if(radius>1)return {score:0,label:'Miss'};if(radius<.037)return {score:50,label:'Bull'};if(radius<.094)return {score:25,label:'25'};
 const base=DART_SECTORS[Math.floor(((Math.atan2(x,-y)+Math.PI*2+Math.PI/20)%(Math.PI*2))/(Math.PI/10))],ring=radius>.94?2:radius>.57&&radius<.63?3:1;return {score:base*ring,label:`${ring===3?'T':ring===2?'D':''}${base}`};}
