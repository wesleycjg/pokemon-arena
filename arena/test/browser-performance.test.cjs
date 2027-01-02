const {test}=require('node:test');const assert=require('node:assert/strict');

test('Fire TV defaults reduce GPU load while high quality remains an explicit choice',async()=>{
 const {qualitySettings}=await import('../tv/presentation.mjs');
 for(const agent of ['Silk/130','Mozilla Android AFTM','Fire TV']){
  const auto=qualitySettings('auto',agent);assert.equal(auto.low,true);assert.equal(auto.antialias,false);assert.equal(auto.shadows,false);assert.equal(auto.fps,30);assert.ok(auto.maxWidth<=960);
 }
 assert.equal(qualitySettings('fire','Chrome').low,true);assert.equal(qualitySettings('high','Silk').low,false);assert.equal(qualitySettings('auto','Chrome').maxWidth,1920);
});

test('frame pacing is stable on 50, 60 and 120 Hz screens without catch-up bursts',async()=>{
 const {FramePacer,cueElapsed}=await import('../tv/performance.mjs');
 for(const hz of [50,60,120]){const pace=new FramePacer(30);let frames=0;for(let i=0;i<hz*10;i++)if(pace.ready(i*1000/hz))frames++;assert.ok(Math.abs(frames-300)<=1,`${hz} Hz: ${frames}`);}
 const pace=new FramePacer(30);assert.ok(pace.ready(0));assert.ok(pace.ready(400));assert.equal(pace.ready(401),false);pace.reset();assert.ok(pace.ready(402));
 // Effects follow wall time even when there were only a few rendered frames.
 assert.equal(cueElapsed(3100,600),2.5);assert.equal(cueElapsed(599,600),0);
});

test('adaptive resolution responds to sustained slow frames, recovers gently and ignores resumes',async()=>{
 const {AdaptiveResolution,FramePacer}=await import('../tv/performance.mjs');const a=new AdaptiveResolution({maxWidth:960,minWidth:640}),p=new FramePacer(30);
 let t=0;for(;t<6000;t+=1000/60)if(p.ready(t))a.sample(t);assert.equal(a.width,960);assert.equal(a.fps,30);
 for(let end=t+14000;t<end;t+=1000/12)a.sample(t);assert.equal(a.width,640);assert.equal(a.fps,12);
 a.reset();assert.equal(a.sample(t+60000),false);assert.equal(a.width,640);
 t+=60000;for(let end=t+65000;t<end;t+=1000/30)a.sample(t);assert.equal(a.width,960);
});

test('Fire TV batches the complete scenery without losing geometry, colours or world bounds',async()=>{
 const T=await import('three'),{Scenery}=await import('../tv/scenery.mjs'),{locations}=await import('../tv/presentation.mjs');
 const triangles=root=>root.children.reduce((n,o)=>n+(o.geometry?(o.geometry.index?.count||o.geometry.attributes.position.count)/3:0),0);
 const colours=root=>new Set(root.children.filter(o=>o.material?.color).map(o=>o.material.color.getHexString()));
 let normalTotal=0,fastTotal=0;
 for(const place of locations){const normal=new Scenery(),fast=new Scenery({low:true});normal.build(place.id);fast.build(place.id);
  const before=new T.Box3().setFromObject(normal,true),after=new T.Box3().setFromObject(fast,true);assert.ok(before.min.distanceTo(after.min)<.001,place.id);assert.ok(before.max.distanceTo(after.max)<.001,place.id);
  assert.equal(triangles(normal),triangles(fast),place.id);assert.deepEqual(colours(fast),colours(normal),place.id);
  assert.ok(fast.children.length<normal.children.length*.6,`${place.id}: ${fast.children.length}/${normal.children.length}`);
  normalTotal+=normal.children.length;fastTotal+=fast.children.length;
  fast.update(1,false);for(const o of fast.children)assert.ok(o.position.toArray().every(Number.isFinite));
  fast.dispose();normal.dispose();assert.equal(fast.owned.size,0);assert.equal(fast.children.length,0);
 }
 assert.ok(fastTotal<normalTotal*.35,`${fastTotal}/${normalTotal}`);
});

test('lighter marble keeps veins and highlights without the expensive noise shader',async()=>{
 const {marbleMaterial}=await import('../tv/marble.mjs');const material=marbleMaterial(0x21505b,{low:true}),shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};material.onBeforeCompile(shader);
 assert.ok(material.isMeshPhongMaterial);assert.ok(material.shininess>30);assert.match(shader.fragmentShader,/hairline/);assert.doesNotMatch(shader.fragmentShader,/fbm|float noise/);material.dispose();
});

test('lighter Pokémon materials preserve artwork and transparency without changing cached models',async()=>{
 const T=await import('three'),{simplifyModelMaterials}=await import('../tv/models.mjs'),texture=new T.Texture();
 const source=new T.MeshStandardMaterial({color:0xf78143,map:texture,transparent:true,opacity:.8,alphaTest:.15,side:T.DoubleSide,vertexColors:true});
 const root=new T.Group(),a=new T.Mesh(new T.BoxGeometry(),source),b=new T.Mesh(new T.BoxGeometry(),[source,source]);root.add(a,b);
 const owned=simplifyModelMaterials(root);assert.equal(owned.size,1);assert.ok(a.material.isMeshLambertMaterial);assert.equal(b.material[0],a.material);assert.equal(a.material.map,texture);assert.equal(a.material.color.getHex(),source.color.getHex());assert.equal(a.material.opacity,.8);assert.equal(a.material.alphaTest,.15);assert.equal(a.material.side,T.DoubleSide);assert.ok(a.material.vertexColors);assert.ok(source.isMeshStandardMaterial);
 for(const m of owned)m.dispose();assert.equal(source.map,texture);a.geometry.dispose();b.geometry.dispose();source.dispose();texture.dispose();
});

test('every attack family retains effects with a lower total particle and draw budget',async()=>{
 const T=await import('three'),original=T.TextureLoader.prototype.load;T.TextureLoader.prototype.load=()=>new T.Texture();
 try{const {BattleEffects}=await import('../tv/effects.mjs'),{attackProfile}=await import('../tv/presentation.mjs'),{catalog}=require('../engine.cjs');const normal=new BattleEffects(),fast=new BattleEffects({low:true});let all=0,low=0;
  const names=new Set(catalog().cards.flatMap(c=>(c.attacks||[]).map(a=>a.name)));
  for(const name of names){const p=attackProfile(name),a=new T.Vector3(-4,1,0),b=new T.Vector3(4,1,0);normal.attack(p,a,b);fast.attack(p,a,b);assert.ok(fast.pieces.length>0,name);assert.ok(fast.pieces.length<=normal.pieces.length,name);all+=normal.pieces.length;low+=fast.pieces.length;for(const t of [.2,.8,1.2]){fast.update(t);for(const piece of fast.pieces)assert.ok(piece.node.position.toArray().every(Number.isFinite));}}
  assert.ok(low<all*.65,`${low}/${all}`);fast.sendOut(new T.Vector3(-4,0,0));assert.ok(fast.ball);fast.clear();normal.clear();
 }finally{T.TextureLoader.prototype.load=original;}
});
