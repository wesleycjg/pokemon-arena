import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {deckComposition} from '../src/deckComposition.ts';
import {deckIssues} from '../src/deckRules.ts';
const require=createRequire(import.meta.url),{catalog}=require('../../arena/engine.cjs');
const library=catalog();

test('starter guidance counts all sixty copies and includes Basic Pokémon within the Pokémon total',()=>{
 for(const deck of library.starters){const mix=deckComposition(deck.cards,library.cards);
  assert.deepEqual(mix,{pokemon:16,trainers:24,energy:20,basics:9,unknown:0});
  assert.equal(mix.pokemon+mix.trainers+mix.energy,deck.cards.length);
 }
});
test('alternate prints and ex count by copy; Fossil Trainers do not count as starting Basics',()=>{
 const cards=['Charmander MEW','Charmander MEW','Charmander MEW 168','Charizard ex MEW','Antique Dome Fossil MEW',"Bill's Transfer MEW",'Basic Fire Energy SVE','Basic Fire Energy SVE'];
 assert.deepEqual(deckComposition(cards,library.cards),{pokemon:4,trainers:2,energy:2,basics:3,unknown:0});
 assert.deepEqual(deckComposition([],library.cards),{pokemon:0,trainers:0,energy:0,basics:0,unknown:0});
 assert.deepEqual(deckComposition([...cards,'Retired card'],library.cards),{pokemon:4,trainers:2,energy:2,basics:3,unknown:1});
});
test('composition guidance does not reject a legal deck outside the suggested ranges',()=>{
 const cards=['Pikachu MEW',...Array(59).fill('Basic Lightning Energy SVE')];
 assert.equal(deckComposition(cards,library.cards).energy,59);assert.deepEqual(deckIssues(cards,library.cards),[]);
});
