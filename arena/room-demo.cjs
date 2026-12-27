const {randomUUID} = require('node:crypto');
const {chooseDemoMove} = require('./demo-policy.cjs');
const Presentation=require('./presentation.cjs');

// The in-app practice seat uses only its private projection and the same room
// command validation as a phone. No hidden opponent hand or random outcomes.
function createRoomDemo(rooms, broadcast, delayMs = 900) {
  const pending = new Map(), blocked = new WeakMap(), turns = new WeakMap();
  let stopped = false;
  function schedule(room) {
    if (stopped || pending.has(room) || blocked.get(room) === room.revision) return;
    if(Presentation.waiting(room.match).length)return;
    const player = room.players.find(p => p.isDemo);
    if (!player || !room.players.some(p => !p.isDemo && p.online)) return;
    const identity = {role: 'player', playerId: player.id, player};
    const game = room.match?.view(player.id);
    let event, payload = {};
    if (!game) {if (player.ready) return; event = 'ready';}
    else if (game.phase === 'FINISHED') {if (room.replayPlayerIds.includes(player.id)) return; event = 'rematch';}
    else {
      try {
        const key = `${game.turn}:${game.activePlayer}`;
        let budget = turns.get(room);
        if (!budget || budget.match !== room.match || budget.key !== key) {
          budget = {match: room.match, key, count: 0,usedPowers:[]}; turns.set(room, budget);
        }
        const move=chooseDemoMove(game,player.id,{difficulty:room.challenge?'standard':room.opponentDifficulty||'standard',deckId:player.demoDeckId,usedPowers:budget.usedPowers});
        if(!move)return;
        payload = move.type !== 'resolve' && budget.count >= 24 && game.legalMoves?.canPass ? {type: 'pass'} : move;
        event = 'move';
      } catch {blocked.set(room, room.revision); return;}
    }
    const revision = room.revision;
    const timer = setTimeout(() => {
      pending.delete(room);
      if (stopped || !room.players.includes(player)) return;
      if (room.revision !== revision || !room.players.some(p => !p.isDemo && p.online)) {schedule(room); return;}
      try {
        rooms[event](room, identity, {...payload, revision, requestId: randomUUID()});
        if (event === 'move'){turns.get(room).count++;if(payload.type==='power')turns.get(room).usedPowers.push(`${payload.slot}:${payload.name}`);}
        broadcast(room);
      } catch {blocked.set(room, room.revision);}
    }, delayMs);
    timer.unref(); pending.set(room, timer);
  }
  function stop() {stopped = true; for (const timer of pending.values()) clearTimeout(timer); pending.clear();}
  return {schedule, stop};
}
module.exports = {createRoomDemo};
