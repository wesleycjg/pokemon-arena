const { randomInt, randomUUID } = require('node:crypto');
const { Match, DECKS } = require('./engine.cjs');
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

class Rooms {
  constructor() { this.rooms = new Map(); }
  create() {
    this.expire();
    if (this.rooms.size >= 16) throw new Error('Too many rooms. Restart the server to clear old games.');
    let code;
    do { code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''); }
    while (this.rooms.has(code));
    const room = { code, hostToken: randomUUID(), players: [], match: null, revision: 0,
      updated: Date.now(), hostOnline: 0, replayPlayerIds: [] };
    this.rooms.set(code, room);
    return room;
  }
  expire() {
    for (const [code, room] of this.rooms) {
      if (!room.hostOnline && !room.players.some(p => p.online) && Date.now() - room.updated > 12 * 60 * 60 * 1000) this.rooms.delete(code);
    }
  }
  get(code) {
    if (typeof code !== 'string') throw new Error('Enter the room code on your TV.');
    const room = this.rooms.get(code.toUpperCase());
    if (!room) throw new Error('Room not found. Check the code on your TV.');
    return room;
  }
  identify(room, token) {
    if (typeof token !== 'string') throw new Error('Please join the room again.');
    if (token === room.hostToken) return { role: 'host', playerId: null };
    const player = room.players.find(p => p.token === token);
    if (!player) throw new Error('Your session has expired. Please join again.');
    return { role: 'player', playerId: player.id, player };
  }
  join(room, name, deck, joinKey) {
    if (typeof joinKey !== 'string' || joinKey.length < 16 || joinKey.length > 100) throw new Error('Please start joining again.');
    const existing = room.players.find(p => p.joinKey === joinKey);
    if (existing) return existing;
    if (room.players.length >= 2 || room.match) throw new Error('Both seats are taken. Use your original phone tab to reconnect.');
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 24) throw new Error('Enter a name of 1–24 characters.');
    if (!DECKS.some(d => d.id === deck)) throw new Error('Choose a starter deck.');
    const player = { id: room.players.length + 1, name: name.trim(), deck, joinKey, token: randomUUID(),
      ready: false, online: 0, requests: new Map() };
    room.players.push(player);
    room.updated = Date.now();
    return player;
  }
  ready(room, identity) {
    if (identity.role !== 'player') throw new Error('Join from a phone to play.');
    if (room.match) return;
    identity.player.ready = true;
    if (room.players.length === 2 && room.players.every(p => p.ready)) room.match = new Match(room.players);
    room.revision++;
    room.updated = Date.now();
  }
  move(room, identity, input) {
    if (identity.role !== 'player' || !room.match) throw new Error('The match has not started.');
    if (!input || typeof input !== 'object' || typeof input.requestId !== 'string' || input.requestId.length > 100) throw new Error('Invalid move.');
    if (identity.player.requests.has(input.requestId)) return;
    if (input.revision !== room.revision) throw new Error('The board changed. Please try your move again.');
    room.match.act(identity.playerId, input);
    room.revision++;
    room.updated = Date.now();
    identity.player.requests.set(input.requestId, true);
    if (identity.player.requests.size > 200) identity.player.requests.delete(identity.player.requests.keys().next().value);
  }
  rematch(room, identity) {
    if (room.match && room.match.view().phase !== 'FINISHED') throw new Error('Finish this match first, or create a new room.');
    if (identity.role === 'player') {
      if (!room.match) throw new Error('Ready up for your next match.');
      if (room.replayPlayerIds.includes(identity.playerId)) return;
      const votes = [...room.replayPlayerIds, identity.playerId];
      if (room.players.length === 2 && room.players.every(player => votes.includes(player.id))) {
        const next = new Match(room.players);
        room.match = next;
        room.replayPlayerIds = [];
        for (const player of room.players) player.requests.clear();
      } else room.replayPlayerIds = votes;
    } else if (identity.role === 'host') {
      room.match = null;
      room.replayPlayerIds = [];
      for (const player of room.players) { player.ready = false; player.requests.clear(); }
    } else throw new Error('Join a room first.');
    room.revision++;
    room.updated = Date.now();
  }
  view(room, identity) {
    return { code: room.code, role: identity.role, playerId: identity.playerId,
      revision: room.revision, hostOnline: room.hostOnline > 0, canReplayFromPhone: true, replayPlayerIds: [...room.replayPlayerIds],
      players: room.players.map(p => ({ id: p.id, name: p.name, deck: p.deck, ready: p.ready, online: p.online > 0 })),
      game: room.match?.view(identity.playerId) || null };
  }
}
module.exports = { Rooms };
