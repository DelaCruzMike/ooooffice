import {Skeleton} from '@babylonjs/core/Bones/skeleton';
import {Bone} from '@babylonjs/core/Bones/bone';
import {Matrix} from '@babylonjs/core/Maths/math.vector';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {Scene} from '@babylonjs/core/scene';
/** One outline of a shape: height, half width, half depth, and how far its middle sits forward. */
export type Ring=[y:number,w:number,d:number,z?:number];
/** Shading painted into the shape: 1 is the plain colour, less is darker; three numbers tint it. */
export type Shade=(x:number,y:number,z:number)=>number|[number,number,number];
type Options={/** 2 is round, 4 and more is a block with soft corners. */e?:number;sides?:number;shade?:Shade;/** Share of another joint in moving this point (elbows, knees, the hem of a skirt). */bend?:(x:number,y:number,z:number)=>[joint:number,share:number];/** Turns in radians before it is put in place. */turn?:[number,number,number]};
export type Joint={name:string;parent:number;at:[number,number,number]};
export const ease=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
const curve=(v:number,e:number)=>Math.sign(v)*Math.pow(Math.abs(v),2/e);
/** How far forward a stack of outlines comes at a point. */
export function frontOf(rings:Ring[],e:number,x:number,y:number){let i=1;while(i<rings.length-1&&rings[i][0]<y)i++;const a=rings[i-1],b=rings[i],t=Math.max(0,Math.min(1,(y-a[0])/((b[0]-a[0])||1))),at=(k:1|2)=>a[k]+(b[k]-a[k])*t,z=(a[3]||0)+((b[3]||0)-(a[3]||0))*t;return z+at(2)*Math.pow(Math.max(0,1-Math.pow(Math.min(1,Math.abs(x)/at(1)),e)),1/e);}
/**
 * Collects soft-edged shapes, each hung on a joint, into one mesh. With a skeleton the whole person is a single draw
 * call and elbows, knees and hems bend smoothly instead of coming apart.
 */
