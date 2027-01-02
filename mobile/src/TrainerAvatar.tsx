import {Image,StyleSheet,Text,View} from 'react-native';
import {theme} from './theme';

const wes=require('../assets/trainers/wes-trainer-v1.png');
const taryn=require('../assets/trainers/taryn-trainer-v1.png');

export function TrainerAvatar({profileId,name,size=43}:{profileId:string;name:string;size?:number}){
 const portrait=profileId==='wesley'?wes:profileId==='taryn'?taryn:null;
 return <View style={[s.frame,{width:size,height:size,borderRadius:size/2},!!portrait&&s.portraitFrame]} accessible={false}>
  {portrait?<Image source={portrait} style={[s.portrait,{width:size*2.5,height:size*3.75,left:-size*.75}]} resizeMode="contain" accessible={false}/>:<Text style={[s.initial,{fontSize:size*.51}]}>{name.trim()[0]||'?'}</Text>}
 </View>;
}

const s=StyleSheet.create({
 frame:{width:43,height:43,borderRadius:22,flexShrink:0,overflow:'hidden',backgroundColor:theme.paper,alignItems:'center',justifyContent:'center'},
 portraitFrame:{backgroundColor:theme.line,borderWidth:1,borderColor:theme.mint},
 // Frame the heads and shoulders of the original 2:3 artwork without changing it.
 portrait:{position:'absolute',top:0},
 initial:{fontFamily:theme.font,fontWeight:'800',fontSize:22,color:theme.navy},
});
