import {touchScreen} from './device';
import {useEffect,useRef} from 'react';
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera';
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Color4} from '@babylonjs/core/Maths/math.color';
import {OfficeArt} from './render/art';
import {AvatarRig} from './render/avatar';
import {makePlayer,type Avatar} from '../shared/world';
export default function AvatarPreview({avatar}:{avatar:Avatar}){const canvas=useRef<HTMLCanvasElement>(null),appearance=useRef(avatar);appearance.current=avatar;
 useEffect(()=>{if(!canvas.current)return;const engine=new Engine(canvas.current,true);if(touchScreen())engine.setHardwareScalingLevel(1/Math.min(2,devicePixelRatio));const scene=new Scene(engine);scene.clearColor=new Color4(.9,.91,.86,1);const camera=new ArcRotateCamera('wardrobe camera',Math.PI/2,Math.PI/2.2,3.4,new Vector3(0,1,0),scene);camera.lowerRadiusLimit=2.6;camera.upperRadiusLimit=4;camera.attachControl(canvas.current,true);new HemisphericLight('wardrobe light',new Vector3(.3,1,.4),scene).intensity=.82;new DirectionalLight('wardrobe key light',new Vector3(-.45,-.8,-.55),scene).intensity=.38;const art=new OfficeArt(scene);let p=makePlayer('wardrobe','You',appearance.current);p.x=0;p.z=0;p.rotation=0;let rig=new AvatarRig(art,p,p.id),built=JSON.stringify(appearance.current);
  // Rebuild only when the outfit actually changes (comparing like with like), not every frame.
  engine.runRenderLoop(()=>{const now=JSON.stringify(appearance.current);if(now!==built){built=now;rig.dispose();p.avatar=appearance.current;rig=new AvatarRig(art,p,p.id);}rig.update(p,0,.05,p.id,p,0);scene.render();});const resize=()=>engine.resize();window.addEventListener('resize',resize);return()=>{window.removeEventListener('resize',resize);rig.dispose();scene.dispose();engine.dispose();};},[]);
 return <div className="wardrobe-preview"><canvas ref={canvas} aria-label="Live 3D character preview. Drag to rotate."/><span>Drag to rotate your character</span></div>;
}
