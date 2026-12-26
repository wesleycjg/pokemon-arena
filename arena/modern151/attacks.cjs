const H=require('./helpers.cjs');
const {C,occupied,name,has,basicEnergy,flip,flips,untilTails,choose,target,show,shuffle,search,draw,discardEnergy,damage,heal,condition,attackMark,switchTo,attachFrom,counters}=H;
const T=C.CardType;
const isPokemon=c=>c instanceof C.PokemonCard;
const isBasic=c=>isPokemon(c)&&c.stage===C.Stage.BASIC;
const isTrainer=c=>c instanceof C.TrainerCard;
const status={
  'Dangerous Toxwhip':['CONFUSED','POISONED'],'Poison Horn':['POISONED'],'Venomous Impact':['POISONED'],
  'Heat Wave':['BURNED'],'Spore Ball':['ASLEEP'],'Perplexing Powder':['CONFUSED'],
  'Poisonous Whip':['POISONED'],'Singe':['BURNED'],'Suspicious Gas':['CONFUSED'],'Icy Wind':['ASLEEP']
};
const coinStatus={'Super Singe':'BURNED','Bubble':'PARALYZED','Bubble Beam':'PARALYZED'};
const coinBonus={'Frog Hop':60,'Heroic Punch':150,'Tumbling Attack':20};
const repeated={'Stompy Stomp':[2,20],'Hit Twice':[2,10],'Incessant Punching':[4,100],'Triple Strike':[3,10],'Double Scratch':[2,70]};
const repeatedUntil={'Rock Cannon':40,'Ball Roll':30};
const selfDamage={'Thunder':50,'Big Explosion':60,'Reckless Charge':10,'Thudding Press':30,'Monkey Beatdown':10,'Raging Punch':20};
const drawCounts={'Collect':1,'Package Deal':2,'Triple Draw':3};
const discardCounts={'Fire Blast':1,'Explosive Vortex':3,'Psyslash':2};
const millOpponent={'Mountain Mashing':1,'Mountain Ramming':1,'Mountain Chopping':2,'Hammer Arm':1};
const reduction={'Stiffen':30,'Shell Press':30,'Protect Charge':80};
const coinGuard=new Set(['Withdraw','Defensive Posture','Swim Freely']);
const switchSelf=new Set(['Teleportation Attack','Mach Turn','Twister Kick']);
const switchOpponent=new Set(['Whirlwind','Push Down']);
const forceSwitch=new Set(['Follow Me','Come Here Right Meow']);
const discardOpponent=new Set(['Acid Spray','Vaporize','Hyper Beam','Destructive Flame','Tentacular Return']);
const healing={'Leech Seed':20,'Spiral Drain':30,'Draining Blade':30,'Sea Bathing':30,'Bubble Drain':30,'Rest':30};
const targetDamage={'Skill Dive':40,'Linear Attack':30,'Blazing Flight':120};
const recover={'Free Diving':[c=>basicEnergy(c,T.WATER),3],'Aquatic Rescue':[isPokemon,4], 'Junk Magnet':[c=>isTrainer(c)&&c.trainerType===C.TrainerType.ITEM,2]};
const handled=new Set([...Object.keys(status),...Object.keys(coinStatus),...Object.keys(coinBonus),...Object.keys(repeated),...Object.keys(repeatedUntil),...Object.keys(selfDamage),...Object.keys(drawCounts),...Object.keys(discardCounts),...Object.keys(millOpponent),...Object.keys(reduction),...coinGuard,...switchSelf,...switchOpponent,...forceSwitch,...discardOpponent,...Object.keys(healing),...Object.keys(targetDamage),...Object.keys(recover),
  'Agility','Rest','Growl','Blustery Wind','Burning Darkness',
  'Blazing Destruction','Brave Wing','Twin Cannons','Leaf Munch','Bye-Bye Flight','Nadir Needle','Call for Family','Fly','Gnaw the Wound','Second Bite','Beak Catch','Bind Down','Menacing Fangs','Charge','Rumble','Spike Rend','Fetch Family','Queen Press','Moon-Viewing Invitation','More Moon','Mirrored Flames','Lead','Friend Tackle','Spread Filaments','Overthink','Thrash','Rant and Rave','Raging Smash','Torrid Torrent','Dynamite Fang','Mind Jack','Dimensional Hand','Slow-Acting Acid','Tentacular Panic','Dynamic Roll','Rock Blaster','Big Yawn','Laid-Back Tackle','Ballistic Beak','Dual Splash','Gummy Press','Sticky Jail','Poltergeist','Hollow Dive','Thumpalanche','Salt Water','Bang Boom Chain','Psychic','Bone Throw','Boundless Power','Excited Punch','Tongue-Tied','Spinning Fumes','Charismatic Drill','Tactful Tangling','Blinding Ink','Aqua Horn','Swift','Psypower','Helpful Slash','Heart-Stopping Kiss','Electro Combo','Flare Combo','Reckless Throw','Gather the Crew','Rage','Splashy Splash','Hop on My Back','Colorful Friends','Fighting Whirlpool','Fighting Lightning','Fighting Blaze','Conversion 4','Aqua Split','Devolution Ray','Blizzard','Multishot Lightning','Aqua Slash','Dragon Pulse','Reflective Barrier','Genome Hacking']);

