import * as FileSystem from 'expo-file-system/legacy';
import * as Crypto from 'expo-crypto';
import {createJournal,type Journal} from './offlineJournal';

const journals=new Map<string,unknown>();
export function offlineStorage<T>(scope:string,accept:(value:unknown)=>value is T):Promise<Journal<T>>{
 const existing=journals.get(scope) as Promise<Journal<T>>|undefined;if(existing)return existing;
 const result=openStorage(scope,accept).catch(error=>{journals.delete(scope);throw error;});journals.set(scope,result);return result;
}
async function openStorage<T>(scope:string,accept:(value:unknown)=>value is T){
 const root=`${FileSystem.documentDirectory}arena-offline-v1/`;
 const key=await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,scope);
 return createJournal<T>({
  read:async path=>{const info=await FileSystem.getInfoAsync(path);return info.exists?FileSystem.readAsStringAsync(path):null;},
  write:(path,text)=>FileSystem.writeAsStringAsync(path,text),
  replace:(from,to)=>FileSystem.moveAsync({from,to}),
  prepare:()=>FileSystem.makeDirectoryAsync(root,{intermediates:true}),
 },root+key,accept);
}
