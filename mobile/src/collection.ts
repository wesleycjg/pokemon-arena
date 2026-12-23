import {useCallback,useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import {normaliseServer} from './useArena';
import type {SavedDeck} from './deckStorage';
import {collectionAfterOpening,snapshotGate} from './collectionModel';
import {LAST_COLLECTION_SERVER,collectionOrigin,profileStorageKey} from './collectionConnection';
import type {Collection,Receipt,Pack} from './collectionModel';
export type {Collection,Receipt,Tier,Pack} from './collectionModel';
export function useCollection(){
 const [lastArena,setLastArena]=useState(''),[restored,setRestored]=useState(false),[authAttempt,setAuthAttempt]=useState(0);
 let base='';try{const origin=collectionOrigin(lastArena);if(origin)base=normaliseServer(origin);}catch{}
 const [stored,setStored]=useState<{base:string;profile:Collection|null}>({base:'',profile:null}),[auth,setAuth]=useState({base:'',token:''}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const authRevision=useRef(0),lock=useRef(false),gate=useRef(snapshotGate()),currentBase=useRef(base);
 useEffect(()=>{currentBase.current=base;},[base]);
 const profile=stored.base===base?stored.profile:null,token=auth.base===base?auth.token:'';
 const key=base?profileStorageKey(base):'';
 const remember=useCallback(()=>{setLastArena(base);void SecureStore.setItemAsync(LAST_COLLECTION_SERVER,base).catch(()=>{});},[base]);
 const request=useCallback(async(path:string,body?:object,credential=token)=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetch(`${base}/api/${path}`,{signal:controller.signal,cache:'no-store',method:body?'POST':'GET',headers:{'Content-Type':'application/json','Cache-Control':'no-cache',...(credential?{Authorization:`Bearer ${credential}`}:{})},...(body?{body:JSON.stringify(body)}:{})});
   const data=await response.json();if(!response.ok){const failure=Error(data.error||'The collection could not be loaded.');if(data.error==='Pair your trainer profile first.'&&credential===token&&token){authRevision.current++;setAuth({base,token:''});setStored({base,profile:null});void SecureStore.deleteItemAsync(key);}throw failure;}return data;
  }catch(e){if(controller.signal.aborted)throw Error('The collection server took too long to reply. Check your connection. Your saved packs are safe.');throw e;}
  finally{clearTimeout(timer);}
 },[base,token,key]);
 useEffect(()=>{let live=true;void SecureStore.getItemAsync(LAST_COLLECTION_SERVER).then(v=>{if(live&&v)setLastArena(v);}).catch(()=>{}).finally(()=>{if(live)setRestored(true);});return()=>{live=false;};},[]);
 useEffect(()=>{
  let live=true;const revision=++authRevision.current;gate.current.invalidate();if(!key||!restored)return;
  void SecureStore.getItemAsync(key).then(value=>{if(live&&revision===authRevision.current){setAuth({base,token:value||''});setError('');}}).catch(()=>{if(live)setError('Could not restore your trainer pairing on this phone. Try again.');});
  return()=>{live=false;};
 },[key,base,restored,authAttempt]);
 const refresh=useCallback(async()=>{
  if(!base||lock.current)return;
  if(!token){setAuthAttempt(n=>n+1);return;}
  const ticket=gate.current.begin(),data=await request('collection');
  if(gate.current.accepts(ticket)&&currentBase.current===base){setStored({base,profile:data});setError('');remember();}
 },[base,token,request,remember]);
 useEffect(()=>{
  if(!base||!restored)return;let live=true;
  const poll=()=>refresh().catch(e=>live&&setError(e.message));void poll();
  const timer=setInterval(poll,15000),subscription=AppState.addEventListener('change',state=>{if(state==='active')void poll();});
  return()=>{live=false;clearInterval(timer);subscription.remove();};
 },[refresh,base,restored]);
 async function perform<T,>(fn:()=>Promise<T>):Promise<T|undefined>{
  if(lock.current)return;lock.current=true;gate.current.invalidate();setBusy(true);setError('');
  try{return await fn();}catch(e){setError((e as Error).message);}finally{lock.current=false;setBusy(false);}
 }
 const pair=(id:string,code:string)=>perform(async()=>{const data=await request('profiles/pair',{profileId:id,code});authRevision.current++;await SecureStore.setItemAsync(key,data.token);setAuth({base,token:data.token});setStored({base,profile:data.profile});remember();return data.profile as Collection;});
 const buy=(tier:string,requestId:string)=>perform(async()=>{
  const data=await request('collection/buy',{tier,requestId});
  if(currentBase.current===base)setStored(old=>({base,profile:data.profile||(old.base===base&&old.profile?{...old.profile,packs:[...old.profile.packs.filter(p=>p.id!==data.pack.id),data.pack]}:null)}));
  return data.pack as Pack;
 });
 const open=(packId:string)=>perform(async()=>{
  const data=await request('collection/open',{packId});
  if(!data.receipt?.cards?.length)throw Error('The collection server did not return the pack contents. Tap Open again to recover your saved pack.');
  if(currentBase.current===base)setStored(old=>({base,profile:data.profile||(old.base===base&&old.profile?collectionAfterOpening(old.profile,data.receipt):null)}));
  // Never put a second network request between a saved opening and its reveal.
  return data.receipt as Receipt;
 });
 const save=async(deck:SavedDeck)=>{gate.current.invalidate();const data=await request('collection/decks',{deck});gate.current.invalidate();if(currentBase.current===base)setStored({base,profile:data});};
 const saveProfile=(name:string)=>perform(async()=>{const data=await request('collection/profile',{name});if(currentBase.current===base)setStored({base,profile:data});return data as Collection;});
 return {base,profile,token,busy,error,setError,pair,buy,open,save,saveProfile,refresh,newRequest:()=>Crypto.randomUUID()};
}
export type CollectionController=ReturnType<typeof useCollection>;
