import {Animated,Image,StyleSheet,Text,View} from 'react-native';
import {trainerPortrait} from '../trainerPortraits';
import type {ResultTrainer} from './resultScene';
import {CardArt,colors} from './visuals';

export function ResultStage({trainers,server,accent,progress,quiet}:{trainers:ResultTrainer[];server:string;accent:string;progress:Animated.Value;quiet:boolean}){
 return <View style={s.stage}>
  <View pointerEvents="none" style={s.horizon}/>
  <View style={s.duel}>{trainers.map((trainer,i)=>{
   const portrait=trainerPortrait(trainer.art),tint=trainer.winner?accent:colors.cyan;
   return <View key={trainer.id} style={s.side}>
    <View style={s.figure}>
     <View pointerEvents="none" style={[s.light,{backgroundColor:tint,opacity:trainer.winner ? .15 : .06,transform:[{rotate:i?'14deg':'-14deg'}]}]}/>
     <View pointerEvents="none" style={[s.podium,{borderColor:tint,opacity:trainer.winner?1:.35}]}/>
     <Animated.View style={[s.portrait,{opacity:progress,transform:[{translateX:quiet?0:progress.interpolate({inputRange:[0,1],outputRange:[i?32:-32,0]})},{scale:quiet?1:progress.interpolate({inputRange:[0,1],outputRange:[.94,1]})}]}]}>
      {portrait?<Image source={portrait} resizeMode="contain" style={s.image} accessibilityLabel={`${trainer.name}, ${trainer.winner?'winner':trainer.you?'your trainer':'opponent'}`}/>:trainer.pokemon?<View style={s.partner}><CardArt card={trainer.pokemon} server={server}/></View>:<View style={[s.fallback,{borderColor:tint}]} accessibilityLabel={`${trainer.name}, trainer`}><Text style={[s.initial,{color:tint}]}>{trainer.name.trim()[0]||'?'}</Text></View>}
     </Animated.View>
    </View>
    <Text style={[s.role,{color:trainer.winner?tint:colors.muted}]}>{trainer.winner?'WINNER':trainer.you?'YOU':'OPPONENT'}</Text>
    <Text style={s.name} numberOfLines={2}>{trainer.name}</Text>
    {!portrait&&trainer.pokemon&&<Text style={s.partnerName} numberOfLines={1}>{trainer.pokemon.name}</Text>}
   </View>;
  })}</View>
  <View pointerEvents="none" style={s.vs}><Text style={s.vsText}>VS</Text></View>
 </View>;
}
const s=StyleSheet.create({
 stage:{alignSelf:'stretch',position:'relative'},duel:{flexDirection:'row',gap:24},side:{flex:1,alignItems:'center',gap:5},figure:{height:245,width:'100%',position:'relative',alignItems:'center',justifyContent:'center',overflow:'hidden'},portrait:{position:'absolute',top:0,bottom:0,left:0,right:0,alignItems:'center',justifyContent:'flex-end',paddingBottom:14},image:{width:'100%',height:'100%'},partner:{width:'90%',aspectRatio:600/825,marginBottom:7},
 light:{position:'absolute',width:95,height:255,top:5,borderRadius:70},podium:{position:'absolute',bottom:5,width:'96%',height:35,borderRadius:100,borderWidth:2,backgroundColor:'#112337'},horizon:{position:'absolute',top:231,left:-22,right:-22,height:1,backgroundColor:'#a3dada33'},
 role:{fontFamily:'ArenaSubheading',fontSize:10,letterSpacing:2},name:{fontFamily:'ArenaSubheading',fontSize:17,lineHeight:23,color:colors.white,textAlign:'center'},partnerName:{fontFamily:'ArenaSans',fontSize:11,color:colors.muted},vs:{position:'absolute',top:117,left:'50%',marginLeft:-17,width:34,alignItems:'center'},vsText:{fontFamily:'ArenaHeading',fontSize:17,color:colors.white},fallback:{width:100,height:150,borderWidth:1,borderRadius:50,alignItems:'center',justifyContent:'center',backgroundColor:colors.panel,marginBottom:28},initial:{fontFamily:'ArenaHeading',fontSize:60},
});
