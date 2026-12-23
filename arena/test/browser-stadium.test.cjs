const {test}=require('node:test');const assert=require('node:assert/strict');
test('browser uses native species scale, scenery tour and move recipes',async()=>{
 const {modelScale,locations,VenueRotation,qualitySettings,attackProfile}=await import('../tv/presentation.mjs');
 assert.equal(locations.length,8);const box={x:1,y:1,z:1};assert.ok(modelScale('Charmander',box)<modelScale('Magmar',box));assert.ok(modelScale('Charizard',box)>modelScale('Charmeleon',box));assert.ok(modelScale('Onix',box)<=4.8);
 const r=new VenueRotation();assert.equal(r.observe('ROOM',null).id,'pallet');assert.equal(r.observe('ROOM',{phase:'SETUP',turn:0}).id,'pallet');r.observe('ROOM',{phase:'FINISHED',turn:20});assert.equal(r.observe('ROOM',{phase:'SETUP',turn:0}).id,'viridian');assert.equal(r.observe('ROOM',{phase:'SETUP',turn:0}).id,'viridian');
 assert.equal(new VenueRotation(r.state).observe('ROOM',{phase:'PLAYER_TURN',turn:1}).id,'viridian');assert.equal(r.observe('NEW',null).id,'pallet');assert.equal(qualitySettings('auto','Silk/130').maxWidth,1280);assert.equal(qualitySettings('high','Silk/130').maxWidth,1920);
 for(const name of ['Flamethrower','Hydro Pump','Collect','Thunderbolt','Dig'])assert.deepEqual(attackProfile(name),require('../attack-profiles.cjs').attackProfile(name));
});
test('all eight browser scenery sets build without foreground obstructions and dispose cleanly',async()=>{
 const {Scenery}=await import('../tv/scenery.mjs'),{locations}=await import('../tv/presentation.mjs');const scene=new Scenery();
 for(const place of locations){scene.build(place.id);assert.ok(scene.children.length>20);assert.equal(scene.place.id,place.id);scene.update(1,false,false);scene.update(2,true,true);
 for(const obj of scene.children){assert.ok(obj.position.toArray().every(Number.isFinite));if(obj.geometry.type!=='PlaneGeometry'&&obj.position.y>0)assert.ok(obj.position.z<0,`${place.id} scenery obstructs the foreground`);}
 }scene.dispose();assert.equal(scene.children.length,0);assert.equal(scene.owned.size,0);
});
test('browser choreography renders every supported move family and a spherical Poké Ball',async()=>{
 const T=await import('three'),original=T.TextureLoader.prototype.load;T.TextureLoader.prototype.load=()=>new T.Texture();
 try{const {BattleEffects}=await import('../tv/effects.mjs'),{attackProfile}=await import('../tv/presentation.mjs'),{catalog}=require('../engine.cjs');const fx=new BattleEffects(),families=new Set();
 const names=new Set([...catalog().cards.flatMap(c=>(c.attacks||[]).map(a=>a.name)),...require('../native/profiles.json').map(p=>p.name)]);
 for(const name of names){const profile=attackProfile(name);families.add(profile.family);fx.attack(profile,new T.Vector3(-4,1,0),new T.Vector3(4,1,0));assert.ok(fx.pieces.length>0,name);for(const t of [.1,.6,1.2,3]){fx.update(t);for(const p of fx.pieces)assert.ok(p.node.position.toArray().every(Number.isFinite),name);}}
 assert.ok(families.size>=24);fx.sendOut(new T.Vector3(-4,0,0));const halves=[];fx.ball.node.traverse(n=>{if(n.geometry?.type==='SphereGeometry'&&n.geometry.parameters.radius===.32)halves.push(n.geometry.parameters);});assert.equal(halves.length,2);assert.equal(halves[0].thetaLength+halves[1].thetaLength,Math.PI);fx.update(.8);assert.ok(Math.abs(fx.ball.node.position.x+4)<.001);fx.clear();assert.equal(fx.children.length,0);
 }finally{T.TextureLoader.prototype.load=original;}
});
test('fitting models ignores entrance/root transforms and keeps animated bodies on the court',async()=>{
 const T=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js'),{fitModel}=await import('../tv/models.mjs');
 const {readFileSync,existsSync}=require('node:fs');
 for(const name of ['Magmar','Squirtle','Charizard']){
  const file=require('node:path').join(__dirname,'../public/models',name+'.glb');if(!existsSync(file))continue;
  const original=readFileSync(file),length=original.readUInt32LE(12),json=JSON.parse(original.subarray(20,20+length));
  // Geometry/animation test only: strip images so no browser or image decoder is needed.
  delete json.images;delete json.textures;delete json.materials;for(const mesh of json.meshes)for(const primitive of mesh.primitives)delete primitive.material;
  const text=Buffer.from(JSON.stringify(json)),padding=(4-text.length%4)%4,chunk=Buffer.concat([text,Buffer.alloc(padding,32)]),binary=original.subarray(20+length),header=Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(20+chunk.length+binary.length,8);header.writeUInt32LE(chunk.length,12);header.writeUInt32LE(0x4e4f534a,16);
  const buffer=Buffer.concat([header,chunk,binary]);const gltf=await new GLTFLoader().parseAsync(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'');
  const root=new T.Group();root.position.set(4.3,.08,0);root.scale.setScalar(.001);root.add(gltf.scene);
  const result=fitModel(gltf.scene,name,gltf.animations);root.add(result.fit);root.scale.setScalar(1);root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(root,true),size=box.getSize(new T.Vector3());
  assert.ok(Math.abs(size.y-result.height)<.01,`${name} entrance scale changed fitting`);assert.ok(Math.abs(box.getCenter(new T.Vector3()).x-4.3)<.1,`${name} displaced from court`);
  result.mixer.update(.5);root.updateMatrixWorld(true);const moving=new T.Box3().setFromObject(root,true);assert.ok(moving.getSize(new T.Vector3()).y>.3);assert.ok(moving.getSize(new T.Vector3()).y<7);
 }
});
