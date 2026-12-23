import {useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,ActivityIndicator,Animated,Image,Modal,Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView,useSafeAreaInsets} from 'react-native-safe-area-context';
import {CardArt,CardBack} from './battle/visuals';
import {packImage,packName} from './PackArt';
import {packRevealItems} from './collectionModel';
import type {Card} from './types';
import type {Pack,Receipt} from './collection';
import {theme,ui} from './theme';
type Props={pack:Pack;initialReceipt?:Receipt;cards:Card[];server:string;openPack:()=>Promise<Receipt|undefined>;error:string;close:()=>void};
export function PackReveal({pack,initialReceipt,cards,server,openPack,error,close}:Props){
 const catalog=new Map(cards.map(c=>[c.fullName,c]));
 const [receipt,setReceipt]=useState(initialReceipt),[stage,setStage]=useState<'sealed'|'shuffle'|'cards'|'done'>(initialReceipt?'shuffle':'sealed');
 const [index,setIndex]=useState(0),[reduced,setReduced]=useState(false),[flipped,setFlipped]=useState(false),[turning,setTurning]=useState(false),[opening,setOpening]=useState(false);
 const live=useRef(true),openingLock=useRef(false),flipLock=useRef(false);
 const [rotation]=useState(()=>new Animated.Value(0)),[tear]=useState(()=>new Animated.Value(initialReceipt?1:0)),[shuffle]=useState(()=>new Animated.Value(0));
 const {width,height}=useWindowDimensions(),insets=useSafeAreaInsets();
 useEffect(()=>{live.current=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live.current)setReduced(v);});return()=>{live.current=false;rotation.stopAnimation();tear.stopAnimation();shuffle.stopAnimation();};},[rotation,tear,shuffle]);
 useEffect(()=>{
  if(stage!=='shuffle')return;
  const animation=Animated.sequence([Animated.timing(tear,{toValue:1,duration:reduced?0:300,useNativeDriver:true}),Animated.timing(shuffle,{toValue:1,duration:reduced?0:650,useNativeDriver:true})]);
  animation.start(({finished})=>{if(finished&&live.current)setStage('cards');});return()=>animation.stop();
 },[stage,reduced,tear,shuffle]);
 const items=receipt?packRevealItems(receipt):[],item=items[index],card=item&&catalog.get(item.name),done=stage==='done';
 async function unseal(){
  if(openingLock.current)return;openingLock.current=true;setOpening(true);
  const result=await openPack();
  if(live.current){setOpening(false);if(result){setReceipt(result);setStage('shuffle');}}
  openingLock.current=false;
 }
 function next(){
  if(flipLock.current||stage!=='cards')return;
  if(!flipped){flipLock.current=true;setFlipped(true);setTurning(true);Animated.timing(rotation,{toValue:1,duration:reduced?0:280,useNativeDriver:true}).start(()=>{flipLock.current=false;if(live.current)setTurning(false);});return;}
  rotation.setValue(0);setFlipped(false);if(index+1>=items.length)setStage('done');else setIndex(i=>i+1);
 }
 const size=Math.max(130,Math.min(width-64,(height-insets.top-insets.bottom-285)/1.4,340)),packetWidth=Math.min(size,250),packetHeight=packetWidth*1.5;
 return <Modal visible animationType="fade" onRequestClose={close}><SafeAreaView style={s.screen}>
  <View style={s.header}><Text style={[ui.label,{flex:1}]}>{packName(pack.tier).toUpperCase()}</Text><Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close pack reveal" style={s.close}><Text style={s.cross}>×</Text></Pressable></View>
  <View style={s.center}>
   <Text style={s.title}>{done?'Ready for the arena.':stage==='sealed'?'A new discovery awaits.':stage==='shuffle'?'Here come your cards.':item?.bonus?'A little extra magic.':'Meet your new cards.'}</Text>
   <Text style={[ui.body,s.caption]}>{stage==='sealed'?(pack.tier==='starter'?'A complete battle deck + two bonus cards.':'Eight cards. A new possibility in every pack.'):done?`${receipt?.cards.length} cards saved to your collection.`:stage==='shuffle'?'Shuffling your new cards…':`${index+1} / ${items.length}${pack.tier==='starter'?' · Matching cards are stacked':''}`}</Text>
   {(stage==='sealed'||stage==='shuffle')&&<View style={{width:packetWidth,height:packetHeight,marginVertical:16}}>
    {stage==='shuffle'&&[0,1,2,3,4].map(i=><Animated.View key={i} pointerEvents="none" style={[s.dealCard,{width:packetWidth*.72,height:packetWidth*1.008,left:packetWidth*.14,top:packetHeight*.14,opacity:tear,transform:[{translateX:shuffle.interpolate({inputRange:[0,.4,1],outputRange:[0,(i-2)*26,0]})},{translateY:shuffle.interpolate({inputRange:[0,.4,1],outputRange:[30,-16-Math.abs(i-2)*4,0]})},{rotate:shuffle.interpolate({inputRange:[0,.4,1],outputRange:['0deg',`${(i-2)*12}deg`,'0deg']})}]}]}><CardBack/></Animated.View>)}
    <Animated.View pointerEvents="none" style={[s.wrapper,{opacity:tear.interpolate({inputRange:[0,.6,1],outputRange:[1,1,0]}),transform:[{translateY:tear.interpolate({inputRange:[0,1],outputRange:[0,100]})}]}]}>
     <View style={{position:'absolute',top:packetHeight*.105,width:packetWidth,height:packetHeight*.895,overflow:'hidden'}}><Image source={packImage(pack.tier)} resizeMode="contain" style={{width:packetWidth,height:packetHeight,position:'absolute',top:-packetHeight*.105}}/></View>
     <Animated.View style={{width:packetWidth,height:packetHeight*.105,overflow:'hidden',transform:[{translateX:tear.interpolate({inputRange:[0,1],outputRange:[0,60]})},{translateY:tear.interpolate({inputRange:[0,1],outputRange:[0,-130]})},{rotate:tear.interpolate({inputRange:[0,1],outputRange:['0deg','-18deg']})}]}}><Image source={packImage(pack.tier)} resizeMode="contain" style={{width:packetWidth,height:packetHeight}}/></Animated.View>
    </Animated.View>
   </View>}
   {stage==='cards'&&<Pressable onPress={next} disabled={turning} accessibilityRole="button" accessibilityLabel={flipped?'Next card':'Reveal card'} style={{width:size,height:size*1.4,marginVertical:16}}>
    <Animated.View style={[s.face,{transform:[{perspective:1200},{rotateY:rotation.interpolate({inputRange:[0,1],outputRange:['0deg','180deg']})}]}]}><CardBack/></Animated.View>
    <Animated.View style={[s.face,{transform:[{perspective:1200},{rotateY:rotation.interpolate({inputRange:[0,1],outputRange:['180deg','360deg']})}]}]}>{card?<CardArt card={card} server={server}/>:<View style={s.fallback}><Text style={ui.text}>{item.name}</Text><Text style={ui.body}>Artwork is still loading.</Text></View>}</Animated.View>
    {flipped&&item.count>1&&<View style={s.count}><Text style={s.countText}>×{item.count}</Text></View>}
   </Pressable>}
   {stage==='cards'&&<View style={s.cardLabel}><Text numberOfLines={1} style={s.name}>{flipped?(card?.name||item.name):'Tap to turn your card'}</Text><Text style={[ui.label,{color:card?.shiny?theme.yellow:theme.mint}]}>{flipped?`${item.bonus?'BONUS · ':''}${card?.shiny?'✦ SHINY · ':''}${card?.rarity?.toUpperCase()||''}`:' '}</Text></View>}
   {done&&<><Text style={s.celebrate}>✦</Text><Text style={[ui.body,s.caption]}>{pack.tier==='starter'?'Your starter deck is ready to play. Find every card in Collection.':'Your new cards are ready to add to a deck.'}</Text></>}
  </View>
  {stage==='sealed'&&!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  <Pressable accessibilityRole="button" style={[ui.button,(opening||turning||stage==='shuffle')&&ui.disabled]} disabled={opening||turning||stage==='shuffle'} onPress={done?close:stage==='sealed'?()=>void unseal():next}>
   {opening?<ActivityIndicator color={theme.navy}/>:<Text style={ui.buttonText}>{done?'See my collection':stage==='sealed'?'Tear open pack →':stage==='shuffle'?'Opening…':flipped?index===items.length-1?'Finish opening':'Next card →':'Reveal card'}</Text>}
  </Pressable>
  <Text style={s.foot}>{receipt?'Saved to your profile · Replay the reveal from Packs.':'Your pack opens when you tear the seal.'}</Text>
 </SafeAreaView></Modal>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:theme.navy,paddingHorizontal:24},header:{flexDirection:'row',alignItems:'center',gap:12,minHeight:52},close:{width:44,height:44,alignItems:'center',justifyContent:'center'},cross:{color:theme.paper,fontSize:30},center:{flex:1,alignItems:'center',justifyContent:'center',gap:8},title:{...ui.title,fontSize:25,lineHeight:30,textAlign:'center'},caption:{textAlign:'center',fontSize:13,lineHeight:20},wrapper:{position:'absolute',inset:0},face:{position:'absolute',width:'100%',height:'100%',backfaceVisibility:'hidden'},dealCard:{position:'absolute'},cardLabel:{minHeight:52,alignItems:'center',gap:7},name:{fontFamily:'ArenaSubheading',color:theme.paper,fontSize:21,fontWeight:'700'},count:{position:'absolute',right:-10,top:-10,borderRadius:20,backgroundColor:theme.yellow,paddingHorizontal:14,paddingVertical:7},countText:{fontFamily:'ArenaHeading',fontSize:20,color:theme.navy},fallback:{flex:1,backgroundColor:theme.deep,borderRadius:12,alignItems:'center',justifyContent:'center',padding:20,gap:12},celebrate:{fontSize:110,color:theme.yellow,margin:20},foot:{...ui.label,textAlign:'center',paddingVertical:14,fontSize:9,letterSpacing:0},error:{color:'#ffb6b6',fontFamily:theme.font,fontSize:13,lineHeight:18,marginBottom:14}});
