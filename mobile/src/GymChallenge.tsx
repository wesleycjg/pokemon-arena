import {ActivityIndicator,Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {CollectionController} from './collection';
import type {Room} from './types';
import {gymEntry} from './gym';
import {GymBadge,badgeStyle} from './GymBadge';
import {CardArt} from './battle/visuals';
import {CutPanel} from './CutPanel';
import {theme,ui} from './theme';

export function GymChallenge({collection,room,connected,busy,error,choose,close}:{collection:CollectionController;room:Room|null;connected:boolean;busy:boolean;error:string|null;choose:(id:string)=>Promise<boolean>;close:()=>void}){
 const progress=collection.profile?.gym,gyms=progress?.gyms||[],badges=progress?.badges||[];
 const blocked=gymEntry(room,connected,collection.profile?.id,collection.online);
 const aces=['Onix','Machamp','Hitmonchan'].flatMap(name=>{const card=collection.catalog?.cards.find(c=>c.name===name&&!c.shiny);return card?[card]:[];});
 return <Modal visible animationType="slide" onRequestClose={close}><SafeAreaView style={s.screen}>
  <View style={s.header}><View style={ui.grow}><Text style={ui.label}>YOUR KANTO JOURNEY</Text><Text style={s.heading}>Gym Challenge</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Close gym challenge" disabled={busy} onPress={close} style={s.close}><Text style={s.cross}>×</Text></Pressable></View>
  <ScrollView contentContainerStyle={s.content}>
   <Text style={ui.body}>One trainer. Eight badges to aim for. Begin in Pewter City, with Brock’s Boulder Brawlers in the rocky caverns of Mt. Moon.</Text>
   <View style={ui.row}><Text style={s.total}>{badges.length}<Text style={ui.body}> / 8 badges</Text></Text><View style={ui.grow}/><Text style={ui.label}>{collection.online?'SAVED TO YOUR PROFILE':'SAVED ON THIS IPHONE'}</Text></View>
   {!progress&&<Text style={ui.body}>Connect to the updated household server to load your Gym Challenge map and badges.</Text>}
   {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
   <CutPanel style={ui.panel} fill="#253849" accent={badgeStyle('boulder').accent}><View style={ui.row}><GymBadge id="boulder" size={84}/><View style={ui.grow}><Text style={[ui.label,{color:badgeStyle('boulder').accent}]}>ROCK · PEWTER CITY</Text><Text style={s.heading}>Boulder Badge</Text></View></View><Text style={ui.body}>Brock brings Onix and a Fighting team with powerful evolutions. Enter the challenge, choose your deck, then face him in the gym.</Text>
    {!!aces.length&&<View style={s.cards}>{aces.map(card=><View key={card.fullName} style={s.card}><CardArt card={card} server={collection.base}/></View>)}</View>}
    <Text style={ui.body}>Win a completed battle to earn your badge. Rematches keep Brock and the same deck. You can challenge again after earning it.</Text>
    {!!blocked&&<Text style={s.hint}>{blocked}</Text>}
    {busy&&<View style={ui.row}><ActivityIndicator color={theme.mint}/><Text style={ui.body}>Preparing your challenge…</Text></View>}
    <Pressable accessibilityRole="button" disabled={busy||!!blocked||!gyms.some(g=>g.id==='boulder'&&g.available)} onPress={()=>void choose('boulder')} style={[ui.button,(busy||!!blocked)&&ui.disabled]}><Text style={ui.buttonText}>{room?.challenge?.id==='boulder'?'Continue Boulder Challenge →':'Prepare Boulder Challenge →'}</Text></Pressable>
    {blocked&&<Pressable accessibilityRole="button" disabled={busy} style={[ui.button,ui.secondary]} onPress={close}><Text style={[ui.buttonText,ui.secondaryText]}>Back</Text></Pressable>}
   </CutPanel>
   <Text style={s.heading}>The Kanto trail</Text>
   <View style={s.trail}>{gyms.map((gym,i)=>{const earned=badges.some(b=>b.id===gym.id);return <View key={gym.id} style={[s.stop,i%2===1&&s.indent]}>
    {i<gyms.length-1&&<View style={s.path}/>}
    <GymBadge id={gym.id} size={76} earned={earned} muted={!earned&&!gym.available} label={`${gym.badge} Badge · ${badgeStyle(gym.id).type}, ${earned?'earned':gym.available?'available to earn':'coming later'}`}/>
    <View style={[ui.grow,{gap:4}]}><Text style={[ui.label,{color:badgeStyle(gym.id).accent}]}>{String(i+1).padStart(2,'0')} · {badgeStyle(gym.id).type.toUpperCase()}</Text><Text style={s.stopTitle}>{gym.city}</Text><Text style={ui.body}>{gym.leader} · {gym.badge} Badge</Text><Text style={[ui.label,{color:earned?theme.yellow:gym.available?theme.mint:theme.muted}]}>{earned?'BADGE EARNED':gym.available?'CHALLENGE OPEN':'COMING LATER'}</Text></View>
   </View>;})}</View>
   <Text style={s.heading}>Trophy cabinet</Text><Text style={ui.body}>Your badges stay with your trainer profile. Quick Battles and practice matches do not award gym badges.</Text>
   <View style={s.cabinet}>{gyms.map(gym=>{const badge=badges.find(b=>b.id===gym.id);return <View key={gym.id} style={[s.trophy,badge&&{borderColor:badgeStyle(gym.id).accent}]}><GymBadge id={gym.id} size={104} earned={!!badge} muted={!badge} label={`${gym.badge} Badge, ${badge?'earned':'not earned'}`}/><Text style={s.trophyName}>{gym.badge}</Text><Text style={[ui.label,{color:badgeStyle(gym.id).accent,letterSpacing:1}]}>{badgeStyle(gym.id).type.toUpperCase()}</Text><Text style={s.date}>{badge?new Date(badge.earnedAt).toLocaleDateString():'Not earned'}</Text></View>;})}</View>
   <CutPanel style={ui.panel}><Text style={ui.label}>INDIGO PLATEAU · COMING LATER</Text><Text style={s.heading}>The Elite Four</Text><Text style={ui.body}>An eventual challenge beyond all eight gyms. Boulder is open now; the remaining gyms and Elite Four will arrive in later updates.</Text></CutPanel>
  </ScrollView>
 </SafeAreaView></Modal>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:theme.navy},header:{flexDirection:'row',alignItems:'center',padding:22,gap:12},heading:{fontFamily:'ArenaHeading',fontSize:25,color:theme.paper,fontWeight:'700',marginTop:6},close:{width:48,height:48,alignItems:'center',justifyContent:'center'},cross:{fontSize:34,color:theme.paper},content:{padding:22,paddingTop:4,gap:22,paddingBottom:40},total:{fontFamily:'ArenaHeading',fontSize:32,color:theme.yellow},trail:{gap:20,paddingVertical:8},stop:{flexDirection:'row',alignItems:'center',gap:16,minHeight:94},indent:{marginLeft:24},path:{position:'absolute',left:37,top:84,width:2,height:30,backgroundColor:theme.line},stopTitle:{fontFamily:'ArenaSubheading',fontSize:18,color:theme.paper,fontWeight:'700'},hint:{fontFamily:'ArenaSans',fontSize:13,lineHeight:21,color:theme.mint},error:{fontFamily:'ArenaSans',color:'#ffc4bb',lineHeight:22},cards:{flexDirection:'row',gap:10},card:{flex:1,aspectRatio:1/1.4},cabinet:{flexDirection:'row',flexWrap:'wrap',gap:12},trophy:{width:'46%',flexGrow:1,alignItems:'center',paddingVertical:22,paddingHorizontal:10,gap:9,backgroundColor:theme.deep,borderRadius:16,borderWidth:1,borderColor:theme.line},trophyName:{fontFamily:'ArenaSubheading',color:theme.paper,fontSize:15},date:{fontFamily:'ArenaSans',color:theme.muted,fontSize:11}});
