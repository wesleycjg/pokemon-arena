import * as T from 'three';
import {modelScale} from './presentation.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
export const elementColor = type => ({FIRE:0xff8053,WATER:0x5abaff,GRASS:0x8bda87,LIGHTNING:0xffd667,PSYCHIC:0xc59fff,FIGHTING:0xe0a57c,COLORLESS:0xd5e8f0}[type]||0x96c7d5);
const cache=new Map(),users=new Map(),loader=new GLTFLoader();
function trimCache(){for(const [name,promise] of cache){if(cache.size<=6)break;if(users.get(name))continue;cache.delete(name);promise.then(gltf=>{const materials=new Set(),textures=new Set(),geometry=new Set();gltf.scene.traverse(o=>{if(o.geometry)geometry.add(o.geometry);for(const m of o.material?[].concat(o.material):[]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});for(const g of geometry)g.dispose();for(const m of materials)m.dispose();for(const t of textures){t.source?.data?.close?.();t.dispose();}}).catch(()=>{});}}

export function preloadModel(name){
 if(!cache.has(name))cache.set(name,loader.loadAsync(`/models/${encodeURIComponent(name)}.glb`).catch(e=>{cache.delete(name);throw e;}));
 const result=cache.get(name);cache.delete(name);cache.set(name,result);trimCache();return result;
}
export class FighterModel{
 constructor(group,name,onFailure,{low=false}={}){this.low=low;this.materials=new Set();this.root=new T.Group();group.add(this.root);this.name=name;users.set(name,(users.get(name)||0)+1);this.alive=true;this.phase='idle';this.ready=this.load(onFailure);}
 async load(onFailure){
  try{
   if(this.name==='Mysterious Fossil'){
    const stone=new T.Mesh(new T.IcosahedronGeometry(.85,1),new T.MeshStandardMaterial({color:0x9b896f,roughness:1}));stone.position.y=.8;stone.scale.set(1,.7,.8);this.root.add(stone);this.owned=stone;return;
   }
   if(this.name==='Clefairy Doll'){this.placeholder();return;}
   const gltf=await preloadModel(this.name);if(!this.alive)return;
   const phase=this.phase;this.model=clone(gltf.scene);
   const fitted=fitModel(this.model,this.name,gltf.animations);this.root.add(fitted.fit);this.height=fitted.height;this.mixer=fitted.mixer;this.clips=gltf.animations;this.action=fitted.action;
   if(this.low)this.materials=simplifyModelMaterials(this.model);
   this.model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;}});
   this.play(phase);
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
 dispose(){if(!this.alive)return;this.alive=false;users.set(this.name,Math.max(0,(users.get(this.name)||1)-1));trimCache();this.model?.traverse(o=>o.isSkinnedMesh&&o.skeleton.dispose());this.mixer?.stopAllAction();for(const m of this.materials)m.dispose();this.materials.clear();if(this.owned){this.owned.geometry.dispose();this.owned.material.dispose();}this.root.removeFromParent();}
}

// Measure in model space before attaching to the animated entrance root. World
// bounds inherit the throw's tiny scale and position, producing giant/offscreen fighters.
export function fitModel(model,name,clips){
 model.removeFromParent();model.updateMatrixWorld(true);
 const mixer=new T.AnimationMixer(model),idle=clips.find(c=>c.name==='idle')||clips[0];let action;
 if(idle){action=mixer.clipAction(idle);action.play();mixer.update(1/60);model.updateMatrixWorld(true);}
 const box=new T.Box3().setFromObject(model,true),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3()),scale=modelScale(name,size);
 const fit=new T.Group();fit.scale.setScalar(scale);fit.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);fit.add(model);
 return {fit,mixer,action,height:size.y*scale};
}

// Clones share textures and geometry; only the cheaper materials belong to this
// fighter. Never mutate or dispose materials held by another cached instance.
export function simplifyModelMaterials(model){
 const converted=new Map();
 function convert(m){
  if(!converted.has(m))converted.set(m,new T.MeshLambertMaterial({color:m.color,map:m.map,alphaMap:m.alphaMap,alphaTest:m.alphaTest,transparent:m.transparent,opacity:m.opacity,side:m.side,vertexColors:m.vertexColors,emissive:m.emissive,emissiveMap:m.emissiveMap,emissiveIntensity:m.emissiveIntensity,depthWrite:m.depthWrite}));
  return converted.get(m);
 }
 model.traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(convert):convert(o.material);});
 return new Set(converted.values());
}
