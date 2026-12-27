import {gymArtwork,gymArt,galleryStep} from './gym-art.mjs';
import {SceneryMotion} from './scenery-motion.mjs';

// An artwork viewer, never a room controller. No network API, Socket.IO,
// profile storage or prefetching of the other seven scenes belongs here.
export function mountGymGallery(root,{onClose=()=>{},reduced=false}={}){
 const doc=root.ownerDocument;
 const make=(tag,cls,text)=>{const el=doc.createElement(tag);el.className=cls;if(text)el.textContent=text;return el;};
 root.className='gym-gallery';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Kanto gym artwork gallery');
 const background=make('img','gym-gallery-background'),shade=make('div','gym-gallery-shade'),portrait=make('img','gym-gallery-portrait');
 const scenery=new SceneryMotion(root,background,{reduced,paused:true});
 background.alt='';background.decoding='async';portrait.decoding='async';
 const text=make('section','gym-gallery-copy'),eyebrow=make('span','gym-gallery-kicker','KANTO GYM COLLECTION'),type=make('p','gym-gallery-type'),name=make('h1','gym-gallery-name'),city=make('h2','gym-gallery-city'),description=make('p','gym-gallery-description'),status=make('p','gym-gallery-status');
 status.textContent='Artwork preview · the later gym challenges are still in development.';
 const badgeHeading=make('div','gym-gallery-badge-heading'),badge=make('img','gym-gallery-badge');badge.decoding='async';badgeHeading.append(badge,type);
 text.append(eyebrow,badgeHeading,name,city,description,status);
 const nav=make('nav','gym-gallery-controls'),previous=make('button','','← Previous'),picker=make('select',''),next=make('button','','Next →'),close=make('button','gym-gallery-close','Back to arena'),impact=make('button','','Preview impact');
 impact.disabled=reduced;impact.title=reduced?'Motion is off in Express / Reduced Motion.':'Preview how this scenery reacts to a hit.';
 picker.setAttribute('aria-label','Choose a gym leader');nav.setAttribute('aria-label','Gym gallery controls');
 for(const g of gymArtwork){const option=make('option','',`${g.name} · ${g.city}`);option.value=g.id;picker.append(option);}
 const loading=make('p','gym-gallery-loading','Loading artwork…');loading.setAttribute('role','status');loading.setAttribute('aria-live','polite');
 nav.append(previous,picker,next,impact,close);root.append(shade,portrait,text,loading,nav);
 let selected='boulder',returnFocus=null,version=0;
 function show(id){
  const g=gymArt(id),current=++version;selected=g.id;picker.value=g.id;type.textContent=`${g.type.toUpperCase()} · ${g.badge.toUpperCase()} BADGE`;name.textContent=g.name;city.textContent=`${g.city} Gym`;description.textContent=g.description;
  badge.src=g.badgeImage;badge.alt=`${g.badge} Badge · ${g.type}`;
  scenery.setScene(g.id);scenery.setPaused(false);
  status.textContent=g.id==='boulder'?'Boulder Challenge is available in the app. This gallery is a preview.':g.id==='cascade'?'Misty’s challenge opens after your Cerulean expedition. Check your private journey in the app.':'Artwork preview · this gym challenge is still in development.';
  loading.hidden=false;loading.textContent='Loading artwork…';let pending=2,failed=false;
  function finished(ok){if(current!==version)return;failed||=!ok;if(--pending>0)return;loading.hidden=!failed;if(failed)loading.textContent='Some artwork could not load. Try this gym again when connected.';else scenery.setup();}
  for(const [image,src] of [[background,g.background],[portrait,g.portrait]]){image.hidden=false;image.onload=()=>finished(true);image.onerror=()=>{if(current!==version)return;image.hidden=true;finished(false);};image.src=src;}
  portrait.alt=`${g.name}, ${g.city} Gym Leader`;
 }
 function step(direction){show(galleryStep(selected,direction));}
 function dismiss(){root.hidden=true;version++;scenery.setPaused(true);background.removeAttribute('src');portrait.removeAttribute('src');badge.removeAttribute('src');onClose();returnFocus?.focus?.();}
 previous.onclick=()=>step(-1);next.onclick=()=>step(1);picker.onchange=()=>show(picker.value);close.onclick=dismiss;
 impact.onclick=()=>scenery.impact(['boulder','earth'].includes(selected)?'earth':'impact',1,900);
 root.addEventListener('keydown',event=>{
  if(root.hidden)return;
  if(['Escape','BrowserBack','GoBack'].includes(event.key)||event.keyCode===10009){event.preventDefault();event.stopPropagation();dismiss();return;}
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Tab'].includes(event.key)){
   event.preventDefault();event.stopPropagation();
   if(['ArrowLeft','ArrowRight'].includes(event.key)){step(event.key==='ArrowLeft'?-1:1);return;}
   const controls=[previous,picker,next,impact,close].filter(x=>!x.disabled),at=controls.indexOf(doc.activeElement),delta=event.key==='ArrowUp'||event.key==='Tab'&&event.shiftKey?-1:1;controls[(at+delta+controls.length)%controls.length].focus();
  }
 });
 return {open(id='boulder'){returnFocus=doc.activeElement;root.hidden=false;show(id);picker.focus();},close:dismiss,get selected(){return selected;}};
}
