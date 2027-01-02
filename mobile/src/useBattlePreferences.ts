import {useEffect,useRef,useState} from 'react';
import * as SecureStore from 'expo-secure-store';
import {readBattlePreferences,type BattlePreferences} from './battlePreferences';
const KEY='arena.battle.preferences.v1';
export function useBattlePreferences(){
 const [preferences,setPreferences]=useState(()=>readBattlePreferences(null)),[error,setError]=useState('');const current=useRef(preferences),edited=useRef(false),writes=useRef(Promise.resolve());
 useEffect(()=>{let mounted=true;void SecureStore.getItemAsync(KEY).then(raw=>{if(mounted&&!edited.current&&raw){current.current=readBattlePreferences(JSON.parse(raw));setPreferences(current.current);}}).catch(()=>{});return()=>{mounted=false;};},[]);
 function change(patch:Partial<BattlePreferences>){edited.current=true;const next=readBattlePreferences({...current.current,...patch});current.current=next;setPreferences(next);writes.current=writes.current.catch(()=>{}).then(()=>SecureStore.setItemAsync(KEY,JSON.stringify(next))).then(()=>setError('')).catch(()=>setError('This preference works now, but could not be saved on this iPhone.'));}
 return {preferences,change,error};
}
