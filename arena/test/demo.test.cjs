const {test} = require('node:test');
const assert = require('node:assert/strict');
const {Match, C} = require('../engine.cjs');
const {chooseDemoMove} = require('../demo-policy.cjs');
const {startDemoPlayer} = require('../demo-player.cjs');
const {createArena} = require('../server.cjs');
const {io} = require('socket.io-client');
const {randomUUID} = require('node:crypto');

function rng(seed) { return max => {seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % max;}; }
test('demo policy completes games using private projections of each supported deck', () => {
  let attacks = 0, payments = 0, prizes = 0;
  for (const [seed, decks] of [[13, ['ember', 'tide']], [23, ['tide', 'ember']], [31, ['ember', 'ember']], [47, ['tide', 'tide']]]) {
    const match = new Match([{id: 1, name: 'A', deck: decks[0]}, {id: 2, name: 'B', deck: decks[1]}], rng(seed));
    let steps = 0;
    while (match.state.phase !== C.GamePhase.FINISHED && steps++ < 1600) {
      const prompt = match.state.prompts.find(p => p.result === undefined);
      const id = prompt?.playerId || match.state.players[match.state.activePlayer].id;
      const view = JSON.parse(JSON.stringify(match.view(id)));
      assert.equal(view.players.find(p => p.id !== id).hand, undefined);
      const move = chooseDemoMove(view, id);
      assert.ok(move, `seed ${seed} needs a move at step ${steps}`);
      attacks += move.type === 'attack';
      payments += view.prompts[0]?.type === 'Choose energy'||view.prompts[0]?.type==='Choose cards'&&/discard/i.test(view.prompts[0].message)&&move.result?.length>0;
      prizes += view.prompts[0]?.type === 'Choose prize';
      match.act(id, move);
    }
    assert.equal(match.state.phase, C.GamePhase.FINISHED, `seed ${seed} must finish`);
    assert.equal(chooseDemoMove(match.view(1), 1), null);
  }
  assert.ok(attacks && payments && prizes);
});

test('demo socket joins, readies, handles only its setup and reconnects to its seat', async t => {
  const arena = createArena({port: 0, host: '127.0.0.1'});
  const {port} = await arena.start();
  const url = `http://127.0.0.1:${port}`, clients = [];
  let demo;
  t.after(async () => {demo?.stop(); clients.forEach(c => c.disconnect()); await arena.close();});
  const rpc = (socket, event, payload = {}) => new Promise((resolve, reject) => socket.timeout(3000).emit(event, payload, (error, reply) => {
    if (error || !reply?.ok) reject(error || new Error(reply?.error)); else resolve(reply);
  }));
  async function connect() {
    const socket = io(url, {transports: ['websocket'], autoConnect: false}); clients.push(socket);
    await new Promise((resolve, reject) => {socket.once('connect', resolve); socket.once('connect_error', reject); socket.connect();});
    return socket;
  }
  async function waitFor(check) {
    const deadline = Date.now() + 4000;
    while (!check()) {if (Date.now() > deadline) throw new Error('Demo did not reach expected state.'); await new Promise(r => setTimeout(r, 10));}
  }
  const host = await connect(), human = await connect();
  const hosted = await rpc(host, 'host');
  await rpc(human, 'join', {code: hosted.code, name: 'Human', deck: 'tide', joinKey: randomUUID()});
  demo = startDemoPlayer({server: url, code: hosted.code, delayMs: 5, log() {}});
  await waitFor(() => demo.getState()?.players.find(p => p.name === 'Arena Demo')?.ready);
  assert.equal(demo.getState().playerId, 2);
  assert.equal(demo.getState().game, null);
  await rpc(human, 'ready');
  await waitFor(() => demo.getState()?.game?.waitingFor.includes(1) && !demo.getState()?.game?.waitingFor.includes(2));
  const game = demo.getState().game;
  assert.equal(game.players[0].hand, undefined);
  assert.ok(game.players[1].hand.length >= 7);
  demo.socket.disconnect(); demo.socket.connect();
  await waitFor(() => demo.socket.connected && demo.getState().players.find(p => p.id === 2)?.online);
  assert.equal(arena.rooms.get(hosted.code).players.length, 2);
  assert.equal(demo.getState().playerId, 2);
  // A real demo socket accepts a human's replay vote and stays in its existing seat.
  const room=arena.rooms.get(hosted.code);
  room.match.state.phase=C.GamePhase.FINISHED;
  await rpc(human,'rematch');
  await waitFor(()=>demo.getState()?.game?.phase==='SETUP'&&room.replayPlayerIds.length===0);
  assert.equal(room.players.length,2);
  assert.equal(demo.getState().playerId,2);
});
