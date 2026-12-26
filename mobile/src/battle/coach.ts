import type {Game} from '../types';
// No catalog, deck order, opponent hand, server state or network access is used.
export function coachTip(game:Game,playerId:number):string|null{
 const me=game.players.find(p=>p.id===playerId);if(!me?.hand||game.phase==='FINISHED')return null;
 const prompt=game.prompts[0];
 if(prompt){if(prompt.type==='Choose prize')return 'Choose a face-down Prize card. Its identity is revealed after you choose.';if(prompt.type==='Choose cards')return `Tap ${prompt.min===prompt.max?prompt.min:`${prompt.min}–${prompt.max}`} cards, then confirm. Only the cards shown in this choice are available.`;if(prompt.type==='Choose pokemon')return 'Choose a highlighted Pokémon. Check its attached Energy and HP before confirming.';return 'Complete the choice shown before making another move.';}
 if(game.phase!=='PLAYER_TURN'||game.activePlayer!==playerId||game.waitingFor.length)return 'Your opponent is playing. You can inspect your own cards while you wait.';
 const legal=game.legalMoves;if(!legal)return null;
 const evolution=legal.plays.find(p=>me.hand![p.handIndex]?.evolvesFrom);
 if(evolution){const c=me.hand[evolution.handIndex];return `${c.name} can evolve ${c.evolvesFrom} now. Drag it onto a highlighted matching Pokémon.`;}
 const energy=legal.plays.find(p=>me.hand![p.handIndex]?.kind==='ENERGY');
 if(energy)return `You can attach ${me.hand[energy.handIndex].name}. Match the attack’s Energy symbols; normally you attach once per turn.`;
 if(legal.attacks.length)return `${legal.attacks[0]} is legal now. Tap your Active Pokémon to read its effect. Attacking ends your turn.`;
 if(legal.benchAttacks?.length)return `${legal.benchAttacks[0].name} can attack from the Bench. Tap that Pokémon to read the move.`;
 if(legal.powers?.length)return `${legal.powers[0].name} is available. An Ability normally lets you keep playing afterwards.`;
 const basic=legal.plays.find(p=>me.hand![p.handIndex]?.kind==='POKEMON');
 if(basic)return `You can put ${me.hand[basic.handIndex].name} on your Bench. A backup gives you another Pokémon after a knockout.`;
 const trainer=legal.plays.find(p=>me.hand![p.handIndex]?.kind==='TRAINER');
 if(trainer)return `${me.hand[trainer.handIndex].name} is playable. Read its effect before spending it; a Supporter is normally limited to one per turn.`;
 if(legal.retreat.length)return 'Retreat is available. Check the Energy cost and whether your benched Pokémon can attack before switching.';
 return legal.canPass?'No attack is ready. Check your Energy costs, then end your turn when you have finished playing.':null;
}
