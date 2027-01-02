// Development-only native bridge stubs; renders the actual Arena app components.
const path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'../..'),dir=process.env.ARENA_PREVIEW_DIR;
if(!dir)throw Error('Set ARENA_PREVIEW_DIR to an isolated output directory with the preview dependencies installed.');
const esbuild=require(require.resolve('esbuild',{paths:[dir]}));
const mocks={
 'expo-secure-store':`export async function getItemAsync(k){return localStorage.getItem((new URLSearchParams(location.search).get('key')||'')+':'+(new URLSearchParams(location.search).get('trainer')||'wes')+':'+k)};export async function setItemAsync(k,v){localStorage.setItem((new URLSearchParams(location.search).get('key')||'')+':'+(new URLSearchParams(location.search).get('trainer')||'wes')+':'+k,v)};export async function deleteItemAsync(k){localStorage.removeItem((new URLSearchParams(location.search).get('key')||'')+':'+(new URLSearchParams(location.search).get('trainer')||'wes')+':'+k)};`,
 'expo-crypto':`export const randomUUID=()=>crypto.randomUUID();`,
 'expo-camera':`export const useCameraPermissions=()=>[{granted:false},async()=>({granted:false})];export const CameraView=()=>null;`,
 'expo-constants':`export default {expoConfig:{version:'preview',ios:{buildNumber:'4'}},executionEnvironment:'standalone'};`,
 'expo-status-bar':`export const StatusBar=()=>null;`,
 'expo-router':`export const useLocalSearchParams=()=>({});`,
 'expo-updates':`export const isEnabled=false;export async function checkForUpdateAsync(){return {isAvailable:false}};export async function fetchUpdateAsync(){};export async function reloadAsync(){};`,
 'react-native-safe-area-context':`import React from 'react';import {View} from 'react-native';export function SafeAreaView({style,children,...props}){return <View {...props} style={[style,{paddingTop:24,paddingBottom:18}]}>{children}</View>};export const useSafeAreaInsets=()=>({top:24,bottom:18,left:0,right:0});`,
 'artworkCache':`export const artworkCache={peek:u=>u,get:async u=>u,invalidate:async()=>{},warm:async(u,fn)=>fn(u.length,u.length)};`,
 'offlineStorage':`export async function offlineStorage(scope,accept){return {load:async()=>{const v=JSON.parse(localStorage.getItem(scope)||'null');return accept(v)?v:null},save:async v=>localStorage.setItem(scope,JSON.stringify(v))}};`,
 'collectionConnection':`export const COLLECTION_SERVICE={origin:location.origin,previousOrigins:[]};export const LAST_COLLECTION_SERVER='arena.test.server';export const profileStorageKey=()=> 'arena.test.profile';export const collectionOrigin=()=>location.origin;export const retiredArena=()=>false;`,
};
fs.writeFileSync(dir+'/entry.tsx',`import React from 'react';import {createRoot} from 'react-dom/client';import ArenaScreen from '${root}/mobile/src/app/index';fetch('/preview/bootstrap'+location.search).then(r=>r.json()).then(({token})=>{localStorage.setItem((new URLSearchParams(location.search).get('key')||'')+':'+(new URLSearchParams(location.search).get('trainer')||'wes')+':arena.test.profile',token);createRoot(document.getElementById('root')).render(<ArenaScreen/>);});`);
esbuild.build({entryPoints:[dir+'/entry.tsx'],outfile:dir+'/bundle.js',bundle:true,jsx:'automatic',platform:'browser',define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'},loader:{'.png':'dataurl','.jpg':'dataurl','.ttf':'dataurl'},nodePaths:[dir+'/node_modules',root+'/mobile/node_modules'],plugins:[{name:'native-bridges-only',setup(b){
 b.onResolve({filter:/^(react|react-dom)(\/.*)?$/},a=>({path:require.resolve(a.path,{paths:[dir]})}));
 b.onResolve({filter:/^react-native$/},()=>({path:require.resolve('react-native-web',{paths:[dir]})}));
 b.onResolve({filter:/.*/},a=>{const key=mocks[a.path]?a.path:path.basename(a.path);if(mocks[key])return {path:key,namespace:'test-bridge'};});
 b.onLoad({filter:/.*/,namespace:'test-bridge'},a=>({contents:mocks[a.path],loader:'tsx',resolveDir:dir}));
}}]}).catch(()=>process.exit(1));
