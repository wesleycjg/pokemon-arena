import {useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,Easing,Image,Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {CollectionController} from './collection';
import {expeditionView,type ExpeditionRoute,type ExpeditionReceipt} from './expedition';
import {expeditionSyncNotice} from './expeditionSync';
import {gymJourneyArt} from './gymJourneyArt';
import {trainerPortrait} from './trainerPortraits';
import {useBattlePreferences} from './useBattlePreferences';
import {quietMotion} from './battlePreferences';
import {CardArt} from './battle/visuals';
import {CutPanel} from './CutPanel';
import {theme,ui} from './theme';

function JourneyMap({route,profileId,quiet,select}:{route:ExpeditionRoute;profileId?:string;quiet:boolean;select:(id:string)=>void}){
 const [width,setWidth]=useState(300),[motion]=useState(()=>new Animated.Value(0));
 const view=expeditionView(route),start=gymJourneyArt[route.from],end=gymJourneyArt[route.to];
 const points=route.id==='pewter-cerulean'?[[24,21],[33,17],[43,23],[51,27],[59,21],[67,22]]:[[start.x,start.y],...Array.from({length:5},(_,i)=>[start.x+(end.x-start.x)*(i+1)/5,start.y+(end.y-start.y)*(i+1)/5])];
 useEffect(()=>{const a=Animated.timing(motion,{toValue:view.ratio,duration:quiet?0:900,easing:Easing.inOut(Easing.cubic),useNativeDriver:true,isInteraction:false});a.start();return()=>a.stop();},[motion,view.ratio,quiet,route.id]);
 const portrait=trainerPortrait(profileId||null),fractions=points.map((_,i)=>i/5);
 return <View onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={s.map} accessibilityLabel={`${route.name}. ${view.label}. ${view.remainingLabel}.`}>
  <Image source={require('../assets/gyms/kanto-journey-v1.png')} style={StyleSheet.absoluteFill} resizeMode="contain" accessible={false}/>
  {points.slice(1).map((p,i)=>{const from=points[i],x=(p[0]-from[0])*width/100,y=(p[1]-from[1])*width/150,length=Math.hypot(x,y);return <View pointerEvents="none" key={i} style={[s.path,{left:from[0]*width/100+x/2-length/2,top:from[1]*width/150+y/2,width:length,backgroundColor:view.ratio>i/5?theme.yellow:'#ecf4f788',transform:[{rotate:`${Math.atan2(y,x)}rad`}]}]}/>;})}
  {route.milestones.map((m,i)=><Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`${m.location}. ${m.title}. ${m.receipt?'Claimed':m.reached?'Ready to claim':'Ahead'}.`} onPress={()=>select(m.id)} hitSlop={8} style={[s.pin,{left:`${points[i+1][0]}%`,top:`${points[i+1][1]}%`},m.reached&&s.reached]}><Text style={s.pinText}>{m.receipt?'✓':i+1}</Text></Pressable>)}
  <Animated.View pointerEvents="none" style={[s.marker,{transform:[{translateX:motion.interpolate({inputRange:fractions,outputRange:points.map(p=>p[0]*width/100)})},{translateY:motion.interpolate({inputRange:fractions,outputRange:points.map(p=>p[1]*width/150)})}]}]}>{portrait?<Image source={portrait} style={s.markerArt}/>:<Text style={s.markerText}>YOU</Text>}</Animated.View>
  <View style={s.mapCaption}><Text style={s.mapName}>{route.name}</Text><Text style={s.mapNote}>{route.environment}</Text></View>
 </View>;
}

