import {Image,StyleSheet,View} from 'react-native';

const badges={
 boulder:{type:'Rock',accent:'#c2d4dd',image:require('../assets/badges/boulder-v1.png')},
 cascade:{type:'Water',accent:'#79dcf2',image:require('../assets/badges/cascade-v1.png')},
 thunder:{type:'Electric',accent:'#f8d77b',image:require('../assets/badges/thunder-v1.png')},
 rainbow:{type:'Grass',accent:'#a9dfac',image:require('../assets/badges/rainbow-v1.png')},
 soul:{type:'Poison',accent:'#cba4ed',image:require('../assets/badges/soul-v1.png')},
 marsh:{type:'Psychic',accent:'#dbb7f3',image:require('../assets/badges/marsh-v1.png')},
 volcano:{type:'Fire',accent:'#ffb481',image:require('../assets/badges/volcano-v1.png')},
 earth:{type:'Ground',accent:'#dfbb8a',image:require('../assets/badges/earth-v1.png')},
};
export const badgeStyle=(id:string)=>badges[id as keyof typeof badges]||badges.boulder;
/** Bundled transparent artwork: works offline and needs no native SVG dependency. */
export function GymBadge({id,size=80,earned=false,muted=false,label}:{id:string;size?:number;earned?:boolean;muted?:boolean;label?:string}){
 const badge=badgeStyle(id);
 return <View accessible={!!label} accessibilityRole={label?'image':undefined} accessibilityLabel={label} style={{width:size,height:size,flexShrink:0,alignItems:'center',justifyContent:'center'}}>
  {earned&&<View style={[s.halo,{width:size*.88,height:size*.88,borderRadius:size,borderColor:badge.accent,backgroundColor:badge.accent+'12'}]}/>}
  <Image source={badge.image} resizeMode="contain" accessible={false} style={{width:size,height:size,opacity:muted ? 0.5 : 1}}/>
 </View>;
}
const s=StyleSheet.create({halo:{position:'absolute',borderWidth:1,opacity:.7}});