export class SoftBody{
 private pos:number[]=[];private nor:number[]=[];private col:number[]=[];private jnt:number[]=[];private wgt:number[]=[];private idx:number[]=[];private rest:[number,number,number][];
 constructor(private joints:Joint[]=[{name:'whole',parent:-1,at:[0,0,0]}]){this.rest=joints.map(j=>[...j.at]);joints.forEach((j,i)=>{if(j.parent>=0)this.rest[i]=j.at.map((v,k)=>v+this.rest[j.parent][k]) as [number,number,number];});}
 private add(points:number[],faces:number[],color:string,joint:number,o:Options,at:[number,number,number]=[0,0,0]){
  if(o.turn){const m=Matrix.RotationYawPitchRoll(o.turn[1],o.turn[0],o.turn[2]).m;for(let i=0;i<points.length;i+=3){const [x,y,z]=[points[i],points[i+1],points[i+2]];points[i]=x*m[0]+y*m[4]+z*m[8];points[i+1]=x*m[1]+y*m[5]+z*m[9];points[i+2]=x*m[2]+y*m[6]+z*m[10];}}
  const normals:number[]=[];VertexData.ComputeNormals(points,faces,normals);const base=this.pos.length/3,c=Color3.FromHexString(color),r=this.rest[joint];
  for(let i=0;i<points.length;i+=3){const x=points[i]+at[0],y=points[i+1]+at[1],z=points[i+2]+at[2],s=o.shade?.(x,y,z)??1,t=typeof s==='number'?[s,s,s]:s;this.pos.push(x+r[0],y+r[1],z+r[2]);this.nor.push(normals[i],normals[i+1],normals[i+2]);this.col.push(Math.min(1,c.r*t[0]),Math.min(1,c.g*t[1]),Math.min(1,c.b*t[2]),1);const b=o.bend?.(x,y,z);this.jnt.push(joint,b?b[0]:0,0,0);this.wgt.push(b?1-b[1]:1,b?b[1]:0,0,0);}
  for(const f of faces)this.idx.push(f+base);}
 /** Rings of outlines from bottom to top (or top to bottom), closed at both ends. */
 loft(rings:Ring[],color:string,joint=0,o:Options={}){const n=o.sides??18,e=o.e??2.7,points:number[]=[],faces:number[]=[],up=rings[rings.length-1][0]>rings[0][0];
  for(const [y,w,d,z=0] of rings)for(let i=0;i<n;i++){const a=i/n*Math.PI*2;points.push(w*curve(Math.cos(a),e),y,z+d*curve(Math.sin(a),e));}
  const side=(a:number,b:number,c:number)=>up?faces.push(a,b,c):faces.push(a,c,b);
  for(let r=0;r<rings.length-1;r++)for(let i=0;i<n;i++){const a=r*n+i,b=r*n+(i+1)%n,c=a+n,d=b+n;side(a,b,c);side(b,d,c);}
  for(const [r,first] of [[0,true],[rings.length-1,false]] as [number,boolean][]){const at=points.length/3;points.push(0,rings[r][0],rings[r][3]||0);for(let i=0;i<n;i++){const a=r*n+i,b=r*n+(i+1)%n;if(first)side(at,b,a);else side(at,a,b);}}
  this.add(points,faces,color,joint,o);return this;}
 /** A shell worn over a stack of outlines (bottom to top), open at the front: gap is half the opening at each height. */
 wrap(rings:Ring[],thick:number,gap:(y:number)=>number,color:string,joint=0,o:Options={}){const n=o.sides??32,e=o.e??3,points:number[]=[],faces:number[]=[],m=n+3,last=rings.length-1;
  // The outermost row and column on every side tuck in under the cloth below, so no edge is left open.
  const rows=[[rings[0],-.01],...rings.map(r=>[r,thick]),[rings[last],-.01]] as [Ring,number][];
  for(const [[y,w0,d0,z=0],t] of rows){const start=Math.acos(Math.pow(Math.min(.98,gap(y)/(w0+t)),e/2));
   for(let i=-1;i<=n+1;i++){const a=start-(Math.PI+2*start)*Math.max(0,Math.min(n,i))/n,k=i<0||i>n?-.01:t;points.push((w0+k)*curve(Math.cos(a),e),y,z+(d0+k)*curve(Math.sin(a),e));}}
  for(let r=0;r<rows.length-1;r++)for(let i=0;i<m-1;i++){const a=r*m+i,b=a+1,c=a+m,d=c+1;faces.push(a,c,b,b,c,d);}
  this.add(points,faces,color,joint,o);return this;}
 /** A ball, an egg or (with a higher e) a block with rounded corners, from its middle and half sizes. */
 ball(x:number,y:number,z:number,w:number,h:number,d:number,color:string,joint=0,o:Options={}){const n=o.sides??12,levels=Math.max(6,Math.round(n*.6)),e=o.e??2,points:number[]=[],faces:number[]=[];
  for(let r=0;r<=levels;r++){const p=-Math.PI/2+r/levels*Math.PI,flat=Math.pow(Math.max(0,Math.cos(p)),2/e);for(let i=0;i<n;i++){const a=i/n*Math.PI*2;points.push(w*flat*curve(Math.cos(a),e),h*curve(Math.sin(p),e),d*flat*curve(Math.sin(a),e));}}
  for(let r=0;r<levels;r++)for(let i=0;i<n;i++){const a=r*n+i,b=r*n+(i+1)%n,c=a+n,q=b+n;if(r)faces.push(a,b,c);if(r<levels-1)faces.push(b,q,c);}
  this.add(points,faces,color,joint,o,[x,y,z]);return this;}
 /** A block with soft corners, from its middle and full sizes. */
 block(x:number,y:number,z:number,w:number,h:number,d:number,color:string,joint=0,o:Options={}){return this.ball(x,y,z,w/2,h/2,d/2,color,joint,{e:6,sides:16,...o});}
 /** A rounded cord along points: brows, mouths, straps, ponytails. flat squeezes it front to back into a band. */
 cord(line:[number,number,number][],radius:number|number[],color:string,joint=0,o:Options&{flat?:number;closed?:boolean}={}){const n=o.sides??8,points:number[]=[],faces:number[]=[],m=line.length;
  for(let k=0;k<m;k++){const p=line[k],a=line[o.closed?(k+m-1)%m:Math.max(0,k-1)],b=line[o.closed?(k+1)%m:Math.min(m-1,k+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])||1,t=[(b[0]-a[0])/l,(b[1]-a[1])/l,(b[2]-a[2])/l],ref=Math.abs(t[2])>.9?[0,1,0]:[0,0,1];
   let u=[t[1]*ref[2]-t[2]*ref[1],t[2]*ref[0]-t[0]*ref[2],t[0]*ref[1]-t[1]*ref[0]];const ul=Math.hypot(...u)||1;u=u.map(v=>v/ul);const v=[u[1]*t[2]-u[2]*t[1],u[2]*t[0]-u[0]*t[2],u[0]*t[1]-u[1]*t[0]],r=typeof radius==='number'?radius:radius[k];
   for(let i=0;i<n;i++){const q=i/n*Math.PI*2,cu=Math.cos(q)*r,cv=Math.sin(q)*r*(o.flat??1);points.push(p[0]+u[0]*cu+v[0]*cv,p[1]+u[1]*cu+v[1]*cv,p[2]+u[2]*cu+v[2]*cv);}}
  for(let k=0;k<(o.closed?m:m-1);k++)for(let i=0;i<n;i++){const a=k*n+i,b=k*n+(i+1)%n,c=((k+1)%m)*n+i,d=((k+1)%m)*n+(i+1)%n;faces.push(a,b,c,b,d,c);}
  if(!o.closed)for(const [k,first] of [[0,true],[m-1,false]] as [number,boolean][]){const at=points.length/3;points.push(...line[k]);for(let i=0;i<n;i++){const a=k*n+i,b=k*n+(i+1)%n;if(first)faces.push(at,b,a);else faces.push(at,a,b);}}
  this.add(points,faces,color,joint,o);return this;}
 get empty(){return !this.idx.length;}
 private fill(mesh:Mesh,bones:boolean){const v=new VertexData();v.positions=this.pos;v.normals=this.nor;v.colors=this.col;v.indices=this.idx;if(bones){v.matricesIndices=this.jnt;v.matricesWeights=this.wgt;}v.applyToMesh(mesh);mesh.isPickable=false;return mesh;}
 /** A plain mesh, for things that are switched on and off (headset, heart). */
 mesh(name:string,scene:Scene,parent:TransformNode){const m=this.fill(new Mesh(name,scene),false);m.parent=parent;return m;}
 /** The whole person in one mesh; the skeleton follows the joint nodes the poses turn. */
 person(name:string,scene:Scene,root:TransformNode,nodes:TransformNode[]){const skeleton=new Skeleton(`${name} bones`,`${name}-bones`,scene),bones:Bone[]=[];
  this.joints.forEach((j,i)=>{const b=new Bone(j.name,skeleton,j.parent<0?null:bones[j.parent],Matrix.Translation(...j.at));b.linkTransformNode(nodes[i]);bones.push(b);});
  const m=this.fill(new Mesh(name,scene),true);m.parent=root;m.skeleton=skeleton;m.numBoneInfluencers=2;return {mesh:m,skeleton};}
}
/** Mixes two colours (0 = the first, 1 = the second). */
export const mix=(a:string,b:string,t:number)=>Color3.Lerp(Color3.FromHexString(a),Color3.FromHexString(b),t).toHexString();
/** Darker (below 1) or lighter (above 1). */
export const tone=(c:string,by:number)=>{const k=Color3.FromHexString(c);return new Color3(Math.min(1,k.r*by),Math.min(1,k.g*by),Math.min(1,k.b*by)).toHexString();};
