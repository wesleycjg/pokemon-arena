import {ActivityIndicator,Image,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {CollectionController} from './collection';
import type {Room} from './types';
import {gymStartIssue} from './gym';
import {gymJourneyArt} from './gymJourneyArt';
import {GymBadge,badgeStyle} from './GymBadge';
import {TrainerAvatar} from './TrainerAvatar';
import {CutPanel} from './CutPanel';
import {theme,ui} from './theme';

export function GymPreparation({room,collection,connected,busy,error,home,map,build,start,quickBattle}:{room:Room;collection:CollectionController;connected:boolean;busy:boolean;error:string|null;home:()=>void;map:()=>void;build:()=>void;start:()=>void;quickBattle:()=>void}){
 const gym=room.challenge,profile=collection.profile;
 if(!gym||!profile)return null;
 const seat=room.players.find(p=>p.id===room.playerId),art=gymJourneyArt[gym.id],accent=badgeStyle(gym.id).accent;
 const issue=gymStartIssue(room,connected,profile.id,profile.totalCards),earned=profile.gym?.badges.some(b=>b.id===gym.id);
 const venue=gym.venue==='moon'?'Mt. Moon':gym.city;
 return <SafeAreaView style={s.screen}>
  <View style={s.header}><View style={ui.grow}><Text style={ui.label}>GYM CHALLENGE</Text><Text style={s.title}>{gym.badge} Badge</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Return home, keep selected challenge" disabled={busy} onPress={home} style={s.home}><Text style={s.homeText}>‹ Home</Text></Pressable></View>
  <ScrollView contentContainerStyle={s.content}>
   <View style={s.steps}><Text style={s.step}>1 · GYM ✓</Text><Text style={[s.step,{color:theme.yellow}]}>2 · YOUR DECK</Text><Text style={s.step}>3 · BATTLE</Text></View>
   <View style={s.hero}>
    {art&&<Image source={art.scene} style={StyleSheet.absoluteFill} resizeMode="cover" accessible={false}/>}
    <View style={s.shade}/>
    <View style={s.heroCopy}><Text style={[ui.label,{color:accent}]}>{gym.city.toUpperCase()}</Text><Text style={s.leader}>{gym.leader}</Text><Text style={s.venue}>{venue}</Text><GymBadge id={gym.id} size={62} earned={earned}/></View>
    {art&&<Image source={art.portrait} style={[s.portrait,{height:122/art.portraitRatio}]} resizeMode="contain" accessible={false}/>}
   </View>
   <View style={{gap:8}}><Text style={s.deckName}>{gym.deckName||`${gym.leader}’s team`}</Text><Text style={ui.body}>{art?.hint||gym.theme}</Text><Text style={s.note}>{room.presentation==='phone'?'Solo battle · on this iPhone':'Solo battle · connected to your TV'}</Text></View>
   <CutPanel style={ui.panel} accent={theme.mint}>
    <View style={ui.row}><TrainerAvatar profileId={profile.id} name={profile.name}/><View style={ui.grow}><Text style={ui.label}>YOUR CHALLENGER</Text><Text style={s.trainer}>{profile.name}</Text></View></View>
    <View style={{gap:8}}><Text style={ui.label}>SELECTED DECK</Text><Text style={s.deckName}>{room.customDeck?.name||seat?.deckName||'Choose your deck'}</Text><Text style={s.note}>Use cards from your own collection.</Text></View>
    <Pressable accessibilityRole="button" disabled={busy||!!seat?.ready} onPress={build} style={[ui.button,ui.secondary,(busy||seat?.ready)&&ui.disabled]}><Text style={[ui.buttonText,ui.secondaryText]}>Choose or edit deck →</Text></Pressable>
   </CutPanel>
   <View style={s.start}>
    {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {!!issue&&<Text style={s.note}>{issue}</Text>}
    {busy&&<ActivityIndicator color={theme.mint}/>}
    <Pressable accessibilityRole="button" disabled={busy||!!issue||!!seat?.ready} onPress={start} style={[ui.button,(busy||issue||seat?.ready)&&ui.disabled]}><Text style={ui.buttonText}>{seat?.ready?'Entering the gym…':`Battle ${gym.leader} →`}</Text></Pressable>
    <Text style={s.note}>{earned?`Your ${gym.badge} Badge is already earned. Take on ${gym.leader} again.`:`Win a completed battle to earn the ${gym.badge} Badge.`}</Text>
   </View>
   <Pressable accessibilityRole="button" disabled={busy} onPress={map} style={s.link}><Text style={s.linkText}>Gym map & badges</Text></Pressable>
   <Pressable accessibilityRole="button" disabled={busy||!connected} onPress={quickBattle} style={[s.link,(busy||!connected)&&ui.disabled]}><Text style={s.linkText}>Switch to Quick Battle</Text></Pressable>
  </ScrollView>
 </SafeAreaView>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:theme.navy},header:{padding:22,paddingBottom:16,flexDirection:'row',alignItems:'center',gap:12},title:{fontFamily:'ArenaHeading',fontSize:28,color:theme.paper,marginTop:6},home:{minHeight:44,justifyContent:'center',paddingHorizontal:8},homeText:{fontFamily:theme.font,color:theme.mint,fontSize:14},content:{padding:22,paddingTop:6,paddingBottom:32,gap:22},
 steps:{flexDirection:'row',justifyContent:'space-between',gap:8},step:{fontFamily:'ArenaSubheading',fontSize:10,color:theme.muted},hero:{height:210,borderRadius:18,overflow:'hidden',backgroundColor:theme.deep},shade:{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#0d1b2a99'},heroCopy:{padding:22,gap:8,width:'65%'},leader:{fontFamily:'ArenaHeading',color:theme.paper,fontSize:34},venue:{fontFamily:theme.font,color:theme.paper,fontSize:14},portrait:{position:'absolute',width:122,right:4,top:8},
 trainer:{fontFamily:'ArenaSubheading',fontSize:18,color:theme.paper,marginTop:6},deckName:{fontFamily:'ArenaSubheading',fontSize:22,lineHeight:28,color:theme.paper},note:{fontFamily:theme.font,fontSize:13,lineHeight:21,color:'#bdcbd6'},start:{gap:14},error:{fontFamily:theme.font,color:'#ffc4bb',fontSize:14,lineHeight:22},link:{minHeight:44,justifyContent:'center',alignItems:'center'},linkText:{fontFamily:theme.font,fontSize:13,color:theme.mint},
});
