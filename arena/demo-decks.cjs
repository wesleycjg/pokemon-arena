const {randomInt} = require('node:crypto');
const {DECKS, LIBRARY, validateDeck} = require('./engine.cjs');

// Practice-only decks. They do not change starter packs or award collection cards.
const trainers = [["Bill's Transfer",4],["Daisy's Help",4],['Switch',4],['Energy Sticker',4],["Giovanni's Charisma",4],['Leftovers',2],['Big Air Balloon',2]];
function deck(id, name, pokemon, energy) {
  const cards = [...pokemon, ...trainers, ...energy].flatMap(([name, count]) => {
    const card = LIBRARY.find(c => c.name === name && c.set !== 'PAF');
    if (!card) throw Error(`Unknown demo card: ${name}`);
    return Array(count).fill(card.fullName);
  });
  return {id, name, cards:validateDeck(cards)};
}
const DEMO_DECKS = [
  ...DECKS.map(d => ({id:d.id, name:d.name, cards:validateDeck(d.cards)})),
  deck('verdant', 'Verdant Garden', [['Bulbasaur',4],['Ivysaur',3],['Venusaur ex',2],['Scyther',3],['Pinsir',4]], [['Basic Grass Energy',20]]),
  deck('thunder', 'Thunder Circuit', [['Pikachu',4],['Raichu',3],['Electabuzz',3],['Zapdos ex',2],['Magnemite',2],['Magneton',2]], [['Basic Lightning Energy',20]]),
  deck('mind', 'Psychic Masters', [['Abra',4],['Kadabra',3],['Alakazam ex',2],['Drowzee',3],['Hypno',2],['Mewtwo',2]], [['Basic Psychic Energy',20]]),
  deck('haunted', 'Lavender Haunting', [['Gastly',4],['Haunter',3],['Gengar',2],['Slowpoke',3],['Slowbro',2],['Mr. Mime',2]], [['Basic Psychic Energy',20]]),
  deck('boulder', 'Boulder Brawlers', [['Machop',4],['Machoke',3],['Machamp',2],['Onix',3],['Hitmonlee',2],['Hitmonchan',2]], [['Basic Fighting Energy',20]]),
  deck('toxic', 'Toxic Royalty', [['Nidoran ♂',4],['Nidorino',3],['Nidoking',2],['Ekans',4],['Arbok ex',3]], [['Basic Darkness Energy',20]]),
  deck('safari', 'Safari Stampede', [['Kangaskhan ex',3],['Snorlax',3],['Tauros',3],['Doduo',4],['Dodrio',3]], [['Basic Grass Energy',20]]),
  deck('dragon', 'Dragon Sky', [['Dratini',4],['Dragonair',3],['Dragonite',2],['Pidgey',4],['Pidgeotto',2],['Pidgeot',1]], [['Basic Water Energy',10],['Basic Lightning Energy',10]])
];

function nextDemoDeck(rotation, random = randomInt) {
  if (!rotation.remaining?.length) {
    rotation.remaining = DEMO_DECKS.map(d => d.id);
    for (let i=rotation.remaining.length-1; i>0; i--) {
      const j=random(i+1);
      [rotation.remaining[i],rotation.remaining[j]]=[rotation.remaining[j],rotation.remaining[i]];
    }
    // Preserve a full cycle while avoiding a repeat across cycle boundaries.
    if (rotation.remaining[0] === rotation.last) {
      const j=1+random(rotation.remaining.length-1);
      [rotation.remaining[0],rotation.remaining[j]]=[rotation.remaining[j],rotation.remaining[0]];
    }
  }
  rotation.last = rotation.remaining.shift();
  return DEMO_DECKS.find(d => d.id === rotation.last);
}

module.exports = {DEMO_DECKS, nextDemoDeck};
