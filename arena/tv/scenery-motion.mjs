// Compositor-only scenery. No render loop, pointer tracking, WebGL, canvas,
// animated filters or particle systems on the lightweight TV path.
export function sceneryTheme(id){
 return ({pewter:'stone',boulder:'stone',kanto:'garden',cascade:'water',thunder:'electric',rainbow:'garden',soul:'mist',marsh:'psychic',volcano:'ember',earth:'stone'})[id]||'garden';
}
export function sceneryImpact(theme,family){
 const heavy=['earth','rock','fighting','explosion'].includes(family);
 return {distance:theme==='stone'||theme==='ember'?(heavy?5:3):theme==='garden'?2:1.5,
  rotation:theme==='garden'?.8:theme==='stone'?.28:.15,duration:heavy?560:440};
}

export class SceneryMotion{
 constructor(root,background,{reduced=false,paused=false}={}){
  this.root=root;this.doc=root.ownerDocument;this.background=background;this.reduced=reduced;this.paused=paused;
  this.ambient=[];this.impacts=[];this.loading=[];this.decor=[];this.disposed=false;
  const make=(tag,cls)=>{const n=this.doc.createElement(tag);n.className=cls;return n;};
  this.world=make('div','tv-scenery-world');this.world.append(background);root.append(this.world);
  this.atmosphere=make('div','tv-scenery-atmosphere');this.light=make('i','tv-scenery-light');this.atmosphere.append(this.light);this.world.append(this.atmosphere);
  for(let side=0;side<2;side++){
   const holder=make('div',`tv-scenery-accent tv-scenery-accent-${side}`),image=make('img','tv-scenery-cutout'),effect=make('i','tv-scenery-detail');
   image.alt='';image.decoding='async';image.onerror=()=>{image.hidden=true;};holder.append(image,effect);this.world.append(holder);this.decor.push({holder,image,effect});
  }
  this.media=this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
  this.visibility=()=>this.refresh();this.motionChange=()=>this.refresh();
  this.doc.addEventListener?.('visibilitychange',this.visibility);
  if(this.media?.addEventListener)this.media.addEventListener('change',this.motionChange);else this.media?.addListener?.(this.motionChange);
 }
 get quiet(){return this.disposed||this.reduced||this.paused||this.doc.hidden||this.media?.matches;}
 cancel(list){for(const a of list)a.cancel();list.length=0;}
 animate(list,node,frames,options){
  if(this.quiet||!node?.animate)return;
  const a=node.animate(frames,options);list.push(a);
  // Finished effects release their compositing layer; static CSS is the rest pose.
  if(options.iterations!==Infinity)a.onfinish=()=>{a.cancel();const at=list.indexOf(a);if(at>=0)list.splice(at,1);};
 }
 setScene(id){
  if(this.sceneId===id)return;
  this.sceneId=id;this.theme=sceneryTheme(id);this.world.dataset.theme=this.theme;this.finish();
  const asset=['stone','ember'].includes(this.theme)?'stone':['garden','mist'].includes(this.theme)?'foliage':null;
  for(const {image,effect} of this.decor){
   image.hidden=!asset;effect.hidden=!!asset;
   if(asset){const src=`/dist/scenes/layers/${asset}-v1.png`;if(image.src!==src)image.src=src;}
   else image.removeAttribute?.('src');
  }
  this.refresh();
 }
 refresh(){
  this.cancel(this.ambient);
  if(this.quiet){this.finish();return;}
  if(!this.theme)return;
  this.animate(this.ambient,this.background,[{transform:'translate(-.3%,0) scale(1.018)'},{transform:'translate(.3%,-.15%) scale(1.018)'}],{duration:24000,iterations:Infinity,direction:'alternate',easing:'ease-in-out'});
  this.animate(this.ambient,this.light,[{transform:'translate(-2%,1%)',opacity:.45},{transform:'translate(2%,-1%)',opacity:.75}],{duration:17000,iterations:Infinity,direction:'alternate',easing:'ease-in-out'});
  if(!['stone','ember'].includes(this.theme))for(const [side,{image,effect}] of this.decor.entries()){
   this.animate(this.ambient,image.hidden?effect:image,[{transform:'translateY(0) rotate(-.35deg)'},{transform:'translateY(-3px) rotate(.35deg)'}],{duration:9000+side*2500,iterations:Infinity,direction:'alternate',easing:'ease-in-out'});
  }
 }
 setPaused(paused){if(this.paused===paused)return;this.paused=paused;this.refresh();}
 setup(){
  this.cancel(this.loading);
  this.animate(this.loading,this.world,[{transform:'scale(1)'},{transform:'scale(1.025)'}],{duration:1050,easing:'cubic-bezier(.2,.6,.25,1)'});
 }
 impact(family='impact',target=1,duration=750){
  this.cancel(this.impacts);if(this.quiet)return;
  const plan=sceneryImpact(this.theme,family);
  // Land alongside the existing projectile (~60% through the attack), never
  // after the cue has ended or while a choice is waiting on the phone.
  const delay=Math.max(0,duration*.5),length=Math.max(1,Math.min(plan.duration,duration-delay));
  for(const [side,{holder}] of this.decor.entries()){
   const d=plan.distance*(side===target?1:.5),r=plan.rotation*(side?-1:1);
   this.animate(this.impacts,holder,[{transform:'translate(0,0) rotate(0)'},{transform:`translate(${-d}px,-1px) rotate(${r}deg)`,offset:.18},{transform:`translate(${d}px,0) rotate(${-r}deg)`,offset:.38},{transform:`translate(${-d*.45}px,0) rotate(0)`,offset:.6},{transform:'translate(0,0) rotate(0)'}],{delay,duration:length,easing:'ease-out'});
  }
  this.animate(this.impacts,this.atmosphere,[{opacity:.55},{opacity:1,offset:.25},{opacity:.55}],{delay,duration:length,easing:'ease-out'});
 }
 finish(){this.cancel(this.impacts);this.cancel(this.loading);}
 dispose(){
  this.disposed=true;this.cancel(this.ambient);this.finish();
  this.doc.removeEventListener?.('visibilitychange',this.visibility);
  if(this.media?.removeEventListener)this.media.removeEventListener('change',this.motionChange);else this.media?.removeListener?.(this.motionChange);
  this.world.remove?.();
 }
}
