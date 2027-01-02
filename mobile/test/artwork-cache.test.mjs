import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,stat,mkdir,rm,rename,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createArtworkCache,cardArtworkUri} from '../src/artworkCacheModel.ts';

const png=Buffer.concat([Buffer.from('89504e470d0a1a0a0000000d49484452','hex'),Buffer.alloc(64)]);
async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),'arena-artwork-test-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const requests=[];
 const disk={directory:root+'/',key:async uri=>createHash('sha256').update(uri).digest('hex'),
  info:async path=>{try{const s=await stat(path);return {exists:true,size:s.size,isDirectory:s.isDirectory()};}catch{return {exists:false};}},
  mkdir:async path=>{await mkdir(path,{recursive:true});},remove:path=>rm(path,{force:true}),move:rename,
  header:async path=>(await readFile(path)).subarray(0,12).toString('base64'),
  download:async(uri,path)=>{requests.push(uri);await writeFile(path,png);return {status:200,mimeType:'image/png'};},
 };
 return {root,disk,requests};
}
const url=name=>`https://arena.example/art/${name}.png`;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function until(check){for(let n=0;n<1000;n++){if(check())return;await tick();}throw Error('Download did not reach expected state');}

test('saved artwork survives a new app session and loads with the network unavailable',async t=>{
 const {disk,requests}=await fixture(t),uri=url('Ponyta');
 const first=createArtworkCache(disk),path=await first.get(uri);
 assert.deepEqual(await readFile(path),png);assert.equal(requests.length,1);
 const restarted=createArtworkCache({...disk,download:async()=>{throw Error('Offline');}});
 assert.equal(await restarted.get(uri),path);
 const other=cardArtworkUri('https://other.example',{fullName:'Ponyta',artworkFormat:'png'});
 await assert.rejects(restarted.get(other),/Offline/);
});

test('concurrent card views share a download and requests stay within the connection limit',async t=>{
 const {disk,requests}=await fixture(t);let running=0,peak=0;
 const original=disk.download;
 disk.download=async(...args)=>{running++;peak=Math.max(peak,running);await new Promise(r=>setTimeout(r,5));try{return await original(...args);}finally{running--;}};
 const cache=createArtworkCache(disk,3);
 const same=await Promise.all(Array.from({length:8},()=>cache.get(url('same'))));
 assert.equal(new Set(same).size,1);assert.equal(requests.length,1);
 await Promise.all(Array.from({length:12},(_,i)=>cache.get(url(`card-${i}`))));assert.ok(peak<=3);assert.ok(peak>1);
});

test('HTTP errors and non-image bodies never become saved cards, and retries can recover',async t=>{
 const {disk,root}=await fixture(t),original=disk.download;let status=429,body=Buffer.from('<html>temporarily blocked</html>');
 disk.download=async(_,path)=>{await writeFile(path,body);return {status};};
 const cache=createArtworkCache(disk),uri=url('Magmar');
 await assert.rejects(cache.get(uri),/incomplete/);assert.deepEqual(await readdir(root),[]);
 status=200;await assert.rejects(cache.get(uri),/not an image/);assert.deepEqual(await readdir(root),[]);
 body=png;disk.download=original;await cache.get(uri);assert.equal((await readdir(root)).length,1);
});

test('visible cards take priority over queued background downloads, while offline disk hits never wait',async t=>{
 const {disk}=await fixture(t),original=disk.download;
 const prefilled=createArtworkCache(disk);const offlinePath=await prefilled.get(url('saved'));
 const started=[],releases=[];
 disk.download=async(...args)=>{started.push(args[0]);await new Promise(resolve=>releases.push(resolve));return original(...args);};
 const cache=createArtworkCache(disk,1),first=cache.get(url('first'),false);
 await until(()=>started.length===1);
 const background=cache.get(url('background'),false),visible=cache.get(url('visible'));
 assert.equal(await cache.get(url('saved')),offlinePath);
 await new Promise(resolve=>setTimeout(resolve,10));releases.shift()();await first;
 await until(()=>started.length===2);assert.equal(started[1],url('visible'));
 releases.shift()();await visible;await until(()=>started.length===3);assert.equal(started[2],url('background'));
 releases.shift()();await background;
});

test('damaged local files can be replaced, and interrupted prefetch preserves completed images',async t=>{
 const {disk,requests}=await fixture(t),cache=createArtworkCache(disk),uri=url('Rapidash');
 const path=await cache.get(uri);await cache.invalidate(uri);assert.equal(cache.peek(uri),undefined);assert.equal((await disk.info(path)).exists,false);
 assert.equal(await cache.get(uri),path);assert.equal(requests.length,2);
 const controller=new AbortController();
 await cache.warm([uri,url('next'),url('last')],saved=>{if(saved===1)controller.abort();},controller.signal);
 assert.equal(requests.length,2);assert.equal(await cache.get(uri),path);
});
