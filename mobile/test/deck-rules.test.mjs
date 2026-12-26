import {test} from 'node:test';import assert from 'node:assert/strict';import {deckIssues,missingEvolutions} from '../src/deckRules.ts';
const catalog=[{name:'Pikachu',fullName:'Pikachu BS',kind:'POKEMON',stage:'BASIC'}, {name:'Raichu',fullName:'Raichu BS',kind:'POKEMON',stage:'STAGE_1',evolvesFrom:'Pikachu'},{name:'Lightning Energy',fullName:'Lightning Energy BS',kind:'ENERGY',basicEnergy:true},{name:'Double Colorless Energy',fullName:'Double Colorless Energy BS',kind:'ENERGY',basicEnergy:false}];
test('phone deck rules accept Basic Energy repeats and reject illegal counts and unknown cards',()=>{
 const deck=['Pikachu BS',...Array(59).fill('Lightning Energy BS')];assert.deepEqual(deckIssues(deck,catalog),[]);assert.ok(deckIssues(deck.slice(1),catalog).length>=2);assert.ok(deckIssues(['Missing',...deck.slice(1)],catalog).some(s=>s.includes('library')));assert.ok(deckIssues([...Array(5).fill('Double Colorless Energy BS'),...deck.slice(0,55)],catalog).some(s=>s.includes('maximum four')));
});
test('evolution guidance identifies missing lower stages without declaring a legal deck invalid',()=>{
 const deck=['Pikachu BS','Raichu BS',...Array(58).fill('Lightning Energy BS')];assert.deepEqual(missingEvolutions(deck,catalog),[]);assert.deepEqual(missingEvolutions(['Raichu BS'],catalog),['Raichu needs Pikachu']);
});
