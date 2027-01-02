import * as FileSystem from 'expo-file-system/legacy';
import * as Crypto from 'expo-crypto';
import {createArtworkCache} from './artworkCacheModel';

export const artworkCache=createArtworkCache({
  directory:`${FileSystem.documentDirectory}arena-artwork-v1/`,
  key:uri=>Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,uri),
  info:path=>FileSystem.getInfoAsync(path),
  mkdir:path=>FileSystem.makeDirectoryAsync(path,{intermediates:true}),
  remove:path=>FileSystem.deleteAsync(path,{idempotent:true}),
  move:(from,to)=>FileSystem.moveAsync({from,to}),
  header:path=>FileSystem.readAsStringAsync(path,{encoding:'base64',position:0,length:12}),
  download:async(uri,path)=>{
    const task=FileSystem.createDownloadResumable(uri,path,{sessionType:FileSystem.FileSystemSessionType.FOREGROUND,cache:false});
    const timeout=setTimeout(()=>{void task.cancelAsync().catch(()=>{});},20000);
    try{const result=await task.downloadAsync();if(!result)throw Error('Artwork download was interrupted.');return result;}
    finally{clearTimeout(timeout);}
  },
});
