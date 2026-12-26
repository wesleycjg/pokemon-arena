import {cameraFocus} from './cinematic.mjs';
import * as T from 'three';
import {FighterModel,elementColor} from './models.mjs';
import {Scenery} from './scenery.mjs';
import {BattleEffects} from './effects.mjs';
import {marbleMaterial} from './marble.mjs';
import {qualitySettings} from './presentation.mjs';
import {AdaptiveResolution,FramePacer,cueElapsed} from './performance.mjs';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const smooth=t=>t*t*(3-2*t),clamp=T.MathUtils.clamp;
function material(color,extra={}){return new T.MeshStandardMaterial({color,roughness:.78,...extra});}
function mesh(parent,geo,mat,x=0,y=0,z=0){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.receiveShadow=true;parent.add(o);return o;}
function ring(parent,radius,width,color,y=0){const r=mesh(parent,new T.TorusGeometry(radius,width,8,96),new T.MeshBasicMaterial({color}),0,y,0);r.rotation.x=Math.PI/2;return r;}
function disposeTree(root){root.traverse(o=>{o.geometry?.dispose();if(o.material){for(const m of [].concat(o.material))m.dispose();}});root.removeFromParent();}
export class Stadium{
 constructor(canvas,{onFailure=()=>{},reduced=false,quality='auto'}={}){
  this.settings=qualitySettings(quality,navigator.userAgent);this.onFailure=onFailure;this.reduced=reduced;this.quality=quality;this.fighters=new Map();this.benches=new Map();this.clock=new T.Clock();this.elapsed=0;this.cue=null;this.disposed=false;
  this.resolution=new AdaptiveResolution(this.settings);this.pacer=new FramePacer(this.settings.fps);
  this.renderer=new T.WebGLRenderer({canvas,antialias:this.settings.antialias,powerPreference:'high-performance'});
  this.renderer.setPixelRatio(1);this.renderer.shadowMap.enabled=this.settings.shadows;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
  this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;this.renderer.outputColorSpace=T.SRGBColorSpace;
  this.scene=new T.Scene();this.scene.background=new T.Color(0x081321);this.scene.fog=new T.FogExp2(0x081321,.017);
  this.camera=new T.PerspectiveCamera(42,1,.1,140);this.basePosition=new T.Vector3(0,8.4,19);this.camera.position.copy(this.basePosition);this.target=new T.Vector3(0,1,0);
  this.ambient=new T.HemisphereLight(0xc2eaff,0x21203b,1.5);this.scene.add(this.ambient);
  if(!this.settings.low){const pmrem=new T.PMREMGenerator(this.renderer),roomEnvironment=new RoomEnvironment();this.environment=pmrem.fromScene(roomEnvironment,.04);this.scene.environment=this.environment.texture;this.scene.environmentIntensity=.45;roomEnvironment.dispose();pmrem.dispose();}
  const key=new T.DirectionalLight(0xffeada,2);this.key=key;key.position.set(-8,15,7);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:50});key.shadow.normalBias=.04;this.scene.add(key);
  const fill=new T.DirectionalLight(0x669dff,.7);fill.position.set(10,7,-7);this.scene.add(fill);
  this.effectLight=new T.PointLight(0xffffff,0,15,2);if(!this.settings.low)this.scene.add(this.effectLight);
  this.world=new T.Group();this.scene.add(this.world);this.build();
  this.scenery=new Scenery(this.settings);this.scene.add(this.scenery);this.setLocation('pallet');
  this.fx=new BattleEffects(this.settings);this.scene.add(this.fx);
  this.effects=new T.Group();this.scene.add(this.effects);this.makeParticles();
  this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas);this.resize();
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.onFailure('The graphics context was interrupted. Reload the TV to restore 3D.');});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  this.renderer.setAnimationLoop(time=>this.frame(time));
 }
 build(){
  const w=this.world;this.marble=[];this.lines=[];
  mesh(w,new T.CylinderGeometry(12,12,.6,96),material(0x183449),0,-.45);
  const floor=marbleMaterial(0x21505b,this.settings);this.marble.push(floor);
  mesh(w,new T.CylinderGeometry(11.4,11.4,.12,96),floor,0,-.09);
  for(const [radius,width] of [[11.4,.055],[10.8,.025],[2.3,.045],[.6,.045]])this.lines.push(ring(w,radius,width,0xf7db91,.02));
  for(const x of [-1.45,1.45])mesh(w,new T.BoxGeometry(1.65,.02,.07),new T.MeshBasicMaterial({color:0xa1c5ca}),x,.02);
  for(const [i,x] of [-4.3,4.3].entries()){
   const pad=marbleMaterial(i?0x164b5b:0x244651,this.settings);this.marble.push(pad);
   mesh(w,new T.CylinderGeometry(2.5,2.5,.04,64),pad,x,-.01);
   const line=ring(w,2.5,.04,i?0x69d2ff:0xffa572,.1);line.position.x=x;
   this.benches.set(i,new T.Group());w.add(this.benches.get(i));
  }
  this.podium=new T.Group();this.scene.add(this.podium);this.podium.visible=false;
  mesh(this.podium,new T.CylinderGeometry(2.35,2.55,.42,this.settings.low?24:48),material(0xc7a358,{metalness:.45,roughness:.3}),0,.18,0);
  ring(this.podium,2.38,.035,0xffe4a0,.42);
  this.aura=ring(w,2.8,.025,0xffdf89,.12);this.aura.visible=false;
 }
 setLocation(id){if(id===this.venue)return;this.venue=id;this.scenery.build(id);const p=this.scenery.place;
  this.scene.background=new T.Color(`#${p.sky}`);this.scene.fog=new T.Fog(`#${p.horizon}`,35,120);
  this.ambient.color.set(`#${p.ambient}`);this.key.color.set(`#${p.sun}`);this.key.intensity=p.energy*2;
  this.marble.forEach((m,i)=>m.color.set(`#${p.stone}`).multiplyScalar(1-i*.06));this.lines.forEach(l=>l.material.color.set(`#${p.accent}`));
 }
 makeParticles(){
  this.particleCount=this.settings.low?40:140;this.particlePositions=new Float32Array(this.particleCount*3);const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(this.particlePositions,3));
  const mat=new T.PointsMaterial({color:0xffc36c,size:.14,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false});
  this.particles=new T.Points(geo,mat);this.particles.frustumCulled=false;this.effects.add(this.particles);
  this.shock=ring(this.effects,.7,.055,0xffffff,1.4);this.shock.visible=false;
 }
 resize(){const w=this.renderer.domElement.clientWidth||1920,h=this.renderer.domElement.clientHeight||1080;const scale=Math.min(1,this.resolution.width/w);this.renderer.setSize(w*scale,h*scale,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 sync(game,{preserve=false}={}){
  this.game=game;const players=game?.players||[{id:1,active:{card:{name:'Charizard',types:['FIRE']}},bench:[]},{id:2,active:{card:{name:'Blastoise',types:['WATER']}},bench:[]}];
  for(const [id,f] of this.fighters)if(!players.some(p=>p.id===id)){f.dispose();this.fighters.delete(id);}
  for(const [index,p] of players.entries()){
   const name=p.active.card?.species||p.active.card?.name,old=this.fighters.get(p.id);
   if(old?.name!==name&&!preserve){old?.dispose();this.fighters.delete(p.id);if(name){const model=new FighterModel(this.scene,name,n=>this.onFailure(`Model unavailable: ${n}`),this.settings);model.index=index;model.root.position.set(index?4.3:-4.3,.08,0);model.root.rotation.y=index?-Math.PI/2:Math.PI/2;this.fighters.set(p.id,model);}}
   if(!preserve)this.syncBench(index,p.bench||[]);
  }
  const champion=game?.phase==='FINISHED'?players.findIndex(p=>p.id===game.winner):-1;this.podium.visible=champion>=0;this.podium.position.x=champion===1?4.3:-4.3;this.champion=champion;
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
  this.cue=cue;this.cueStarted=performance.now();this.sync(['entrance','result'].includes(cue.kind)?cue.after:cue.before);
  const actor=this.fighters.get(cue.player);actor?.play(cue.kind==='attack'?'attack':cue.kind==='knockout'?'knockout':cue.kind==='entrance'?'entrance':'idle');
  const target=this.fighters.get(cue.target),at=new T.Vector3(actor?.index?4.3:-4.3,0,0);
  this.fx.clear();
  if(cue.kind==='attack')this.fx.attack(cue.profile,new T.Vector3(at.x,Math.max(.5,(actor?.height||2)*.55),0),new T.Vector3(target?.index?4.3:-4.3,Math.max(.5,(target?.height||2)*.55),0),{low:this.settings.low,reduced:this.reduced});
  else if(cue.kind==='entrance')this.fx.sendOut(at,this.reduced);
  else if(['evolve','energy','knockout','result'].includes(cue.kind))this.fx.burst(at.add(new T.Vector3(0,1,0)),cue.kind==='knockout'?0x9cdfff:cue.kind==='result'?0xffdf89:elementColor(cue.card?.types?.[0]),this.reduced);
  if(cue.kind==='evolve')this.swapAt=.65;else this.swapAt=null;
 }
 finish(){this.cue=null;this.fx.clear();this.effectLight.intensity=0;this.particles.material.opacity=0;this.shock.visible=false;for(const f of this.fighters.values()){f.root.scale.setScalar(1);f.play('idle');}}
 frame(time=performance.now()){
  if(this.disposed)return;
  if(document.hidden){this.pacer.reset();this.resolution.reset();this.clock.getDelta();return;}
  if(!this.pacer.ready(time))return;
  if(this.resolution.sample(time))this.resize();
  const dt=Math.min(this.clock.getDelta(),.25);this.elapsed+=dt;
  this.scenery.update(this.elapsed,this.reduced,this.settings.low);
  const t=this.elapsed,cue=this.cue,elapsed=cue?cueElapsed(time,this.cueStarted):0,p=cue?clamp(elapsed/(cue.duration/1000),0,1):0;
  this.fx.update(elapsed);
  for(const f of this.fighters.values()){
   f.update(dt);f.root.position.set(f.index?4.3:-4.3,this.champion===f.index ? .5 : .08,0);f.root.scale.setScalar(1);f.root.rotation.z=0;
  }
  this.camera.position.copy(this.basePosition);this.target.set(0,1,0);this.effectLight.intensity=0;this.particles.material.opacity=0;this.shock.visible=false;
  if(!this.reduced){this.camera.position.x=Math.sin(t*.055)*.6;this.camera.position.y+=Math.sin(t*.08)*.18;}
  if(cue){
   const actor=this.fighters.get(cue.player),target=this.fighters.get(cue.target),x=actor?.index?4.3:-4.3,dir=x<0?1:-1;
   const focus=cameraFocus(cue.kind,p,x,this.reduced,this.settings.low);if(focus){this.camera.position.x+=focus.x;this.camera.position.z+=focus.z;this.target.x+=focus.targetX;}
   if(cue.kind==='attack'){
    if(!this.reduced){this.camera.position.z-=Math.sin(p*Math.PI)*1.8;this.target.x=x*Math.sin(p*Math.PI)*.18;}
    const wind=Math.sin(clamp(p/.5,0,1)*Math.PI),hit=clamp((p-.46)/.2,0,1);
    if(actor&&!this.reduced)actor.root.position.x+=dir*wind*(cue.style==='impact'||cue.style==='slash'?2:.5);
    if(target&&!this.reduced&&p>.48&&p<.75){target.root.position.x-=dir*Math.sin(hit*25)*.18;target.root.rotation.z=Math.sin(hit*20)*.08;}
    if(p>.3&&p<.8&&!this.reduced&&cue.profile?.shake){this.camera.position.x+=Math.sin(p*180)*cue.profile.shake;}
   }else if(cue.kind==='knockout'&&actor&&cue.slot===0){
    const shrink=this.reduced?1:1-smooth(clamp((p-.55)/.45,0,1));actor.root.scale.setScalar(Math.max(.001,shrink));
    if(!this.reduced)this.burst(x,p,0x9cdfff);
   }else if(cue.kind==='evolve'){
    if(!this.reduced)this.burst(x,p,0xffdf94);if(p>.5&&this.swapAt){this.sync(cue.after);this.swapAt=null;}
   }else if(cue.kind==='energy'&&!this.reduced)this.burst(x,p,elementColor(cue.card?.types?.[0]));
   else if(cue.kind==='entrance'&&actor){actor.root.scale.setScalar(this.reduced?1:Math.max(.001,smooth(clamp((p-.45)/.3,0,1))));}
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
 dispose(){this.disposed=true;this.renderer.setAnimationLoop(null);this.resizeObserver.disconnect();this.scenery.dispose();this.fx.clear();this.environment?.dispose();for(const f of this.fighters.values())f.dispose();disposeTree(this.world);disposeTree(this.podium);disposeTree(this.effects);this.renderer.dispose();}
}
