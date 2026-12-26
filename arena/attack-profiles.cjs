// Choreography recipes, shared by the native bridge and its coverage tests.
// Names distinguish moves within a family; colours alone do not define an effect.
const groups = [
 ['firestream', /^(Flamethrower|Wildfire|Heat Wave|Torrid Torrent)$/i, 'ff8a32', 'fire'],
 ['fireburst', /^(Fire Blast|Fire Spin|Explosive Vortex|Burning Darkness|Blazing Destruction)$/i, 'ff542b', 'fire'],
 ['fireball', /ember|flame|fire|flare|singe|brave wing|blazing flight/i, 'ff993e', 'fire'],
 ['waterbeam', /water gun|hydro|twin cannons|aqua horn|salt water/i, '5bd7ff', 'water'],
 ['bubbles', /bubble/i, '91e9ff', 'water'],
 ['wave', /waterfall|do the wave|aqua|splash|sea bathing/i, '48baff', 'water'],
 ['vortex', /whirlpool|hurricane|whirlwind/i, '8ee1eb', 'wind'],
 ['quake', /earthquake|dig|avalanche|thumpalanche|mountain/i, 'd5aa77', 'earth'],
 ['rocks', /rock|stone barrage|mud.slap|sand.attack|bone throw|dynamic roll/i, 'cda977', 'earth'],
 ['ice', /ice beam|aurora beam|blizzard|freeze|ice|icy wind/i, 'a5f4ff', 'ice'],
 ['lightning', /thunder|electric|lightning/i, 'ffed68', 'electric'],
 ['beam', /hyper beam|solarbeam|devolution/i, 'ffe2a1', 'magic'],
 ['psychic', /psy|confuse ray|dream eater|dark mind|energy ball|dimensional hand|genome hacking|mind jack|heart.stopping|hollow dive/i, 'da91ff', 'magic'],
 ['drain', /absorb|drain|leech/i, '9ff887', 'magic'],
 ['leaves', /razor leaf|petal dance|pin missile|twineedle|leaf munch/i, 'a6f576', 'wind'],
 ['vines', /vine whip|string shot|wrap|bind|clamp/i, 'a7d67c', 'wind'],
 ['poison', /poison|smog|gas|sludge|toxic|powder|spore|goo|odor|toxwhip|venom|acid|fumes/i, 'd58ce3', 'water'],
 ['slash', /slash|scratch|swipes|sickle|peck|wing attack/i, 'dce9ff', 'slash'],
 ['bite', /bite|fang|guillotine|crabhammer|grip/i, 'ffe2a6', 'impact'],
 ['kick', /kick|submission|seismic|double.edge|take down/i, 'ffcd8d', 'impact'],
 ['explosion', /selfdestruct|eggsplosion|explosion|bang boom/i, 'ffbd6f', 'earth'],
 ['heal', /recover|harden|barrier|withdraw|scrunch|stiffen|minimize|agility|swords dance|teleport|conversion|hide in shell/i, '99efca', 'magic'],
 ['status', /hypnosis|sing|lullaby|amnesia|leer|supersonic|prophecy|headache|tail wag|snivel|lure|destiny|spacing out|metronome|mirror move|family|friend|fetch|sprout|scavenge/i, 'bad7ff', 'magic'],
 ['impact', /.*/, 'ffe2a6', 'impact'],
];
const overrides = {
 Ember:{count:5,scale:0.46}, Flamethrower:{count:74,scale:0.75}, Wildfire:{count:100,scale:1.2},
 'Fire Blast':{variant:'star',count:5,scale:1.3}, 'Fire Spin':{variant:'spiral',count:55,scale:0.85},
 'Water Gun':{count:38,scale:0.45}, 'Hydro Pump':{count:75,scale:0.95},
 Bubble:{count:9,scale:0.55}, Bubblebeam:{count:28,scale:0.36},
 Earthquake:{count:22,shake:0.16}, Dig:{variant:'burrow',count:12,shake:0.1},
 'Rock Throw':{count:3,scale:0.8}, 'Stone Barrage':{count:9,scale:0.5},
 Blizzard:{variant:'storm',count:38}, 'Ice Beam':{variant:'beam',count:30},
 'Thunder Wave':{variant:'rings',count:5}, Thunder:{variant:'sky',count:4,shake:0.13},
 Thunderbolt:{count:4,scale:1.2}, 'Razor Leaf':{count:14}, 'Petal Dance':{variant:'petals',count:28,color:'ffa9ce'},
 'Solarbeam':{scale:1.1,color:'ddff9a'}, 'Hyper Beam':{scale:1.25,shake:0.13},
 'Fury Swipes':{count:6}, Scratch:{count:3,scale:0.7}, Slash:{count:3,scale:1.2},
 'Double Kick':{count:2}, 'Comet Punch':{count:4}, 'Fury Attack':{count:5},
 'Vine Whip':{count:2}, 'String Shot':{count:5,color:'edf0d8'},
};
function attackProfile(name='Tackle') {
 const [family,,color,sound]=groups.find(([,pattern])=>pattern.test(name));
 const seed=[...name].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,7);
 return {name,family,color,sound,seed,variant:'default',count:8,scale:0.8,shake:0.045,
   tempo:0.9+(seed%7)*0.035,pitch:0.94+(seed%9)*0.015,...overrides[name]};
}
module.exports={attackProfile};
