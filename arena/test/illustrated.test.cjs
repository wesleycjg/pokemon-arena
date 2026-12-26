const {test}=require('node:test'),assert=require('node:assert/strict');
const {attackProfile}=require('../attack-profiles.cjs');

// A tiny node fixture exercises renderer lifecycle without a browser, GPU,
// household connection or native animation timer.
function sceneRoot(){
 const document={createElement(tag){return new Node(tag);}};
 class Node{
  constructor(tag){this.tag=tag;this.ownerDocument=document;this.children=[];this.dataset={};this.style={setProperty(k,v){this[k]=v;}};this.hidden=false;this.srcWrites=0;this.calls=[];}
  set src(v){this._src=v;this.srcWrites++;}get src(){return this._src;}
  append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}
  animate(frames,options){const a={frames,options,cancelled:false,cancel(){this.cancelled=true;}};this.calls.push(a);return a;}
 }
 return new Node('root');
}
const card=(name='Charmander')=>({name,species:name,fullName:`${name} Test`,artworkFormat:'jpg'});
const game=()=>({phase:'PLAYER_TURN',activePlayer:1,players:[{id:1,active:{card:card()}},{id:2,active:{card:card('Onix')}}]});

test('Silk automatically uses still scenery; explicit 3D and compatibility choices remain available',async()=>{
 const {displayMode}=await import('../tv/illustrated.mjs');
 for(const agent of ['Silk/130','Mozilla Android AFTM','Fire TV'])assert.equal(displayMode('auto',agent),'illustrated');
 assert.equal(displayMode('auto','Chrome'),'3d');assert.equal(displayMode('high','Silk'),'3d');assert.equal(displayMode('fire','Silk'),'3d');assert.equal(displayMode('low','Silk'),'3d');assert.equal(displayMode('flat','Silk'),'flat');assert.equal(displayMode('illustrated','Chrome'),'illustrated');
});
test('only the real Boulder challenge gets Brock; leaving or ordinary Boulder practice restores the field',async()=>{
 const {illustratedScene}=await import('../tv/illustrated.mjs'),{leaderPresentation}=await import('../tv/leader.mjs');
 const room={challenge:{id:'boulder'},players:[{id:7,name:'Test trainer'},{id:9,isDemo:true,name:'Brock'}]};
 assert.equal(illustratedScene(room.challenge).name,'Pewter Gym');assert.equal(leaderPresentation(room).playerId,9);
 for(const next of [null,{players:room.players},{challenge:{id:'cascade'}},{players:[{id:9,isDemo:true,deck:'boulder'}]}]){assert.equal(leaderPresentation(next),null);assert.equal(illustratedScene(next?.challenge).id,'kanto');}
});
test('all Kanto species have bounded, correctly named artwork and evolutionary sizing',async()=>{
 const {fighterVisual}=await import('../tv/illustrated.mjs'),{species}=await import('../tv/presentation.mjs');
 for(const name of Object.keys(species)){const v=fighterVisual(card(name));assert.equal(v.src,`/art/${encodeURIComponent(name)}.png`);assert.ok(v.height>=15&&v.height<=35);}
 assert.ok(fighterVisual(card()).height<fighterVisual(card('Charmeleon')).height);assert.ok(fighterVisual(card('Charmeleon')).height<fighterVisual(card('Charizard')).height);assert.ok(fighterVisual(card()).height<fighterVisual(card('Magmar')).height);
 assert.equal(fighterVisual({...card('Charizard'),name:'Charizard ex'}).src,'/art/Charizard.png');assert.equal(fighterVisual(null),null);
});
test('illustrated lifecycle reuses images, restores scenery, handles missing art and resets a champion',async()=>{
 const {IllustratedStadium}=await import('../tv/illustrated.mjs'),root=sceneRoot(),stage=new IllustratedStadium(root),g=game();
 stage.sync(g);assert.equal(stage.fighters[0].image.srcWrites,1);stage.sync(g);assert.equal(stage.fighters[0].image.srcWrites,1);
 stage.setChallenge({id:'boulder'});assert.match(stage.background.src,/pewter/);const writes=stage.background.srcWrites;stage.setChallenge({id:'boulder'});assert.equal(stage.background.srcWrites,writes);stage.setChallenge(null);assert.match(stage.background.src,/kanto/);
 stage.fighters[0].image.onerror();assert.match(stage.fighters[0].image.src,/Test.jpg$/);stage.fighters[0].image.onerror();assert.equal(stage.fighters[0].image.hidden,true);assert.equal(stage.fighters[0].missing.textContent,'Charmander');
 stage.sync({...g,phase:'FINISHED',winner:2});assert.equal(stage.fighters[1].holder.dataset.winner,'true');stage.sync({...g,phase:'FINISHED',winner:'draw'});assert.equal(stage.fighters[1].holder.dataset.winner,'false');stage.sync(null);assert.equal(stage.fighters[1].holder.dataset.winner,'false');
 stage.background.onerror();assert.equal(stage.background.hidden,true);stage.setChallenge({id:'boulder'});assert.equal(stage.background.hidden,false);
 stage.dispose();assert.equal(root.children.length,0);
});
test('finite attack effects use elemental families and cancel on reconnect; Bench KO does not remove Active',async()=>{
 const {IllustratedStadium,effectPlan}=await import('../tv/illustrated.mjs'),root=sceneRoot(),stage=new IllustratedStadium(root),g=game();
 for(const [name,family] of [['Ember','fire'],['Water Gun','water'],['Rock Throw','earth'],['Thunderbolt','lightning'],['Razor Leaf','grass'],['Psychic','psychic']]){
  const cue={kind:'attack',player:1,target:2,profile:attackProfile(name),before:g,after:g,duration:750};assert.equal(effectPlan(cue).family,family);stage.start(cue);assert.equal(stage.animations.length,3);assert.equal(stage.effects.children.length,1);assert.equal(stage.effects.children[0].dataset.family,family);assert.equal(stage.scenery.impacts.length,3);
  const old=[...stage.animations,...stage.scenery.impacts];stage.finish();assert.ok(old.every(a=>a.cancelled));assert.equal(stage.effects.children.length,0);assert.equal(stage.scenery.impacts.length,0);
 }
 stage.start({kind:'knockout',player:1,slot:2,before:g,after:g,duration:450});assert.equal(stage.animations.length,0);
 stage.start({kind:'knockout',player:1,slot:0,before:g,after:g,duration:450});assert.equal(stage.animations.length,1);
 stage.finish();assert.equal(stage.animations.length,0);
 stage.start({kind:'intro',before:g,after:g,duration:1100});assert.equal(stage.scenery.loading.length,1);const zoom=stage.scenery.loading[0];stage.sync(g);stage.sync(g);assert.equal(stage.scenery.loading[0],zoom);stage.finish();assert.ok(zoom.cancelled);
});
test('reduced motion has no animated sprite/effect work and empty Active slots stay empty',async()=>{
 const {IllustratedStadium}=await import('../tv/illustrated.mjs'),stage=new IllustratedStadium(sceneRoot(),{reduced:true}),g=game();
 for(const kind of ['intro','attack','entrance','evolve','knockout','result']){stage.start({kind,player:1,target:2,before:g,after:g,duration:450});assert.equal(stage.animations.length,0);assert.equal(stage.effects.children.length,0);assert.equal(stage.scenery.ambient.length+stage.scenery.loading.length+stage.scenery.impacts.length,0);}
 g.players[0].active.card=null;stage.sync(g);assert.equal(stage.fighters[0].holder.hidden,true);assert.equal(stage.fighters[1].holder.hidden,false);
});
