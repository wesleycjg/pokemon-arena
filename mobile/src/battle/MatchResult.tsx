import {GymBadge,badgeStyle} from '../GymBadge';
import {MatchInsightsPanel} from '../MatchInsightsPanel';
import {endingText} from '../insights';
import {seriesScore} from '../league';
import {useEffect,useState} from 'react';
import {AccessibilityInfo,Animated,Easing,Image,Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {gymResultText} from '../gym';
import {gymJourneyArt} from '../gymJourneyArt';
import type {Card,Game,Room} from '../types';
import {matchOutcome} from './feedback';
import {ActionButton,CardArt,colors} from './visuals';
import {resultMotion,resultScene} from './resultScene';
import {ResultStage} from './ResultStage';

export function MatchResult({room,server,catalog,game,me,visible,reduceMotion,waiting,disabled,error,replay,exit,close}:{
 room:Room;server:string;catalog?:Card[];game:Game;me:number;visible:boolean;reduceMotion:boolean;waiting:boolean;disabled:boolean;error:string|null;
 replay:()=>void;exit:()=>void;close:()=>void;
}){
 const {challenge,series,insights:report}=room,practice=!!room.testDeck;
 const outcome=matchOutcome(game,me),scene=resultScene(room,game,me,report,catalog),motion=resultMotion(reduceMotion);
 const showBadge=!!challenge&&challenge.result?.outcome==='win'&&outcome?.kind==='win';
 const ending=game.ending||report?.ending,reason=endingText(ending);
 const [progress]=useState(()=>new Animated.Value(0)),[presented,setPresented]=useState(false),[details,setDetails]=useState(false);
 useEffect(()=>{const timer=setTimeout(()=>setPresented(visible),visible?250:0);return()=>clearTimeout(timer);},[visible]);
 const title=series?.state==='finished'?(series.winner===me?'LEAGUE WINNER':'SERIES COMPLETE'):outcome?.title;
 const subtitle=outcome?.subtitle;
 useEffect(()=>{
  if(!visible||!presented||!title)return;
  AccessibilityInfo.announceForAccessibility(`${title}. ${subtitle} ${reason} Replay or exit.`);
  progress.setValue(reduceMotion?1:0);
  if(reduceMotion)return;
  const animation=Animated.timing(progress,{toValue:1,duration:1050,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false});
  animation.start();return()=>animation.stop();
 },[visible,presented,title,subtitle,reason,progress,reduceMotion]);
 if(!outcome)return null;
 const accent=showBadge&&challenge?badgeStyle(challenge.id).accent:outcome.kind==='win'?'#ffe58c':outcome.kind==='loss'?'#f2a7a4':'#9de8d0';
 const backdrop=challenge&&gymJourneyArt[challenge.id]?.scene;
 return <Modal visible={visible&&presented} animationType={reduceMotion?'none':'fade'} onRequestClose={close}>
  <SafeAreaView style={s.safe}>
   <View pointerEvents="none" style={StyleSheet.absoluteFill}>{backdrop&&<Image source={backdrop} style={[StyleSheet.absoluteFill,s.background]} resizeMode="cover" accessible={false}/>}<View style={[s.glow,{backgroundColor:accent}]}/><View style={s.veil}/></View>
   <View style={s.topbar}><Text style={s.eyebrow}>{practice?'LOAN-DECK PRACTICE':challenge?`${challenge.badge.toUpperCase()} CHALLENGE`:series?'LIVING ROOM LEAGUE':'MATCH COMPLETE'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close match result" onPress={close} style={s.close}><Text style={s.cross}>×</Text></Pressable></View>
   <ScrollView contentContainerStyle={s.content}>
    <Animated.View style={[s.titleBlock,{opacity:progress,transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[motion.travel,0]})}]}]}>
     <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={[s.title,{color:accent}]}>{title}</Text><Text style={s.subtitle}>{subtitle}</Text>
    </Animated.View>
    <View style={s.scene}>
     {outcome.kind==='win'&&Array.from({length:motion.sparks},(_,i)=><Animated.View pointerEvents="none" key={i} style={[s.spark,{left:`${8+i*9}%`,backgroundColor:i%2?accent:colors.cyan,opacity:progress.interpolate({inputRange:[0,.18,.8,1],outputRange:[0,.9,.5,0]}),transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[210,8+(i%3)*35]})},{rotate:`${i*37}deg`}]}]}/>)}
     <ResultStage trainers={scene.trainers} server={server} accent={accent} progress={progress} quiet={reduceMotion}/>
    </View>
    {scene.finisher&&<View style={[s.finisher,{borderColor:accent}]}>
     {!!scene.finisher.pokemon&&<View style={s.finisherCard}><CardArt card={scene.finisher.pokemon} server={server}/></View>}
     <View style={s.grow}><Text style={[s.eyebrow,{color:accent}]}>THE FINAL BLOW</Text><Text style={s.finisherName}>{scene.finisher.pokemon?.name||scene.finisher.card}</Text><Text style={s.attack}>{scene.finisher.attack}</Text><Text style={s.note}>{scene.winner?.name}’s finishing Pokémon</Text></View>
    </View>}
    {showBadge&&challenge&&<View style={s.badge}><GymBadge id={challenge.id} size={68} earned/><View style={s.grow}><Text style={[s.eyebrow,{color:accent}]}>{challenge.result?.badgeAwarded?'BADGE EARNED':'BADGE RETAINED'}</Text><Text style={s.finisherName}>{challenge.badge} Badge</Text></View></View>}
    <View style={s.reason}><Text style={s.eyebrow}>WHY THE MATCH ENDED</Text><Text style={s.reasonTitle}>{ending?.title||'Match complete'}</Text><Text style={s.caption}>{reason}</Text></View>
    {challenge&&<Text style={s.caption}>{gymResultText(challenge)}</Text>}
    {practice&&<Text style={s.caption}>Temporary cards · no badges or records. Returning to the lobby restores your owned deck.</Text>}
    {series&&<Text style={[s.caption,{color:accent}]}>{seriesScore(series)}{series.state==='active'?' · First to two wins':' · Series complete'}</Text>}
    {report&&<><Pressable accessibilityRole="button" accessibilityState={{expanded:details}} onPress={()=>setDetails(v=>!v)} style={s.review}><Text style={s.reviewText}>{details?'Hide match highlights −':'Match highlights +'} </Text></Pressable>{details&&<MatchInsightsPanel report={report} me={me} showEnding={false}/>}</>}
    <Pressable accessibilityRole="button" onPress={close} style={s.review}><Text style={s.caption}>Review the final board</Text></Pressable>
   </ScrollView>
   <View style={s.actions}>
    {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {series?.state!=='finished'&&<ActionButton title={waiting?'Waiting for your opponent…':series?'Next round':challenge?`Rematch ${challenge.leader}`:'Play again'} disabled={disabled||waiting} onPress={replay}/>}
    {waiting&&<Text style={s.note}>Both trainers need to choose Play again.</Text>}
    <ActionButton title={challenge?'Back to gym':'Exit to lobby'} secondary disabled={disabled} onPress={exit}/>
   </View>
  </SafeAreaView>
 </Modal>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:'#081525'},background:{width:'100%',height:'100%',opacity:.26},veil:{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#08152588'},glow:{position:'absolute',width:480,height:480,borderRadius:240,top:90,left:'-12%',opacity:.06},topbar:{minHeight:54,paddingLeft:24,paddingRight:12,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},close:{width:48,height:48,alignItems:'center',justifyContent:'center'},cross:{color:colors.white,fontSize:32},
 content:{paddingHorizontal:22,paddingBottom:16,gap:18},titleBlock:{alignItems:'center',gap:7,paddingTop:8},eyebrow:{fontFamily:'ArenaSubheading',fontSize:10,letterSpacing:1.8,color:colors.muted},title:{fontFamily:'ArenaHeading',fontSize:46,lineHeight:56,letterSpacing:1,color:colors.white,textAlign:'center',alignSelf:'stretch',textShadowColor:'#fff2c544',textShadowRadius:14,textShadowOffset:{width:0,height:0}},subtitle:{fontFamily:'ArenaSans',fontSize:15,lineHeight:23,color:colors.white,textAlign:'center'},scene:{position:'relative'},spark:{position:'absolute',top:0,width:4,height:11,borderRadius:2},grow:{flex:1,gap:5},
 finisher:{flexDirection:'row',alignItems:'center',gap:18,padding:15,borderRadius:14,borderWidth:1,backgroundColor:'#15283ae8'},finisherCard:{width:74,aspectRatio:600/825},finisherName:{fontFamily:'ArenaSubheading',fontSize:21,lineHeight:27,color:colors.white},attack:{fontFamily:'ArenaSans',fontSize:14,lineHeight:22,color:colors.white},note:{fontFamily:'ArenaSans',fontSize:11,lineHeight:17,color:colors.muted},badge:{flexDirection:'row',alignItems:'center',gap:18,paddingHorizontal:15},reason:{padding:18,gap:9,borderTopWidth:1,borderColor:'#9de8d033'},reasonTitle:{fontFamily:'ArenaSubheading',fontSize:19,lineHeight:25,color:colors.white},caption:{fontFamily:'ArenaSans',fontSize:13,lineHeight:21,color:colors.muted},actions:{paddingHorizontal:22,paddingTop:14,paddingBottom:12,gap:10,borderTopWidth:1,borderColor:colors.line,backgroundColor:'#0d1c2f'},review:{minHeight:44,justifyContent:'center'},reviewText:{fontFamily:'ArenaSubheading',fontSize:14,color:colors.cyan},error:{fontFamily:'ArenaSans',fontSize:13,lineHeight:20,color:'#ffb6bc'},
});
