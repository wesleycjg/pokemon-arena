import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
export const elementColor = type => ({FIRE:0xff8053,WATER:0x5abaff,GRASS:0x8bda87,LIGHTNING:0xffd667,PSYCHIC:0xc59fff,FIGHTING:0xe0a57c,COLORLESS:0xd5e8f0}[type]||0x96c7d5);
const cache=new Map(),loader=new GLTFLoader();
export function preloadModel(name){
 if(!cache.has(name))cache.set(name,loader.loadAsync(`/models/${encodeURIComponent(name)}.glb`).catch(e=>{cache.delete(name);throw e;}));
 return cache.get(name);
}
export class FighterModel{
 constructor(group,name,onFailure){this.root=new T.Group();group.add(this.root);this.name=name;this.alive=true;this.phase='idle';this.ready=this.load(onFailure);}
 async load(onFailure){
  try{
   if(this.name==='Mysterious Fossil'){
    const stone=new T.Mesh(new T.IcosahedronGeometry(.85,1),new T.MeshStandardMaterial({color:0x9b896f,roughness:1}));stone.position.y=.8;stone.scale.set(1,.7,.8);this.root.add(stone);this.owned=stone;return;
   }
   if(this.name==='Clefairy Doll'){this.placeholder();return;}
   const gltf=await preloadModel(this.name);if(!this.alive)return;
   this.model=clone(gltf.scene);this.root.add(this.model);
   const box=new T.Box3().setFromObject(this.model),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
   const scale=2.9/Math.max(size.y,size.x*.75,size.z*.75,0.001);
   this.model.scale.setScalar(scale);this.model.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
   this.model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
   this.mixer=new T.AnimationMixer(this.model);this.clips=gltf.animations;this.play(this.phase);
  }catch{if(this.alive){onFailure?.(this.name);this.placeholder();}}
 }
 placeholder(){
  const ball=new T.Mesh(new T.SphereGeometry(.65,24,16),new T.MeshStandardMaterial({color:0xe5eff7,roughness:.4}));ball.position.y=1;this.root.add(ball);
  const band=new T.Mesh(new T.TorusGeometry(.65,.055,8,32),new T.MeshStandardMaterial({color:0x172c48}));band.position.y=1;band.rotation.x=Math.PI/2;this.root.add(band);
 }
 play(kind){
  this.phase=kind;if(!this.mixer)return;
  const names=kind==='attack'?['attack_default','attack','attack_2']:kind==='knockout'?['faint']:kind==='entrance'?['entrance','idle']:['idle'];
  const clip=names.map(n=>this.clips.find(c=>c.name===n)).find(Boolean)||this.clips[0];if(!clip)return;
  const next=this.mixer.clipAction(clip);if(this.action===next&&kind==='idle')return;
  next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);next.setLoop(kind==='idle'?T.LoopRepeat:T.LoopOnce,kind==='idle'?Infinity:1);next.clampWhenFinished=kind!=='idle';
  if(this.action)this.action.fadeOut(.18);next.fadeIn(.18).play();this.action=next;
 }
 update(dt){this.mixer?.update(dt);}
 dispose(){this.alive=false;this.mixer?.stopAllAction();if(this.owned){this.owned.geometry.dispose();this.owned.material.dispose();}this.root.removeFromParent();}
}
