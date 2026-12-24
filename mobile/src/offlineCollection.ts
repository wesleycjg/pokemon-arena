import type {Collection} from './collectionModel';
import type {SavedDeck} from './deckStorage';
import type {Journal} from './offlineJournal';

export type PendingDeck={changeId:string;deck:SavedDeck;expected:SavedDeck|null;error?:string};
export type PendingWish={changeId:string;key:string;wanted:boolean;error?:string};
export type OfflineState={profile:Collection|null;pending:PendingDeck[];pendingWishes?:PendingWish[];lastSynced:string;notice:string};
type Transport={profile:()=>Promise<Collection>;save:(deck:SavedDeck,expected:SavedDeck|null)=>Promise<Collection>;wish?:(key:string,wanted:boolean,requestId:string)=>Promise<Collection>};
type Options={storage:Journal<OfflineState>;transport:Transport;uuid:()=>string;now?:()=>string};
export type SyncFailure=Error&{status?:number;code?:string;currentDeck?:SavedDeck|null};
const copyDeck=(deck:SavedDeck):SavedDeck=>({...deck,cards:[...deck.cards]});
const validDeck=(v:any):v is SavedDeck=>!!v&&typeof v.id==='string'&&typeof v.name==='string'&&Array.isArray(v.cards)&&v.cards.every((c:unknown)=>typeof c==='string');
export const isCollection=(v:any):v is Collection=>!!v&&typeof v.id==='string'&&typeof v.name==='string'&&v.inventory&&typeof v.inventory==='object'&&Array.isArray(v.decks)&&v.decks.every(validDeck)&&Array.isArray(v.packs)&&Array.isArray(v.tiers)&&Array.isArray(v.history);
export const isOfflineState=(v:any):v is OfflineState=>!!v&&(v.profile===null||isCollection(v.profile))&&Array.isArray(v.pending)&&v.pending.every((p:any)=>typeof p.changeId==='string'&&validDeck(p.deck)&&(p.expected===null||validDeck(p.expected)))&&(v.pendingWishes===undefined||Array.isArray(v.pendingWishes)&&v.pendingWishes.every((p:any)=>typeof p.changeId==='string'&&typeof p.key==='string'&&typeof p.wanted==='boolean'))&&typeof v.lastSynced==='string'&&typeof v.notice==='string';

