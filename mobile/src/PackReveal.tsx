import {useEffect,useState} from 'react';
import {AccessibilityInfo,Animated,Modal,Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {CardArt} from './battle/visuals';
import type {Card} from './types';
import type {Receipt} from './collection';
import {theme,ui} from './theme';
export function PackReveal({receipt,cards,server,close}:{receipt:Receipt;cards:Card[];server:string;close:()=>void}){
 const catalog=new Map(cards.map(c=>[c.fullName,c]));
 // A starter contains a complete deck; celebrate the two bonus pulls individually.
 const names=receipt.tier==='starter'?receipt.cards.slice(-2):receipt.cards;
 const [index,setIndex]=useState(0),[reduced,setReduced]=useState(false),[flipped,setFlipped]=useState(false),[turning,setTurning]=useState(false);
 const [rotation]=useState(()=>new Animated.Value(0)),{width,height}=useWindowDimensions();
 useEffect(()=>{void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);},[]);
 const card=catalog.get(names[index]),done=index>=names.length;
 function flip(){if(flipped)return;setFlipped(true);setTurning(true);Animated.timing(rotation,{toValue:1,duration:reduced?0:360,useNativeDriver:true}).start(()=>setTurning(false));}
 function next(){if(turning)return;if(!flipped){flip();return;}rotation.setValue(0);setFlipped(false);setIndex(i=>i+1);}
 const size=Math.min(width-64,(height-310)/1.4,340);
 return <Modal visible animationType="fade" onRequestClose={close}><SafeAreaView style={s.screen}>
  <View style={s.header}><Text style={ui.label}>{receipt.tier==='starter'?'STARTER ARENA PACK':'YOUR NEW CARDS'}</Text><Pressable onPress={close} accessibilityLabel="Close pack reveal" style={s.close}><Text style={s.cross}>×</Text></Pressable></View>
  <View style={s.center}><Text style={[ui.title,{textAlign:'center'}]}>{done?'Collection expanded.':receipt.tier==='starter'?'Your bonus pulls.':'A little discovery.'}</Text>
  <Text style={[ui.body,{textAlign:'center'}]}>{done?`${receipt.cards.length} cards added to your collection.`:receipt.tier==='starter'?'Your 60-card starter deck is ready. Two more surprises await.':`${index+1} of ${names.length} · Tap to reveal`}</Text>
  {!done&&<Pressable onPress={next} accessibilityLabel={flipped?'Next card':'Reveal card'} style={{width:size,height:size*1.4,marginVertical:24}}>
   <Animated.View style={[s.face,{transform:[{perspective:1000},{rotateY:rotation.interpolate({inputRange:[0,1],outputRange:['0deg','180deg']})}]}]}><View style={s.back}><View style={s.orbit}/><Text style={s.packWord}>ARENA</Text><Text style={s.star}>✦</Text><Text style={ui.label}>KANTO COLLECTION</Text></View></Animated.View>
   <Animated.View style={[s.face,{transform:[{perspective:1000},{rotateY:rotation.interpolate({inputRange:[0,1],outputRange:['180deg','360deg']})}]}]}>{card&&<CardArt card={card} server={server}/>}</Animated.View>
  </Pressable>}
  {flipped&&card&&<><Text style={[ui.text,s.name]}>{card.name}</Text><Text style={[ui.label,{color:card.shiny?theme.yellow:theme.mint}]}>{card.shiny?'✦ SHINY · ':''}{card.rarity?.toUpperCase()}</Text></>}
  {done&&<Text style={s.celebrate}>✦</Text>}
  </View><Pressable style={ui.button} onPress={done?close:next}><Text style={ui.buttonText}>{done?'Back to my collection':flipped?index===names.length-1?'Finish opening':'Next card →':'Reveal card'}</Text></Pressable>
  <Text style={s.foot}>Your cards are saved, even if you close now.</Text>
 </SafeAreaView></Modal>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:theme.navy,padding:24},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},close:{width:44,height:44,alignItems:'center',justifyContent:'center'},cross:{color:theme.paper,fontSize:30},center:{flex:1,alignItems:'center',justifyContent:'center',gap:12},face:{position:'absolute',width:'100%',height:'100%',backfaceVisibility:'hidden'},back:{flex:1,backgroundColor:theme.deep,borderRadius:12,borderWidth:1,borderColor:theme.yellow,alignItems:'center',justifyContent:'center',gap:30,overflow:'hidden'},orbit:{position:'absolute',width:300,height:300,borderWidth:2,borderColor:theme.line,borderRadius:150,transform:[{scaleX:.55},{rotate:'35deg'}]},packWord:{fontFamily:theme.font,fontWeight:'800',fontSize:33,color:theme.paper,letterSpacing:5},star:{fontSize:80,color:theme.yellow},name:{fontFamily:'ArenaSubheading',fontSize:21,fontWeight:'700'},celebrate:{fontSize:130,color:theme.yellow,margin:20},foot:{...ui.label,textAlign:'center',marginVertical:16,fontSize:9,letterSpacing:0}});
