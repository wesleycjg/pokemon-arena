import './compat.mjs';
import {Stadium} from './stadium.mjs';
import {PublicBattleFeed,enqueue} from './events.mjs';
import {TVSession} from './session.mjs';
import {attackProfile,VenueRotation,locations} from './presentation.mjs';
import {ArenaAudio} from './audio.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const art=c=>`/art/${encodeURIComponent(c.fullName)}.${c.artworkFormat||'jpg'}`;
const storage={getItem(key){try{return localStorage.getItem(key);}catch{return null;}},setItem(key,value){try{localStorage.setItem(key,value);}catch{}},removeItem(key){try{localStorage.removeItem(key);}catch{}}};
let preferences={},venueState=null;try{preferences=JSON.parse(storage.getItem('arena-tv-preferences'))||{};}catch{}try{venueState=JSON.parse(storage.getItem('arena-tv-venue'));}catch{}
const query=new URLSearchParams(location.search),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href='/stadium.css';document.head.append(sheet);
document.body.className='tv';document.body.innerHTML=`<canvas id="stadium" aria-label="3D Pokémon battle stadium"></canvas><div class="tv-shade"></div><div id="tv-ui"></div><div id="tv-cue" role="status" aria-live="polite" hidden></div><div id="tv-card-sequence" aria-hidden="true"></div><div id="tv-notice" role="status" hidden></div><div id="tv-connection">CONNECTING</div><button id="tv-settings-toggle" aria-label="TV display settings">⚙ <span>Display</span></button><div id="tv-start"><div><span class="tv-kicker">YOUR LIVING ROOM LEAGUE</span><h1>Pokémon Arena</h1><p>The same rivalry. A new screen.</p><button id="tv-enter" autofocus>Enter the stadium <span>→</span></button><small>Use your remote to enter. Play with your iPhones.</small></div></div><section id="tv-settings" role="dialog" aria-modal="true" aria-labelledby="tv-settings-title" hidden><h2 id="tv-settings-title">Your stadium</h2><p>Match controls stay on your phone.</p><label>Graphics <select id="tv-quality"><option value="auto">Automatic</option><option value="high">High · 1080p</option><option value="low">Smooth · 720p</option><option value="flat">Card view · compatibility</option></select></label><label>Scenery <select id="tv-venue"><option value="tour">Kanto tour · changes each match</option>${locations.map(p=>`<option value="${p.id}">${p.name}</option>`).join('')}</select></label><label>Music <input id="tv-music" aria-label="Music volume" type="range" min="0" max="100" step="10"></label><label>Sounds <input id="tv-sounds" aria-label="Sound volume" type="range" min="0" max="100" step="10"></label><button id="tv-fullscreen">Full screen</button><button id="tv-settings-close">Back to arena</button><small>Use the arrows and Select. Back opens this menu when the browser passes it through.</small></section>`;
const ui=document.querySelector('#tv-ui'),cueEl=document.querySelector('#tv-cue'),notice=document.querySelector('#tv-notice'),connection=document.querySelector('#tv-connection');
let stage,info,room,connected=false,queue=[],playing=false,timer=null,toastTimer=null,currentGame=null;
const feed=new PublicBattleFeed(),rotation=new VenueRotation(venueState),audio=new ArenaAudio(()=>notify('Select Enter stadium or change the volume to enable sound.'));
audio.volumes(preferences.music??.3,preferences.sounds??.7);
let venue=locations[0];
function syncVenue(next){const tour=rotation.observe(next.code,next.game);venue=locations.find(p=>p.id===preferences.venue)||tour;storage.setItem('arena-tv-venue',JSON.stringify(rotation.state));stage?.setLocation(venue.id);}
function notify(message){notice.textContent=message;notice.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>notice.hidden=true,7000);}
try{if((query.get('quality')||preferences.quality)==='flat'){document.body.classList.add('tv-flat');}else{stage=new Stadium(document.querySelector('#stadium'),{reduced,quality:query.get('quality')||preferences.quality||'auto',onFailure:notify});stage.sync(null);}}catch(e){document.body.classList.add('tv-flat');notify('3D could not start. The public board is still available. This browser needs WebGL 2 for the 3D stadium. Try another browser or device.');}
function hp(slot){return slot.card?`<div class="tv-hp"><progress max="${slot.card.hp}" value="${slot.hp}"></progress><strong>${slot.hp}<small> / ${slot.card.hp} HP</small></strong></div>`:'';}
function energy(slot){const counts=new Map();for(const c of slot.energy||[])for(const type of c.types)counts.set(type,(counts.get(type)||0)+1);return [...counts].map(([t,n])=>`<span class="tv-energy ${esc(t.toLowerCase())}">${n} ${esc(t.toLowerCase())}</span>`).join('');}
function playerPanel(p,index){const active=p.active,seat=room?.players.find(x=>x.id===p.id);return `<section class="tv-player ${index?'tv-away':'tv-home'} ${p.id===currentGame.activePlayer?'tv-taking-turn':''}"><div class="tv-trainer"><span>${index?'AWAY':'HOME'} TRAINER${seat?.online===false?' · RECONNECTING':''}</span><h2>${esc(p.name)}</h2><div class="tv-prizes">${Array.from({length:6},(_,i)=>`<i class="${i<p.prizes?'remaining':''}"></i>`).join('')}<small>${p.prizes} prizes left</small></div></div><div class="tv-active-info">${active.card?`<img class="tv-active-card" src="${art(active.card)}" alt="${esc(active.card.name)}"><div><span class="tv-kicker">ACTIVE POKÉMON</span><h3>${esc(active.card.name)}</h3>${hp(active)}<div class="tv-energy-row">${energy(active)}</div><p class="tv-condition">${esc(active.conditions.join(' · '))}</p></div>`:'<div><span class="tv-kicker">OPENING HAND</span><h3>Choose on your phone</h3></div>'}</div><div class="tv-bench">${p.bench.map((s,i)=>`<div class="tv-bench-card ${s.card?'':'empty'}">${s.card?`<img src="${art(s.card)}" alt="${esc(s.card.name)}"><div><b>${esc(s.card.name)}</b><small>${s.hp} HP · ${s.energy.length} Energy</small></div>`:`<span>${i+1}</span>`}</div>`).join('')}</div><div class="tv-counts"><span>${p.handCount} in hand</span><span>${p.deckCount} in deck</span><span>${p.discard.length} discarded</span></div></section>`;}
function status(g){if(g.phase==='FINISHED')return g.winner==='draw'?'An even match':`${g.players.find(p=>p.id===g.winner)?.name} wins`;if(g.phase==='SETUP')return 'Choose your opening Pokémon on your phone';if(g.waitingFor.length)return `${g.waitingFor.map(id=>g.players.find(p=>p.id===id)?.name).join(' & ')} · choose on your phone`;return `${g.players.find(p=>p.id===g.activePlayer)?.name}’s turn`;}
function render(game=room?.game){
 if(!room){ui.innerHTML='<div class="tv-opening"><span class="tv-kicker">WESLEY & TARYN’S</span><h1>BATTLE CLUB</h1><p>Opening your stadium…</p></div>';return;}
 if(!game){
  const address=info?.addresses?.[0]||location.origin;
  ui.innerHTML=`<header class="tv-heading"><span class="tv-wordmark">BATTLE CLUB<span>POKÉMON ARENA</span></span><span class="tv-kicker">${esc(venue.name.toUpperCase())} · KANTO TOUR</span></header><section class="tv-lobby"><div class="tv-lobby-title"><span class="tv-kicker">THE STADIUM IS YOURS</span><h1>Your next<br><em>great battle.</em></h1><p>${esc(venue.subtitle)}<br>Pick your deck. Bring your best game.</p><div class="tv-seats">${[0,1].map(i=>{const p=room.players[i];return `<div><span>0${i+1}</span><section><b>${esc(p?.name||'Waiting for a trainer')}</b><small>${p?`${esc(p.deckName||info?.decks?.find(d=>d.id===p.deck)?.name||'Custom deck')} · ${p.ready?'Ready to battle':'Choosing a deck'}`:'Join with your iPhone'}</small></section><i>${p?.online?'●':'○'}</i></div>`;}).join('')}</div></div><aside class="tv-ticket"><span class="tv-kicker">JOIN FROM YOUR IPHONE</span><strong>${esc(room.code)}</strong><img src="/join-qr?code=${encodeURIComponent(room.code)}&origin=${encodeURIComponent(address)}" alt="Scan inside Pokémon Arena"><p>Scan in the Pokémon Arena app</p><small>Server address</small><b>${esc(address)}</b></aside></section><div class="tv-lobby-bottom">151 ORIGINAL POKÉMON <span>BUILD YOUR DECK. WRITE YOUR RIVALRY.</span></div>`;
  return;
 }
 currentGame=game;
 ui.innerHTML=`<header class="tv-heading"><span class="tv-wordmark">${esc(venue.name)}<span>POKÉMON ARENA · KANTO TOUR</span></span><div class="tv-round"><b>${game.phase==='SETUP'?'OPENING HAND':`TURN ${game.turn}`}</b><span>ROOM ${esc(room.code)}</span></div></header><div class="tv-scoreboard">${game.players.map(playerPanel).join('')}</div><div class="tv-match-message"><span class="tv-status-dot"></span><span>${esc(status(game))}</span></div>${game.phase==='FINISHED'?`<div class="tv-result"><span class="tv-kicker">MATCH COMPLETE</span><h1>${esc(status(game))}</h1><p>Replay or return to the lobby from your phone.</p></div>`:''}<div class="tv-feed">${esc(game.logs.at(-1)?.text||'The stage is set.')}</div>`;
}
function nextCue(){
 clearTimeout(timer);const cue=queue[0];if(!cue){document.querySelector('#tv-card-sequence').replaceChildren();playing=false;stage?.finish();stage?.sync(room?.game||null);render();cueEl.hidden=true;return;}
 playing=true;stage?.start(cue);audio.cue(cue);render(cue.before);cardSequence(cue);cueEl.innerHTML=`<span>${esc(cue.kind==='attack'?(cue.card?.name||'ATTACK'):cue.kind.toUpperCase())}</span><strong>${esc(cue.title)}</strong>${cue.damage?`<b>${cue.damage} DAMAGE</b>`:cue.knockedOut?'<b>KNOCKOUT</b>':''}`;cueEl.hidden=false;cueEl.dataset.kind=cue.kind;
 timer=setTimeout(()=>{stage?.finish();render(cue.after);queue.shift();nextCue();},reduced?Math.min(cue.duration,650):cue.duration);
}
function receive(next){
 const observed=feed.observe(next.game,next.code);observed.cues=observed.cues.map(c=>c.kind==='attack'?{...c,profile:attackProfile(c.title)}:c);room=next;syncVenue(next);audio.setScene(next.game);
 if(observed.reset){audio.cancel();document.querySelector('#tv-card-sequence').replaceChildren();queue=[];playing=false;clearTimeout(timer);stage?.finish();stage?.sync(next.game);cueEl.hidden=true;render();return;}
 queue=enqueue(queue,observed.cues);if(!playing&&queue.length)nextCue();else if(!playing){stage?.sync(next.game);render();}
}
function cardSequence(cue){const container=document.querySelector('#tv-card-sequence');container.replaceChildren();container.dataset.kind=cue.kind;container.dataset.side=cue.before.players.findIndex(p=>p.id===cue.player)===1?'away':'home';if(cue.kind==='trainer'&&cue.card){const card=document.createElement('img');card.src=art(cue.card);card.alt='';container.append(card);}if(cue.kind==='draw')for(let n=0;n<Math.min(cue.count,10);n++){const card=document.createElement('img');card.src='/media/card-back.jpg';card.alt='';card.style.animationDelay=`${n*160}ms`;container.append(card);}}
const settings=document.querySelector('#tv-settings'),start=document.querySelector('#tv-start');
function save(){storage.setItem('arena-tv-preferences',JSON.stringify(preferences));}
function openSettings(){settings.hidden=false;document.querySelector('#tv-quality').focus();}
function closeSettings(){settings.hidden=true;document.querySelector('#tv-settings-toggle').focus();}
document.querySelector('#tv-enter').onclick=()=>{start.hidden=true;audio.unlock();document.querySelector('#tv-settings-toggle').focus();};document.querySelector('#tv-enter').focus();
document.querySelector('#tv-settings-toggle').onclick=openSettings;document.querySelector('#tv-settings-close').onclick=closeSettings;
document.querySelector('#tv-quality').value=query.get('quality')||preferences.quality||'auto';document.querySelector('#tv-quality').onchange=e=>{preferences.quality=e.target.value;save();query.set('quality',e.target.value);location.search=query.toString();};
document.querySelector('#tv-venue').value=preferences.venue||'tour';document.querySelector('#tv-venue').onchange=e=>{preferences.venue=e.target.value;save();if(room){syncVenue(room);render();}};
for(const [id,key,fallback] of [['tv-music','music',.3],['tv-sounds','sounds',.7]]){const el=document.getElementById(id);el.value=String((preferences[key]??fallback)*100);el.oninput=()=>{preferences[key]=Number(el.value)/100;save();audio.volumes(preferences.music??.3,preferences.sounds??.7);if(!audio.unlocked)audio.unlock();};}
document.querySelector('#tv-fullscreen').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>notify('Use the browser’s full-screen option.'));};
document.addEventListener('keydown',e=>{
 if(['Escape','BrowserBack','GoBack'].includes(e.key)||e.keyCode===10009){e.preventDefault();if(!start.hidden)return;if(settings.hidden)openSettings();else closeSettings();return;}
 const parent=!start.hidden?start:!settings.hidden?settings:null;
 if(parent&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
  const active=document.activeElement;if(active?.tagName==='SELECT'&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();active.selectedIndex=Math.max(0,Math.min(active.options.length-1,active.selectedIndex+(e.key==='ArrowRight'?1:-1)));active.dispatchEvent(new Event('change'));return;}
  if(active?.tagName==='INPUT'&&['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();const items=[...parent.querySelectorAll('button,select,input')],index=items.indexOf(active),direction=['ArrowDown','ArrowRight'].includes(e.key)?1:-1;items[(index+direction+items.length)%items.length]?.focus();
 }
 if(e.key==='Enter'&&document.activeElement===document.body){e.preventDefault();if(!start.hidden)document.querySelector('#tv-enter').click();else openSettings();}
 if(e.key==='MediaPlayPause'){e.preventDefault();preferences.music=audio.musicVolume?0:.3;save();audio.volumes(preferences.music,preferences.sounds??.7);if(!audio.unlocked)audio.unlock();}
});
render();
fetch('/api/info').then(r=>r.json()).then(value=>{
 info=value;const socket=window.io({autoConnect:false});new TVSession(socket,storage,receive,value=>{connected=value;connection.textContent=value?'● LIVE':'○ RECONNECTING';connection.classList.toggle('offline',!value);if(!value){audio.cancel();feed.reset();queue=[];playing=false;clearTimeout(timer);stage?.finish();cueEl.hidden=true;}},notify);
 socket.connect();document.addEventListener('visibilitychange',()=>{audio.visibility();if(!document.hidden){feed.reset();if(!socket.connected)socket.connect();}});
}).catch(()=>notify('Cannot reach the arena server. Reload this window to reconnect.'));
