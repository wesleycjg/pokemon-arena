import {useEffect,useState,type ReactNode} from 'react';
import {ActivityIndicator,Image,type ImageProps} from 'react-native';
import {artworkCache} from './artworkCache';

type Props=Omit<ImageProps,'source'|'onError'> & {uri:string;fallback?:ReactNode};
export function CachedArtwork(props:Props){return <ArtworkImage key={props.uri} {...props}/>;}
function ArtworkImage({uri,fallback,...props}:Props){
  const [source,setSource]=useState(()=>artworkCache.peek(uri)),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let live=true;
    void artworkCache.get(uri).then(path=>{if(live)setSource(path);}).catch(()=>{
      // Storage pressure must not stop an online phone from displaying a card.
      if(live)setSource(attempt?`${uri}?artRetry=${attempt}`:uri);
    });
    return()=>{live=false;};
  },[uri,attempt]);
  useEffect(()=>{
    if(!failed||attempt>=2)return;
    let live=true;
    const timer=setTimeout(()=>{
      void (source?.startsWith('file:')?artworkCache.invalidate(uri):Promise.resolve()).catch(()=>{}).then(()=>{if(live){setSource(undefined);setFailed(false);setAttempt(n=>n+1);}});
    },attempt===0?1000:3000);
    return()=>{live=false;clearTimeout(timer);};
  },[failed,attempt,source,uri]);
  if(failed)return fallback||null;
  if(!source)return <ActivityIndicator color="#9de8d0" accessibilityLabel="Loading card artwork"/>;
  return <Image {...props} source={{uri:source}} onError={()=>setFailed(true)}/>;
}
