const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {GYMS}=require('../gym-progress.cjs');
test('the complete art catalog matches the eight Kanto gyms without opening future challenges',async()=>{
 const {gymArtwork,gymArt,galleryStep}=await import('../tv/gym-art.mjs');
 assert.equal(gymArtwork.length,8);assert.deepEqual(gymArtwork.map(g=>g.id),GYMS.map(g=>g.id));
 for(const g of gymArtwork){assert.equal(g.name,GYMS.find(x=>x.id===g.id).leader);assert.ok(g.portrait.startsWith('/art/'));assert.ok(g.background.startsWith('/dist/scenes/'));assert.ok(fs.existsSync(path.join(__dirname,'../public/scenes',path.basename(g.background))));assert.ok(Object.isFrozen(g));}
 assert.equal(galleryStep('boulder',-1),'earth');assert.equal(galleryStep('earth',1),'boulder');assert.equal(gymArt('unknown').id,'boulder');
 assert.deepEqual(GYMS.filter(g=>g.available).map(g=>g.id),['boulder']);
});
function mockRoot(){
 const doc={activeElement:null,createElement(tag){return new Element(tag);}};
 class Element{
  constructor(tag){this.tag=tag;this.ownerDocument=doc;this.children=[];this.attributes={};this.listeners={};this.dataset={};this.hidden=false;this.writes=0;}
  append(...children){this.children.push(...children);}setAttribute(k,v){this.attributes[k]=v;}removeAttribute(k){delete this[k];}addEventListener(k,v){this.listeners[k]=v;}
  set src(value){this._src=value;this.writes++;}get src(){return this._src;}
  focus(){doc.activeElement=this;}
 }
 const root=new Element('div'),prior=new Element('button');prior.focus();return {root,doc,prior};
}
test('gallery loads only its selected pair, cycles all leaders and restores TV focus without a room command',async()=>{
 const {mountGymGallery}=await import('../tv/gym-gallery.mjs'),{root,doc,prior}=mockRoot();let closed=0;const gallery=mountGymGallery(root,{onClose:()=>closed++});
 const background=root.children[0].children[0],portrait=root.children.find(x=>x.className==='gym-gallery-portrait');
 const controls=root.children.find(x=>x.className==='gym-gallery-controls'),loading=root.children.find(x=>x.className==='gym-gallery-loading');
 assert.ok(root.hidden);assert.equal(background.writes,0);assert.equal(portrait.writes,0);
 gallery.open('cascade');assert.equal(gallery.selected,'cascade');assert.match(background.src,/cerulean/);assert.match(portrait.src,/misty/);assert.equal(doc.activeElement,controls.children[1]);
 const staleLoad=background.onload,staleError=portrait.onerror;controls.children[2].onclick();assert.equal(gallery.selected,'thunder');staleLoad();staleError();assert.equal(portrait.hidden,false);assert.equal(loading.hidden,false);background.onload();portrait.onload();assert.equal(loading.hidden,true);
 for(let n=0;n<8;n++)controls.children[2].onclick();assert.equal(gallery.selected,'thunder');assert.equal(background.writes,10);assert.equal(portrait.writes,10);
 portrait.onerror();background.onload();assert.equal(portrait.hidden,true);assert.match(loading.textContent,/could not load/);
 let prevented=0,stopped=0;root.listeners.keydown({key:'Escape',preventDefault(){prevented++;},stopPropagation(){stopped++;}});assert.equal(closed,1);assert.equal(prevented,1);assert.equal(stopped,1);assert.ok(root.hidden);assert.equal(doc.activeElement,prior);
 gallery.open('volcano');assert.equal(portrait.hidden,false);assert.match(portrait.src,/blaine/);gallery.close();
});
test('remote arrows and Tab stay within gallery controls; an unknown URL cannot select an external asset',async()=>{
 const {mountGymGallery}=await import('../tv/gym-gallery.mjs'),{root,doc}=mockRoot(),gallery=mountGymGallery(root);gallery.open('https://example.org/image');assert.equal(gallery.selected,'boulder');
 const nav=root.children.find(x=>x.className==='gym-gallery-controls');
 const press=(key,shiftKey=false)=>root.listeners.keydown({key,shiftKey,preventDefault(){},stopPropagation(){}});
 press('ArrowLeft');assert.equal(gallery.selected,'earth');press('ArrowRight');assert.equal(gallery.selected,'boulder');press('Tab');assert.equal(doc.activeElement,nav.children[2]);press('Tab',true);assert.equal(doc.activeElement,nav.children[1]);
 nav.children[4].focus();press('ArrowDown');assert.equal(doc.activeElement,nav.children[0]);
});
