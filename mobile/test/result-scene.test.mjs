import {test} from 'node:test';import assert from 'node:assert/strict';
import {resultScene,resultMotion} from '../src/battle/resultScene.ts';
const card={kind:'POKEMON',name:'Charmander',fullName:'Charmander 151',attacks:[],types:['FIRE']},empty={card:null};
const room={profileId:'wesley',players:[{id:1,name:'Renamed Wes',avatarId:'wesley'},{id:2,name:'Renamed Taryn',avatarId:'taryn'}]};
const game={phase:'FINISHED',winner:1,turn:5,ending:{kind:'no-pokemon',turn:5,conditions:[{kind:'no-pokemon',player:2}]},players:[{id:1,name:'Renamed Wes',active:{card},bench:[],discard:[],hand:[{...card,name:'SECRET'}]},{id:2,name:'Renamed Taryn',active:empty,bench:[],discard:[],hand:[{...card,name:'PRIVATE'}]}]};
test('results show both paired portraits from either perspective without using hidden cards or matching names',()=>{
 const before=structuredClone(game),scene=resultScene(room,game,1);assert.deepEqual(scene.trainers.map(p=>p.art),['wesley','taryn']);assert.equal(scene.winner.id,1);
 const reverse=resultScene({...room,profileId:'taryn'},game,2);assert.deepEqual(reverse.trainers.map(p=>p.id),[2,1]);assert.equal(reverse.winner.id,1);assert.equal(reverse.trainers[0].you,true);
 assert.equal(scene.finisher,null);assert.doesNotMatch(JSON.stringify(scene),/SECRET|PRIVATE/);assert.deepEqual(game,before);
 const guest=resultScene({players:room.players.map(p=>({...p,avatarId:undefined,name:'Wesley'}))},game,1);assert.ok(guest.trainers.every(p=>p.art===null));
});
test('gym opponents use their leader art; ordinary demo and unknown trainers use public Pokémon or an initial',()=>{
 const gym={...room,challenge:{id:'boulder'},players:[room.players[0],{id:2,name:'Brock',isDemo:true}]};assert.equal(resultScene(gym,game,1).trainers[1].art,'boulder');
 const demo=resultScene({...gym,challenge:null},game,1);assert.equal(demo.trainers[1].art,null);assert.equal(demo.trainers[1].pokemon,null);
 const older=resultScene({...room,players:room.players.map(p=>({...p,avatarId:undefined}))},game,1);assert.equal(older.trainers[0].art,'wesley');assert.equal(older.trainers[1].art,null);
});
test('only a confirmed winning attack in the correct ending can be labelled the final blow',()=>{
 const report={winner:1,finisher:{player:1,card:card.fullName,attack:'Steady Firebreathing',turn:5}};
 assert.equal(resultScene(room,game,1,report).finisher.pokemon.fullName,card.fullName);
 const moved={...game,players:game.players.map(p=>({...p,active:empty}))};assert.equal(resultScene(room,moved,1,report,[card]).finisher.pokemon,card);
 assert.equal(resultScene(room,moved,1,report).finisher.pokemon,null);
 for(const kind of ['deck-out','concession','unknown','draw'])assert.equal(resultScene(room,{...game,ending:{...game.ending,kind}},1,report).finisher,null);
 assert.equal(resultScene(room,{...game,winner:'draw'},1,report).finisher,null);
 assert.equal(resultScene(room,game,1,{...report,finisher:{...report.finisher,turn:4}}).finisher,null);
 assert.equal(resultScene(room,game,1,{...report,winner:2}).finisher,null);
 assert.equal(resultScene(room,{...game,phase:'PLAYER_TURN'},1,report).finisher,null);
});
test('Express and Reduced Motion remove travel, particles and animation duration',()=>{assert.deepEqual(resultMotion(true),{duration:0,travel:0,sparks:0});assert.ok(resultMotion(false).sparks<=12);assert.ok(resultMotion(false).duration<=1100);});
