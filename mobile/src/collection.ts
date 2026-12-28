import {useCallback,useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import {normaliseServer} from './useArena';
import type {SavedDeck} from './deckStorage';
import {LAST_COLLECTION_SERVER,collectionOrigin,profileStorageKey} from './collectionConnection';
import type {Collection,Receipt,Pack} from './collectionModel';
import type {ExpeditionReceipt} from './expedition';
import type {BreedingEgg,HatchReceipt} from './breeding';
import {OfflineCollection,isOfflineState,isCollection,type SyncFailure} from './offlineCollection';
import {offlineStorage} from './offlineStorage';
import {useCardCatalog} from './cardCatalog';
export type {Collection,Receipt,Tier,Pack} from './collectionModel';
const emptyView={profile:null,pendingCount:0,pendingWishCount:0,pendingDefaultCount:0,defaultDeckError:'',blockedWishes:[],blocked:[],lastSynced:'',notice:''};
export function useCollection(){
 const base=normaliseServer(collectionOrigin('')),key=profileStorageKey(base),catalog=useCardCatalog(base);
 const [auth,setAuth]=useState({base:'',token:''}),[restoring,setRestoring]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [connection,setConnection]=useState<'checking'|'online'|'offline'|'pairing'>('checking'),[syncing,setSyncing]=useState(false);
 const token=auth.base===base?auth.token:'',scope=`${base}|${token}`;
 const [snapshot,setSnapshot]=useState<{scope:string;view:ReturnType<OfflineCollection['view']>}>({scope:'',view:emptyView});
 const bound=useRef<{scope:string;store:OfflineCollection}|null>(null),lock=useRef(false),authRevision=useRef(0);
 const view=snapshot.scope===scope?snapshot.view:emptyView;
 const request=useCallback(async(path:string,body?:object,credential=token)=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetch(`${base}/api/${path}`,{signal:controller.signal,cache:'no-store',method:body?'POST':'GET',headers:{'Content-Type':'application/json','Cache-Control':'no-cache',...(credential?{Authorization:`Bearer ${credential}`}:{})},...(body?{body:JSON.stringify(body)}:{})});
   const data=await response.json();if(!response.ok)throw Object.assign(Error(data.error||'The collection could not be loaded.'),{status:response.status,code:data.error==='Pair your trainer profile first.'?'AUTH_REQUIRED':data.code,currentDeck:data.currentDeck,currentDefaultDeckId:data.currentDefaultDeckId});return data;
  }catch(e){if(controller.signal.aborted)throw Error('The server is unavailable. Your saved decks stay on this iPhone.');throw e;}
  finally{clearTimeout(timer);}
 },[base,token]);
 useEffect(()=>{
  let live=true;const revision=++authRevision.current;
  void SecureStore.getItemAsync(key).then(value=>{if(live&&revision===authRevision.current){setRestoring(!!value);setConnection('checking');setAuth({base,token:value||''});}})
   .catch(()=>{if(live){setError('Could not restore your trainer pairing on this phone.');setRestoring(false);}});
  return()=>{live=false;};
 },[base,key]);
 const refresh=useCallback(async()=>{
  const current=bound.current;if(!current||current.scope!==scope)return;
  setSyncing(true);
  try{await current.store.sync();if(bound.current===current){setConnection('online');setError('');}}
  catch(e){if(bound.current===current){const failure=e as SyncFailure;setConnection(failure.code==='AUTH_REQUIRED'?'pairing':'offline');if(failure.code==='AUTH_REQUIRED')setError('Reconnect your trainer profile. Your offline decks have been kept.');}}
  finally{if(bound.current===current)setSyncing(false);}
 },[scope]);
 useEffect(()=>{
  let live=true,unsubscribe:(()=>void)|undefined;bound.current=null;
  if(!token)return;
  void (async()=>{
   const storage=await offlineStorage(`collection:${scope}`,isOfflineState);
   const store=await new OfflineCollection({storage,transport:{profile:()=>request('collection'),defaultDeck:(deckId,expected,requestId)=>request('collection/default-deck',{deckId,expected,requestId}),save:(deck,expected)=>request('collection/decks',{deck,expected}),wish:(key,wanted,requestId)=>request('collection/wishlist',{key,wanted,requestId})},uuid:()=>Crypto.randomUUID()}).restore();
   if(!live)return;bound.current={scope,store};
   const update=()=>{if(live)setSnapshot({scope,view:store.view()});};unsubscribe=store.subscribe(update);update();setRestoring(false);void refresh();
  })().catch(e=>{if(live){setError((e as Error).message);setRestoring(false);}});
  return()=>{live=false;unsubscribe?.();bound.current=null;};
 },[scope,token,request,refresh]);
 useEffect(()=>{
  if(!token)return;
  const timer=setInterval(()=>void refresh(),15000),listener=AppState.addEventListener('change',state=>{if(state==='active')void refresh();});
  return()=>{clearInterval(timer);listener.remove();};
 },[token,refresh]);
 const currentStore=()=>{if(!bound.current||bound.current.scope!==scope)throw Error('Connect once to save your trainer collection on this phone.');return bound.current.store;};
 async function perform<T,>(fn:()=>Promise<T>):Promise<T|undefined>{
  if(lock.current)return;lock.current=true;setBusy(true);setError('');
  try{return await fn();}catch(e){setError((e as Error).message);}finally{lock.current=false;setBusy(false);}
 }
 const pair=(id:string,code:string)=>perform(async()=>{
  const data=await request('profiles/pair',{profileId:id,code},'');if(!isCollection(data.profile))throw Error('The trainer profile could not be loaded.');
  authRevision.current++;await SecureStore.setItemAsync(key,data.token);
  try{
   const prior=await bound.current?.store.copyState(),storage=await offlineStorage(`collection:${base}|${data.token}`,isOfflineState);
   await storage.save({profile:data.profile,pending:prior&&prior.profile?.id===data.profile.id?prior.pending:[],pendingWishes:prior&&prior.profile?.id===data.profile.id?prior.pendingWishes:[],pendingDefaultDeck:prior&&prior.profile?.id===data.profile.id?prior.pendingDefaultDeck:undefined,lastSynced:new Date().toISOString(),notice:prior&&prior.profile?.id===data.profile.id?prior.notice:''});
  }finally{setRestoring(true);setConnection('checking');setAuth({base,token:data.token});}
  void SecureStore.setItemAsync(LAST_COLLECTION_SERVER,base).catch(()=>{});return data.profile as Collection;
 });
 const online=connection==='online';
 const requireOnline=()=>{if(!online)throw Error('Reconnect to open packs, spend points or change your trainer name. Deck edits can be saved offline.');};
 const buy=(tier:string,requestId:string)=>perform(async()=>{
  requireOnline();return currentStore().remote(async()=>{const data=await request('collection/buy',{tier,requestId});return {profile:data.profile,value:data.pack as Pack};});
 });
 const open=(packId:string)=>perform(async()=>{
  requireOnline();return currentStore().remote(async()=>{const data=await request('collection/open',{packId});if(!data.receipt?.cards?.length)throw Error('The server did not return the pack contents. Reconnect and try again to recover your saved pack.');return {profile:data.profile,value:data.receipt as Receipt};});
 });
 const save=async(deck:SavedDeck,baseline?:SavedDeck|null)=>{await currentStore().save(deck,baseline);void refresh();};
 const setDefaultDeck=async(deckId:string|null)=>{await currentStore().setDefaultDeck(deckId);void refresh();};
 const setWish=async(key:string,wanted:boolean)=>{try{await currentStore().setWish(key,wanted);void refresh();}catch(e){setError((e as Error).message);}};
 const cancelWish=(changeId:string)=>{void currentStore().cancelWish(changeId).catch(e=>setError(e.message));};
 const saveProfile=(name:string)=>perform(async()=>{requireOnline();return currentStore().remote(async()=>{const profile=await request('collection/profile',{name});return {profile,value:profile as Collection};});});
 const expeditionConsent=(routeId:string,mode:'steps'|'manual',optedIn:boolean,expectedVersion:number,requestId:string)=>perform(async()=>{
  if(!online)throw Error('Reconnect to change your expedition preference. Your saved progress is safe.');
  return currentStore().remote(async()=>{const data=await request('expedition/consent',{routeId,mode,optedIn,expectedVersion,requestId});return {profile:data.profile,value:data.receipt};});
 });
 const claimExpedition=(routeId:string,milestoneId:string,requestId:string)=>perform(async()=>{
  if(!online)throw Error('Reconnect to claim this checkpoint. Your discovery will wait for you.');
  return currentStore().remote(async()=>{const data=await request('expedition/claim',{routeId,milestoneId,requestId});return {profile:data.profile,value:data.receipt as ExpeditionReceipt};});
 });
 const dismissSyncNotice=()=>{void currentStore().dismissNotice().catch(e=>setError(e.message));};
 const nursery=<T,>(action:string,body:object)=>perform(async()=>{
  if(!online)throw Error('Reconnect to change your Nursery. Your egg and saved progress are safe.');
  return currentStore().remote(async()=>{const data=await request(`breeding/${action}`,body);return {profile:data.profile,value:data.receipt as T};});
 });
 const createEgg=(femaleId:string,maleId:string,requestId:string)=>nursery<BreedingEgg>('create',{femaleId,maleId,optedIn:true,requestId});
 const eggConsent=(eggId:string,optedIn:boolean,expectedVersion:number,requestId:string)=>nursery<BreedingEgg>('consent',{eggId,optedIn,expectedVersion,requestId});
 const hatchEgg=(eggId:string,requestId:string)=>nursery<HatchReceipt>('hatch',{eggId,requestId});
 return {base,...view,...catalog,token,busy:busy||restoring,error,setError,online,syncing,needsPairing:connection==='pairing',pair,buy,open,save,setDefaultDeck,setWish,cancelWish,saveProfile,expeditionConsent,claimExpedition,createEgg,eggConsent,hatchEgg,refresh,dismissSyncNotice,newRequest:()=>Crypto.randomUUID()};
}
export type CollectionController=ReturnType<typeof useCollection>;
