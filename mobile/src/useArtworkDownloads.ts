import {useEffect,useState} from 'react';
import {AppState} from 'react-native';
import {artworkCache} from './artworkCache';
import {cardArtworkUri,pokemonArtworkUri} from './artworkCacheModel';
import type {LibraryCard} from './deckRules';

export function useArtworkDownloads(server:string,cards:LibraryCard[],inventory?:Record<string,number>){
  const [all,setAll]=useState(false),[revision,setRevision]=useState(0);
  const [progress,setProgress]=useState({saved:0,total:0,failed:false});
  const uris=cards.filter(card=>all||(inventory?.[card.fullName]||0)>0).flatMap(card=>[
    cardArtworkUri(server,card),...(card.kind==='POKEMON'?[pokemonArtworkUri(server,card.species||card.name)]:[]),
  ]);
  const key=[...new Set(uris)].sort().join('\n');
  useEffect(()=>{
    const controller=new AbortController();
    if(server&&key)void artworkCache.warm(key.split('\n'),(saved,total)=>{if(!controller.signal.aborted)setProgress({saved,total,failed:false});},controller.signal)
      .catch(()=>{if(!controller.signal.aborted)setProgress(old=>({...old,failed:true}));});
    return()=>controller.abort();
  },[server,key,revision]);
  useEffect(()=>{const listener=AppState.addEventListener('change',state=>{if(state==='active')setRevision(n=>n+1);});return()=>listener.remove();},[]);
  return {...progress,all,saveAll:()=>{setAll(true);setRevision(n=>n+1);}};
}