function* attack(store,state,e){
  const p=e.player,o=e.opponent,s=e.source,d=o.active,a=e.attack.name;
  const after=fn=>{(e.arenaAfter||=[]).push(fn);};
  const guard=(key,turn=state.turn+1)=>attackMark(store,state,e,s,key,turn);
  const debuff=(key,turn=state.turn+1)=>attackMark(store,state,e,d,key,turn);
  if(e.attack.text&&!handled.has(a))throw Error(`No rules implementation for ${a}.`);
  if(status[a])condition(store,state,e,d,...status[a]);
  if(coinStatus[a]&&(yield* flip(p)))condition(store,state,e,d,coinStatus[a]);
  if(coinBonus[a]&&(yield* flip(p)))e.damage+=coinBonus[a];
  if(repeated[a])e.damage=(yield* flips(p,repeated[a][0]))*repeated[a][1];
  if(repeatedUntil[a])e.damage=(yield* untilTails(p))*repeatedUntil[a];
  if(drawCounts[a])draw(store,state,p,drawCounts[a],a);
  if(healing[a])heal(store,state,p,s,healing[a]);
  if(selfDamage[a])after(function*(){damage(store,state,e,s,selfDamage[a]);});
  if(discardCounts[a])yield* discardEnergy(p,s,discardCounts[a]);
  if(millOpponent[a])o.deck.moveTo(o.discard,millOpponent[a]);
  if(reduction[a])guard(`reduce${reduction[a]}`);
  if(coinGuard.has(a)&&(yield* flip(p)))guard(a==='Swim Freely'?'immune':'shield');
  if(switchOpponent.has(a))after(function*(){yield* switchTo(o,o,undefined,{store,state,base:e});});
  if(forceSwitch.has(a)&&(a!=='Come Here Right Meow'||(yield* flip(p))))yield* switchTo(p,o,undefined,{store,state,base:e});
  if(discardOpponent.has(a)){
    if(!['Acid Spray','Destructive Flame'].includes(a)||(yield* flip(p))){
      const picked=yield* choose(p,d.energies,c=>a!=='Vaporize'||c.provides.includes(T.WATER),1,1,'Choose opposing Energy.');
      if(picked.length){const effect=new (a==='Tentacular Return'?C.MoveCardsEffect:C.DiscardCardsEffect)(e,picked,o.hand);effect.target=d;store.reduceEffect(state,effect);}
    }
  }
  if(recover[a]){const [filter,count]=recover[a];const selected=yield* choose(p,p.discard,filter,0,count,'Return cards to your hand.');p.discard.moveCardsTo(selected,p.hand);}
  if(targetDamage[a]){
    e.damage=0;
    if(a==='Blazing Flight')yield* discardEnergy(p,s,2,c=>c.provides.includes(T.FIRE));
    const allowed=a==='Blazing Flight'?o.bench.filter(x=>x.getPokemonCard()):occupied(o);
    const [chosen]=yield* target(p,o,allowed);
    if(chosen)after(function*(){damage(store,state,e,chosen,targetDamage[a],{weakness:chosen===o.active});});
  }
  switch(a){
    case 'Agility':if(yield* flip(p))guard('immune');break;
    case 'Rest':condition(store,state,e,s,'ASLEEP');break;
    case 'Growl':debuff('minus20');break;
    case 'Blustery Wind':if(state.players.some(x=>x.stadium.cards.length)&&(yield new C.ConfirmPrompt(p.id,'Discard the Stadium?')))for(const player of state.players)player.stadium.moveTo(player.discard);break;
    case 'Burning Darkness':e.damage+=(6-o.getPrizeLeft())*30;break;
    case 'Blazing Destruction':for(const player of state.players)player.stadium.moveTo(player.discard);break;
    case 'Brave Wing':if(s.damage)e.damage+=100;break;
    case 'Twin Cannons':{const chosen=yield* choose(p,p.hand,c=>basicEnergy(c,T.WATER),0,2,'Discard up to 2 Basic Water Energy.');p.hand.moveCardsTo(chosen,p.discard);e.damage=chosen.length*140;break;}
    case 'Leaf Munch':if(d.getPokemonCard().cardTypes.includes(T.GRASS))e.damage+=30;break;
    case 'Bye-Bye Flight':{const [chosen]=yield* target(p,o,o.bench.filter(x=>x.getPokemonCard()));if(chosen)after(function*(){const move=new C.MoveCardsEffect(e,[...chosen.pokemons.cards,...chosen.energies.cards,...chosen.trainers.cards],o.deck);move.target=chosen;store.reduceEffect(state,move);if(!move.preventDefault)chosen.clearEffects();yield* shuffle(o);s.moveTo(p.deck);s.clearEffects();yield* shuffle(p);});break;}
    case 'Nadir Needle':if(!p.hand.cards.length){e.damage+=120;condition(store,state,e,d,'PARALYZED','POISONED');}break;
    case 'Call for Family':yield* search(state,p,isBasic,2,{bench:true});break;
    case 'Fly':if(yield* flip(p))guard('immune');else e.damage=0;break;
    case 'Gnaw the Wound':e.damage+=d.damage;break;
    case 'Second Bite':e.damage+=d.damage*3;break;
    case 'Beak Catch':yield* search(state,p,()=>true,3,{reveal:false});break;
    case 'Bind Down':case 'Rumble':debuff('noRetreat');break;
    case 'Menacing Fangs':{const chosen=yield* choose(o,o.hand,()=>true,2,2,'Discard 2 cards from your hand.');o.hand.moveCardsTo(chosen,o.discard);break;}
    case 'Charge':yield* search(state,p,c=>basicEnergy(c,T.LIGHTNING),1,{attach:s});break;
    case 'Spike Rend':if(d.damage)e.damage+=100;break;
    case 'Fetch Family':case 'Hop on My Back':yield* search(state,p,isPokemon,a==='Fetch Family'?3:2);break;
    case 'Queen Press':guard('basicShield');break;
    case 'Moon-Viewing Invitation':yield* search(state,p,c=>c.name==='Clefairy',3,{bench:true});break;
    case 'More Moon':e.arenaExtraPrize=1;break;
    case 'Mirrored Flames':if(p.hand.cards.length===o.hand.cards.length)e.damage+=140;break;
    case 'Lead':yield* search(state,p,c=>isTrainer(c)&&c.trainerType===C.TrainerType.SUPPORTER,1);break;
    case 'Friend Tackle':if(p.supporter.cards.length)e.damage+=90;break;
    case 'Spread Filaments':yield* search(state,p,c=>isPokemon(c)&&c.cardTypes.includes(T.GRASS),yield* flips(p,2),{bench:true});break;
    case 'Perplexing Powder':o.arenaNoItemsTurn=state.turn+1;break;
    case 'Overthink':o.arenaTailsTurn=state.turn+1;break;
    case 'Thrash':if(yield* flip(p))e.damage+=20;else after(function*(){damage(store,state,e,s,20);});break;
    case 'Rant and Rave':condition(store,state,e,s,'CONFUSED');break;
    case 'Raging Smash':if(!s.specialConditions.includes(C.SpecialCondition.CONFUSED))e.damage=0;break;
    case 'Torrid Torrent':yield* attachFrom(p,p.discard,c=>basicEnergy(c,T.FIRE),2,[s]);break;
    case 'Dynamite Fang':yield* discardEnergy(p,s,2,c=>c.provides.includes(T.FIRE));break;
    case 'Mind Jack':e.damage+=o.bench.filter(x=>x.getPokemonCard()).length*30;break;
    case 'Slow-Acting Acid':debuff('acid');break;
    case 'Tentacular Panic':{const heads=yield* untilTails(p);e.damage=heads*90;if(!heads)condition(store,state,e,d,'CONFUSED');break;}
    case 'Dynamic Roll':guard('bonus120',state.turn+2);break;
    case 'Rock Blaster':e.ignoreResistance=true;break;
    case 'Sea Bathing':s.specialConditions=[];break;
    case 'Big Yawn':condition(store,state,e,s,'ASLEEP');condition(store,state,e,d,'ASLEEP');break;
    case 'Laid-Back Tackle':if(s.pokemonPlayedTurn===state.turn)e.damage=0;break;
    case 'Ballistic Beak':e.damage+=s.damage*3;break;
    case 'Dual Splash':{e.damage=0;const picked=yield* target(p,o,occupied(o),2,2,'Choose 2 Pokémon for Dual Splash.');after(function*(){for(const t of picked)damage(store,state,e,t,50,{weakness:t===o.active});});break;}
    case 'Gummy Press':debuff('retreatPlus1');break;
    case 'Sticky Jail':debuff('retreatPlus1');debuff('attackPlus1');break;
    case 'Poltergeist':yield* show(p,o.hand.cards,"Opponent's hand");e.damage=o.hand.cards.filter(isTrainer).length*50;break;
    case 'Hollow Dive':after(function*(){yield* counters(store,state,e,o.bench.filter(x=>x.getPokemonCard()),3);});break;
    case 'Thumpalanche':{const top=p.deck.top(5);p.deck.moveTo(p.discard,5);e.damage=top.filter(c=>isPokemon(c)&&c.retreat.length===4).length*80;break;}
    case 'Salt Water':{
      if(yield* flip(p)){
        const chosen=yield* search(state,p,c=>basicEnergy(c,T.WATER),2,{attach:s,message:'Salt Water: choose up to 2 Basic Water Energy from your deck to attach to Krabby.'});
        store.ruleNotice(state,p,s,a,chosen.length?`Heads! Attached ${chosen.length} Basic Water Energy to Krabby.`:'Heads! No Water Energy was attached.','heads');
      }else store.ruleNotice(state,p,s,a,'Tails — Salt Water only attaches Energy on heads.','tails');
      break;
    }
    case 'Bang Boom Chain':{const list=new C.CardList();const tools=occupied(p).flatMap(x=>x.getTools());list.cards=tools;const chosen=yield* choose(p,list,()=>true,0,tools.length,'Discard Pokémon Tools to add damage.');for(const c of chosen){const owner=occupied(p).find(x=>x.trainers.cards.includes(c));owner.trainers.moveCardTo(c,p.discard);}e.damage+=40*chosen.length;break;}
    case 'Psychic':e.damage+=d.energies.cards.reduce((n,c)=>n+(c.provideAmount||c.provides.length),0)*30;break;
    case 'Bone Throw':case 'Aqua Split':{const chosen=yield* target(p,o,o.bench.filter(x=>x.getPokemonCard()),a==='Bone Throw'?1:2,a==='Bone Throw'?1:2);after(function*(){for(const t of chosen)damage(store,state,e,t,30);});break;}
    case 'Boundless Power':case 'Aqua Slash':guard('noAttack',state.turn+2);break;
    case 'Excited Punch':guard('excited60',state.turn+2);break;
    case 'Tongue-Tied':debuff('noAttack');break;
    case 'Twister Kick':e.damage=0;after(function*(){for(const t of occupied(o))damage(store,state,e,t,10,{weakness:t===o.active});});break;
    case 'Spinning Fumes':case 'Blizzard':after(function*(){for(const t of o.bench.filter(x=>x.getPokemonCard()))damage(store,state,e,t,10);});break;
    case 'Charismatic Drill':if(p.supporter.cards.some(c=>c.name==="Giovanni's Charisma"))e.damage+=140;break;
    case 'Tactful Tangling':if(p.supporter.cards.some(c=>c.name==="Erika's Invitation"))e.damage+=60;break;
    case 'Blinding Ink':debuff('twoHeads');break;
    case 'Aqua Horn':e.damage+=s.energies.cards.filter(c=>c.provides.includes(T.WATER)).length*30;break;
    case 'Swift':e.ignoreWeakness=true;e.ignoreResistance=true;e.arenaIgnoreDefence=true;break;
    case 'Psypower':yield* counters(store,state,e,occupied(o),3);break;
    case 'Helpful Slash':yield* attachFrom(p,p.discard,c=>basicEnergy(c,T.GRASS),1,p.bench.filter(x=>x.getPokemonCard()),1);break;
    case 'Heart-Stopping Kiss':if(d.specialConditions.includes(C.SpecialCondition.ASLEEP)){const hp=new C.CheckHpEffect(o,d);store.reduceEffect(state,hp);const ko=new C.PutCountersEffect(e,hp.hp);ko.target=d;store.reduceEffect(state,ko);}break;
    case 'Electro Combo':if(p.bench.some(x=>name(x)==='Magmar'))e.damage+=40;break;
    case 'Flare Combo':if(p.bench.some(x=>name(x)==='Electabuzz'))e.damage+=80;break;
    case 'Reckless Throw':if(p.getPrizeLeft()>o.getPrizeLeft())e.damage+=90;break;
    case 'Gather the Crew':yield* search(state,p,isBasic,1,{bench:true});break;
    case 'Rage':e.damage+=s.damage;break;
    case 'Splashy Splash':draw(store,state,p,yield* untilTails(p),a);break;
    case 'Colorful Friends':yield* search(state,p,isPokemon,3,{differentTypes:true});break;
    case 'Fighting Whirlpool':case 'Fighting Lightning':case 'Fighting Blaze':if(d.getPokemonCard().tags.includes(C.CardTag.POKEMON_EX))e.damage+=90;break;
    case 'Conversion 4':{const types=['Grass','Fire','Water','Lightning','Psychic','Fighting','Darkness','Metal','Dragon'];const index=yield new C.SelectPrompt(p.id,'Choose the new Weakness.',types,{allowCancel:false});debuff(`weakness${index}`,0);break;}
    case 'Devolution Ray':after(function*(){const card=d.getPokemonCard();if(card&&card.stage!==C.Stage.BASIC&&d.pokemons.cards.length>1){const move=new C.MoveCardsEffect(e,[card],o.hand);move.target=d;store.reduceEffect(state,move);if(d.getPokemonCard()!==card)d.clearEffects();}});break;
    case 'Multishot Lightning':{const [chosen]=yield* target(p,o,o.bench.filter(x=>x.getPokemonCard()&&x.damage));if(chosen)after(function*(){damage(store,state,e,chosen,90);});break;}
    case 'Dragon Pulse':p.deck.moveTo(p.discard,2);break;
    case 'Reflective Barrier':guard('reflect');break;
    case 'Genome Hacking':{const card=d.getPokemonCard();if(card.attacks.every(x=>x.name==='Genome Hacking'))break;const copied=yield new C.ChooseAttackPrompt(p.id,'Choose an attack to copy.',[card],{allowCancel:false,blocked:card.attacks.filter(x=>x.name==='Genome Hacking').map(x=>({index:0,name:x.name}))});e.attack=copied;e.damage=Number(copied.damage.replace(/\D/g,''))||0;yield* attack(store,state,e);break;}
  }
  if(switchSelf.has(a))after(function*(){yield* switchTo(p,p);});
}
function* afterAttack(store,state,e){for(const fn of e.arenaAfter||[])yield* fn();}
module.exports={attack,afterAttack,handled};
