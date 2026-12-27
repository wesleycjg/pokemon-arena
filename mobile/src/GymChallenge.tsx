import {useEffect,useRef,useState,type ComponentRef} from 'react';
import {ActivityIndicator,Image,Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {CollectionController} from './collection';
import type {Room} from './types';
import {gymChallengeView,gymEntry,type GymPageChoice} from './gym';
import {gymJourneyArt} from './gymJourneyArt';
import {GymBadge,badgeStyle} from './GymBadge';
import {CardArt} from './battle/visuals';
import {CutPanel} from './CutPanel';
import {theme,ui} from './theme';
import {ExpeditionPanel} from './ExpeditionPanel';

export function GymChallenge({collection,room,connected,busy,error,choose,close}:{collection:CollectionController;room:Room|null;connected:boolean;busy:boolean;error:string|null;choose:(id:string)=>Promise<boolean>;close:()=>void}){
 const progress=collection.profile?.gym,gyms=progress?.gyms||[],badges=progress?.badges||[];
 const [choice,setChoice]=useState<GymPageChoice|null>(null),scroll=useRef<ComponentRef<typeof ScrollView>>(null);
 const page=gymChallengeView(progress,collection.profile?.id,choice),gym=page.selected;
 const route=collection.profile?.expedition?.routes.find(r=>r.to===gym?.id);
 const art=gym?gymJourneyArt[gym.id]:null,accent=gym?badgeStyle(gym.id).accent:theme.mint;
 const blocked=gymEntry(room,connected,collection.profile?.id,collection.online);
 const aces=(gym?.id==='boulder'?['Onix','Machamp','Hitmonchan']:gym?.id==='cascade'?['Starmie','Golduck','Seaking']:[]).flatMap(name=>{const card=collection.catalog?.cards.find(c=>c.name===name&&!c.shiny);return card?[card]:[];});
 useEffect(()=>{scroll.current?.scrollTo({y:0,animated:false});},[page.progressKey]);
 function inspect(id:string){setChoice({progressKey:page.progressKey,id});scroll.current?.scrollTo({y:0,animated:false});}
 const disabled=busy||!!blocked||!page.canChallenge;
 return <Modal visible animationType="slide" onRequestClose={close}><SafeAreaView style={s.screen}>
  <View style={s.header}><View style={ui.grow}><Text style={ui.label}>YOUR KANTO JOURNEY</Text><Text style={s.heading}>{collection.profile?.expedition?'Kanto Expedition':'Gym Challenge'}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Close gym challenge" disabled={busy} onPress={close} style={s.close}><Text style={s.cross}>×</Text></Pressable></View>
  <ScrollView ref={scroll} contentContainerStyle={s.content}>
   <Text style={ui.body}>{page.next?`${page.earnedIds.length?'Your journey continues.':'Your journey begins.'} Next stop: ${page.next.city}, with ${page.next.leader}. Earned badges stay in your cabinet, and you can revisit completed gyms below.`:page.kind==='complete'?'All eight Kanto badges earned. Revisit a gym for another battle whenever you like.':'Connect to load your Gym Challenge journey and saved badges.'}</Text>
   <View style={ui.row}><Text style={s.total}>{page.earnedIds.length}<Text style={ui.body}> / {page.total} badges</Text></Text><View style={ui.grow}/><Text style={ui.label}>{collection.online?'SAVED TO YOUR PROFILE':'SAVED ON THIS IPHONE'}</Text></View>
   {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
   {!!route&&<ExpeditionPanel key={`${collection.profile?.id}:${route.id}`} collection={collection} route={route} choose={choose}/>}
   {gym&&<CutPanel style={s.feature} fill="#253849" accent={accent}>
    <View style={s.featureHeading}><Text style={[ui.label,{color:accent}]}>{page.earned?page.heading:page.isNext?page.heading:page.canChallenge?'GYM CHALLENGE':gym.contentReady?'EXPEDITION · GYM LOCKED':'GYM PREVIEW · COMING LATER'}</Text>
     <View style={ui.row}><GymBadge id={gym.id} size={62} earned={page.earned}/><View style={ui.grow}><Text style={[ui.label,{color:accent,letterSpacing:1}]}>{badgeStyle(gym.id).type.toUpperCase()} · {gym.city.toUpperCase()}</Text><Text style={s.heading}>{gym.badge} Badge</Text></View></View>
    </View>
    {art&&<View style={s.scene}>
     <Image source={art.scene} style={StyleSheet.absoluteFill} resizeMode="cover" accessible={false}/><View style={s.shade}/>
     <View style={s.heroCopy}><Text style={s.leader}>{gym.leader}</Text><Text style={s.heroNote}>{page.earned?'Challenge completed':page.isNext?'Your next gym':'Kanto Gym Leader'}</Text></View>
     <Image source={art.portrait} style={[s.portrait,{height:120/art.portraitRatio}]} resizeMode="contain" accessible={false}/>
    </View>}
    <View style={s.featureBody}>
     <Text style={ui.body}>{page.earned?`Your ${gym.badge} Badge is already earned. Take on ${gym.leader} again with another deck or a new strategy.`:art?.hint||`${gym.theme} awaits at ${gym.city}.`}</Text>
     {!!aces.length&&<View style={s.cards}>{aces.map(card=><View key={card.fullName} style={s.card}><CardArt card={card} server={collection.base}/></View>)}</View>}
     {page.canChallenge?<>
      <Text style={s.hint}>{page.earned?'Rematches keep this gym opponent. Your badge stays earned.':'Choose your deck, then win a completed gym battle to earn this badge.'}</Text>
      {!!blocked&&<Text style={s.hint}>{blocked}</Text>}
      {busy&&<View style={ui.row}><ActivityIndicator color={theme.mint}/><Text style={ui.body}>Preparing your challenge…</Text></View>}
      <Pressable accessibilityRole="button" disabled={disabled} onPress={()=>void choose(gym.id)} style={[ui.button,disabled&&ui.disabled]}><Text style={ui.buttonText}>{page.earned?`Rematch ${gym.leader} →`:room?.challenge?.id===gym.id?`Continue ${gym.badge} Challenge →`:`Prepare ${gym.badge} Challenge →`}</Text></Pressable>
     </>:<View style={s.coming}><Text style={[ui.label,{color:accent}]}>{gym.contentReady?'COMPLETE YOUR EXPEDITION':'COMING LATER'}</Text><Text style={s.hint}>{gym.contentReady?`${gym.leader}’s team is ready. Reach ${gym.city} on your own expedition to unlock the challenge. Your previous gym rematches stay open.`:`${gym.leader}’s battle isn’t available yet. This stop is a preview of the Kanto journey.`}</Text></View>}
     {!page.isNext&&page.next&&<Pressable accessibilityRole="button" disabled={busy} onPress={()=>inspect(page.next!.id)} style={[ui.button,ui.secondary]}><Text style={[ui.buttonText,ui.secondaryText]}>Next stop · {page.next.leader} →</Text></Pressable>}
    </View>
   </CutPanel>}
   {!!page.completed.length&&<View style={s.revisits}><Text style={s.heading}>Revisit completed gyms</Text><Text style={s.hint}>Your badges stay earned. Pick a gym to face its leader again.</Text>
    {page.completed.map(done=><Pressable key={done.id} accessibilityRole="button" accessibilityLabel={`Revisit ${done.leader}. ${done.badge} Badge earned.`} disabled={busy} onPress={()=>inspect(done.id)} style={[s.revisit,busy&&ui.disabled]}>
     <GymBadge id={done.id} size={56} earned/><View style={ui.grow}><Text style={s.stopTitle}>{done.leader}</Text><Text style={s.hint}>{done.badge} Badge · earned</Text></View><Text style={s.revisitLink}>Revisit →</Text>
    </Pressable>)}
   </View>}
   <Text style={s.heading}>The Kanto trail</Text>
   <View style={s.trail}>{gyms.map((stop,i)=>{const earned=page.earnedIds.includes(stop.id),next=page.next?.id===stop.id,selected=gym?.id===stop.id;return <Pressable key={stop.id} accessibilityRole="button" accessibilityState={{selected,disabled:busy}} accessibilityLabel={`${stop.leader}, ${stop.city}. ${earned?'Badge earned. Revisit gym.':next?'Your next stop.':'View gym.'} ${!stop.available?stop.contentReady?'Complete your expedition to unlock.':'Battle coming later.':''}`} disabled={busy} onPress={()=>inspect(stop.id)} style={[s.stop,selected&&{borderColor:badgeStyle(stop.id).accent},busy&&ui.disabled]}>
    <GymBadge id={stop.id} size={62} earned={earned} muted={!earned&&!stop.available}/>
    <View style={[ui.grow,{gap:4}]}><Text style={[ui.label,{color:badgeStyle(stop.id).accent,letterSpacing:1}]}>{String(i+1).padStart(2,'0')} · {badgeStyle(stop.id).type.toUpperCase()}</Text><Text style={s.stopTitle}>{stop.city}</Text><Text style={s.hint}>{stop.leader} · {stop.badge} Badge</Text><Text style={[ui.label,{color:earned?theme.yellow:next?theme.mint:theme.muted,letterSpacing:1}]}>{earned?'EARNED · REVISIT':next?stop.available?'NEXT CHALLENGE':stop.contentReady?'EXPEDITION · GYM LOCKED':'NEXT STOP · COMING LATER':stop.available?'CHALLENGE OPEN':stop.contentReady?'EXPEDITION · GYM LOCKED':'COMING LATER'}</Text></View>
   </Pressable>;})}</View>
   <Text style={s.heading}>Trophy cabinet</Text><Text style={ui.body}>Your badges stay with your trainer profile. Quick Battles and practice matches do not award gym badges.</Text>
   <View style={s.cabinet}>{gyms.map(stop=>{const badge=badges.find(b=>b.id===stop.id);return <View key={stop.id} style={[s.trophy,badge&&{borderColor:badgeStyle(stop.id).accent}]}><GymBadge id={stop.id} size={104} earned={!!badge} muted={!badge} label={`${stop.badge} Badge, ${badge?'earned':'not earned'}`}/><Text style={s.trophyName}>{stop.badge}</Text><Text style={[ui.label,{color:badgeStyle(stop.id).accent,letterSpacing:1}]}>{badgeStyle(stop.id).type.toUpperCase()}</Text><Text style={s.date}>{badge?new Date(badge.earnedAt).toLocaleDateString():'Not earned'}</Text></View>;})}</View>
   <CutPanel style={ui.panel}><Text style={ui.label}>INDIGO PLATEAU · COMING LATER</Text><Text style={s.heading}>The Elite Four</Text><Text style={ui.body}>A future challenge beyond all eight gyms. Available gyms are marked on your trail above.</Text></CutPanel>
  </ScrollView>
 </SafeAreaView></Modal>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:theme.navy},header:{flexDirection:'row',alignItems:'center',padding:22,gap:12},heading:{fontFamily:'ArenaHeading',fontSize:25,color:theme.paper,fontWeight:'700',marginTop:6},close:{width:48,height:48,alignItems:'center',justifyContent:'center'},cross:{fontSize:34,color:theme.paper},content:{padding:22,paddingTop:4,gap:22,paddingBottom:40},total:{fontFamily:'ArenaHeading',fontSize:32,color:theme.yellow},
 feature:{padding:0,gap:0},featureHeading:{padding:24,gap:18},scene:{height:175,overflow:'hidden',backgroundColor:theme.deep},shade:{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#0d1b2a88'},heroCopy:{padding:24,gap:8,width:'62%'},leader:{fontFamily:'ArenaHeading',fontSize:32,color:theme.paper},heroNote:{fontFamily:theme.font,fontSize:13,lineHeight:20,color:theme.paper},portrait:{position:'absolute',width:120,right:8,top:6},featureBody:{padding:24,gap:20},coming:{gap:10,paddingTop:2},
 trail:{gap:14},stop:{flexDirection:'row',alignItems:'center',gap:16,padding:14,minHeight:100,borderRadius:14,borderWidth:1,borderColor:theme.line,backgroundColor:theme.deep},stopTitle:{fontFamily:'ArenaSubheading',fontSize:18,color:theme.paper,fontWeight:'700'},hint:{fontFamily:'ArenaSans',fontSize:13,lineHeight:21,color:theme.mint},error:{fontFamily:'ArenaSans',color:'#ffc4bb',lineHeight:22},cards:{flexDirection:'row',gap:10},card:{flex:1,aspectRatio:1/1.4},
 revisits:{gap:14},revisit:{flexDirection:'row',alignItems:'center',gap:12,padding:16,borderWidth:1,borderColor:theme.line,borderRadius:14,backgroundColor:theme.deep},revisitLink:{fontFamily:'ArenaSubheading',fontSize:12,color:theme.yellow},cabinet:{flexDirection:'row',flexWrap:'wrap',gap:12},trophy:{width:'46%',flexGrow:1,alignItems:'center',paddingVertical:22,paddingHorizontal:10,gap:9,backgroundColor:theme.deep,borderRadius:16,borderWidth:1,borderColor:theme.line},trophyName:{fontFamily:'ArenaSubheading',color:theme.paper,fontSize:15},date:{fontFamily:'ArenaSans',color:theme.muted,fontSize:11},
});
