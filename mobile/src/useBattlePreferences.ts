import {useEffect,useRef,useState} from 'react';
import * as SecureStore from 'expo-secure-store';
type Preferences={coach:boolean};
const KEY='arena.battle.preferences.v1';
export function useBattlePreferences(){
 const [preferences,setPreferences]=useState<Preferences>({coach:false}),[error,setError]=useState('');const edited=useRef(false),writes=useRef(Promise.resolve());
 useEffect(()=>{let mounted=true;void SecureStore.getItemAsync(KEY).then(raw=>{if(mounted&&!edited.current&&raw){const p=JSON.parse(raw);setPreferences({coach:p.coach===true});}}).catch(()=>{});return()=>{mounted=false;};},[]);
 function change(patch:Partial<Preferences>){edited.current=true;setPreferences(current=>{const next={...current,...patch};writes.current=writes.current.catch(()=>{}).then(()=>SecureStore.setItemAsync(KEY,JSON.stringify(next))).then(()=>setError('')).catch(()=>setError('This preference works now, but could not be saved on this iPhone.'));return next;});}
 return {preferences,change,error};
}
