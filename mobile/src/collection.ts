import {useCallback,useEffect,useRef,useState} from 'react';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import {normaliseServer} from './useArena';
import type {SavedDeck} from './deckStorage';
export type Tier={id:string;name:string;cost:number;odds:{rare:number;art:number;shiny:number}};
export type Collection={id:string;name:string;starterDeck:string;points:number;inventory:Record<string,number>;totalCards:number;uniqueCards:number;packs:{id:string;tier:string}[];decks:SavedDeck[];tiers:Tier[];rewardPerTask:number;history:{delta:number;reason:string;createdAt:string}[];rewardsSince:string};
export type Receipt={id:string;tier:string;cards:string[];openedAt:string};
export function useCollection(address:string){
 let base='';try{if(address)base=normaliseServer(address);}catch{}
 const [stored,setStored]=useState<{base:string;profile:Collection|null}>({base:'',profile:null}),[auth,setAuth]=useState({base:'',token:''}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false),profile=stored.base===base?stored.profile:null,token=auth.base===base?auth.token:'';
 const setProfile=(profile:Collection)=>setStored({base,profile});
 const key=base?`arena.profile.${Array.from(base).map(c=>c.charCodeAt(0).toString(16)).join('')}`:'';
 const request=useCallback(async(path:string,body?:object,auth=token)=>{
  const response=await fetch(`${base}/api/${path}`,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(auth?{Authorization:`Bearer ${auth}`}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const data=await response.json();if(!response.ok)throw Error(data.error||'The collection could not be loaded.');return data;
 },[base,token]);
 useEffect(()=>{let live=true;if(!key)return;SecureStore.getItemAsync(key).then(v=>{if(live){setAuth({base,token:v||''});setError('');}}).catch(()=>live&&setError('Could not restore your trainer profile.'));return()=>{live=false;};},[key,base]);
 const refresh=useCallback(async()=>{if(!base||!token)return;const data=await request('collection');setStored({base,profile:data});},[base,token,request,setStored]);
 useEffect(()=>{if(!token)return;let live=true;const poll=()=>refresh().catch(e=>live&&setError(e.message));void poll();const timer=setInterval(poll,15000);return()=>{live=false;clearInterval(timer);};},[refresh,token]);
 async function perform<T,>(fn:()=>Promise<T>):Promise<T|undefined>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{return await fn();}catch(e){setError((e as Error).message);}finally{lock.current=false;setBusy(false);}}
 const pair=(id:string,code:string)=>perform(async()=>{const data=await request('profiles/pair',{profileId:id,code});await SecureStore.setItemAsync(key,data.token);setAuth({base,token:data.token});setProfile(data.profile);return data.profile as Collection;});
 const buy=(tier:string,requestId:string)=>perform(async()=>{const data=await request('collection/buy',{tier,requestId});await refresh();return data.pack as {id:string;tier:string};});
 const open=(packId:string)=>perform(async()=>{const data=await request('collection/open',{packId});await refresh();return data.receipt as Receipt;});
 const save=async(deck:SavedDeck)=>{const data=await request('collection/decks',{deck});setProfile(data);};
 return {base,profile,token,busy,error,setError,pair,buy,open,save,refresh,newRequest:()=>Crypto.randomUUID()};
}
export type CollectionController=ReturnType<typeof useCollection>;
