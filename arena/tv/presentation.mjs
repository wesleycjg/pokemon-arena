// Shared art direction and move recipes with the Steam runtime.
import species from '../native/species.json' with {type:'json'};
import locations from '../native/kanto_locations.json' with {type:'json'};
import profiles from '../attack-profiles.cjs';
export {species,locations};
export const attackProfile=profiles.attackProfile;
export function modelScale(name,size){return Math.min(Math.min(4.8,Math.max(.4,(species[name]||1)*2.8))/Math.max(size.y,.01),6.8/Math.max(size.x,size.z,.01));}
export function qualitySettings(mode='auto',agent=''){
 const low=mode==='low'||mode==='fire'||mode==='auto'&&/Silk|AFT|Fire TV/i.test(agent);
 return {low,maxWidth:low?960:1920,minWidth:low?640:1920,shadows:!low,antialias:!low,fps:low?30:60,particles:low?.4:1};
}
export class VenueRotation{
 constructor(saved){this.state={room:'',phase:'LOBBY',turn:0,index:0,seen:false,...saved};this.state.index=Math.abs(Number(this.state.index)||0)%locations.length;}
 observe(room,game){const s=this.state;if(s.room!==room)Object.assign(s,{room,phase:'LOBBY',turn:0,index:0,seen:false});
 if(game){const next=!s.seen||s.phase==='LOBBY'||s.phase==='FINISHED'&&game.phase!=='FINISHED'||game.phase==='SETUP'&&game.turn<s.turn;if(next){if(s.seen)s.index=(s.index+1)%locations.length;s.seen=true;}s.phase=game.phase;s.turn=game.turn;}else{s.phase='LOBBY';s.turn=0;}return locations[s.index];}
}
