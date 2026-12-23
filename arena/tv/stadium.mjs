import * as T from 'three';
import {FighterModel,elementColor} from './models.mjs';
const smooth=t=>t*t*(3-2*t),clamp=T.MathUtils.clamp;
function material(color,extra={}){return new T.MeshStandardMaterial({color,roughness:.78,...extra});}
function mesh(parent,geo,mat,x=0,y=0,z=0){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.receiveShadow=true;parent.add(o);return o;}
function ring(parent,radius,width,color,y=0){const r=mesh(parent,new T.TorusGeometry(radius,width,8,96),new T.MeshBasicMaterial({color}),0,y,0);r.rotation.x=Math.PI/2;return r;}
function disposeTree(root){root.traverse(o=>{o.geometry?.dispose();if(o.material){for(const m of [].concat(o.material))m.dispose();}});root.removeFromParent();}
export class Stadium{
 constructor(canvas,{onFailure=()=>{},reduced=false,quality='auto'}={}){
  this.onFailure=onFailure;this.reduced=reduced;this.quality=quality;this.fighters=new Map();this.benches=new Map();this.clock=new T.Clock();this.elapsed=0;this.cue=null;this.disposed=false;
  this.renderer=new T.WebGLRenderer({canvas,antialias:quality!=='low',powerPreference:'high-performance'});
  this.renderer.setPixelRatio(1);this.renderer.shadowMap.enabled=quality!=='low';this.renderer.shadowMap.type=T.PCFSoftShadowMap;
  this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;this.renderer.outputColorSpace=T.SRGBColorSpace;
  this.scene=new T.Scene();this.scene.background=new T.Color(0x081321);this.scene.fog=new T.FogExp2(0x081321,.017);
  this.camera=new T.PerspectiveCamera(42,1,.1,140);this.basePosition=new T.Vector3(0,8.4,19);this.camera.position.copy(this.basePosition);this.target=new T.Vector3(0,1,0);
  this.scene.add(new T.HemisphereLight(0xc2eaff,0x21203b,2.3));
  const key=new T.DirectionalLight(0xffeada,3.1);key.position.set(-8,15,7);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:50});key.shadow.normalBias=.04;this.scene.add(key);
  const fill=new T.DirectionalLight(0x669dff,2);fill.position.set(10,7,-7);this.scene.add(fill);
  this.effectLight=new T.PointLight(0xffffff,0,15,2);this.scene.add(this.effectLight);
  this.world=new T.Group();this.scene.add(this.world);this.build();
  this.effects=new T.Group();this.scene.add(this.effects);this.makeParticles();
  this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas);this.resize();
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.onFailure('The graphics context was interrupted. Reload the TV to restore 3D.');});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  this.renderer.setAnimationLoop(()=>this.frame());
 }
 build(){
  const w=this.world;
  mesh(w,new T.CylinderGeometry(11.8,12.4,.7,96),material(0x12273b),0,-.62);
  mesh(w,new T.CylinderGeometry(11.35,11.35,.15,96),material(0x183f4b,{roughness:.95}),0,-.19);
  ring(w,11.4,.055,0x8ed9e5,-.08);ring(w,10.6,.025,0x416875,-.08);
  const mark=new T.Group();w.add(mark);ring(mark,2.4,.055,0xb3d5d4,-.075);ring(mark,.65,.06,0xb3d5d4,-.07);
  mesh(mark,new T.BoxGeometry(1.7,.01,.075),new T.MeshBasicMaterial({color:0xb3d5d4}),1.52,-.065,0);
  mesh(mark,new T.BoxGeometry(1.7,.01,.075),new T.MeshBasicMaterial({color:0xb3d5d4}),-1.52,-.065,0);
  for(const [i,x] of [-4.3,4.3].entries()){
   const g=new T.Group();g.position.x=x;w.add(g);mesh(g,new T.CylinderGeometry(2.5,2.6,.18,64),material(i?0x203c59:0x553438),0,-.02);
   ring(g,2.5,.035,i?0x63c9fc:0xffa071,.08);ring(g,2.22,.012,i?0x527ea1:0x9c655d,.08);
   this.benches.set(i,new T.Group());w.add(this.benches.get(i));
  }
  // A continuous bowl of stepped seating, with two colours and aisle gaps.
  const seatGeo=new T.BoxGeometry(.46,.23,.46),seatMat=material(0x233a53),count=5*96;
  const stands=new T.InstancedMesh(seatGeo,seatMat,count),matrix=new T.Object3D(),c=new T.Color();let index=0;
  for(let row=0;row<5;row++)for(let n=0;n<96;n++){
   const angle=n/96*Math.PI*2,r=14+row*.78;matrix.position.set(Math.cos(angle)*r,1.2+row*.62,Math.sin(angle)*r);
   matrix.rotation.y=-angle;matrix.scale.set(n%12<2?.1:1,1,1);matrix.updateMatrix();stands.setMatrixAt(index,matrix.matrix);
   c.setHex(n<48?0x305a77:0x744a50);c.multiplyScalar(.6+(n%7)/12);stands.setColorAt(index++,c);
  }w.add(stands);
  ring(w,13.3,.12,0x62b6d1,.7);ring(w,18.1,.12,0x3d697d,4.3);
  mesh(w,new T.CylinderGeometry(18.7,18.7,5,96,1,true),material(0x111f35,{side:T.DoubleSide}),0,2);
  for(let n=0;n<12;n++){
   const a=n/12*Math.PI*2,x=Math.cos(a)*17,z=Math.sin(a)*17;
   if(z>3)continue; // Keep the foreground clear from the TV camera.
   mesh(w,new T.CylinderGeometry(.12,.2,9,8),material(0x27354a),x,4,z);
   const light=mesh(w,new T.BoxGeometry(2.4,.3,.5),new T.MeshBasicMaterial({color:0xcfecff}),x,8.4,z);light.rotation.y=-a+Math.PI/2;
  }
  const bannerMat=new T.MeshBasicMaterial({color:0x255b73});
  for(let n=0;n<32;n++){const a=n/32*Math.PI*2;const p=mesh(w,new T.BoxGeometry(1.9,.4,.06),bannerMat,Math.cos(a)*13.2,.65,Math.sin(a)*13.2);p.rotation.y=-a+Math.PI/2;}
  this.aura=ring(w,3,.025,0xf8cb78,.11);this.aura.visible=false;
 }
 makeParticles(){
  this.particleCount=140;this.particlePositions=new Float32Array(this.particleCount*3);const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(this.particlePositions,3));
  const mat=new T.PointsMaterial({color:0xffc36c,size:.14,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false});
  this.particles=new T.Points(geo,mat);this.particles.frustumCulled=false;this.effects.add(this.particles);
  this.shock=ring(this.effects,.7,.055,0xffffff,1.4);this.shock.visible=false;
 }
 resize(){const w=this.renderer.domElement.clientWidth||1920,h=this.renderer.domElement.clientHeight||1080;const scale=Math.min(1,1920/w);this.renderer.setSize(w*scale,h*scale,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 sync(game,{preserve=false}={}){
  this.game=game;const players=game?.players||[{id:1,active:{card:{name:'Charizard',types:['FIRE']}},bench:[]},{id:2,active:{card:{name:'Blastoise',types:['WATER']}},bench:[]}];
  for(const [index,p] of players.entries()){
   const name=p.active.card?.name,old=this.fighters.get(p.id);
   if(old?.name!==name&&!preserve){old?.dispose();this.fighters.delete(p.id);if(name){const model=new FighterModel(this.scene,name,n=>this.onFailure(`Model unavailable: ${n}`));model.index=index;model.root.position.set(index?4.3:-4.3,.08,0);model.root.rotation.y=index?-Math.PI/2:Math.PI/2;this.fighters.set(p.id,model);}}
   if(!preserve)this.syncBench(index,p.bench||[]);
  }
  this.aura.visible=!!game&&game.phase!=='FINISHED'&&game.phase!=='SETUP';this.aura.position.x=players.findIndex(p=>p.id===game?.activePlayer)===1?4.3:-4.3;
 }
 syncBench(index,bench){
  const group=this.benches.get(index),key=bench.map(s=>s.card?.fullName||'').join('|');if(group.userData.key===key)return;group.userData.key=key;
  while(group.children.length)disposeTree(group.children[0]);
  for(let n=0;n<5;n++){
   const slot=bench[n],x=(index?1:-1)*(2.5+n*.87),z=-4.1;
   const plate=mesh(group,new T.BoxGeometry(.7,.04,.98),material(slot?.card?elementColor(slot.card.types[0]):0x1e3447),x,.06,z);plate.rotation.y=index?-.15:.15;
   if(slot?.card){const gem=mesh(group,new T.OctahedronGeometry(.17),new T.MeshBasicMaterial({color:elementColor(slot.card.types[0])}),x,.28,z);gem.rotation.y=.5;}
  }
 }
 start(cue){
  this.cue=cue;this.cueTime=this.elapsed;this.sync(cue.kind==='entrance'?cue.after:cue.before);
  const actor=this.fighters.get(cue.player);actor?.play(cue.kind==='attack'?'attack':cue.kind==='knockout'?'knockout':cue.kind==='entrance'?'entrance':'idle');
  if(cue.kind==='evolve')this.swapAt=.65;else this.swapAt=null;
 }
 finish(){this.cue=null;this.effectLight.intensity=0;this.particles.material.opacity=0;this.shock.visible=false;for(const f of this.fighters.values()){f.root.scale.setScalar(1);f.play('idle');}}
 frame(){
  if(this.disposed)return;const dt=Math.min(this.clock.getDelta(),.06);if(document.hidden)return;this.elapsed+=dt;
  const t=this.elapsed,cue=this.cue,p=cue?clamp((t-this.cueTime)/(cue.duration/1000),0,1):0;
  for(const f of this.fighters.values()){
   f.update(dt);f.root.position.set(f.index?4.3:-4.3,.08,0);f.root.scale.setScalar(1);f.root.rotation.z=0;
  }
  this.camera.position.copy(this.basePosition);this.target.set(0,1,0);this.effectLight.intensity=0;this.particles.material.opacity=0;this.shock.visible=false;
  if(!this.reduced){this.camera.position.x=Math.sin(t*.055)*.6;this.camera.position.y+=Math.sin(t*.08)*.18;}
  if(cue){
   const actor=this.fighters.get(cue.player),target=this.fighters.get(cue.target),x=actor?.index?4.3:-4.3,dir=x<0?1:-1;
   if(cue.kind==='attack'){
    if(!this.reduced){this.camera.position.z-=Math.sin(p*Math.PI)*1.8;this.target.x=x*Math.sin(p*Math.PI)*.18;}
    const wind=Math.sin(clamp(p/.5,0,1)*Math.PI),hit=clamp((p-.46)/.2,0,1);
    if(actor&&!this.reduced)actor.root.position.x+=dir*wind*(cue.style==='impact'||cue.style==='slash'?2:.5);
    if(target&&!this.reduced&&p>.48&&p<.75){target.root.position.x-=dir*Math.sin(hit*25)*.18;target.root.rotation.z=Math.sin(hit*20)*.08;}
    this.attackParticles(cue,p,x,-x);
   }else if(cue.kind==='knockout'&&actor&&cue.slot===0){
    const shrink=1-smooth(clamp((p-.55)/.45,0,1));actor.root.scale.setScalar(Math.max(.001,shrink));
    this.burst(x,p,0x9cdfff);
   }else if(cue.kind==='evolve'){
    this.burst(x,p,0xffdf94);if(p>.5&&this.swapAt){this.sync(cue.after);this.swapAt=null;}
   }else if(cue.kind==='energy')this.burst(x,p,elementColor(cue.card?.types?.[0]));
   else if(cue.kind==='entrance'&&actor){actor.root.scale.setScalar(this.reduced?1:smooth(Math.min(1,p*3)));this.burst(x,p,0x94d7ff);}
   else if(cue.kind==='result'&&!this.reduced){this.camera.position.set(x*.6,6.2,14);this.target.set(x*.65,1.3,0);this.burst(x,p,0xffd770);}
  }
  this.aura.material.color.setHex(Math.sin(t*1.7)>0?0xf8cb78:0xeac16e);this.camera.lookAt(this.target);this.renderer.render(this.scene,this.camera);
 }
 attackParticles(cue,p,from,to){
  const col={fire:0xff974e,water:0x66d9ff,ice:0xb6f6ff,slash:0xfff4cf,poison:0xc59aff,lightning:0xffe969,psychic:0xdd9bff,grass:0x9ee970,impact:0xffe6a4}[cue.style];
  const travel=clamp((p-.22)/.35,0,1);if(p<.22||p>.85)return;
  this.particles.material.color.setHex(col);this.particles.material.opacity=(1-clamp((p-.65)/.2,0,1))*.9;
  for(let i=0;i<this.particleCount;i++){
   const n=i/this.particleCount,a=i*2.39996,r=(.15+n*.5)*(1+Math.max(0,travel-.8)*5),lag=n*.2;
   const progress=clamp(travel-lag,0,1);this.particlePositions[i*3]=T.MathUtils.lerp(from,to,progress)+Math.cos(a)*r;
   this.particlePositions[i*3+1]=1.5+Math.sin(a)*r+Math.sin(progress*Math.PI)*.35;
   this.particlePositions[i*3+2]=Math.sin(a*1.6)*r;
  }
  this.particles.geometry.attributes.position.needsUpdate=true;
  this.effectLight.color.setHex(col);this.effectLight.position.set(T.MathUtils.lerp(from,to,travel),1.5,0);this.effectLight.intensity=18;
  if(p>.52){const impact=(p-.52)/.33;this.shock.visible=true;this.shock.material.color.setHex(col);this.shock.position.set(to,.3,0);this.shock.scale.setScalar(.3+impact*3);}
 }
 burst(x,p,color){
  this.particles.material.color.setHex(color);this.particles.material.opacity=Math.sin(p*Math.PI)*.85;
  for(let i=0;i<this.particleCount;i++){const n=i/this.particleCount,a=i*2.399+p*5,r=(.5+n)*Math.sin(p*Math.PI);this.particlePositions[i*3]=x+Math.cos(a)*r;this.particlePositions[i*3+1]=.2+n*3+p;this.particlePositions[i*3+2]=Math.sin(a)*r;}
  this.particles.geometry.attributes.position.needsUpdate=true;this.effectLight.color.setHex(color);this.effectLight.position.set(x,2,0);this.effectLight.intensity=Math.sin(p*Math.PI)*12;
 }
 dispose(){this.disposed=true;this.renderer.setAnimationLoop(null);this.resizeObserver.disconnect();for(const f of this.fighters.values())f.dispose();disposeTree(this.world);disposeTree(this.effects);this.renderer.dispose();}
}
