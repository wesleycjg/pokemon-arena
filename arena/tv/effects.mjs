import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),textures=new Map(),loader=new T.TextureLoader();
export class BattleEffects extends T.Group{
 constructor({low=false}={}){super();this.low=low;this.pieces=[];this.owned=new Set();}
 density(n){return Math.max(1,Math.ceil(n*(this.low?.4:1)));}
 clear(){for(const a of this.owned)a.dispose();this.owned.clear();super.clear();this.pieces=[];this.ball=null;}
 piece(geo,color,a,b,delay,life,size=1,{sprite='',arc=0,spin=0,growth=1,alpha=1}={}){
  let mat;if(sprite){if(!textures.has(sprite))textures.set(sprite,loader.load(`/media/${sprite}.png`));mat=new T.SpriteMaterial({map:textures.get(sprite),color,transparent:true,opacity:alpha,depthWrite:false,blending:['flame_01','fire_01','spark_01','star_04','trace_01'].includes(sprite)?T.AdditiveBlending:T.NormalBlending});}
  else mat=new T.MeshBasicMaterial({color,transparent:true,opacity:alpha,depthWrite:false,side:T.DoubleSide});
  const node=sprite?new T.Sprite(mat):new T.Mesh(geo,mat);this.owned.add(mat);if(geo)this.owned.add(geo);node.visible=false;this.add(node);this.pieces.push({node,a:a.clone(),b:b.clone(),delay,life,size,arc,spin,growth,alpha});return node;
 }
 sprite(c,a,b,d,l,s,texture='spark_01',arc=0,growth=1){return this.piece(null,c,a,b,d,l,s,{sprite:texture,arc,growth});}
 orb(c,a,b,d,l,s,arc=0){return this.piece(new T.SphereGeometry(.5,12,8),c,a,b,d,l,s,{arc});}
 ring(c,a,b,d,l,s,vertical=false,growth=2){const n=this.piece(new T.TorusGeometry(.9,.08,6,32),c,a,b,d,l,s,{growth});n.rotation[vertical?'y':'x']=Math.PI/2;return n;}
 line(c,a,b,d,l,w){const n=this.piece(new T.CylinderGeometry(w,w,Math.max(.001,a.distanceTo(b)),6),c,a.clone().add(b).multiplyScalar(.5),a.clone().add(b).multiplyScalar(.5),d,l);n.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize());return n;}
 scatter(c,at,count,delay,tex='spark_01',radius=2){for(let i=0;i<this.density(count);i++)this.sprite(c,at,at.clone().add(V(this.rand()*2-1,.2+this.rand()*1.6,this.rand()*2-1).multiplyScalar(radius)),delay+this.rand()*.12,.7,.2+this.rand()*.3,tex,.2);}
 seed(seed=7){this.rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
 burst(at,color,reduced=false){this.clear();this.seed();this.ring(color,V(at.x,.16,at.z),V(at.x,.16,at.z),0,.9,.4,false,4);this.scatter(color,at,reduced?8:26,0,'star_04',1.5);}
 sendOut(at,reduced=false){this.burst(at.clone().add(V(0,1,0)),0xbdeaff,reduced);if(reduced)return;for(const p of this.pieces)p.delay+=.8;
  const ball=new T.Group(),lid=new T.Group();ball.add(lid);this.add(ball);this.ball={node:ball,lid,start:V(at.x<0?-8:8,1.2,6),end:at.clone().add(V(0,.8,0))};
  const part=(g,c,parent=ball)=>{const mat=new T.MeshStandardMaterial({color:c,roughness:.2,metalness:.12});const n=new T.Mesh(g,mat);this.owned.add(g);this.owned.add(mat);parent.add(n);return n;};
  part(new T.SphereGeometry(.32,24,12,0,Math.PI*2,0,Math.PI/2),0xe7344e,lid);
  part(new T.SphereGeometry(.32,24,12,0,Math.PI*2,Math.PI/2,Math.PI/2),0xf3f5fa);
  part(new T.TorusGeometry(.32,.025,8,32),0x101a29).rotation.x=Math.PI/2;
  part(new T.SphereGeometry(.09,16,8),0x101a29).position.z=.31;part(new T.SphereGeometry(.06,16,8),0xffffff).position.z=.37;
 }
 attack(profile,origin,target,{low=this.low,reduced=false}={}){this.clear();this.low=low;this.seed(profile.seed);const color=parseInt(profile.color,16),family=profile.family,variant=profile.variant,count=Math.max(2,this.density(profile.count)),size=profile.scale;
  if(reduced){this.scatter(color,target,8,.4);return;}
  const offset=()=>V(0,(this.rand()-.5)*1.3,(this.rand()-.5)*1.8),jitter=()=>target.clone().add(offset());
  switch(family){
   case 'firestream': case 'waterbeam':for(let i=0;i<count;i++)this.sprite(color,origin,jitter(),.1+i/count*.9,.55,size,family==='firestream'?'flame_01':'trace_01',.1);this.scatter(color,target,20,.8,family==='firestream'?'fire_01':'spark_01');break;
   case 'fireburst':if(variant==='star'){this.orb(color,origin,target,.15,.6,.8);for(let i=0;i<5;i++){const a=i*Math.PI*2/5-Math.PI/2,end=target.clone().add(V(0,Math.cos(a)*2.4,Math.sin(a)*2.4));for(let n=0;n<this.density(7);n++)this.sprite(color,target,end,.7+n*.025,.65,.8,'flame_01');}}else for(let i=0;i<count;i++){const a=i/count*Math.PI*6,at=target.clone().add(V(Math.cos(a)*1.5,i/count*3-1,Math.sin(a)*1.5));this.sprite(color,at,at.clone().add(V(0,1)),.25+i/count,.7,size,'flame_01');}break;
   case 'fireball':for(let i=0;i<count;i++)this.sprite(color,origin,jitter(),.2+i*.09,.6,size,'fire_01',.4);this.scatter(color,target,20,.9,'flame_01');break;
   case 'bubbles':for(let i=0;i<count;i++)this.sprite(color,origin,jitter(),.15+i/count*.7,.75,size,'circle_05',.1+this.rand()*.6);this.scatter(color,target,15,1);break;
   case 'wave':for(let i=0;i<this.density(7);i++)this.ring(color,origin,target,.15+i*.1,.75,.7,true,2);this.scatter(color,target,25,1);break;
   case 'vortex':for(let i=0;i<this.density(32);i++){const a=i/this.density(32)*Math.PI*6,at=target.clone().add(V(Math.cos(a)*1.8,-1+i/this.density(32)*3.8,Math.sin(a)*1.8));this.sprite(color,at,at.clone().add(V(-Math.sin(a),1,Math.cos(a))),.2+i/this.density(32)*.6,.9,.8,'trace_01');}break;
   case 'rocks': case 'quake':for(let i=0;i<count;i++){const start=family==='rocks'?origin:V(target.x+this.rand()*4-2,-.7,this.rand()*4-2),end=target.clone().add(V(this.rand()*3-1.5,this.rand()-.5,this.rand()*3-1.5));this.piece(new T.IcosahedronGeometry(.5,0),color,start,end,.2+i/count*.7,.75,size,{arc:family==='rocks'?2.8:.8,spin:3});}for(let i=0;i<4;i++)this.ring(color,V(target.x,.2),V(target.x,.2),.45+i*.15,.8,.3,false,8);this.scatter(0xc5b7a2,V(target.x,.3),20,.65,'smoke_07',2.5);break;
   case 'lightning':if(variant==='rings'){for(let i=0;i<count;i++)this.ring(color,origin,target,.2+i*.12,.6,.4,true,2);}else for(let bolt=0;bolt<count;bolt++){const start=variant==='sky'?target.clone().add(V(0,7)):origin;for(let n=0;n<9;n++){const point=i=>start.clone().lerp(target,i/9).add(i>0&&i<9?V(0,Math.sin(i*2.1+bolt)*.7,Math.cos(i+bolt)*.35):V());this.line(color,point(n),point(n+1),.3+bolt*.22,.17,.045*size);}}this.scatter(color,target,28,.8);break;
   case 'ice': case 'leaves':for(let i=0;i<count;i++){const start=variant==='storm'?target.clone().add(V(this.rand()*6-3,5,this.rand()*4-2)):origin;const g=family==='ice'?new T.ConeGeometry(.15,.9,4):new T.OctahedronGeometry(.4,0);const n=this.piece(g,color,start,jitter(),.2+i/count*.8,.65,size,{arc:.5,spin:5});if(family==='leaves')n.geometry.scale(.15,.6,1);}this.scatter(color,target,20,.9,'star_04');break;
   case 'beam':this.ring(color,origin,origin,0,.65,.2,true,4);this.line(color,origin,target,.6,.8,.22*size);this.line(0xffffff,origin,target,.62,.65,.08*size);this.scatter(color,target,32,1.05);break;
   case 'psychic': case 'drain':for(let i=0;i<count;i++)this.ring(color,family==='drain'?target:origin,family==='drain'?origin:target,.2+i*.075,.75,.22,true,2.5);this.scatter(color,family==='drain'?origin:target,20,1,'star_04');break;
   case 'poison':for(let i=0;i<this.density(26);i++)this.sprite(color,origin,jitter(),.15+i*.035,.8,.6,'smoke_07',.3,3);break;
   case 'vines':for(let n=0;n<count;n++)for(let i=0;i<this.density(16);i++){const point=j=>origin.clone().lerp(target,j/this.density(16)).add(V(0,Math.sin(j*.5+n)*.4,Math.cos(j*.5+n)*.3));this.line(color,point(i),point(i+1),.2+i*.025+n*.12,.45,.05);}break;
   case 'slash':for(let i=0;i<count;i++){const a=target.clone().add(V(-.8,1.4,i%3*.45-.5)),b=a.clone().add(V(1.6,-2.2));this.line(color,a,b,.4+i*.08,.3,.035*size);this.sprite(0xffffff,a,b,.35+i*.08,.32,.45,'trace_01');}this.scatter(color,target,14,.65);break;
   case 'bite':for(const row of [-1,1])for(let i=0;i<5;i++){const a=target.clone().add(V(0,row*1.4,(i-2)*.4));const n=this.piece(new T.ConeGeometry(.2,.65,3),color,a,a.clone().sub(V(0,row*1.05)),.35,.6);n.rotation.z=row===1?Math.PI:0;}this.scatter(color,target,18,.7);break;
   case 'heal': case 'status':{const at=family==='heal'?origin:target;for(let i=0;i<5;i++)this.ring(color,at.clone().sub(V(0,.8)),at.clone().add(V(0,1.4)),i*.16,.9,.8,false,1.2);this.scatter(color,at,18,.2,'star_04',1.3);break;}
   case 'explosion':for(let i=0;i<this.density(40);i++)this.sprite(color,origin,origin.clone().add(V(this.rand()*8-4,this.rand()*4,this.rand()*6-3)),.3,.9,1,'fire_01',0,2);this.ring(color,V(origin.x,.2),V(origin.x,.2),.3,.9,.3,false,10);break;
   default:for(let i=0;i<Math.min(count,5);i++){const at=jitter();this.sprite(color,at,at,.4+i*.14,.35,1.1,'star_04',0,1.8);this.ring(color,at,at,.4+i*.14,.4,.2,true,4);}
  }
 }
 update(elapsed){if(this.ball){const {node,lid,start,end}=this.ball,t=Math.min(1,elapsed/.8);node.position.copy(start).lerp(end,t).add(V(0,Math.sin(t*Math.PI)*2.7));node.rotation.z=t*Math.PI*4;lid.rotation.x=-T.MathUtils.smoothstep(elapsed,.8,1)*1.7;node.visible=elapsed<1.08;}
 for(const p of this.pieces){const t=(elapsed-p.delay)/p.life;p.node.visible=t>=0&&t<1;if(!p.node.visible)continue;p.node.position.copy(p.a).lerp(p.b,t).add(V(0,Math.sin(t*Math.PI)*p.arc));p.node.scale.setScalar(p.size*T.MathUtils.lerp(1,p.growth,t));if(p.spin)p.node.rotation.z=t*p.spin;p.node.material.opacity=p.alpha*Math.min(1,t*10,(1-t)*5);}}
}
