// Real Nursery interaction test with native hosts mocked. Run with the existing
// esbuild/react-test-renderer fixture dependencies on NODE_PATH.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),esbuild=require('esbuild');
const root=path.resolve(__dirname,'..'),out=fs.mkdtempSync(path.join(os.tmpdir(),'arena-nursery-render-'));
const renderer=require.resolve('react-test-renderer');
const mocks={
 'react-native':`import React from 'react';export const View='View',Text='Text',Pressable='Pressable',ScrollView='ScrollView',Modal='Modal',TextInput='TextInput';export const StyleSheet={create:x=>x,absoluteFill:{}};export const Easing={inOut:x=>x,sin:0,cubic:0};export const AccessibilityInfo={isReduceMotionEnabled:async()=>true,addEventListener:()=>({remove(){}}),announceForAccessibility(){}};class Value{setValue(){}interpolate(){return this}}const motion=()=>({start(){},stop(){}});export const Animated={Value,View:'AnimatedView',loop:motion,sequence:motion,timing:motion};export const FlatList=React.forwardRef(({data,renderItem,ListHeaderComponent,ListEmptyComponent,ListFooterComponent},ref)=>{React.useImperativeHandle(ref,()=>({scrollToOffset(){}}));return <View>{ListHeaderComponent}{data.length?data.map((item,index)=><View key={index}>{renderItem({item,index})}</View>):ListEmptyComponent}{ListFooterComponent}</View>});`,
 'react-native-safe-area-context':`export const SafeAreaView='SafeAreaView';`,
 'useBattlePreferences':`export const useBattlePreferences=()=>({preferences:{motion:'reduced'}});`,
 'visuals':`export const CardArt='CardArt';export const typeColor=()=> '#0ff';export const pretty=s=>s;`,
 'CardFocus':`export const CardFocus='CardFocus';`,
};
const source=`import React from 'react';import {create,act} from '${renderer}';import assert from 'node:assert/strict';import {Nursery} from '${root}/src/Nursery';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.requestAnimationFrame=cb=>cb();
const parent=(id,gender,species,dex,card=species+' MEW')=>({id,gender,species,dex,card,ordinal:1,element:'WATER',rewardCard:species+' MEW ARENA SHINY'});
const parents=[parent('f','female','Wartortle',8),parent('m','male','Wartortle',8,'Wartortle MEW 171'),parent('solo','male','Squirtle',7)];
const cards=[...new Set(parents.flatMap(p=>[p.card,p.rewardCard]))].map(fullName=>({fullName,name:fullName.split(' MEW')[0],species:fullName.split(' MEW')[0],kind:'POKEMON',types:['WATER'],hp:110,shiny:fullName.includes('SHINY'),arenaShiny:fullName.includes('SHINY'),rarity:'Uncommon',attacks:[],powers:[]}));
let calls=[];const c={profile:{breeding:{version:1,target:10000,activitySync:'pip',parents,egg:null,history:[]}},catalog:{cards},base:'http://test',online:true,busy:false,syncing:false,error:null,newRequest:()=> 'test-request',createEgg:async(...args)=>{calls.push(args);return {id:'egg'}},refresh:async()=>{}};
let ui;await act(async()=>{ui=create(<Nursery collection={c} close={()=>{}}/>)});
const text=n=>n.children.map(c=>typeof c==='string'?c:text(c)).join('');const press=async predicate=>{const n=ui.root.findAllByType('Pressable').find(predicate);assert.ok(n);assert.ok(!n.props.disabled);await act(async()=>n.props.onPress());};
assert.match(text(ui.root),/1 species ready to pair/);assert.ok(!ui.root.findAllByType('Pressable').some(n=>n.props.accessibilityLabel?.startsWith('Squirtle,')));
await press(n=>text(n)==='All Pokémon');assert.ok(ui.root.findAllByType('Pressable').some(n=>n.props.accessibilityLabel==='Squirtle, 0 female, 1 male. Needs a female.'));
await press(n=>n.props.accessibilityLabel==='Wartortle, 1 female, 1 male. Ready to pair.');
assert.equal(calls.length,0,'Selecting a pair does not create an egg');assert.match(text(ui.root),/Hatches into Wartortle/);
await press(n=>text(n)==='Inspect the exact reward →');assert.equal(ui.root.findByType('CardFocus').props.card.fullName,'Wartortle MEW ARENA SHINY');await act(async()=>ui.root.findByType('CardFocus').props.close());
c.online=false;await act(async()=>ui.update(<Nursery collection={c} close={()=>{}}/>));assert.ok(ui.root.findAllByType('Pressable').find(n=>text(n)==='Create egg & enable step progress →').props.disabled);
c.online=true;await act(async()=>ui.update(<Nursery collection={c} close={()=>{}}/>));await press(n=>text(n)==='Create egg & enable step progress →');assert.deepEqual(calls,[['f','m','test-request']]);
await act(async()=>ui.unmount());console.log('NURSERY_RENDER_OK ready/all/missing-gender/evolved-pair/reward/consent/offline');`;
(async()=>{try{await esbuild.build({stdin:{contents:source,resolveDir:root,loader:'tsx'},outfile:out+'/test.mjs',bundle:true,platform:'node',format:'esm',banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},jsx:'automatic',packages:'external',plugins:[{name:'native-hosts',setup(b){b.onResolve({filter:/^react(\/.*)?$/},a=>({path:require.resolve(a.path),external:true}));b.onResolve({filter:/.*/},a=>{const key=mocks[a.path]?a.path:path.basename(a.path);if(mocks[key])return {path:key,namespace:'mock'};});b.onLoad({filter:/.*/,namespace:'mock'},a=>({contents:mocks[a.path],loader:'tsx',resolveDir:root}));}}]});await import('file://'+out+'/test.mjs');}finally{fs.rmSync(out,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});
