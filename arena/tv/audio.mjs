import {species} from './presentation.mjs';
import kanto from '../kanto.json' with {type:'json'};
const crySpecies=Object.fromEntries(kanto.map(p=>[p.name,p.id]));
export class ArenaAudio{
 constructor(onBlocked=()=>{}){this.unlocked=false;this.musicVolume=.3;this.soundVolume=.7;this.scene='lobby';this.lobbyIndex=0;this.counts={};this.timers=[];this.voices=new Set();this.music=new Audio();this.music.preload='none';this.onBlocked=onBlocked;this.music.onended=()=>this.playMusic();}
 unlock(){this.unlocked=true;this.playMusic();}
 volumes(music,sounds){this.musicVolume=music;this.soundVolume=sounds;this.music.volume=music*.6;for(const a of this.voices)a.volume=sounds*.65;}
 setScene(game){const next=game?.phase==='FINISHED'?'victory':game?'battle':'lobby';if(next!==this.scene){this.scene=next;this.playMusic();}}
 playMusic(){if(!this.unlocked||document.hidden)return;const key=this.scene==='lobby'?['lobby-2','lobby-3','lobby'][this.lobbyIndex++%3]:this.scene;this.music.src=`/media/${key}.ogg`;this.music.loop=this.scene!=='lobby';this.music.volume=this.musicVolume*.6;this.music.play().catch(()=>this.onBlocked());}
 sound(key,pitch=1,voice=false){if(!this.unlocked||!this.soundVolume||document.hidden)return;const a=new Audio(`/media/${key}.ogg`);a.volume=this.soundVolume*(voice?.8:.65);a.playbackRate=pitch;a.preservesPitch=!voice;this.voices.add(a);if(voice)this.music.volume=this.musicVolume*.25;
 const done=()=>{this.voices.delete(a);if(!this.voices.size)this.music.volume=this.musicVolume*.6;};a.onended=done;a.onerror=done;a.play().catch(done);}
 later(delay,fn){this.timers.push(setTimeout(fn,delay));}
 cry(card){const name=card?.species||card?.name;if(crySpecies[name])this.sound(`cries/${crySpecies[name]}`,1,true);}
 hurt(card){const name=card?.species||card?.name,h=species[name]||1,size=h<.8?'small':h<1.5?'medium':'large',n=this.counts[name]||0;this.counts[name]=n+1;this.sound(`reactions/${size}-${n%2+1}`,1,true);}
 cancel(){for(const t of this.timers)clearTimeout(t);this.timers=[];for(const a of this.voices)a.pause();this.voices.clear();this.music.volume=this.musicVolume*.6;}
 visibility(){if(document.hidden){this.cancel();this.music.pause();}else if(this.unlocked)this.music.play().catch(()=>this.onBlocked());}
 cue(c){this.cancel();const p=c.profile||{};switch(c.kind){case 'attack':this.sound(p.sound||'impact',p.pitch||1);if(c.damage>0||c.knockedOut)this.later(c.duration*.53,()=>{this.sound('impact',.8);this.hurt(c.before.players.find(x=>x.id===c.target)?.active.card);});break;
 case 'draw':for(let n=0;n<c.count;n++)this.later(n*160,()=>this.sound('card',1+n*.02));break;
 case 'trainer':this.sound('card',.85);break;
 case 'entrance':this.sound('wind');this.later(800,()=>this.sound('magic',1.25));this.later(940,()=>this.cry(c.card));break;
 case 'evolve':this.sound('magic',1.15);if(c.slot===0)this.later(c.duration/2,()=>this.cry(c.card));break;
 case 'energy':this.sound('magic',1.15);break;
 case 'knockout':this.sound('earth',.8);break;}}
}
