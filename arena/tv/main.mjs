import {Stadium} from './stadium.mjs';
import {PublicBattleFeed,enqueue} from './events.mjs';
import {TVSession} from './session.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const art=c=>`/art/${encodeURIComponent(c.fullName)}.${c.artworkFormat||'jpg'}`;
const query=new URLSearchParams(location.search),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href='/stadium.css';document.head.append(sheet);
document.body.className='tv';document.body.innerHTML=`<canvas id="stadium" aria-label="3D Pokémon battle stadium"></canvas><div class="tv-shade"></div><div id="tv-ui"></div><div id="tv-cue" role="status" aria-live="polite" hidden></div><div id="tv-notice" role="status" hidden></div><div id="tv-connection">CONNECTING</div><button id="tv-settings-toggle" aria-label="TV display settings">⚙</button><dialog id="tv-settings"><h2>TV display</h2><p>All match controls are on your phone.</p><label>Graphics <select id="tv-quality"><option value="auto">Standard · 1080p</option><option value="low">Low · no shadows</option></select></label><button id="tv-fullscreen">Full screen</button><button id="tv-settings-close">Back to arena</button><small>Escape returns to this menu. Use Steam’s overlay to exit.</small></dialog>`;
const ui=document.querySelector('#tv-ui'),cueEl=document.querySelector('#tv-cue'),notice=document.querySelector('#tv-notice'),connection=document.querySelector('#tv-connection');
let stage,info,room,connected=false,queue=[],playing=false,timer=null,toastTimer=null,currentGame=null;
const feed=new PublicBattleFeed();
function notify(message){notice.textContent=message;notice.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>notice.hidden=true,7000);}
try{stage=new Stadium(document.querySelector('#stadium'),{reduced,quality:query.get('quality')||'auto',onFailure:notify});stage.sync(null);}catch(e){document.body.classList.add('tv-flat');notify('3D could not start. The public board is still available. Check graphics settings on the TV host.');}
function hp(slot){return slot.card?`<div class="tv-hp"><progress max="${slot.card.hp}" value="${slot.hp}"></progress><strong>${slot.hp}<small> / ${slot.card.hp} HP</small></strong></div>`:'';}
function energy(slot){const counts=new Map();for(const c of slot.energy||[])for(const type of c.types)counts.set(type,(counts.get(type)||0)+1);return [...counts].map(([t,n])=>`<span class="tv-energy ${esc(t.toLowerCase())}">${n} ${esc(t.toLowerCase())}</span>`).join('');}
function playerPanel(p,index){const active=p.active,seat=room?.players.find(x=>x.id===p.id);return `<section class="tv-player ${index?'tv-away':'tv-home'} ${p.id===currentGame.activePlayer?'tv-taking-turn':''}"><div class="tv-trainer"><span>${index?'AWAY':'HOME'} TRAINER${seat?.online===false?' · RECONNECTING':''}</span><h2>${esc(p.name)}</h2><div class="tv-prizes">${Array.from({length:6},(_,i)=>`<i class="${i<p.prizes?'remaining':''}"></i>`).join('')}<small>${p.prizes} prizes left</small></div></div><div class="tv-active-info">${active.card?`<img class="tv-active-card" src="${art(active.card)}" alt="${esc(active.card.name)}"><div><span class="tv-kicker">ACTIVE POKÉMON</span><h3>${esc(active.card.name)}</h3>${hp(active)}<div class="tv-energy-row">${energy(active)}</div><p class="tv-condition">${esc(active.conditions.join(' · '))}</p></div>`:'<div><span class="tv-kicker">OPENING HAND</span><h3>Choose on your phone</h3></div>'}</div><div class="tv-bench">${p.bench.map((s,i)=>`<div class="tv-bench-card ${s.card?'':'empty'}">${s.card?`<img src="${art(s.card)}" alt="${esc(s.card.name)}"><div><b>${esc(s.card.name)}</b><small>${s.hp} HP · ${s.energy.length} Energy</small></div>`:`<span>${i+1}</span>`}</div>`).join('')}</div><div class="tv-counts"><span>${p.handCount} in hand</span><span>${p.deckCount} in deck</span><span>${p.discard.length} discarded</span></div></section>`;}
function status(g){if(g.phase==='FINISHED')return g.winner==='draw'?'An even match':`${g.players.find(p=>p.id===g.winner)?.name} wins`;if(g.phase==='SETUP')return 'Choose your opening Pokémon on your phone';if(g.waitingFor.length)return `${g.waitingFor.map(id=>g.players.find(p=>p.id===id)?.name).join(' & ')} · choose on your phone`;return `${g.players.find(p=>p.id===g.activePlayer)?.name}’s turn`;}
function render(game=room?.game){
 if(!room){ui.innerHTML='<div class="tv-opening"><span class="tv-kicker">WESLEY & TARYN’S</span><h1>BATTLE CLUB</h1><p>Opening your stadium…</p></div>';return;}
 if(!game){
  const address=info?.addresses?.[0]||location.origin;
  ui.innerHTML=`<header class="tv-heading"><span class="tv-wordmark">BATTLE CLUB<span>POKÉMON ARENA</span></span><span class="tv-kicker">YOUR LIVING ROOM LEAGUE</span></header><section class="tv-lobby"><div class="tv-lobby-title"><span class="tv-kicker">THE STADIUM IS YOURS</span><h1>A rivalry.<br>A room.<br><em>Your rules.</em></h1><p>Pick your deck. Bring your best game.</p><div class="tv-seats">${[0,1].map(i=>{const p=room.players[i];return `<div><span>0${i+1}</span><section><b>${esc(p?.name||'Waiting for a trainer')}</b><small>${p?`${esc(p.deckName||info?.decks?.find(d=>d.id===p.deck)?.name||'Custom deck')} · ${p.ready?'Ready to battle':'Choosing a deck'}`:'Join with your iPhone'}</small></section><i>${p?.online?'●':'○'}</i></div>`;}).join('')}</div></div><aside class="tv-ticket"><span class="tv-kicker">JOIN FROM YOUR IPHONE</span><strong>${esc(room.code)}</strong><img src="/join-qr?code=${encodeURIComponent(room.code)}&origin=${encodeURIComponent(address)}" alt="Scan inside Pokémon Arena"><p>Scan in the Pokémon Arena app</p><small>Server address</small><b>${esc(address)}</b></aside></section><div class="tv-lobby-bottom">151 ORIGINAL POKÉMON <span>BUILD YOUR DECK. WRITE YOUR RIVALRY.</span></div>`;
  return;
 }
 currentGame=game;
 ui.innerHTML=`<header class="tv-heading"><span class="tv-wordmark">BATTLE CLUB<span>POKÉMON ARENA</span></span><div class="tv-round"><b>${game.phase==='SETUP'?'OPENING HAND':`TURN ${game.turn}`}</b><span>ROOM ${esc(room.code)}</span></div></header><div class="tv-scoreboard">${game.players.map(playerPanel).join('')}</div><div class="tv-match-message"><span class="tv-status-dot"></span><span>${esc(status(game))}</span></div>${game.phase==='FINISHED'?`<div class="tv-result"><span class="tv-kicker">MATCH COMPLETE</span><h1>${esc(status(game))}</h1><p>Replay or return to the lobby from your phone.</p></div>`:''}<div class="tv-feed">${esc(game.logs.at(-1)?.text||'The stage is set.')}</div>`;
}
function nextCue(){
 clearTimeout(timer);const cue=queue[0];if(!cue){playing=false;stage?.finish();stage?.sync(room?.game||null);render();cueEl.hidden=true;return;}
 playing=true;stage?.start(cue);render(cue.before);cueEl.innerHTML=`<span>${esc(cue.kind==='attack'?(cue.card?.name||'ATTACK'):cue.kind.toUpperCase())}</span><strong>${esc(cue.title)}</strong>${cue.damage?`<b>${cue.damage} DAMAGE</b>`:cue.knockedOut?'<b>KNOCKOUT</b>':''}`;cueEl.hidden=false;cueEl.dataset.kind=cue.kind;
 timer=setTimeout(()=>{stage?.finish();render(cue.after);queue.shift();nextCue();},reduced?Math.min(cue.duration,650):cue.duration);
}
function receive(next){
 const observed=feed.observe(next.game,next.code);room=next;
 if(observed.reset){queue=[];playing=false;clearTimeout(timer);stage?.finish();stage?.sync(next.game);cueEl.hidden=true;render();return;}
 queue=enqueue(queue,observed.cues);if(!playing&&queue.length)nextCue();else if(!playing){stage?.sync(next.game);render();}
}
const settings=document.querySelector('#tv-settings');document.querySelector('#tv-settings-toggle').onclick=()=>settings.showModal();document.querySelector('#tv-settings-close').onclick=()=>settings.close();
document.querySelector('#tv-quality').value=query.get('quality')||'auto';document.querySelector('#tv-quality').onchange=e=>{query.set('quality',e.target.value);location.search=query.toString();};
document.querySelector('#tv-fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>notify('Use the browser or Steam full-screen setting.'));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!settings.open){e.preventDefault();settings.showModal();}});
render();
fetch('/api/info').then(r=>r.json()).then(value=>{
 info=value;const socket=window.io({autoConnect:false});new TVSession(socket,localStorage,receive,value=>{connected=value;connection.textContent=value?'● LIVE':'○ RECONNECTING';connection.classList.toggle('offline',!value);if(!value){feed.reset();queue=[];playing=false;clearTimeout(timer);stage?.finish();cueEl.hidden=true;}},notify);
 socket.connect();document.addEventListener('visibilitychange',()=>{if(!document.hidden){feed.reset();if(!socket.connected)socket.connect();}});
}).catch(()=>notify('Cannot reach the arena server. Reload this window to reconnect.'));
