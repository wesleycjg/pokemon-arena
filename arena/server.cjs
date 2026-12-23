const express = require('express');
const { createServer } = require('node:http');
const { networkInterfaces } = require('node:os');
const path = require('node:path');
const QRCode = require('qrcode');
const { Server } = require('socket.io');
const { Rooms } = require('./rooms.cjs');
const { DECKS, explain, catalog } = require('./engine.cjs');
const { createRoomDemo } = require('./room-demo.cjs');

function createArena({ port = Number(process.env.PORT || 3000), host = process.env.HOST || '0.0.0.0', demoDelayMs = 900 } = {}) {
  const app = express();
  const http = createServer(app);
  const rooms = new Rooms();
  const io = new Server(http, { maxHttpBufferSize: 16 * 1024, allowRequest(req, callback) {
    // iPhone Safari and the TV use one origin. No cross-site controller connections.
    const origin = req.headers.origin;
    try { callback(null, !origin || new URL(origin).host === req.headers.host); }
    catch { callback(null, false); }
  } });
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'no-referrer');
    res.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' blob: ws: wss:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
    next();
  });
  const addresses = () => Object.values(networkInterfaces()).flat()
    .filter(a => a && a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))
    .map(a => `http://${a.address}:${http.address()?.port || port}`);
  app.get('/api/info', (_req, res) => res.json({
    decks: DECKS.map(({ cards, ...d }) => ({ ...d, count: cards.length })),
    addresses: process.env.ARENA_ORIGIN ? [process.env.ARENA_ORIGIN] : addresses()
  }));
  app.get('/api/catalog', (_req,res)=>res.json(catalog()));
  app.get('/health', (_req, res) => res.json({ ok: true }));
  app.get('/join-qr', async (req, res) => {
    try {
      rooms.get(req.query.code);
      const origin = new URL(String(req.query.origin));
      if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password) throw new Error();
      const target = new URL('pokemonarena://join');
      target.searchParams.set('server', origin.origin);
      target.searchParams.set('room', String(req.query.code).toUpperCase());
      res.type('svg').send(await QRCode.toString(target.href, { type: 'svg', margin: 2, width: 220 }));
    } catch { res.status(400).send('Invalid room link.'); }
  });
  app.use(express.static(path.join(__dirname, 'public')));
  app.get('/tv', (_req, res) => res.sendFile('index.html', {root:path.join(__dirname,'public')}));
  const demo = createRoomDemo(rooms, broadcast, demoDelayMs);

  function broadcast(room) {
    for (const socket of io.sockets.sockets.values()) {
      if (socket.data.room === room) socket.emit('state', rooms.view(room, socket.data.identity));
    }
    demo.schedule(room);
  }
  function detach(socket) {
    const { room, identity } = socket.data;
    if (!room || !identity) return;
    if (identity.role === 'host') room.hostOnline = Math.max(0, room.hostOnline - 1);
    else identity.player.online = Math.max(0, identity.player.online - 1);
    room.updated = Date.now();
    socket.data.room = null;
    socket.data.identity = null;
    broadcast(room);
  }
  function attach(socket, room, identity) {
    detach(socket);
    socket.data.room = room;
    socket.data.identity = identity;
    if (identity.role === 'host') room.hostOnline++;
    else identity.player.online++;
    broadcast(room);
  }

  io.on('connection', socket => {
    let windowStart = Date.now(), messages = 0;
    function on(name, handler) {
      socket.on(name, (payload, ack) => {
        if (typeof ack !== 'function') return;
        try {
          if (Date.now() - windowStart > 10000) { windowStart = Date.now(); messages = 0; }
          if (++messages > 80) throw new Error('Too many requests. Wait a moment.');
          const result = handler(payload || {});
          ack({ ok: true, ...result });
        } catch (error) {
          const text = explain(error.message);
          ack({ ok: false, error: text || 'That move could not be completed.' });
          if (socket.data.room) socket.emit('state', rooms.view(socket.data.room, socket.data.identity));
        }
      });
    }
    on('host', () => {
      const room = rooms.create();
      attach(socket, room, rooms.identify(room, room.hostToken));
      return { code: room.code, token: room.hostToken, role: 'host' };
    });
    on('join', payload => {
      const room = rooms.get(payload.code);
      const player = rooms.join(room, payload.name, payload.deck, payload.joinKey);
      attach(socket, room, rooms.identify(room, player.token));
      return { code: room.code, token: player.token, role: 'player' };
    });
    on('resume', payload => {
      const room = rooms.get(payload.code);
      attach(socket, room, rooms.identify(room, payload.token));
      return {};
    });
    for (const event of ['ready', 'move', 'rematch', 'lobby', 'configure', 'demo', 'concede']) on(event, payload => {
      const { room, identity } = socket.data;
      if (!room || !identity) throw new Error('Join a room first.');
      rooms[event](room, identity, payload);
      broadcast(room);
      return {};
    });
    on('leave', () => {
      const {room, identity} = socket.data;
      if (!room || !identity) throw new Error('Join a room first.');
      rooms.leave(room, identity);
      for (const client of io.sockets.sockets.values()) {
        if (client.data.room === room && client.data.identity?.role === 'player' && client.data.identity.playerId === identity.playerId) {
          client.data.room = null; client.data.identity = null;
          if (client !== socket) client.emit('seat-ended');
        }
      }
      broadcast(room);
      return {};
    });
    socket.on('disconnect', () => detach(socket));
  });
  const cleanup = setInterval(() => rooms.expire(), 60000);
  cleanup.unref();
  return { app, http, io, rooms,
    start: () => new Promise((resolve, reject) => {
      http.once('error', reject);
      http.listen(port, host, () => { http.removeListener('error', reject); resolve(http.address()); });
    }),
    close: () => new Promise(resolve => { clearInterval(cleanup); demo.stop(); io.close(() => http.close(() => resolve())); }) };
}

if (require.main === module) {
  const arena = createArena();
  arena.start().then(({ port }) => {
    console.log(`Pokémon Arena ready. TV: http://localhost:${port}/tv`);
    console.log('Join using the Pokémon Arena iPhone app on the same home network.');
  }).catch(error => { console.error(`Cannot start arena: ${error.message}`); process.exit(1); });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => arena.close().then(() => process.exit(0)));
}
module.exports = { createArena };
