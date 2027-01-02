// Active Pokémon inspection after Energy attachment and presentation receipts.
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
 'useBattleFeedback':`export const useBattleFeedback=(game)=>({players:game.players,cue:globalThis.__cue,blocksChoices:!!globalThis.__cue&&globalThis.__cue.kind!=='move',complete(){}});`,
 'useAcquisitions':`export const useAcquisitions=()=>({blocked:false,hiddenIndices:[],cue:null,focus:null,complete(){}});`,
 'usePresentationAck':`export function usePresentationAck(){}`,
 'visuals':`import React from 'react';export const colors={ink:'#123',white:'#fff',muted:'#abc',cyan:'#0ff',gold:'#ff0'};export const pretty=s=>s;export const typeColor=()=> '#0ff';export const CardArt='CardArt',CardBack='CardBack',EnergyBadge='EnergyBadge';export const ActionButton=({title,onPress})=><button onPress={onPress}>{title}</button>;`,
 'CachedArtwork':`export const CachedArtwork='Artwork';`,
 'BattleEffects':`export const ActiveMotion=({children})=>children;export const BattleEffects=()=>null;export const BattleNotice=()=>null;`,
 'MatchResult':`import React from 'react';export const MatchResult=props=><Result {...props}/>;const Result='Result';`,
};
for(const name of ['ArenaAtmosphere','FanHand','ActivePicker','PrizePicker','MulliganChoice','FloatingHint'])mocks[name]=`export const ${name}=()=>null;`;
mocks.DealEffects=`export const OpeningDeal=()=>null,CardArrival=()=>null;`;
mocks.FanHand=`export const FanHand='FanHand';`;
const source=`import React from 'react';import {create,act} from '${renderer}';import assert from 'node:assert/strict';import {BattleBoard} from '${root}/src/battle/BattleBoard';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.__cue=null;
const card=name=>({name,fullName:name,kind:'POKEMON',hp:100,types:['WATER'],attacks:[{name:'Wave',damage:'30',cost:['WATER'],text:'Splash'}],powers:[],text:'',retreat:1,weakness:[]});
const energy={name:'Basic Water Energy',fullName:'Basic Water Energy MEW',kind:'ENERGY',types:['WATER'],attacks:[],powers:[],weakness:[],text:''};
const empty=()=>({card:null,hp:0,damage:0,energy:[],conditions:[]});const slot=name=>({...empty(),card:card(name),hp:100});
const player=(id,name,pokemon)=>({id,name,active:slot(pokemon),bench:[slot('Seel'),empty(),empty(),empty(),empty()],hand:id===1?[energy]:[],handCount:id===1?1:0,deckCount:40,prizes:6,discard:[]});
const initial=()=>({phase:'PLAYER_TURN',turn:2,activePlayer:1,winner:null,players:[player(1,'Wesley','Squirtle'),player(2,'Taryn','Dewgong')],prompts:[],waitingFor:[],logs:[],legalMoves:{plays:[{handIndex:0,slots:[0]}],attacks:[],retreat:[],canPass:true}});
const text=n=>n.children.map(c=>typeof c==='string'?c:text(c)).join('');
for(const presentation of ['tv','phone']){
 let game=initial(),revision=1,waiting=[],busy=false,connected=true,calls=[],deferred=null,manager=true,removed=[];
 const command=async payload=>{calls.push(payload);if(payload.type==='play'&&deferred)return deferred;return true};const noop=()=>{};
 const props=()=>({room:{code:'TEST',role:'player',playerId:1,revision,hostOnline:true,presentation,playerManagement:true,canManagePlayers:manager,players:[{id:1,seatId:'owner-seat',name:'Wesley'},{id:2,seatId:'rival-seat',name:'Taryn'}],game,battlePresentation:{version:1,receipt:waiting.includes(1)?'receipt':null,waitingFor:waiting}},game,me:game.players[0],rival:game.players[1],server:'http://test',connected,busy,error:null,clearError:noop,reportError:noop,manageCollection:noop,removePlayer:id=>removed.push(id),act:command,leave:noop,exit:noop,replay:async()=>true,concede:async()=>true,checkUpdate:noop,checkingUpdate:false,renderPrompt:()=>null});
 let ui;await act(async()=>{ui=create(<BattleBoard {...props()}/>)});
 const refresh=async()=>{await act(async()=>ui.update(<BattleBoard {...props()}/>))};
 const button=predicate=>{const b=ui.root.findAll(n=>n.type==='Pressable'||n.type==='button').find(predicate);assert.ok(b,'button exists');return b};
 const press=async predicate=>{const b=button(predicate);assert.ok(!b.props.disabled,'button enabled');await act(async()=>b.props.onPress())};
 const active=()=>press(n=>n.props.accessibilityLabel?.startsWith('ACTIVE, Squirtle')||n.props.accessibilityLabel?.startsWith('ACTIVE SPOT, Squirtle'));
 const host=()=>ui.root.findAllByType('Modal').find(n=>n.props.visible);
 const action=()=>button(n=>text(n)==='Use Wave'||text(n)==='Attack unavailable');
 const attach=()=>{game=structuredClone(game);game.players[0].active.energy=[energy];game.players[0].hand=[];game.players[0].handCount=0;game.legalMoves.attacks=['Wave'];revision++;waiting=[1,2];globalThis.__cue={id:'energy',kind:'move',action:'energy',incoming:false,title:'ENERGY ATTACHED'};};
 await active();const reader=host();assert.ok(action().props.disabled,'without Energy the move is unavailable');
 attach();await refresh();assert.equal(host(),reader,'Energy update retains the reader');assert.match(text(reader),/1 ENERGY CARD ATTACHED/);assert.match(text(reader),/Finishing the Energy attachment/);assert.ok(action().props.disabled,'receipt wait still blocks play');
 globalThis.__cue=null;revision++;waiting=[2];await refresh();assert.ok(action().props.disabled,'other phone still finishing');
 revision++;waiting=[];await refresh();assert.equal(host(),reader,'receipts retain the reader');assert.equal(action().props.disabled,false,'attack unlocks after receipts without reopening');assert.doesNotMatch(text(reader),/board (?:has )?changed/i);
 const latestRevision=revision;await press(n=>text(n)==='Use Wave');assert.deepEqual(calls.at(-1),{type:'attack',name:'Wave',slot:0,revision:latestRevision});assert.equal(host(),undefined);
 // Late RPC completion must not dismiss a newer Active reader.
 game=initial();revision++;calls=[];await refresh();await act(async()=>ui.root.findByType('FanHand').props.inspect(0));
 let resolve;deferred=new Promise(r=>resolve=r);let pending;const play=button(n=>text(n).startsWith('Attach to Active Spot'));
 await act(async()=>{pending=play.props.onPress()});busy=true;attach();await refresh();
 await press(n=>n.props.accessibilityLabel==='Close Pokémon details');await active();const newer=host();
 await act(async()=>{resolve(true);await pending});assert.equal(host(),newer,'late attachment does not close the newly opened Active Pokémon');
 deferred=null;busy=false;globalThis.__cue=null;revision++;waiting=[];await refresh();assert.equal(action().props.disabled,false,'newly opened reader becomes ready');
 connected=false;await refresh();assert.ok(action().props.disabled);connected=true;await refresh();assert.equal(action().props.disabled,false);
 game=structuredClone(game);game.legalMoves.attacks=[];revision++;await refresh();assert.ok(action().props.disabled,'live legality still controls the move');
 game=structuredClone(game);game.players[0].active=slot('Wartortle');game.legalMoves.attacks=['Wave'];revision++;await refresh();assert.ok(action().props.disabled,'replacement cannot inherit stale card actions');assert.match(text(host()),/board (?:has )?changed/i);
 await press(n=>n.props.accessibilityLabel==='Close Pokémon details');game=initial();revision++;await refresh();await act(async()=>ui.root.findByType('FanHand').props.inspect(0));revision++;await refresh();assert.match(text(host()),/board (?:has )?changed/i,'hand selections retain revision protection');assert.ok(!ui.root.findAllByType('button').some(n=>text(n).startsWith('Attach to')));
 await press(n=>n.props.accessibilityLabel==='Close Pokémon details');
 await press(n=>n.props.accessibilityLabel==='Match menu');
 await press(n=>text(n)==='Remove Taryn from room…');assert.deepEqual(removed,['rival-seat'],'menu targets the displayed unique seat');
 manager=false;await refresh();assert.ok(!ui.root.findAllByType('button').some(n=>text(n)==='Remove Taryn from room…'),'guest cannot see removal controls');
 await act(async()=>ui.unmount());
}
console.log('ACTIVE_ENERGY_RENDER_OK phone/TV attachment receipts / live legality / latest revision / late RPC / reconnect / replaced card / hand safety / room manager controls');`;
(async()=>{try{
await esbuild.build({stdin:{contents:source,resolveDir:root,loader:'tsx'},outfile:out+'/test.mjs',bundle:true,platform:'node',format:'esm',banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},jsx:'automatic',packages:'external',plugins:[{name:'native-hosts',setup(b){
 b.onLoad({filter:/BattleBoard\.tsx$/},a=>process.env.ARENA_TEST_BOARD_SOURCE?{contents:fs.readFileSync(process.env.ARENA_TEST_BOARD_SOURCE,'utf8'),loader:'tsx',resolveDir:path.dirname(a.path)}:undefined);
 b.onResolve({filter:/^react(\/.*)?$/},a=>({path:require.resolve(a.path),external:true}));
 b.onResolve({filter:/.*/},a=>{const key=mocks[a.path]?a.path:path.basename(a.path);if(mocks[key])return {path:key,namespace:'mock'};});
 b.onLoad({filter:/.*/,namespace:'mock'},a=>({contents:mocks[a.path],loader:'tsx',resolveDir:root}));
}}]});await import('file://'+out+'/test.mjs');
}finally{fs.rmSync(out,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1});
