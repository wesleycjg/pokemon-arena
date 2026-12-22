/* The browser only receives a projection for its own seat, never the full match. */
const app = document.querySelector('#app');
const connection = document.querySelector('#connection');
const socket = io({ autoConnect: false });
const rolePath = 'host';
const storageKey = `arena-session-${rolePath}`;
let info, state, session, busy = false, selectedCard = null, promptSelections = [], promptId = null;
let toastTimer, lastLog = 0;
try { session = JSON.parse(localStorage.getItem(storageKey)); } catch { session = null; }
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const art = name => `/art/${encodeURIComponent(name)}`;
const titleCase = text => String(text || '').toLowerCase().replace(/\b\w/g, s => s.toUpperCase());
const energy = list => `<span class="energies">${list.map(type => `<span class="energy ${escape(type.toLowerCase())}" title="${escape(titleCase(type))}">${({FIRE:'F',WATER:'W',COLORLESS:'★'})[type] || type[0]}</span>`).join('')}</span>`;

function notify(text) {
  const el = document.querySelector('#toast');
  clearTimeout(toastTimer); el.textContent = text; el.hidden = false;
  toastTimer = setTimeout(() => { el.hidden = true; }, 5500);
}
function rpc(event, payload = {}) {
  return new Promise((resolve, reject) => {
    socket.timeout(8000).emit(event, payload, (error, result) => {
      if (error) reject(new Error('Connection interrupted. Reconnecting to your seat…'));
      else if (!result.ok) reject(new Error(result.error));
      else resolve(result);
    });
  });
}
async function perform(event, payload = {}) {
  if (busy || !socket.connected) return;
  busy = true;
  app.setAttribute('aria-busy', 'true');
  try {
    if (event === 'move') {
      payload.revision = state.revision;
      // randomUUID is unavailable on some HTTP LAN origins; this is only a deduplication ID.
      payload.requestId = `${socket.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }
    const result = await rpc(event, payload);
    if (event === 'host' || event === 'join') {
      session = { code: result.code, token: result.token };
      try { localStorage.setItem(storageKey, JSON.stringify(session)); } catch { notify('Keep this tab open: Safari could not save your session.'); }
    }
    if (event === 'move') { selectedCard = null; promptSelections = []; }
  } catch (error) { notify(error.message); }
  finally { busy = false; app.removeAttribute('aria-busy'); render(); }
}
function imageTag(name, className = '') {
  return `<img class="${className}" src="${art(name)}" alt="" loading="lazy">`;
}
function fixImages() {
  app.querySelectorAll('img').forEach(img => { img.onerror = () => { img.hidden = true; }; });
}
function hero() {
  return `<div class="hero-art"><div class="orbit"></div>${imageTag('Charmander.png', 'hero-fire')}${imageTag('Squirtle.png', 'hero-water')}<span class="hero-stamp">GOOD GAMES.<br>GREAT COMPANY.</span></div>`;
}
function home() {
  app.innerHTML = `<section class="welcome"><div><p class="eyebrow">YOUR LIVING ROOM. YOUR LEAGUE.</p><h1>A little friendly<br><em>competition.</em></h1><p class="intro">Two trainers. Two iPhone apps. One big-screen battle.<br>Your next Pokémon match starts here.</p><div class="home-actions"><a class="button primary" href="/tv">Open TV arena <span>↗</span></a><span class="small">Join with the Pokémon Arena iPhone app</span></div><p class="small">Same home network · Automatic rules · Two players</p></div>${hero()}</section><div class="steps"><span><b>01</b> Open the arena on your TV.</span><span><b>02</b> Join with your phones.</span><span><b>03</b> Pick a deck. Make your move.</span></div>`;
}
function entry() {
  if (location.pathname === '/') { home(); return; }
  app.innerHTML = `<section class="welcome"><div><p class="eyebrow">WELCOME TO BATTLE CLUB</p><h1>Tonight’s<br><em>main event.</em></h1><p class="intro">Open a room, grab your iPhones, and settle in.</p><button class="primary" data-action="host">Create a room →</button><p class="small">Keep this screen on the TV. Join with the Pokémon Arena app.</p></div>${hero()}</section>`;
}
function joiningAddress() {
  return ['localhost', '127.0.0.1', '::1', '[::1]'].includes(location.hostname)
    ? info.addresses[0] || location.origin : location.origin;
}
function seats() {
  return `<div class="seats">${[0,1].map(i => {
    const p = state.players[i];
    return `<div class="seat ${p ? 'occupied' : ''}"><span class="seat-number">0${i+1}</span><div><strong>${p ? escape(p.name) : 'Waiting for a trainer'}</strong><small>${p ? `${escape(info.decks.find(d => d.id === p.deck)?.name)} · ${p.ready ? 'Ready to play' : 'Choosing their moment'}` : 'Join from your iPhone'}</small></div><span class="presence ${p?.online ? 'online' : ''}">${p ? (p.online ? '●' : '○') : '+'}</span></div>`;
  }).join('')}</div>`;
}
function lobby() {
  if (state.role === 'host') {
    const origin = joiningAddress();
    app.innerHTML = `<div class="room-tools"><button class="light" data-action="new-room">New room</button></div><section class="lobby-layout"><div><p class="eyebrow">THE ARENA IS OPEN</p><h1>Bring your<br><em>best hand.</em></h1><p class="intro">Open Pokémon Arena on both iPhones.<br>Scan this code, choose a deck, and get ready.</p>${seats()}</div><aside class="join-ticket"><p class="eyebrow">YOUR ROOM CODE</p><div class="room-code">${state.code}</div><img class="qr" src="/join-qr?code=${state.code}&origin=${encodeURIComponent(origin)}" alt="Scan to join this room"><p>Scan inside the Pokémon Arena app</p><span class="ticket-rule"></span><small>Or enter this server address in the app</small><strong class="join-address">${escape(origin)}</strong>${info.addresses.length > 1 ? `<details><summary>Other network addresses</summary>${info.addresses.map(a=>`<p>${escape(a)}</p>`).join('')}</details>` : ''}</aside></section>`;
  }
}
function gameStatus() {
  const g = state.game;
  if (g.phase === 'FINISHED') return g.winner === 'draw' ? 'An even match.' : `${g.players.find(p=>p.id===g.winner)?.name || 'Nobody'} wins!`;
  if (g.phase === 'SETUP') return 'Choose your starting Pokémon';
  if (g.waitingFor.length) return `${g.waitingFor.map(id=>g.players.find(p=>p.id===id)?.name).join(' & ')}: make your choice`;
  return `${g.players.find(p=>p.id===g.activePlayer)?.name}’s turn`;
}
function bench(p) {
  return `<div class="bench">${p.bench.map((slot,i)=>`<div class="bench-slot">${slot.card ? `${imageTag(`${slot.card.name}.png`)}<strong>${escape(slot.card.name)}</strong><small>${slot.hp} HP · ${slot.energy.length} energy</small>` : `<span>＋</span><small>BENCH ${i+1}</small>`}</div>`).join('')}</div>`;
}
function fighter(p, side) {
  const s = p.active;
  const seat = state.players.find(x=>x.id===p.id);
  return `<section class="fighter ${side} ${seat.deck}"><div class="trainer-line"><span class="eyebrow">${p.id === 1 ? 'HOME' : 'AWAY'} TRAINER</span><h2>${escape(p.name)} <span class="presence ${seat.online ? 'online' : ''}">●</span></h2><div class="counters"><span><b>${p.prizes}</b> prizes left</span><span><b>${p.handCount}</b> in hand</span><span><b>${p.deckCount}</b> in deck</span></div></div><div class="pokemon-stage"><div class="platform"></div>${s.card ? imageTag(`${s.card.name}.png`, 'pokemon-art') : '<div class="empty-pokemon">?</div>'}</div><div class="pokemon-label"><h2>${escape(s.card?.name || 'Getting ready…')}</h2>${s.card ? `<div class="hp-line"><progress max="${s.card.hp}" value="${s.hp}"></progress><b>${s.hp}<small>/${s.card.hp} HP</small></b></div>${energy(s.energy.flatMap(c=>c.types))}<span class="conditions">${s.conditions.map(titleCase).join(' · ')}</span>` : '<p>Your opening hand is on your phone</p>'}</div>${bench(p)}</section>`;
}
function television() {
  const g = state.game;
  app.innerHTML = `<div class="room-tools"><button class="light" data-action="new-room">New room</button></div><section class="arena"><div class="match-heading"><p class="eyebrow">CLASSICS EXHIBITION <span>ROOM ${state.code}</span></p><div class="turn-pill">${g.phase === 'SETUP' ? 'SETUP' : `TURN ${g.turn}`}</div></div><div class="battle-field">${fighter(g.players[0],'left')}<div class="versus">VS<span>PLAY YOUR<br>CARDS RIGHT</span></div>${fighter(g.players[1],'right')}</div><div class="match-status" role="status"><span class="live-dot"></span>${escape(gameStatus())}${g.phase === 'FINISHED' ? '<button class="primary" data-action="rematch">Play again →</button>' : ''}</div><div class="match-feed">${g.logs.slice(-3).reverse().map(l=>`<p>${escape(l.text)}</p>`).join('') || '<p>A new rivalry is about to begin.</p>'}</div></section>`;
  const newest = g.logs.filter(l=>l.kind === 'LOG_PLAYER_USES_ATTACK').at(-1);
  if (newest && newest.id > lastLog) {
    app.querySelector('.battle-field').classList.add('attack-flash');
    lastLog = newest.id;
  }
}
function render() {
  if (!info) return;
  if (!state) entry();
  else if (!state.game) lobby();
  else television();
  fixImages();
}

app.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled || busy) return;
  if (button.dataset.action === 'new-room' && confirm('Create a new room? Both phones will need to join the new room.')) { perform('host'); return; }
  if (['host', 'rematch'].includes(button.dataset.action)) perform(button.dataset.action);
});
socket.on('state', next => {
  const newPromptId = next.game?.prompts[0]?.id ?? null;
  if (newPromptId !== promptId) { promptSelections = []; promptId = newPromptId; }
  if (state?.revision !== next.revision) selectedCard = null;
  state = next; render();
});
socket.on('connect', async () => {
  connection.textContent = '● Connected'; connection.classList.add('connected');
  if (session) {
    try { await rpc('resume',session); }
    catch (error) { session = null; state = null; localStorage.removeItem(storageKey); notify(error.message); render(); }
  }
});
socket.on('disconnect', () => { connection.textContent = '○ Reconnecting…'; connection.classList.remove('connected'); });
socket.on('connect_error', () => { connection.textContent = '○ Trying to connect…'; });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !socket.connected) socket.connect(); });
fetch('/api/info').then(r=>r.json()).then(result=>{ info=result; render(); socket.connect(); }).catch(()=>{ app.textContent='Cannot reach the arena. Refresh to try again.'; });
