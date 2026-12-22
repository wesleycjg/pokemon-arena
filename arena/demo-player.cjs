const {randomUUID} = require('node:crypto');
const {parseArgs} = require('node:util');
const {io} = require('socket.io-client');
const {chooseDemoMove} = require('./demo-policy.cjs');

function startDemoPlayer({server, code, deck = 'ember', name = 'Arena Demo', delayMs = 900, log = console.log}) {
  const socket = io(server, {transports: ['websocket'], autoConnect: false, reconnection: true});
  const joinKey = randomUUID();
  let session, state, timer, busy = false, authorized = false, stopped = false, blockedRevision = null;
  let turnKey, actionsThisTurn = 0;
  function rpc(event, payload) {
    return new Promise((resolve, reject) => socket.timeout(10000).emit(event, payload, (error, result) => {
      if (error) reject(new Error('Arena connection timed out.'));
      else if (!result?.ok) reject(new Error(result?.error || 'Demo move failed.'));
      else resolve(result);
    }));
  }
  function schedule() {
    if (timer || busy || stopped || !authorized || !socket.connected || !state || blockedRevision === state.revision) return;
    const seat = state.players.find(p => p.id === state.playerId);
    if (!seat) return;
    if (state.game?.phase === 'FINISHED' && (!state.canReplayFromPhone || state.replayPlayerIds?.includes(state.playerId))) return;
    if (state.game && state.game.phase !== 'FINISHED' && !state.game.prompts.length &&
      (state.game.phase !== 'PLAYER_TURN' || state.game.activePlayer !== state.playerId || state.game.waitingFor.length)) return;
    if (!state.game && seat.ready) return;
    timer = setTimeout(step, delayMs);
  }
  async function step() {
    timer = null;
    if (busy || stopped || !authorized || !socket.connected || !state) return;
    const revision = state.revision;
    busy = true;
    try {
      if (state.game?.phase === 'FINISHED') {
        await rpc('rematch', {});
        log('Demo ready for a replay. Choose Replay on your phone.');
      } else if (!state.game) {
        await rpc('ready', {});
        log(`Demo ready in room ${code}. Waiting for your phone.`);
      } else {
        const key = `${state.game.phase}:${state.game.turn}:${state.game.activePlayer}`;
        if (key !== turnKey) { turnKey = key; actionsThisTurn = 0; }
        let move = chooseDemoMove(state.game, state.playerId);
        if (!move) return;
        // Keep a practice turn bounded if a future card creates a repeatable loop.
        if (move.type !== 'resolve' && actionsThisTurn >= 24 && state.game.legalMoves?.canPass) move = {type: 'pass'};
        await rpc('move', {...move, revision, requestId: randomUUID()});
        actionsThisTurn++;
        log(`Demo: ${move.type}${move.name ? ` ${move.name}` : ''}.`);
      }
    } catch (error) {
      blockedRevision = revision;
      log(`Demo paused: ${error.message}`);
    } finally { busy = false; schedule(); }
  }
  socket.on('state', next => { state = next; schedule(); });
  socket.on('connect', async () => {
    try {
      if (session) await rpc('resume', session);
      else {
        const result = await rpc('join', {code, name, deck, joinKey});
        session = {code: result.code, token: result.token};
      }
      authorized = true; blockedRevision = null;
      log(`Demo connected to room ${code}.`); schedule();
    } catch (error) { log(`Cannot join demo: ${error.message}`); stop(); }
  });
  socket.on('disconnect', () => { authorized = false; clearTimeout(timer); timer = null; });
  socket.on('connect_error', error => log(`Demo reconnecting: ${error.message}`));
  function stop() { stopped = true; clearTimeout(timer); timer = null; socket.removeAllListeners(); socket.disconnect(); }
  socket.connect();
  return {socket, stop, getState: () => state};
}

if (require.main === module) {
  const {values} = parseArgs({options: {room: {type: 'string'}, server: {type: 'string', default: 'http://127.0.0.1:3000'},
    deck: {type: 'string', default: 'ember'}, name: {type: 'string', default: 'Arena Demo'}}});
  const code = (values.room || '').trim().toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(code) || !['ember', 'tide'].includes(values.deck)) {
    console.error('Usage: node arena/demo-player.cjs --room ABC234 [--server http://127.0.0.1:3000] [--deck ember|tide]');
    process.exit(1);
  }
  const demo = startDemoPlayer({server: values.server, code, deck: values.deck, name: values.name});
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {demo.stop(); process.exit(0);});
}
module.exports = {startDemoPlayer};
