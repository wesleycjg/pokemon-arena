import {test} from 'node:test';
import assert from 'node:assert/strict';
import {energyGroups, selectedAttack, stageLabel} from '../src/battle/cardDetails.ts';

const card={kind:'POKEMON',stage:'STAGE_1',attacks:[{name:'Slash'},{name:'Flamethrower'}]};
test('selecting a move to inspect never makes it playable; the live legal list controls the action',()=>{
  assert.equal(selectedAttack(card,'Slash',true,['Flamethrower']).ready,false);
  assert.equal(selectedAttack(card,'Flamethrower',true,['Flamethrower']).ready,true);
  assert.equal(selectedAttack(card,'Flamethrower',false,['Flamethrower']).ready,false,'turn, connection, pending choice or stale inspection blocks the action');
  assert.equal(selectedAttack(card,'Flamethrower',true,[]).ready,false,'a live Energy or rule change disables the existing selection');
  const unknown=selectedAttack(card,'Missing move',true,['Missing move']);
  assert.equal(unknown.move,undefined);assert.equal(unknown.ready,false);
});
test('Energy labels preserve all required units and evolution stages use readable names',()=>{
  const groups=energyGroups(['FIRE','FIRE','COLORLESS']);
  assert.deepEqual(groups,[{type:'FIRE',count:2,label:'Fire'},{type:'COLORLESS',count:1,label:'Any'}]);
  assert.equal(groups.reduce((n,group)=>n+group.count,0),3);
  assert.deepEqual(energyGroups([]),[]);
  assert.equal(stageLabel(card),'Stage 1');assert.equal(stageLabel({...card,stage:'STAGE_2'}),'Stage 2');
  assert.equal(stageLabel({kind:'TRAINER'}),'Trainer');
});