export function ExpeditionPanel({collection,route,choose}:{collection:CollectionController;route:ExpeditionRoute;choose:(id:string)=>Promise<boolean>}){
 const view=expeditionView(route),destination=collection.profile?.gym?.gyms.find(g=>g.id===route.to),source=collection.profile?.gym?.gyms.find(g=>g.id===route.from);
 const syncNotice=expeditionSyncNotice(route,collection.profile?.expedition?.activitySync),notStarted=route.status==='ready'&&!route.journeyId;
 const [mode,setMode]=useState<'steps'|'manual'>(route.mode||'steps'),[selected,setSelected]=useState<string|null>(null),[reveal,setReveal]=useState<ExpeditionReceipt|null>(null),[systemReduced,setSystemReduced]=useState(false);
 const {preferences}=useBattlePreferences(),quiet=quietMotion(preferences,systemReduced),requests=useRef(new Map<string,string>());
 const request=(key:string)=>{if(!requests.current.has(key))requests.current.set(key,collection.newRequest());return requests.current.get(key)!;};
 useEffect(()=>{void AccessibilityInfo.isReduceMotionEnabled().then(setSystemReduced);const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setSystemReduced);return()=>sub.remove();},[]);
 const checkpoint=route.milestones.find(m=>m.id===selected)||view.claimable[0]||view.upcoming||route.milestones.at(-1)!;
 const disabled=collection.busy||!collection.online,canStart=route.status==='ready'||route.status==='paused';
 async function claim(id:string){const result=await collection.claimExpedition(route.id,id,request(`claim:${route.id}:${id}`));if(result){setReveal(result);setSelected(id);}}
 return <CutPanel style={s.panel} accent={theme.mint}>
  <View style={s.copy}><Text style={[ui.label,{color:theme.mint}]}>THE KANTO EXPEDITION · PRIVATE</Text><Text style={s.heading}>{source?.city} →{ '\n'}{destination?.city}</Text><Text style={s.state}>{view.stateLabel}</Text></View>
  <JourneyMap route={route} profileId={collection.profile?.id} quiet={quiet} select={setSelected}/>
  <View style={s.copy}>
   <Text style={s.heading}>{notStarted?'Expedition not started':view.label}</Text><View accessible accessibilityRole="progressbar" accessibilityValue={{min:0,max:route.target,now:route.progress,text:notStarted?'Expedition not started':view.label}} style={s.track}><View style={[s.fill,{width:`${view.ratio*100}%`}]}/></View><Text style={ui.body}>{notStarted?`${route.target.toLocaleString()} steps to your next gym`:view.remainingLabel}</Text>
   <Text style={s.note}>Cumulative progress. No monthly resets, deadlines or lost discoveries.</Text>
   <View style={s.checkpoint}><Text style={[ui.label,{color:theme.yellow}]}>{syncNotice.title}</Text><Text style={s.note}>{syncNotice.detail}</Text></View>
   {!collection.online&&<Text style={s.note}>Saved on this iPhone. Reconnect to claim rewards or change your expedition.</Text>}
   <Pressable accessibilityRole="button" disabled={collection.syncing} onPress={()=>void collection.refresh()} style={s.link}><Text style={s.note}>{collection.syncing?'Checking progress…':'Refresh journey progress ↻'}</Text></Pressable>
   {!!route.lastSyncedAt&&<Text style={s.note}>Last progress received: {new Date(route.lastSyncedAt).toLocaleString()}</Text>}
   {route.status==='locked'&&<Text style={ui.body}>Earn the {source?.badge} Badge to begin this route. Existing gym rematches are always available.</Text>}
   {route.status==='coming-soon'&&<Text style={ui.body}>A future expedition: {route.theme}. The Moonlit Passage is the first playable route.</Text>}
   {canStart&&<>
    <Text style={ui.body}>Choose how to travel. Only PiP-authorised progress counts. Arena receives journey totals, never raw health records.</Text>
    <View style={s.options}>{(['steps','manual'] as const).map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:mode===value}} onPress={()=>setMode(value)} style={[s.option,mode===value&&s.chosen]}><Text style={s.optionText}>{mode===value?'✓ ':''}{value==='steps'?'Steps':'Non-step journey'}</Text></Pressable>)}</View>
    <Text style={s.note}>{mode==='steps'?`${route.target.toLocaleString()} cumulative steps, authorised by PiP.`:'Five equivalent stages through PiP-approved manual or non-step activities. The same checkpoints, rewards and gym access; no walking required.'}</Text>
    <Pressable accessibilityRole="button" disabled={disabled} onPress={()=>void collection.expeditionConsent(route.id,mode,true,route.consentVersion,request(`consent:${route.id}:${mode}:${route.consentVersion}:true`))} style={[ui.button,disabled&&ui.disabled]}><Text style={ui.buttonText}>{route.status==='paused'?'Resume expedition':'Opt in & start expedition'} →</Text></Pressable>
   </>}
   {route.optedIn&&<Pressable accessibilityRole="button" disabled={disabled} onPress={()=>void collection.expeditionConsent(route.id,route.mode||'steps',false,route.consentVersion,request(`consent:${route.id}:${route.consentVersion}:false`))} style={s.link}><Text style={s.note}>Pause activity sharing · keep my progress</Text></Pressable>}
   <View style={s.checkpoint}>
    <Text style={[ui.label,{color:theme.yellow}]}>{checkpoint.receipt?'DISCOVERY RECORDED':checkpoint.reached?'CHECKPOINT REACHED':'UPCOMING CHECKPOINT'}</Text><Text style={s.heading}>{checkpoint.location}</Text><Text style={ui.body}>{checkpoint.title}</Text><Text style={s.note}>{route.mode==='manual'?`Stage ${route.milestones.indexOf(checkpoint)+1} of 5`:`${checkpoint.at.toLocaleString()} steps`} · {checkpoint.kind==='card'?'1 curated card for your collection':checkpoint.kind==='encounter'?'An encounter for your journal':checkpoint.kind==='arrival'?'Gym access, not a badge':'An expedition keepsake, no battle effects'}</Text>
    {checkpoint.receipt?<Pressable accessibilityRole="button" onPress={()=>setReveal(checkpoint.receipt)} style={[ui.button,ui.secondary]}><Text style={[ui.buttonText,ui.secondaryText]}>View discovery →</Text></Pressable>:checkpoint.reached?<Pressable accessibilityRole="button" disabled={disabled} onPress={()=>void claim(checkpoint.id)} style={[ui.button,disabled&&ui.disabled]}><Text style={ui.buttonText}>{checkpoint.kind==='arrival'?`Meet ${destination?.leader}`:'Discover & claim'} →</Text></Pressable>:null}
   </View>
   {!!collection.error&&<Text accessibilityRole="alert" style={s.error}>{collection.error}</Text>}
   <Text style={s.heading}>Expedition journal</Text><Text style={s.note}>{route.theme} · discoveries are separate from packs and PiP points.</Text>
   {route.startedAt&&<View style={s.journal}><Text style={s.journalTitle}>Departed {source?.city}</Text><Text style={s.note}>{new Date(route.startedAt).toLocaleDateString()}</Text></View>}
   {route.milestones.map(m=><Pressable key={m.id} accessibilityRole="button" onPress={()=>{setSelected(m.id);if(m.receipt)setReveal(m.receipt);}} style={s.journal}><Text style={[s.journalTitle,{color:m.reached?theme.paper:theme.muted}]}>{m.receipt?'✓':m.reached?'◉':'○'} {m.location}</Text><Text style={s.note}>{m.receipt?`${m.receipt.reward.name} · ${m.receipt.reward.kind==='card'?'1 card owned':m.receipt.reward.kind==='encounter'?'encountered':'recorded'}`:m.reached?'Discovery ready to claim':m.title}</Text></Pressable>)}
   <Text style={s.note}>Your journey stays on your phone. Activity totals are not sent to the TV or other trainers.</Text>
  </View>
  {!!reveal&&<ExpeditionReveal key={reveal.id} receipt={reveal} route={route} collection={collection} quiet={quiet} close={()=>{setReveal(null);setSelected(null);}} challenge={()=>{setReveal(null);if(destination?.available)void choose(destination.id);}}/>}
 </CutPanel>;
}
function ExpeditionReveal({receipt,route,collection,quiet,close,challenge}:{receipt:ExpeditionReceipt;route:ExpeditionRoute;collection:CollectionController;quiet:boolean;close:()=>void;challenge:()=>void}){
 const [p]=useState(()=>new Animated.Value(quiet?1:0)),reward=receipt.reward,art=gymJourneyArt[route.to],arrival=reward.kind==='arrival';
 const card=collection.catalog?.cards.find(c=>reward.card?c.fullName===reward.card:c.name===reward.name&&c.kind==='POKEMON'&&!c.shiny);
 const gym=collection.profile?.gym?.gyms.find(g=>g.id===route.to);
 useEffect(()=>{AccessibilityInfo.announceForAccessibility(`${receipt.location}. ${reward.name}. ${reward.kind==='card'?'One card added to your collection.':''}`);const a=Animated.timing(p,{toValue:1,duration:quiet?0:800,useNativeDriver:true,isInteraction:false,easing:Easing.out(Easing.cubic)});a.start();return()=>a.stop();},[p,quiet,receipt.location,reward.name,reward.kind]);
 return <Modal visible animationType={quiet?'none':'fade'} onRequestClose={close}><SafeAreaView style={s.reveal}>
  <View pointerEvents="none" style={StyleSheet.absoluteFill}><Image source={gymJourneyArt[route.art]?.scene||art.scene} style={[StyleSheet.absoluteFill,{width:'100%',height:'100%',opacity:.17}]} resizeMode="cover" accessible={false}/></View>
  <View style={s.revealTop}><Text style={ui.label}>{arrival?'A NEW CHAPTER':reward.kind==='encounter'?'WILD ENCOUNTER':'EXPEDITION DISCOVERY'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close discovery" onPress={close} style={s.close}><Text style={s.cross}>×</Text></Pressable></View>
  <ScrollView contentContainerStyle={s.revealContent}><Animated.View style={[s.revealBody,{opacity:p,transform:[{translateY:quiet?0:p.interpolate({inputRange:[0,1],outputRange:[24,0]})},{scale:quiet?1:p.interpolate({inputRange:[0,1],outputRange:[.9,1]})}]}]}>
   <Text style={s.revealTitle}>{arrival?`Welcome to ${gym?.city}`:reward.name}</Text><Text style={ui.body}>{arrival?route.name:receipt.location}</Text>
   {arrival?<View style={s.arrivalArt}><Image source={art.scene} style={StyleSheet.absoluteFill} resizeMode="cover" accessible={false}/><Image source={art.portrait} style={s.arrivalLeader} resizeMode="contain" accessibilityLabel={`${gym?.leader}, Gym Leader`}/></View>:card?<View style={s.rewardCard}><CardArt server={collection.base} card={card}/></View>:<View style={s.relic}><Text style={s.relicIcon}>{reward.kind==='collectible'?'✧':'◇'}</Text><Text style={s.relicTheme}>{route.theme}</Text></View>}
   <Text style={s.revealDescription}>{arrival?`${gym?.leader} and ${gym?.deckName} await. Win a normal TCG battle to earn the ${gym?.badge} Badge.`:reward.kind==='card'?'One card added to your collection. Normal ownership, evolution and deck-building rules still apply.':reward.kind==='encounter'?'Encounter recorded in your journal. This sighting is not a playable card.':'An exclusive journey keepsake for your journal. It does not change battle rules.'}</Text>
  </Animated.View></ScrollView>
  <View style={s.revealActions}>{arrival&&gym?.available&&<Pressable accessibilityRole="button" onPress={challenge} style={ui.button}><Text style={ui.buttonText}>Prepare {gym.badge} Challenge →</Text></Pressable>}<Pressable accessibilityRole="button" onPress={close} style={[ui.button,ui.secondary]}><Text style={[ui.buttonText,ui.secondaryText]}>Return to expedition</Text></Pressable></View>
 </SafeAreaView></Modal>;
}
const s=StyleSheet.create({
 panel:{padding:0,gap:0},copy:{padding:24,gap:16},heading:{fontFamily:'ArenaHeading',fontSize:23,lineHeight:31,color:theme.paper},state:{fontFamily:'ArenaSubheading',fontSize:11,letterSpacing:1.5,color:theme.yellow},note:{fontFamily:'ArenaSans',fontSize:12,lineHeight:20,color:theme.mint},map:{aspectRatio:1.5,width:'100%',backgroundColor:theme.deep,overflow:'hidden'},path:{position:'absolute',height:3,borderRadius:2},pin:{position:'absolute',width:22,height:22,marginLeft:-11,marginTop:-11,borderRadius:11,alignItems:'center',justifyContent:'center',backgroundColor:theme.paper,borderWidth:2,borderColor:theme.deep},reached:{backgroundColor:theme.yellow},pinText:{color:theme.deep,fontFamily:'ArenaSubheading',fontSize:10},marker:{position:'absolute',left:-18,top:-44,width:36,height:36,borderRadius:18,borderWidth:2,borderColor:theme.yellow,backgroundColor:theme.deep,overflow:'hidden',alignItems:'center',justifyContent:'center'},markerArt:{position:'absolute',width:60,height:145,top:-2},markerText:{fontFamily:'ArenaHeading',fontSize:10,color:theme.paper},mapCaption:{position:'absolute',bottom:0,left:0,right:0,padding:12,backgroundColor:'#102237df',gap:3},mapName:{fontFamily:'ArenaSubheading',fontSize:16,color:theme.paper},mapNote:{fontFamily:'ArenaSans',fontSize:11,color:theme.mint},track:{height:8,borderRadius:4,backgroundColor:theme.deep,overflow:'hidden'},fill:{height:8,backgroundColor:theme.yellow},demo:{fontFamily:'ArenaSubheading',fontSize:11,lineHeight:18,color:theme.yellow},options:{flexDirection:'row',gap:10},option:{flex:1,borderWidth:1,borderColor:theme.line,borderRadius:12,padding:14},chosen:{borderColor:theme.yellow,backgroundColor:theme.deep},optionText:{fontFamily:'ArenaSans',fontSize:13,color:theme.paper},link:{minHeight:44,justifyContent:'center'},checkpoint:{padding:18,gap:12,backgroundColor:theme.deep,borderRadius:16},journal:{paddingVertical:14,gap:5,borderTopWidth:1,borderColor:theme.line},journalTitle:{fontFamily:'ArenaSubheading',fontSize:16,color:theme.paper},error:{fontFamily:'ArenaSans',color:'#ffc4bb',lineHeight:21},reveal:{flex:1,backgroundColor:theme.navy},revealTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:22,paddingTop:8},close:{width:48,height:48,alignItems:'center',justifyContent:'center'},cross:{fontSize:32,color:theme.paper},revealContent:{padding:24,flexGrow:1,justifyContent:'center'},revealBody:{alignItems:'center',gap:22},revealTitle:{fontFamily:'ArenaHeading',fontSize:34,lineHeight:43,color:theme.paper,textAlign:'center'},rewardCard:{width:220,aspectRatio:600/825},revealDescription:{fontFamily:'ArenaSans',fontSize:15,lineHeight:24,color:theme.mint,textAlign:'center'},revealActions:{padding:22,gap:12},arrivalArt:{height:300,width:'100%',borderRadius:18,overflow:'hidden'},arrivalLeader:{height:290,width:'100%',marginTop:10},relic:{height:240,width:240,borderRadius:120,borderWidth:2,borderColor:theme.yellow,backgroundColor:theme.deep,alignItems:'center',justifyContent:'center',gap:16},relicIcon:{fontSize:110,color:theme.yellow},relicTheme:{fontFamily:'ArenaSubheading',fontSize:13,color:theme.mint},
});
