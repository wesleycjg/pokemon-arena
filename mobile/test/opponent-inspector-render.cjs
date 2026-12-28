// Component lifecycle regression. Run with esbuild/react-test-renderer on NODE_PATH.
// Native host/animation bridges are mocked; BattleBoard, CardFocus and OpponentPanel are real.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),esbuild=require('esbuild');
const root=path.resolve(__dirname,'..'),out=fs.mkdtempSync(path.join(os.tmpdir(),'arena-inspector-render-'));
const react=require.resolve('react'),renderer=require.resolve('react-test-renderer');
const mocks={
 'react-native':`import React from 'react'; export const View='View',Text='Text',Pressable='Pressable',ScrollView='ScrollView',ActivityIndicator='ActivityIndicator',Modal='Modal';
 export const StyleSheet={create:x=>x,absoluteFill:{},absoluteFillObject:{}};export const useWindowDimensions=()=>({width:390,height:844});
 export const AccessibilityInfo={isReduceMotionEnabled:async()=>false,addEventListener:()=>({remove(){}})};export const Alert={alert(){}},Vibration={vibrate(){}};
 class Value{constructor(v){this.v=v}interpolate(){return this}stopAnimation(){}setValue(v){this.v=v}getTranslateTransform(){return []}}
 const animation=()=>({start(){},stop(){}});export const Animated={Value,ValueXY:Value,View:'AnimatedView',timing:animation,spring:animation,parallel:animation,sequence:animation,loop:animation};`,
 'react-native-safe-area-context':`export const SafeAreaView='SafeAreaView';export const useSafeAreaInsets=()=>({top:44,bottom:34,left:0,right:0});`,
 'expo-status-bar':`export const StatusBar=()=>null;`,
 'useBattlePreferences':`export const useBattlePreferences=()=>({preferences:{motion:'standard',haptics:false,coach:false},change(){},error:null});`,
 'useBattleFeedback':`export const useBattleFeedback=(game)=>({players:game.players,cue:globalThis.__cue,blocksChoices:!!globalThis.__cue,complete(){}});`,
 'useAcquisitions':`export const useAcquisitions=()=>({blocked:false,hiddenIndices:[],cue:null,focus:null,complete(){}});`,
 'usePresentationAck':`export function usePresentationAck(){}`,
 'visuals':`import React from 'react';export const colors={ink:'#123',white:'#fff',muted:'#abc',cyan:'#0ff',gold:'#ff0'};export const pretty=s=>s;export const typeColor=()=> '#0ff';export const CardArt='CardArt',CardBack='CardBack',EnergyBadge='EnergyBadge';export const ActionButton=({title,onPress})=><button onPress={onPress}>{title}</button>;`,
 'CachedArtwork':`export const CachedArtwork='Artwork';`,
 'BattleEffects':`export const ActiveMotion=({children})=>children;export const BattleEffects=()=>null;export const BattleNotice=()=>null;`,
 'MatchResult':`import React from 'react';export const MatchResult=props=><Result {...props}/>;const Result='Result';`,
};
for(const name of ['ArenaAtmosphere','FanHand','PhonePlaymat','ActivePicker','PrizePicker','MulliganChoice','FloatingHint'])mocks[name]=`export const ${name}=()=>null;`;
mocks.DealEffects=`export const OpeningDeal=()=>null,CardArrival=()=>null;`;
const source=`import React from 'react';import {create,act} from '${renderer}';import assert from 'node:assert/strict';import {BattleBoard} from '${root}/src/battle/BattleBoard';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.__cue=null;
const card=name=>({name,fullName:name,kind:'POKEMON',hp:100,types:['WATER'],attacks:[{name:'Wave',damage:'30',cost:['WATER'],text:'Splash'}],powers:[],text:'',retreat:1,weakness:[]});
const empty=()=>({card:null,hp:0,damage:0,energy:[],conditions:[]});const slot=name=>({...empty(),card:card(name),hp:100});
const p=(id,name,pokemon)=>({id,name,active:slot(pokemon),bench:[slot('Seel'),empty(),empty(),empty(),empty()],hand:[],handCount:0,deckCount:40,prizes:6,discard:[]});
let game={phase:'PLAYER_TURN',turn:2,activePlayer:2,winner:null,players:[p(1,'Wesley','Charmander'),p(2,'Taryn','Dewgong')],prompts:[],waitingFor:[],logs:[],legalMoves:{plays:[],attacks:[],retreat:[],canPass:false}};
let revision=1,connected=true;let calls=0;const noop=()=>{};const props=()=>({room:{code:'TEST',role:'player',playerId:1,revision:revision++,hostOnline:true,presentation:'phone',players:[],game},game,me:game.players[0],rival:game.players[1],server:'http://test',connected,busy:false,error:null,clearError:noop,reportError:noop,manageCollection:noop,act:async()=>{calls++;return true},leave:noop,exit:noop,replay:async()=>true,concede:async()=>true,checkUpdate:noop,checkingUpdate:false,renderPrompt:()=> <Prompt/>});const Prompt='Prompt';
let ui;await act(async()=>{ui=create(<BattleBoard {...props()}/>)});
const press=async predicate=>{const button=ui.root.findAll(n=>n.type==='Pressable'||n.type==='button').find(predicate);assert.ok(button,'button exists');await act(async()=>button.props.onPress())};
const refresh=async()=>{await act(async()=>ui.update(<BattleBoard {...props()}/>))};
const text=n=>n.children.map(c=>typeof c==='string'?c:text(c)).join('');
const host=()=>ui.root.findAllByType('Modal').find(n=>n.props.visible);const visible=()=>ui.root.findAllByType('Modal').filter(n=>n.props.visible);
await press(n=>n.props.accessibilityLabel==='View opponent’s played cards'||text(n).includes('Opponent’s cards'));
const nativeHost=host();assert.ok(nativeHost);
await press(n=>n.props.accessibilityLabel?.startsWith('Dewgong, Active'));
assert.equal(host(),nativeHost,'list to card retains native host');assert.equal(visible().length,1,'no nested full-screen modal');assert.ok(ui.root.findAllByType('CardArt').some(n=>n.props.card.name==='Dewgong'));
await press(n=>text(n)==='Battle details');
for(const kind of ['attack','rule','knockout']){
 globalThis.__cue={id:kind,kind,title:'Wave',incoming:true,player:2,target:1,duration:1000};game=structuredClone(game);game.players[1].active.hp-=10;await refresh();
 assert.equal(host(),nativeHost,kind+' keeps the inspector mounted');assert.equal(visible().length,1);assert.ok(text(host()).includes('Battle details'),'selected tab stays available');
}
globalThis.__cue=null;connected=false;await refresh();assert.equal(host(),nativeHost);connected=true;await refresh();assert.equal(host(),nativeHost);
game=structuredClone(game);game.players[1].discard.push(game.players[1].active.card);game.players[1].active=slot('Squirtle');await refresh();assert.equal(host(),nativeHost);assert.match(text(host()),/That card moved/);
await press(n=>n.props.accessibilityLabel?.startsWith('Squirtle, Active'));assert.equal(host(),nativeHost);
game=structuredClone(game);game.players[1].active=slot('Wartortle');await refresh();assert.equal(host(),nativeHost);assert.match(text(host()),/That card moved/);
game.prompts=[{id:1,type:'Test',message:'Choose',options:[],cards:[],cost:[],min:0,max:1,allowCancel:true}];await refresh();assert.equal(visible().length,1,'prompt waits until inspector closes');
await press(n=>n.props.accessibilityLabel==='Close pop-up');assert.equal(visible().length,1,'pending prompt becomes available');assert.ok(ui.root.findAllByType('Prompt').length);
await press(n=>n.props.accessibilityLabel==='Close pop-up');game.prompts=[];await refresh();await press(n=>text(n).includes('Opponent’s cards'));await press(n=>n.props.accessibilityLabel?.startsWith('Wartortle, Active'));
game=structuredClone(game);game.phase='FINISHED';game.winner=2;globalThis.__cue={id:'final',kind:'knockout',title:'Knockout',duration:1000};await refresh();assert.equal(visible().length,0,'terminal animation closes inspector');assert.equal(ui.root.findByType('Result').props.visible,false);globalThis.__cue=null;await refresh();assert.equal(ui.root.findByType('Result').props.visible,true,'result appears after cue');assert.equal(calls,0,'inspection never issues game actions');
await act(async()=>ui.unmount());console.log('OPPONENT_INSPECTOR_RENDER_OK attack/rule/knockout/HP/retreat/evolution/reconnect/prompt/result/readOnly');`;
(async()=>{try{
await esbuild.build({stdin:{contents:source,resolveDir:root,loader:'tsx'},outfile:out+'/test.mjs',bundle:true,platform:'node',format:'esm',banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},jsx:'automatic',packages:'external',plugins:[{name:'native-hosts',setup(b){
 b.onResolve({filter:/^react(\/.*)?$/},a=>({path:require.resolve(a.path),external:true}));
 b.onResolve({filter:/.*/},a=>{const key=mocks[a.path]?a.path:path.basename(a.path);if(mocks[key])return {path:key,namespace:'mock'};});
 b.onLoad({filter:/.*/,namespace:'mock'},a=>({contents:mocks[a.path],loader:'tsx',resolveDir:root}));
}}]});await import('file://'+out+'/test.mjs');
}finally{fs.rmSync(out,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1});
