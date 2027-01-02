import {useEffect,useState} from 'react';
import {AppState} from 'react-native';
import type {LibraryCard} from './deckRules';
import {offlineStorage} from './offlineStorage';

export type CardCatalog={cards:LibraryCard[];starters:{id:string;name:string;cards:string[]}[];species:{id:number;name:string}[]};
const valid=(v:any):v is CardCatalog=>!!v&&Array.isArray(v.cards)&&v.cards.length>0&&v.cards.every((c:any)=>typeof c.fullName==='string'&&typeof c.name==='string'&&Array.isArray(c.types))&&Array.isArray(v.starters)&&Array.isArray(v.species);
export function useCardCatalog(server:string){
 const [stored,setStored]=useState<{server:string;data:CardCatalog|null;error:string;loading:boolean}>({server:'',data:null,error:'',loading:true}),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let live=true;const controller=new AbortController();let timeout:ReturnType<typeof setTimeout>|undefined;
  void (async()=>{
   const storage=await offlineStorage(`catalog:${server}`,valid);let cached:CardCatalog|null=null;
   try{cached=await storage.load();if(live&&cached)setStored({server,data:cached,error:'',loading:false});}catch{}
   try{
    timeout=setTimeout(()=>controller.abort(),15000);
    const response=await fetch(`${server}/api/catalog`,{signal:controller.signal,cache:'no-store'});
    if(!response.ok)throw Error();const data=await response.json();if(!valid(data))throw Error();
    if(!live)return;
    setStored({server,data,error:'',loading:false});
    try{await storage.save(data);}catch{if(live)setStored({server,data,error:'The card library loaded, but could not be saved on this phone. Check available storage before going offline.',loading:false});}
   }catch{if(live)setStored(old=>({server,data:old.server===server?old.data:cached,error:cached?'':'Connect once to download the card library for offline use.',loading:false}));}
   finally{clearTimeout(timeout);}
  })().catch(()=>{if(live)setStored({server,data:null,error:'The saved card library could not be loaded.',loading:false});});
  return()=>{live=false;controller.abort();clearTimeout(timeout);};
 },[server,attempt]);
 useEffect(()=>{const listener=AppState.addEventListener('change',state=>{if(state==='active')setAttempt(n=>n+1);});return()=>listener.remove();},[]);
 return {catalog:stored.server===server?stored.data:null,catalogError:stored.server===server?stored.error:'',catalogLoading:stored.server!==server||stored.loading,reloadCatalog:()=>setAttempt(n=>n+1)};
}
