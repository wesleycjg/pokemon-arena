const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
function fixture(){
 const media={matches:false,addEventListener(k,fn){this.listener=fn;},removeEventListener(){this.listener=null;}};
 const doc={hidden:false,listeners:new Map(),defaultView:{matchMedia:()=>media},createElement(tag){return new Node(tag);},addEventListener(k,fn){this.listeners.set(k,fn);},removeEventListener(k){this.listeners.delete(k);}};
 class Node{
  constructor(tag){this.tag=tag;this.ownerDocument=doc;this.children=[];this.dataset={};this.hidden=false;this.calls=[];}
  append(...nodes){this.children.push(...nodes);}removeAttribute(k){delete this[k];}remove(){this.removed=true;}
  animate(frames,options){const a={frames,options,cancelled:false,cancel(){this.cancelled=true;}};this.calls.push(a);return a;}
 }
 return {doc,media,root:new Node('root'),background:new Node('img')};
}
test('all gyms and countryside have appropriate bounded scenery motion, using at most one shared cutout image',async()=>{
 const {SceneryMotion,sceneryTheme}=await import('../tv/scenery-motion.mjs');
 for(const [id,theme,asset] of [['pewter','stone','stone'],['kanto','garden','foliage'],['cascade','water',null],['thunder','electric',null],['rainbow','garden','foliage'],['soul','mist','foliage'],['marsh','psychic',null],['volcano','ember','stone'],['earth','stone','stone']]){
  const {root,background}=fixture(),s=new SceneryMotion(root,background);s.setScene(id);assert.equal(sceneryTheme(id),theme);assert.equal(s.theme,theme);
  assert.ok(s.ambient.length>=2&&s.ambient.length<=4);assert.equal(s.world.children.length,4);
  for(const {image,effect} of s.decor){assert.equal(image.hidden,!asset);assert.equal(effect.hidden,!!asset);if(asset){assert.match(image.src,new RegExp(asset+'-v1.png$'));assert.ok(fs.existsSync(path.join(__dirname,'../public',image.src.replace('/dist/',''))));image.onerror();assert.ok(image.hidden);}}
  s.dispose();assert.equal(s.ambient.length,0);
 }
});
test('impact starts at projectile arrival, favours the struck side and is finite with no UI transforms',async()=>{
 const {SceneryMotion,sceneryImpact}=await import('../tv/scenery-motion.mjs'),{root,background}=fixture(),s=new SceneryMotion(root,background);s.setScene('pewter');
 assert.ok(sceneryImpact('stone','earth').distance>sceneryImpact('stone','fire').distance);
 s.impact('earth',1,750);assert.equal(s.impacts.length,3);assert.equal(root.calls.length,0);assert.equal(background.calls.length,1);
 for(const a of s.impacts){assert.ok(a.options.delay>=375);assert.ok(a.options.duration+a.options.delay<=750);assert.ok(a.frames.every(f=>!('filter' in f)));}
 assert.match(s.decor[1].holder.calls[0].frames[1].transform,/-5px/);assert.match(s.decor[0].holder.calls[0].frames[1].transform,/-2.5px/);
 const previous=[...s.impacts];s.impact('water',0,450);assert.ok(previous.every(a=>a.cancelled));for(const a of [...s.impacts])a.onfinish();assert.equal(s.impacts.length,0);
});
test('setup zoom is short and replaces an unfinished zoom without replaying on ordinary sync',async()=>{
 const {SceneryMotion}=await import('../tv/scenery-motion.mjs'),{root,background}=fixture(),s=new SceneryMotion(root,background);s.setScene('kanto');
 s.setup();assert.equal(s.loading.length,1);assert.ok(s.loading[0].options.duration<=1100);assert.equal(s.loading[0].frames.at(-1).transform,'scale(1.025)');
 const first=s.loading[0];s.setup();assert.ok(first.cancelled);assert.equal(s.loading.length,1);s.finish();assert.equal(s.loading.length,0);assert.ok(s.ambient.length>0);
});
test('visibility, overlays, scene changes and disposal cancel effects and release ambient animations',async()=>{
 const {SceneryMotion}=await import('../tv/scenery-motion.mjs'),{root,background,doc,media}=fixture(),s=new SceneryMotion(root,background);s.setScene('pewter');s.impact();s.setup();
 const prior=[...s.ambient,...s.impacts,...s.loading];doc.hidden=true;doc.listeners.get('visibilitychange')();assert.ok(prior.every(a=>a.cancelled));assert.equal(s.ambient.length+s.impacts.length+s.loading.length,0);
 doc.hidden=false;doc.listeners.get('visibilitychange')();assert.equal(s.ambient.length,2);assert.equal(s.loading.length,0);s.setPaused(true);assert.equal(s.ambient.length,0);s.impact();s.setup();assert.equal(s.impacts.length+s.loading.length,0);
 s.setPaused(false);s.setScene('kanto');assert.equal(s.ambient.length,4);const reused=[...s.ambient];s.setScene('kanto');assert.deepEqual(s.ambient,reused);
 s.dispose();assert.ok(reused.every(a=>a.cancelled));assert.equal(doc.listeners.size,0);assert.equal(media.listener,null);assert.ok(s.world.removed);
});
test('Express / Reduced Motion and live system changes disable every scenery animation',async()=>{
 const {SceneryMotion}=await import('../tv/scenery-motion.mjs');
 for(const reduced of [true,false]){const {root,background,media}=fixture(),s=new SceneryMotion(root,background,{reduced});if(!reduced)media.matches=true;
  s.setScene('pewter');s.impact();s.setup();assert.equal(s.ambient.length+s.impacts.length+s.loading.length,0);
  if(!reduced){media.matches=false;media.listener();assert.equal(s.ambient.length,2);const old=[...s.ambient];media.matches=true;media.listener();assert.ok(old.every(a=>a.cancelled));assert.equal(s.ambient.length,0);}
 }
});
test('old browsers without Web Animations keep the complete still scenery',async()=>{
 const {SceneryMotion}=await import('../tv/scenery-motion.mjs'),{root,background,doc}=fixture(),create=doc.createElement;doc.createElement=tag=>{const n=create(tag);n.animate=undefined;return n;};background.animate=undefined;
 const s=new SceneryMotion(root,background);s.setScene('pewter');s.setup();s.impact();assert.equal(s.ambient.length+s.impacts.length+s.loading.length,0);assert.equal(s.decor[0].image.hidden,false);
});
