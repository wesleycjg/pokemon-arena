import {Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {CutPanel} from './CutPanel';
import {GymBadge,badgeStyle} from './GymBadge';
import {gymHomePreview,type GymProgress} from './gym';
import {gymJourneyArt} from './gymJourneyArt';
import {theme,ui} from './theme';
import {expeditionView,type ExpeditionProgress} from './expedition';

export function GymJourneyCard({progress,expedition,open}:{progress?:GymProgress;expedition?:ExpeditionProgress;open:()=>void}){
 const {next,rematch,earnedIds,kind,total}=gymHomePreview(progress);
 const art=next?gymJourneyArt[next.id]:null;
 const accent=next?badgeStyle(next.id).accent:theme.mint;
 const route=expedition?.routes.find(r=>r.to===next?.id),journey=route?expeditionView(route):null;
 const stage=kind==='ready'?'NEXT CHALLENGE':kind==='expedition'?'THE KANTO EXPEDITION':kind==='coming-soon'?'ON THE HORIZON · COMING LATER':kind==='complete'?'KANTO BADGES COMPLETE':'YOUR JOURNEY AWAITS';
 return <CutPanel style={s.panel} accent={theme.mint}>
  <View style={s.header}>
   <Text style={[ui.label,{color:theme.mint}]}>{expedition?'THE KANTO EXPEDITION':'KANTO GYM CHALLENGE'}</Text>
   <View style={ui.row}><Text style={[s.title,ui.grow]}>Your badge journey</Text><Text accessibilityLabel={`${earnedIds.length} of ${total} badges earned`} style={s.count}>{earnedIds.length}<Text style={s.countTotal}> / {total}</Text></Text></View>
  </View>
  <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`Explore the Kanto gym map. ${earnedIds.length} of ${total} badges earned.${next?` ${next.city}: ${kind==='ready'?'next challenge':kind==='expedition'?'expedition destination':'coming later'}.`:''}`} style={({pressed})=>[s.map,pressed&&{opacity:.85}]}>
   <Image source={require('../assets/gyms/kanto-journey-v1.png')} style={StyleSheet.absoluteFill} resizeMode="contain" accessible={false}/>
   <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    {Object.entries(gymJourneyArt).map(([id,place],i)=>{
     const earned=earnedIds.includes(id),focused=next?.id===id;
     return <View key={id} style={[s.pin,{left:`${place.x}%`,top:`${place.y}%`},earned&&s.earnedPin,focused&&[s.focusPin,{borderColor:accent}]]}>
      <Text style={[s.pinText,earned&&{color:theme.navy},focused&&{color:accent}]}>{earned?'✓':i+1}</Text>
     </View>;
    })}
   </View>
  </Pressable>
  <View style={s.body}>
   <View style={s.legend}><Text style={s.legendText}>✓ Earned</Text><Text style={[s.legendText,{color:accent}]}>◉ {kind==='ready'?'Next challenge':kind==='coming-soon'?'Next preview':kind==='expedition'?'Next destination':'Journey map'}</Text><Text style={s.legendText}>1–8 Gyms</Text></View>
   <Text style={[ui.label,{color:accent,letterSpacing:1.2}]}>{stage}</Text>
   {next?<>
    <View style={s.preview}>
     {art&&<View style={s.portraitFrame}>
      <Image source={art.scene} style={StyleSheet.absoluteFill} resizeMode="cover" accessible={false}/>
      <View style={s.shade}/>
      <Image source={art.portrait} style={[s.portrait,{height:104/art.portraitRatio}]} resizeMode="contain" accessible={false}/>
     </View>}
     <View style={s.previewCopy}><Text style={s.leader}>{next.leader}</Text><Text style={s.city}>{next.city}</Text><View style={s.badgeRow}><GymBadge id={next.id} size={36}/><Text style={[s.badgeName,{color:accent}]}>{next.badge}{'\n'}Badge</Text></View></View>
    </View>
    <Text style={ui.body}>{art?.hint||`${next.theme} awaits at ${next.city}.`}</Text>
    {kind==='coming-soon'&&<Text style={s.note}>This gym is a preview.{rematch?` ${rematch.leader} rematches are open now.`:' More challenges are on the way.'}</Text>}
    {kind==='ready'&&<Text style={s.note}>Choose a deck you own and take on {next.leader}.</Text>}
    {kind==='expedition'&&<><Text style={ui.body}>{journey?.stateLabel||'Travel to your next gym'}</Text><Text style={s.note}>{journey?`${journey.label} · ${journey.remainingLabel}`:'Open your journey to begin.'}</Text><Text style={s.note}>A cumulative adventure through Kanto. Brock rematches remain open.</Text></>}
   </>:<Text style={ui.body}>{kind==='complete'?'Your gym badges are all in the cabinet. Revisit a gym or admire your collection.':'Connect once to load your badge progress and next challenge.'}</Text>}
   <Pressable accessibilityRole="button" onPress={open} style={({pressed})=>[ui.button,ui.secondary,pressed&&{opacity:.7}]}><Text style={[ui.buttonText,ui.secondaryText]}>Gyms & trophy cabinet →</Text></Pressable>
  </View>
 </CutPanel>;
}

const s=StyleSheet.create({
 panel:{padding:0,gap:0},header:{padding:26,gap:12},title:{fontFamily:'ArenaSubheading',fontSize:20,color:theme.paper},count:{fontFamily:'ArenaHeading',fontSize:28,color:theme.yellow},countTotal:{fontFamily:theme.font,fontSize:14,color:theme.muted},
 map:{width:'100%',aspectRatio:1.5,backgroundColor:theme.deep,overflow:'hidden'},
 pin:{position:'absolute',width:22,height:22,marginLeft:-11,marginTop:-11,borderRadius:11,borderWidth:1,borderColor:'#d6e7ea99',backgroundColor:'#152a40e8',alignItems:'center',justifyContent:'center'},
 earnedPin:{backgroundColor:theme.mint,borderColor:theme.paper},focusPin:{width:28,height:28,marginLeft:-14,marginTop:-14,borderRadius:14,borderWidth:2,backgroundColor:theme.deep,shadowColor:'#000',shadowOpacity:.4,shadowRadius:5,shadowOffset:{width:0,height:2}},pinText:{fontFamily:theme.font,fontSize:11,fontWeight:'800',color:'#ecf4f7'},
 body:{padding:26,paddingTop:16,gap:16},legend:{flexDirection:'row',justifyContent:'space-between',gap:8,flexWrap:'wrap'},legendText:{fontFamily:theme.font,fontSize:9,color:theme.muted},
 preview:{flexDirection:'row',alignItems:'center',gap:18},portraitFrame:{width:86,height:114,overflow:'hidden',borderRadius:12,backgroundColor:theme.deep},shade:{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#10223666'},portrait:{position:'absolute',width:104,left:-9,top:6},previewCopy:{flex:1,gap:6},leader:{fontFamily:'ArenaHeading',fontSize:25,color:theme.paper},city:{fontFamily:theme.font,fontSize:12,color:'#d6e4ed'},badgeRow:{flexDirection:'row',alignItems:'center',gap:8,marginTop:2},badgeName:{fontFamily:'ArenaSubheading',fontSize:12,lineHeight:17,flex:1},note:{fontFamily:theme.font,fontSize:12,lineHeight:20,color:theme.mint},
});
