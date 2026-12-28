const express = require('express');
const { createServer } = require('node:http');
const { networkInterfaces } = require('node:os');
const path = require('node:path');
const QRCode = require('qrcode');
const { Server } = require('socket.io');
const { Rooms } = require('./rooms.cjs');
const { DECKS, explain, catalog } = require('./engine.cjs');
const { createRoomDemo } = require('./room-demo.cjs');
const {CollectionStore}=require('./collection.cjs');
const trustedDisplay=(address,provided,expected)=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address)||!!expected&&provided===expected;

function createArena({ port = Number(process.env.PORT || 3000), host = process.env.HOST || '0.0.0.0', demoDelayMs = 900, collections=null, displayToken='',expeditionProvider=null,breedingProvider=null } = {}) {
  const app = express();
  const http = createServer(app);
  const rooms = new Rooms({collections});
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
    phonePlay: !!collections,
    decks: DECKS.map(({ cards, ...d }) => ({ ...d, count: cards.length })),
    addresses: process.env.ARENA_ORIGIN ? [process.env.ARENA_ORIGIN] : addresses()
  }));
  app.get('/api/catalog', (_req,res)=>res.json(catalog()));
  app.use(express.json({limit:'64kb'}));
  const claims=new Map();
  function collectionRoute(handler){return (req,res)=>{res.set('Cache-Control','no-store');try{if(!collections)throw Error('This arena needs the collections update.');res.json(handler(req));}catch(e){res.status(['DECK_CONFLICT','DEFAULT_DECK_CONFLICT'].includes(e.code)?409:400).json({error:e.message,...(e.code==='DECK_CONFLICT'?{code:e.code,currentDeck:e.currentDeck}:e.code==='DEFAULT_DECK_CONFLICT'?{code:e.code,currentDefaultDeckId:e.currentDefaultDeckId}:{})});}};}
  const account=req=>collections.identify(String(req.headers.authorization||'').replace(/^Bearer /,''));
  app.get('/api/profiles',collectionRoute(()=>({profiles:collections.profiles()})));
  app.post('/api/profiles/pair',collectionRoute(req=>{const key=req.ip,now=Date.now();if(claims.size>1000)for(const [address,times] of claims)if(times.at(-1)<now-60000)claims.delete(address);const recent=(claims.get(key)||[]).filter(t=>now-t<60000);if(recent.length>=8)throw Error('Wait a minute before trying another pairing code.');recent.push(now);claims.set(key,recent);return collections.claim(req.body.profileId,req.body.code);}));
  app.get('/api/collection',collectionRoute(req=>collections.summary(account(req).id)));
  app.post('/api/collection/buy',collectionRoute(req=>{const {id}=account(req),pack=collections.buy(id,req.body.tier,req.body.requestId);return {pack,profile:collections.summary(id)};}));
  app.post('/api/collection/open',collectionRoute(req=>{const {id}=account(req),receipt=collections.open(id,req.body.packId);return {receipt,profile:collections.summary(id)};}));
  app.post('/api/collection/decks',collectionRoute(req=>collections.saveDeck(account(req).id,req.body.deck,req.body.expected)));
  app.post('/api/collection/default-deck',collectionRoute(req=>collections.setDefaultDeck(account(req).id,req.body)));
  app.post('/api/collection/profile',collectionRoute(req=>collections.saveProfile(account(req).id,req.body)));
  app.post('/api/collection/wishlist',collectionRoute(req=>collections.setWish(account(req).id,req.body)));
  require('./expedition-api.cjs').install(app,collections,account,collectionRoute,expeditionProvider);
  require('./breeding-api.cjs').install(app,collections,account,collectionRoute,breedingProvider);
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
    on('host', payload => {
      if(socket.data.identity?.role==='host')return {code:socket.data.room.code,token:socket.data.room.hostToken,role:'host'};
      const room = rooms.create({trustedHost:trustedDisplay(socket.handshake.headers['x-forwarded-for']?'proxied':socket.conn.remoteAddress,payload.displayToken,displayToken)});
      attach(socket, room, rooms.identify(room, room.hostToken));
      return { code: room.code, token: room.hostToken, role: 'host' };
    });
    on('join', payload => {
      const room = rooms.get(payload.code);
      if(collections&&!payload.profileToken)throw Error('Pair your trainer profile before joining the arena.');
      if(collections&&payload.profileToken){const profile=collections.identify(payload.profileToken);if(room.players.some(p=>p.profileId===profile.id&&p.joinKey!==payload.joinKey))throw Error('That trainer already has a seat in this room.');}
      const player = rooms.join(room, payload.name, payload.deck, payload.joinKey);
      if(collections&&payload.profileToken&&!player.profileId)rooms.linkProfile(room,rooms.identify(room,player.token),payload.profileToken);
      attach(socket, room, rooms.identify(room, player.token));
      return { code: room.code, token: player.token, role: 'player' };
    });
    on('createPhone', payload => {
      if(socket.data.room){
        const {room,identity}=socket.data;
        if(room.presentation==='phone'&&identity?.role==='player'&&collections?.identify(payload.profileToken)?.id===identity.player.profileId)
          return {code:room.code,token:identity.player.token,role:'player'};
        throw Error('Leave your current room before starting phone play.');
      }
      const {room,player} = rooms.createPhone(payload.profileToken,payload.joinKey);
      attach(socket,room,rooms.identify(room,player.token));
      return {code:room.code,token:player.token,role:'player'};
    });
    on('resume', payload => {
      const room = rooms.get(payload.code);
      const identity=rooms.identify(room, payload.token);rooms.completeResults(room);
      attach(socket, room, identity);
      return {};
    });
    on('profile',payload=>{const {room,identity}=socket.data;if(!room||!identity)throw Error('Join a room first.');rooms.linkProfile(room,identity,payload.token);broadcast(room);return {};});
    for (const event of ['ready', 'move', 'rematch', 'lobby', 'configure', 'demo', 'challenge', 'testDeck', 'league', 'opponent', 'concede']) on(event, payload => {
      const { room, identity } = socket.data;
      if (!room || !identity) throw new Error('Join a room first.');
      rooms[event](room, identity, payload);
      broadcast(room);
      return {};
    });
    on('kick',payload=>{
      const {room,identity}=socket.data;
      if(!room||!identity)throw Error('Join a room first.');
      const seatId=rooms.kick(room,identity,payload);
      for(const client of io.sockets.sockets.values()){
        if(client.data.room===room&&client.data.identity?.role==='player'&&client.data.identity.player.seatId===seatId){
          client.data.room=null;client.data.identity=null;
          client.emit('seat-ended',{reason:'removed',message:'You were removed from the room. Your cards, decks and points are unchanged.'});
        }
      }
      broadcast(room);return {};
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
  const directory=process.env.ARENA_DATA||path.join(require('node:os').homedir(),'.local/share/pokemon-arena/data');
  const {existsSync,readFileSync}=require('node:fs');
  if(process.env.ARENA_REQUIRE_EXISTING_DATA==='1'&&!existsSync(path.join(directory,'collection.sqlite')))throw Error('The persistent collection database is missing; restore or initialise it before starting this service.');
  const collections=new CollectionStore({file:path.join(directory,'collection.sqlite'),pairingFile:path.join(directory,'profile-pairing.json')});
  const displayToken=process.env.ARENA_DISPLAY_TOKEN_FILE?readFileSync(process.env.ARENA_DISPLAY_TOKEN_FILE,'utf8').trim():'';
  if(process.env.ARENA_DISPLAY_TOKEN_FILE&&!/^[a-f0-9]{64}$/.test(displayToken))throw Error('Invalid display credential file.');
  const arena = createArena({collections,displayToken,breedingProvider:require('./breeding-api.cjs').loadProvider()});
  const rewards=require('./pip-rewards.cjs').startPipRewards(collections);
  arena.start().then(({ port }) => {
    console.log(`Pokémon Arena ready. TV: http://localhost:${port}/tv`);
    console.log('Join using the Pokémon Arena iPhone app on the same home network.');
  }).catch(error => { console.error(`Cannot start arena: ${error.message}`); process.exit(1); });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {rewards.stop();arena.close().then(() => process.exit(0));});
}
module.exports = { createArena, trustedDisplay };
