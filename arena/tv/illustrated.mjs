import {species} from './presentation.mjs';
import {SceneryMotion} from './scenery-motion.mjs';

// This path must stay free of Three/WebGL/model imports. Older TVs download only
// the small public-view client and the still artwork that is actually visible.
export function displayMode(quality='auto',agent=''){
 if(quality==='illustrated'||quality==='auto'&&/Silk|AFT|Fire TV/i.test(agent))return 'illustrated';
 return quality==='flat'?'flat':'3d';
}
export function illustratedScene(challenge){
 return challenge?.id==='boulder'
  ?{id:'pewter',name:'Pewter Gym',subtitle:'Brock’s domain · Rock & resolve',src:'/dist/scenes/pewter-gym-v1.jpg'}
  :{id:'kanto',name:'Kanto Field',subtitle:'An open-air arena beneath the Kanto sky',src:'/dist/scenes/kanto-field-v1.jpg'};
}
export function fighterVisual(card){
 if(!card)return null;
 const name=card.species||card.name;
 return {name,src:species[name]?`/art/${encodeURIComponent(name)}.png`:`/art/${encodeURIComponent(card.fullName)}.${card.artworkFormat||'jpg'}`,
  fallback:card.fullName?`/art/${encodeURIComponent(card.fullName)}.${card.artworkFormat||'jpg'}`:null,
  height:Math.min(35,Math.max(15,12+(species[name]||1)*10))};
}
export function effectPlan(cue){
 const players=cue.before?.players||[],actor=players.findIndex(p=>p.id===cue.player),target=players.findIndex(p=>p.id===cue.target);
 // A Bench evolution/KO must never make the Active Pokémon disappear.
 const family=cue.profile?.family||cue.style||'impact';
 const element=/^fire/.test(family)?'fire':/water|bubble|wave/.test(family)?'water':/rock|quake|explosion/.test(family)?'earth':/leaf|leaves|vine/.test(family)?'grass':/psy|beam|drain/.test(family)?'psychic':family;
 return {actor:cue.slot>0?-1:actor,target,family:element,kind:cue.kind,duration:Math.max(1,cue.duration||450)};
}
export class IllustratedStadium{
 constructor(root,{reduced=false}={}){
  this.kind='illustrated';this.root=root;this.reduced=reduced;this.animations=[];this.fighters=[];
  const doc=root.ownerDocument;this.document=doc;
  this.background=doc.createElement('img');this.background.className='tv-scene-image';this.background.alt='';this.background.decoding='async';
  this.scenery=new SceneryMotion(root,this.background,{reduced});
  this.background.onerror=()=>{this.background.hidden=true;};
  for(let i=0;i<2;i++){
   const holder=doc.createElement('div');holder.className=`tv-figure tv-figure-${i}`;
   const shadow=doc.createElement('div');shadow.className='tv-figure-shadow';
   const image=doc.createElement('img');image.className='tv-figure-image';image.decoding='async';
   const missing=doc.createElement('span');missing.className='tv-figure-missing';missing.hidden=true;
   holder.append(shadow,image,missing);root.append(holder);this.fighters.push({holder,image,missing,key:null});
  }
  this.effects=doc.createElement('div');this.effects.className='tv-illustrated-effects';root.append(this.effects);
  this.setChallenge(null);
 }
 setLocation(){} // Illustrated scenery is selected by the public challenge.
 setChallenge(challenge){const scene=illustratedScene(challenge);if(this.sceneId===scene.id)return;this.sceneId=scene.id;this.background.hidden=false;this.background.src=scene.src;this.root.dataset.scene=scene.id;this.scenery.setScene(scene.id);}
 setPaused(paused){this.scenery.setPaused(paused);}
 sync(game){
  this.game=game;
  const players=game?.players||[{id:1,active:{card:{name:'Charizard'}}},{id:2,active:{card:{name:'Blastoise'}}}];
  this.fighters.forEach((f,i)=>{
   const player=players[i],visual=fighterVisual(player?.active?.card);f.holder.hidden=!visual;f.holder.dataset.winner=String(!!game&&game.phase==='FINISHED'&&game.winner===player?.id);
   if(!visual)return;f.holder.style.height=`${visual.height}vh`;
   if(f.key===visual.src)return;f.key=visual.src;f.image.hidden=false;f.missing.hidden=true;f.image.alt=visual.name;
   let usedFallback=false;
   f.image.onerror=()=>{if(f.key!==visual.src)return;if(!usedFallback&&visual.fallback&&visual.fallback!==visual.src){usedFallback=true;f.image.src=visual.fallback;}else{f.image.hidden=true;f.missing.textContent=visual.name;f.missing.hidden=false;}};
   f.image.src=visual.src;
  });
 }
 animate(node,frames,options){if(this.reduced||!node?.animate)return;const animation=node.animate(frames,options);this.animations.push(animation);}
 start(cue){
  this.finish();this.sync(['entrance','result'].includes(cue.kind)?cue.after:cue.before);
  const p=effectPlan(cue),actor=this.fighters[p.actor],target=this.fighters[p.target],duration=p.duration;
  this.root.dataset.cue=cue.kind;
  if(this.reduced)return;
  const timing={duration,fill:'forwards',easing:'ease-in-out'};
  if(cue.kind==='attack'){
   this.scenery.impact(p.family,p.target,duration);
   if(actor)this.animate(actor.image,[{transform:'translateX(0)'},{transform:`translateX(${p.actor?'-':''}18px)`,offset:.4},{transform:'translateX(0)'}],timing);
   if(target)this.animate(target.image,[{transform:'translateX(0)',opacity:1},{transform:'translateX(0)',offset:.5},{transform:'translateX(-9px)',opacity:.55,offset:.6},{transform:'translateX(8px)',opacity:1,offset:.7},{transform:'translateX(0)',opacity:1}],timing);
   if(actor&&target){const effect=this.document.createElement('i');effect.className='tv-impact-orb';effect.dataset.family=p.family;effect.style.left=p.actor?'77%':'23%';this.effects.append(effect);
    this.animate(effect,[{transform:'translateX(0) scale(.3)',opacity:0},{transform:'translateX(0) scale(1)',opacity:1,offset:.2},{transform:`translateX(${p.actor?'-':''}54vw) scale(1.3)`,opacity:1,offset:.65},{transform:`translateX(${p.actor?'-':''}54vw) scale(2)`,opacity:0}],timing);}
  }else if(cue.kind==='intro')this.scenery.setup();
  else if(actor&&cue.kind==='knockout')this.animate(actor.image,[{opacity:1,transform:'scale(1)'},{opacity:1,transform:'scale(1)',offset:.35},{opacity:0,transform:'scale(.55) translateY(25px)'}],timing);
  else if(actor&&cue.kind==='entrance'){
   const ball=this.document.createElement('i');ball.className='tv-illustrated-ball';ball.style.left=p.actor?'77%':'23%';this.effects.append(ball);
   this.animate(ball,[{opacity:1,transform:`translate(${p.actor?'':'-'}10vw,12vh) scale(.5)`},{opacity:1,transform:'translate(0,-8vh) scale(1)',offset:.3},{opacity:0,transform:'translate(0,0) scale(.8)',offset:.6},{opacity:0}],timing);
   this.animate(actor.image,[{opacity:0,transform:'scale(.2)'},{opacity:0,transform:'scale(.2)',offset:.35},{opacity:1,transform:'scale(1.08)',offset:.75},{opacity:1,transform:'scale(1)'}],timing);
  }
  else if(actor&&['evolve','energy'].includes(cue.kind))this.animate(actor.image,[{opacity:1},{opacity:.25,offset:.45},{opacity:1}],timing);
 }
 finish(){for(const animation of this.animations)animation.cancel();this.animations=[];this.effects.replaceChildren();delete this.root.dataset.cue;this.scenery.finish();}
 dispose(){this.finish();this.scenery.dispose();this.root.replaceChildren();}
}
