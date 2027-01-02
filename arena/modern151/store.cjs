const H=require('./helpers.cjs');
const {C,slots,occupied,name,modern,has,error,run,flip,flips,choose,target,marked,heal}=H;
const {attack,afterAttack}=require('./attacks.cjs');
const {power,evolved,luckyPrize}=require('./abilities.cjs');
const {trainer,stadium,discardFossil}=require('./trainers.cjs');
const types=['GRASS','FIRE','WATER','LIGHTNING','PSYCHIC','FIGHTING','DARK','METAL','DRAGON'];
const ability=(slot,value)=>modern(slot)&&slot.getPokemonCard().powers.some(a=>a.name===value);
const energyCount=s=>s.energies.cards.reduce((n,c)=>n+(c.provideAmount||c.provides.length),0);
const tool=(s,n)=>s.trainers.cards.some(c=>c.modern151&&c.name===n);
const isModern=state=>state.rules.formatName==='Arena 151';
class ArenaStore extends C.Store {
  constructor(handler){super(handler);this.attackDamage=new WeakMap();}
  ruleNotice(state,owner,slot,name,message,coin){
    const card=slot.getPokemonCard();if(!card)return;
    this.log(state,C.GameLog.LOG_TEXT,{text:`${card.name} · ${name}: ${message}`,rule:{player:owner.id,card:card.fullName,pokemon:card.name,name,message,...(coin?{coin}:{})}});
  }
  prompt(state,prompts,then){
    if(isModern(state)&&prompts instanceof C.ChoosePrizePrompt){
      return super.prompt(state,prompts,prizes=>{
        const player=state.players.find(p=>p.id===prompts.playerId),cards=prizes.flatMap(p=>p.cards);
        prizes.forEach(p=>p.moveTo(player.hand));
        run(this,state,luckyPrize(this,state,player,cards),()=>then(prizes));
      });
    }
    return super.prompt(state,prompts,then);
  }
  reduceEffect(state,e){
    // Only live Matches install this callback; legal-move probes never capture events.
    if(this.onBattleEvent&&e instanceof C.AfterDamageEffect&&e.damage>0){
      const owner=C.StateUtils.findOwner(state,e.target),targetSlot=[owner.active,...owner.bench].indexOf(e.target);
      this.onBattleEvent({kind:'damage',turn:state.turn,player:e.player.id,target:owner.id,targetSlot,amount:e.damage,card:e.source.getPokemonCard()?.fullName,name:e.attack.name});
    }
    const counters=e instanceof C.PutCountersEffect&&this.onBattleEvent?{before:e.target.damage,player:e.player.id,target:C.StateUtils.findOwner(state,e.target).id}:null;
    const result=this.applyArenaEffect(state,e);
    if(counters&&e.target.damage>counters.before)this.onBattleEvent({kind:'counters',turn:state.turn,player:counters.player,target:counters.target,amount:e.target.damage-counters.before,name:e.attack.name});
    return result;
  }
  log(state,message,params,client){
    const result=super.log(state,message,params,client);
    if(this.onBattleEvent&&!client&&message===C.GameLog.LOG_PLAYER_USES_ATTACK)this.onBattleEvent({kind:'attack',turn:state.turn,player:state.players[state.activePlayer].id,name:params.attack});
    return result;
  }
  applyArenaEffect(state,e){
    if(!isModern(state))return super.reduceEffect(state,e);
    const base=()=>{
      const card=e instanceof C.KnockOutEffect?e.target.getPokemonCard():null;
      const hit=card&&this.attackDamage.get(e.target);
      // Only direct opposing attack damage can name a finisher. Checkup damage,
      // recoil, counters and abilities deliberately fall back to trainer portraits.
      const finishing=hit?.turn===state.turn&&state.phase===C.GamePhase.ATTACK&&hit.sourcePlayer!==e.player.id&&hit.sourceCard
        ?{sourcePlayer:hit.sourcePlayer,sourceCard:hit.sourceCard,attackName:hit.attackName}:{};
      const result=super.reduceEffect(state,e);
      if(card&&!e.target.getPokemonCard()&&this.onBattleEvent)this.onBattleEvent({kind:'knockout',turn:state.turn,player:C.StateUtils.getOpponent(state,e.player).id,target:e.player.id,card:card.fullName,name:card.name,...finishing});
      return result;
    },op=p=>C.StateUtils.getOpponent(state,p);
    if(e instanceof C.UseAttackEffect){
      if(state.turn===1)error('The player going first cannot attack on their first turn.');
      if(marked(e.source,'noAttack',state.turn))error('This Pokémon cannot attack this turn.');
      if(marked(e.source,'twoHeads',state.turn)){
        const cost=new C.CheckAttackCostEffect(e.player,e.attack,e.source);this.reduceEffect(state,cost);
        const energy=new C.CheckProvidedEnergyEffect(e.player,e.source);this.reduceEffect(state,energy);
        if(!C.StateUtils.checkEnoughEnergy(energy.energyMap,cost.cost))error('Not enough Energy for this attack.');
        if(e.source.specialConditions.some(s=>[C.SpecialCondition.ASLEEP,C.SpecialCondition.PARALYZED].includes(s)))error('This Pokémon cannot attack while Asleep or Paralyzed.');
        const store=this;
        return run(this,state,(function*(){if((yield* flips(e.player,2))===2)base();else store.reduceEffect(state,new C.EndTurnEffect(e.player));})());
      }
    }
    if(e instanceof C.CheckPokemonPlayedTurnEffect&&state.turn<=2){
      e.pokemonPlayedTurn=state.turn===2&&ability(e.target,'Evolutionary Advantage')?0:state.turn;
    }
    if(e instanceof C.CheckAttackCostEffect){
      if(ability(e.source,'Enthusiastic King')&&has(e.player,'Nidoqueen'))e.cost=[];
      if(marked(e.source,'attackPlus1',state.turn))e.cost.push(C.CardType.COLORLESS);
    }
    if(e instanceof C.CheckRetreatCostEffect){
      const s=e.player.active;
      if(marked(s,'retreatPlus1',state.turn))e.cost.push(C.CardType.COLORLESS);
      const floats=[['Ice Float',C.CardType.WATER],['Voltaic Float',C.CardType.LIGHTNING],['Flare Float',C.CardType.FIRE]];
      if(occupied(e.player).some(x=>ability(x,'Jet Cruise'))||floats.some(([a,t])=>ability(s,a)&&s.energies.cards.some(c=>c.provides.includes(t)))||tool(s,'Big Air Balloon')&&s.getPokemonCard().stage===C.Stage.STAGE_2)e.cost=[];
    }
    if(e instanceof C.RetreatEffect){
      if(e.player.active.getPokemonCard()?.hp&&e.player.active.getPokemonCard() instanceof C.TrainerCard||marked(e.player.active,'noRetreat',state.turn)||ability(op(e.player).active,'Primordial Tentacles'))error('This Pokémon cannot retreat right now.');
    }
    if(e instanceof C.CheckHpEffect&&ability(e.target,'Expanding Body')&&e.target.energies.cards.some(c=>c.energyType===C.EnergyType.SPECIAL))e.hp+=100;
    if(e instanceof C.CheckHpEffect&&!e.arenaShinyApplied){e.arenaShinyApplied=true;e.hp+=Math.max(0,require('../shiny-hp.cjs').bonusFor(e.target)-(e.target.getPokemonCard()?.shinyHpBonus||0));}
    if(e instanceof C.CheckPokemonStatsEffect){
      if(tool(e.target,'Protective Goggles')&&e.target.getPokemonCard().stage===C.Stage.BASIC)e.weakness=[];
      else for(let i=0;i<types.length;i++)if(marked(e.target,`weakness${i}`,0))e.weakness=e.weakness.map(w=>({...w,type:C.CardType[types[i]]}));
    }
    if(e instanceof C.PlayItemEffect&&e.player.arenaNoItemsTurn===state.turn)error('Item cards are blocked this turn.');
    if(e instanceof C.PlayStadiumEffect&&ability(op(e.player).active,'Helical Swell'))error('Antique Helix Fossil prevents playing a Stadium.');
    if(e instanceof C.AddSpecialConditionsEffect&&e.target.getPokemonCard() instanceof C.TrainerCard){e.preventDefault=true;return state;}
    // Attack effects that affect a Pokémon pass through these protections;
    // damage has its own, separate protection/reduction step below.
    if(e instanceof C.AbstractAttackEffect&&!(e instanceof C.DealDamageEffect)&&!(e instanceof C.ApplyWeaknessEffect)&&!(e instanceof C.PutDamageEffect)&&!(e instanceof C.AfterDamageEffect)){
      const owner=C.StateUtils.findOwner(state,e.target);
      if(owner!==e.player&&(ability(e.target,'Cocoon Cover')||ability(e.target,'Flare Veil')||marked(e.target,'immune',state.turn))){
        this.ruleNotice(state,owner,e.target,ability(e.target,'Cocoon Cover')?'Cocoon Cover':ability(e.target,'Flare Veil')?'Flare Veil':'Attack protection','Blocked an effect of the opposing attack.');e.preventDefault=true;return state;
      }
    }
    if(e instanceof C.PutDamageEffect&&e.damage>0){
      const owner=C.StateUtils.findOwner(state,e.target),defender=e.target,card=defender.getPokemonCard();
      if(owner!==e.player&&!e.attackEffect.arenaIgnoreDefence){
        const barrier=ability(defender,'Mimic Barrier')&&energyCount(defender)===energyCount(e.player.active),tera=card?.tera&&defender!==owner.active;
        if(marked(defender,'shield',state.turn)||marked(defender,'immune',state.turn)||marked(defender,'basicShield',state.turn)&&e.source.getPokemonCard()?.stage===C.Stage.BASIC||barrier||tera){
          this.ruleNotice(state,owner,defender,barrier?'Mimic Barrier':tera?'Tera protection':'Attack protection',`Prevented ${e.damage} attack damage.`);e.damage=0;
        }
        if(ability(defender,'Solid Shell')||ability(defender,'Domed Armor')){if(e.damage>0)this.ruleNotice(state,owner,defender,ability(defender,'Solid Shell')?'Solid Shell':'Domed Armor',`Reduced attack damage by ${Math.min(30,e.damage)}.`);e.damage-=30;}
        if(tool(defender,'Rigid Band')&&card?.stage===C.Stage.STAGE_1){if(e.damage>0)this.ruleNotice(state,owner,defender,'Rigid Band',`Reduced attack damage by ${Math.min(30,e.damage)}.`);e.damage-=30;}
        for(const amount of [30,80])if(marked(defender,`reduce${amount}`,state.turn))e.damage-=amount;
      }
      e.damage=Math.max(0,e.damage);
      if(e.damage>0&&owner!==e.player)this.attackDamage.set(defender,{turn:state.turn,base:e.attackEffect,source:e.source,sourcePlayer:e.player.id,sourceCard:e.source.getPokemonCard()?.fullName,attackName:e.attack.name});
    }
    // Damage modifiers apply only to an attack that actually deals damage to
    // the opposing Active, before Weakness. Targeted attacks use this path too.
    if(e instanceof C.DealDamageEffect&&e.damage>0&&e.target===e.opponent.active){
      if(marked(e.source,'bonus120',state.turn))e.damage+=120;
      if(marked(e.source,'excited60',state.turn)&&e.attack.name==='Excited Punch')e.damage+=60;
      if(name(e.source)==='Marowak')e.damage+=e.player.bench.filter(s=>ability(s,'Cheering Bone')).length*30;
      if(marked(e.source,'minus20',state.turn))e.damage=Math.max(0,e.damage-20);
    }
    if(e instanceof C.AttackEffect&&e.source.getPokemonCard()?.modern151)return run(this,state,attack(this,state,e));
    if(e instanceof C.AfterAttackEffect)return run(this,state,afterAttack(this,state,e.attackEffect));
    if(e instanceof C.PowerEffect&&e.card.modern151)return run(this,state,power(this,state,e));
    if(e instanceof C.TrainerEffect&&e.trainerCard.modern151){
      run(this,state,trainer(this,state,e));
      return base();
    }
    if(e instanceof C.UseStadiumEffect&&e.stadium.modern151){run(this,state,stadium(this,state,e));return base();}
    if(e instanceof C.UseTrainerInPlayEffect&&e.trainerCard.modern151)return run(this,state,discardFossil(this,state,e));
    if(e instanceof C.BetweenTurnsEffect){
      // Current TCG burn: always take 20, then flip to remove Burned.
      const p=e.player;
      if(p.active.specialConditions.includes(C.SpecialCondition.BURNED)){
        p.active.damage+=e.burnDamage;
        const store=this;run(this,state,(function*(){if(yield* flip(p))p.active.removeSpecialCondition(C.SpecialCondition.BURNED);})());
        e.burnFlipResult=true;
      }
    }
    if(e instanceof C.EndTurnEffect){
      const p=e.player;
      if(tool(p.active,'Leftovers'))heal(this,state,p,p.active,20);
      if(marked(p.active,'acid',state.turn)){
        p.active.damage+=120;
        p.active.marker.removeMarker(`151:acid:${state.turn}`);
      }
    }
    if(e instanceof C.KnockOutEffect){
      const hit=this.attackDamage.get(e.target);
      if(hit?.turn===state.turn&&state.phase===C.GamePhase.ATTACK){
        e.prizeCount+=hit.base.arenaExtraPrize||0;
        const raichu=occupied(e.player).filter(s=>s!==e.target&&ability(s,'Electrical Grounding'));
        if(raichu.length&&e.target.energies.cards.some(c=>c.provides.includes(C.CardType.LIGHTNING))){
          e.preventDefault=true;
          return run(this,state,(function*(){
            for(const s of raichu){
              if(!e.target.energies.cards.some(c=>c.provides.includes(C.CardType.LIGHTNING)))break;
              if(yield new C.ConfirmPrompt(e.player.id,'Use Electrical Grounding to save a Lightning Energy?')){
                const [c]=yield* choose(e.player,e.target.energies,c=>c.provides.includes(C.CardType.LIGHTNING),1,1,'Choose Lightning Energy.');
                if(c)e.target.energies.moveCardTo(c,s.energies);
              }
            }
            e.preventDefault=false;base();
          })());
        }
      }
    }
    const result=base();
    if(e instanceof C.PlayPokemonEffect&&e.pokemonCard.stage===C.Stage.BASIC)e.target.arenaAbilityTurns={};
    if(e instanceof C.EvolveEffect&&e.pokemonCard.modern151){run(this,state,evolved(this,state,e));if(this.onBattleEvent)this.onBattleEvent({kind:'evolve',turn:state.turn,player:e.player.id,card:e.pokemonCard.fullName,name:e.pokemonCard.name});}
    if(e instanceof C.ApplyWeaknessEffect&&!e.ignoreWeakness){
      const owner=C.StateUtils.findOwner(state,e.target),stats=new C.CheckPokemonStatsEffect(e.target);this.reduceEffect(state,stats);
      const sourceTypes=new C.CheckPokemonTypeEffect(e.source);this.reduceEffect(state,sourceTypes);
      if(e.target===owner.active&&occupied(e.player).some(s=>ability(s,'Ancient Way'))&&stats.weakness.some(w=>w.value===undefined&&sourceTypes.cardTypes.includes(w.type))){
        // The standard reducer applied ×2 and resistance. Add one more ×2
        // contribution so Weakness becomes ×4 without multiplying resistance.
        const resistance=e.ignoreResistance?0:stats.resistance.filter(r=>sourceTypes.cardTypes.includes(r.type)).reduce((n,r)=>n+r.value,0);
        e.damage=(e.damage-resistance)*2+resistance;
      }
    }
    if(e instanceof C.AfterDamageEffect&&e.damage>0){
      const owner=C.StateUtils.findOwner(state,e.target),s=e.target,store=this;
      if(owner!==e.player){
        if(s===owner.active&&(ability(s,'Counterattack')||marked(s,'reflect',state.turn))){
          if(ability(s,'Counterattack')){e.source.damage+=30;this.ruleNotice(state,owner,s,'Counterattack',`Placed 3 damage counters on ${e.source.getPokemonCard()?.name||'the attacker'}.`);}
          if(marked(s,'reflect',state.turn)){
            const reflected=new C.AttackEffect(owner,e.player,{name:'Reflective Barrier',cost:[],damage:'',text:''},s);
            const counters=new C.PutCountersEffect(reflected,e.damage);counters.target=e.source;
            this.reduceEffect(state,counters);
          }
        }
        const hp=new C.CheckHpEffect(owner,s);this.reduceEffect(state,hp);
        if(s.damage>=hp.hp&&ability(s,'Guts'))run(this,state,(function*(){const heads=yield* flip(owner);if(heads)s.damage=hp.hp-10;store.ruleNotice(state,owner,s,'Guts',heads?'Heads! Survived the knockout with 10 HP.':'Tails. Guts did not prevent the knockout.',heads?'heads':'tails');})());
        if(s.damage>=hp.hp&&s===owner.active&&ability(s,"Let's Have a Blast"))run(this,state,(function*(){const heads=yield* flip(owner);if(heads){const attackingHP=new C.CheckHpEffect(e.player,e.source);store.reduceEffect(state,attackingHP);e.source.damage=attackingHP.hp;}store.ruleNotice(state,owner,s,"Let's Have a Blast",heads?'Heads! The attacking Pokémon is also Knocked Out.':'Tails. The attacking Pokémon is not Knocked Out by this Ability.',heads?'heads':'tails');})());
      }
    }
    return result;
  }
}
module.exports={ArenaStore,isModern,ability};
