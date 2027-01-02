import {Pressable, StyleSheet, Text, View} from 'react-native';
import type {Card} from '../types';
import {ActionButton, CardArt, colors} from './visuals';

export function StadiumChip({card,server,ready,open,compact=false}: {card:Card;server:string;ready:boolean;open:()=>void;compact?:boolean}) {
  if(compact)return <Pressable accessibilityRole="button" accessibilityLabel={`${card.name}, Stadium. ${ready?'Effect ready.':'View effect.'}`} onPress={open} style={[s.chip,{width:132,paddingVertical:3},ready&&s.ready]}><Text numberOfLines={1} style={s.name}>◇ {card.name} ›</Text></Pressable>;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${card.name}, Stadium. ${ready?'Effect ready.':'View effect.'}`} onPress={open} style={[s.chip,ready&&s.ready]}>
    <View style={s.art}><CardArt card={card} server={server}/></View>
    <Text numberOfLines={2} style={s.name}>{card.name}</Text>
    <Text style={[s.tap,ready&&{color:colors.gold}]}>{ready?'USE EFFECT':'STADIUM'}</Text>
  </Pressable>;
}
export function StadiumAction({card,server,enabled,hint,use}: {card:Card;server:string;enabled:boolean;hint:string;use:()=>void}) {
  const cycling=card.name==='Cycling Road';
  return <>
    <Text style={s.eyebrow}>STADIUM · BOTH TRAINERS</Text>
    <Text style={s.title}>{card.name}</Text>
    <View style={s.description}><View style={s.preview}><CardArt card={card} server={server}/></View><View style={{flex:1,gap:10}}>
      <Text style={s.rule}>{cycling?'Discard 1 Basic Energy from your hand. Draw 1 card.':card.text}</Text>
      <Text style={s.hint}>{cycling?'Once during each trainer’s turn. Attached Energy stays on your Pokémon.':'Use the effect while this Stadium is in play.'}</Text>
    </View></View>
    <ActionButton title={cycling?'Choose Energy to discard →':`Use ${card.name} →`} disabled={!enabled} onPress={use}/>
    <Text style={s.hint}>{hint}</Text>
  </>;
}
const s=StyleSheet.create({
  chip:{width:72,alignItems:'center',padding:5,gap:3,borderRadius:8,borderWidth:1,borderColor:'#456277',backgroundColor:'#122b3e'},
  ready:{borderColor:colors.gold,backgroundColor:'#26382e'},art:{width:26,height:36},name:{fontFamily:'ArenaSubheading',fontSize:9,color:colors.white,textAlign:'center'},tap:{fontSize:7,fontWeight:'800',color:colors.muted},
  eyebrow:{fontFamily:'ArenaSubheading',color:colors.cyan,fontSize:11,letterSpacing:1},title:{fontFamily:'ArenaHeading',fontSize:28,color:colors.white},
  description:{flexDirection:'row',gap:20,alignItems:'center',marginVertical:16},preview:{width:84,height:118},rule:{fontFamily:'ArenaSans',fontSize:18,lineHeight:25,color:colors.white},hint:{fontFamily:'ArenaSans',fontSize:14,lineHeight:21,color:colors.muted},
});
