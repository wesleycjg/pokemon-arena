import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Preserve the full scenery geometry and colours while submitting static
// objects sharing a material in one draw call. Animated objects stay separate.
export function batchStatic(root,moving=new Set(),owned=new Set()){
 const groups=new Map();
 for(const mesh of [...root.children]){
  if(!mesh.isMesh||moving.has(mesh)||Array.isArray(mesh.material))continue;
  const list=groups.get(mesh.material)||[];list.push(mesh);groups.set(mesh.material,list);
 }
 for(const [material,meshes] of groups){
  if(meshes.length<2)continue;
  const parts=meshes.map(mesh=>{mesh.updateMatrix();return mesh.geometry.clone().applyMatrix4(mesh.matrix);});
  const geometry=mergeGeometries(parts,false);for(const part of parts)part.dispose();
  if(!geometry)continue;
  owned.add(geometry);const batch=new T.Mesh(geometry,material);batch.name='Batched scenery';root.add(batch);
  for(const mesh of meshes){root.remove(mesh);mesh.geometry.dispose();owned.delete(mesh.geometry);}
 }
 for(const mesh of root.children)if(!moving.has(mesh)){mesh.updateMatrix();mesh.matrixAutoUpdate=false;}
}