export class OfflineCollection{
 private state:OfflineState={profile:null,pending:[],lastSynced:'',notice:''};
 private listeners=new Set<()=>void>();
 private writing=Promise.resolve();
 private networking=Promise.resolve();
 private syncing:Promise<void>|undefined;
 private options:Options;
 constructor(options:Options){this.options=options;}
 async restore(){this.state=await this.options.storage.load()||this.state;return this;}
 subscribe(listener:()=>void){this.listeners.add(listener);return()=>{this.listeners.delete(listener);};}
 async copyState(){await this.writing;return JSON.parse(JSON.stringify(this.state)) as OfflineState;}
 view(){const s=this.state,profile=s.profile?{...s.profile,decks:[...s.profile.decks.filter(d=>!s.pending.some(p=>p.deck.id===d.id)),...s.pending.map(p=>copyDeck(p.deck))]}:null;
  const wishes=s.pendingWishes||[],keys=new Set(profile?.wishlist?.keys||[]);
  for(const wish of wishes)if(wish.wanted)keys.add(wish.key);else keys.delete(wish.key);
  if(profile?.wishlist)profile.wishlist={version:1,keys:[...keys].sort()};
  return {profile,pendingCount:s.pending.length,pendingWishCount:wishes.length,blockedWishes:wishes.filter(p=>p.error),blocked:s.pending.filter(p=>p.error).map(p=>({id:p.deck.id,name:p.deck.name,error:p.error!})),lastSynced:s.lastSynced,notice:s.notice};}
 private change(fn:(state:OfflineState)=>OfflineState){
  const next=this.writing.then(async()=>{const value=fn(this.state);await this.options.storage.save(value);this.state=value;for(const listener of this.listeners)listener();});
  this.writing=next.catch(()=>{});return next;
 }
 private network<T>(fn:()=>Promise<T>):Promise<T>{const next=this.networking.then(fn);this.networking=next.then(()=>{},()=>{});return next;}
 private accept(profile:Collection,ack?:PendingDeck,wishAck?:PendingWish){
  if(!isCollection(profile)||this.state.profile&&this.state.profile.id!==profile.id)throw Error('The server returned a different trainer profile.');
  return this.change(s=>({...s,profile,pendingWishes:(s.pendingWishes||[]).filter(p=>p.changeId!==wishAck?.changeId),lastSynced:(this.options.now||(()=>new Date().toISOString()))(),pending:s.pending.flatMap(p=>{
   if(p.changeId===ack?.changeId)return [];
   if(ack&&p.deck.id===ack.deck.id)return [{...p,expected:copyDeck(profile.decks.find(d=>d.id===p.deck.id)||ack.deck)}];
   return [p];
  })}));
 }
 async save(deck:SavedDeck,baseline?:SavedDeck|null){
  if(!validDeck(deck)||!deck.id||deck.id.length>100||!deck.name.trim()||deck.name.trim().length>32||deck.cards.length>60)throw Error('Choose a deck name and up to 60 cards.');
  const desired={...copyDeck(deck),name:deck.name.trim()};
  await this.change(s=>{
   if(!s.profile)throw Error('Connect once to save your trainer collection on this phone.');
   const counts:Record<string,number>={};for(const card of desired.cards){counts[card]=(counts[card]||0)+1;if(counts[card]>(s.profile.inventory[card]||0))throw Error(`You only own ${s.profile.inventory[card]||0} copies of ${card}.`);}
   const prior=s.pending.find(p=>p.deck.id===desired.id),base=prior?prior.expected:baseline===undefined?s.profile.decks.find(d=>d.id===desired.id)||null:baseline;
   return {...s,pending:[...s.pending.filter(p=>p.deck.id!==desired.id),{changeId:this.options.uuid(),deck:desired,expected:base?copyDeck(base):null}]};
  });
 }
 async setWish(key:string,wanted:boolean){
  if(typeof key!=='string'||key.length>240||!(/^(species:\d{1,3}|print:.+)$/.test(key))||typeof wanted!=='boolean')throw Error('Choose a Pokémon or card for your wishlist.');
  await this.change(s=>{if(!s.profile?.wishlist)throw Error('Connect to the updated collection server once to enable wishlists.');
   return {...s,pendingWishes:[...(s.pendingWishes||[]).filter(p=>p.key!==key),{changeId:this.options.uuid(),key,wanted}]};});
 }
 cancelWish(changeId:string){return this.change(s=>({...s,pendingWishes:(s.pendingWishes||[]).filter(p=>p.changeId!==changeId)}));}
 sync(){if(this.syncing)return this.syncing;
  this.syncing=this.network(async()=>{
   await this.accept(await this.options.transport.profile());
   for(let n=0;n<100;n++){
    await this.writing;const op=this.state.pending.find(p=>!p.error);if(!op)break;
    try{await this.accept(await this.options.transport.save(op.deck,op.expected),op);}
    catch(error){const e=error as SyncFailure;
     if(e.status===409&&e.code==='DECK_CONFLICT'){
      await this.change(s=>{const latest=s.pending.find(p=>p.deck.id===op.deck.id);if(!latest)return s;
       const suffix=' (offline copy)',copy={...copyDeck(latest.deck),id:this.options.uuid(),name:latest.deck.name.slice(0,32-suffix.length)+suffix};
       const current=e.currentDeck||null;
       return {...s,profile:s.profile?{...s.profile,decks:[...s.profile.decks.filter(d=>d.id!==op.deck.id),...(current?[copyDeck(current)]:[])]}:null,
        pending:s.pending.map(p=>p===latest?{changeId:this.options.uuid(),deck:copy,expected:null}:p),notice:`Another device changed ${op.deck.name}. Both versions were kept; yours is ${copy.name}.`};
      });
     }else if(e.status===400&&e.code!=='AUTH_REQUIRED'){
      await this.change(s=>({...s,pending:s.pending.map(p=>p.changeId===op.changeId?{...p,error:e.message}:p)}));
     }else throw error;
    }
   }
   for(let n=0;n<100;n++){
    await this.writing;const op=this.state.pendingWishes?.find(p=>!p.error);if(!op||!this.options.transport.wish)break;
    try{await this.accept(await this.options.transport.wish(op.key,op.wanted,op.changeId),undefined,op);}
    catch(error){const e=error as SyncFailure;
     if(e.status===400&&e.code!=='AUTH_REQUIRED')await this.change(s=>({...s,pendingWishes:(s.pendingWishes||[]).map(p=>p.changeId===op.changeId?{...p,error:e.message}:p)}));
     else throw error;
    }
   }
  }).finally(()=>{this.syncing=undefined;});return this.syncing;
 }
 remote<T>(task:()=>Promise<{profile:Collection;value:T}>){return this.network(async()=>{const result=await task();await this.accept(result.profile);return result.value;});}
 dismissNotice(){return this.change(s=>({...s,notice:''}));}
}
