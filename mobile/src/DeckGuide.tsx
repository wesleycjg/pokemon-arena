import {useState} from 'react';
import {Linking,Pressable,StyleSheet,Text,View} from 'react-native';
import {CutPanel} from './CutPanel';
import type {DeckComposition} from './deckComposition';

const groups=[
 {key:'pokemon',label:'Pokémon',range:'14–20',color:'#9de8d0'},
 {key:'trainers',label:'Trainers',range:'24–30',color:'#95cfff'},
 {key:'energy',label:'Energy',range:'14–20',color:'#ffdb86'},
] as const;
const tips=[
 ['Start with a plan','Choose one or two main attackers. Add the Basic Pokémon and earlier evolution stages they need, with extra copies of your key cards.'],
 ['Give yourself a good opening','Try 8–12 Basic Pokémon to find a starter more reliably. Evolution cards count towards your Pokémon total, but cannot start a match.'],
 ['Make Trainers work for you',"Include cards that draw, search and switch. Daisy’s Help draws cards; Bill’s Transfer finds Pokémon. You can play only one Supporter each turn."],
 ['Match Energy to attacks','Start with one or two Energy types. Check the symbols beside your attacks: a colourless star can use any Energy type.'],
 ['Tune it after a few games','More draw and search can let you use fewer Energy cards. If you often cannot power an attack, try more matching Energy or Energy recovery.'],
 ['Keep the deck legal','Use exactly 60 cards and at least one Basic Pokémon. Include up to four copies of the same card name across all artwork versions; Basic Energy can have more.'],
];

export function DeckGuide({composition}:{composition?:DeckComposition}){
 const [expanded,setExpanded]=useState(false);
 return <CutPanel style={s.panel} fill="#20354b" accent="#74cddf">
  <View style={s.heading}><Text style={s.title}>{composition?'Your deck balance':'Deck-building guide'}</Text>
   <Pressable accessibilityRole="button" accessibilityLabel={expanded?'Hide deck-building tips':'Show deck-building tips'} accessibilityState={{expanded}} hitSlop={6} onPress={()=>setExpanded(!expanded)} style={s.toggle}><Text style={s.toggleText}>{expanded?'Hide tips −':'Tips +'}</Text></Pressable>
  </View>
  <View style={s.counts}>{groups.map(group=><View key={group.key} style={s.group} accessible accessibilityLabel={`${group.label}: ${composition?`${composition[group.key]} cards. Suggested range ${group.range}`:`suggested range ${group.range}`}`}>
   <Text style={[s.count,{color:group.color}]}>{composition?composition[group.key]:group.range}</Text><Text style={s.label}>{group.label}</Text>
   {composition&&<Text style={s.range}>Guide: {group.range}</Text>}
  </View>)}</View>
  <Text style={s.caption}>{composition?`${composition.basics} Basic Pokémon · counts include every copy`:'Starting ranges for a 60-card Arena deck.'}</Text>
  {!!composition?.unknown&&<Text style={s.warning}>{composition.unknown} {composition.unknown===1?'card is':'cards are'} missing from this library and excluded from these counts.</Text>}
  {expanded&&<View style={s.tips}>
   <View style={s.example}><Text style={s.tipTitle}>An easy starting point</Text><Text style={s.body}>16 Pokémon + 24 Trainers + 20 Energy = 60 cards</Text><Text style={s.caption}>This is the balance used by Arena’s starter decks. Adjust it to suit your cards; the ranges are suggestions.</Text></View>
   {tips.map(([title,body])=><View key={title} style={s.tip}><Text style={s.tipTitle}>{title}</Text><Text style={s.body}>{body}</Text></View>)}
   <Pressable accessibilityRole="link" onPress={()=>{void Linking.openURL('https://asia.pokemon-card.com/sg/deck/first-deck/').catch(()=>{});}} style={s.source}><Text style={s.toggleText}>Official deck-building guide ↗</Text></Pressable>
  </View>}
 </CutPanel>;
}

const s=StyleSheet.create({
 panel:{padding:22,gap:14,marginBottom:16},heading:{flexDirection:'row',alignItems:'center',gap:10},title:{flex:1,color:'#f4f4f6',fontFamily:'ArenaSubheading',fontSize:16,fontWeight:'700'},
 toggle:{minHeight:36,justifyContent:'center',paddingHorizontal:6},toggleText:{color:'#a2e7ef',fontFamily:'ArenaSans',fontSize:12,fontWeight:'700'},
 counts:{flexDirection:'row',gap:12},group:{flex:1,gap:4},count:{fontFamily:'ArenaSans',fontSize:25,fontWeight:'800'},label:{color:'#eef4fa',fontFamily:'ArenaSans',fontSize:12,fontWeight:'600'},range:{color:'#b4c5d5',fontFamily:'ArenaSans',fontSize:10},
 caption:{color:'#b4c5d5',fontFamily:'ArenaSans',fontSize:12,lineHeight:18},warning:{color:'#ffcc9d',fontFamily:'ArenaSans',fontSize:12,lineHeight:18},tips:{gap:19,paddingTop:6},tip:{gap:6},tipTitle:{color:'#f4f4f6',fontFamily:'ArenaSans',fontSize:14,fontWeight:'700'},
 body:{color:'#c9d6e2',fontFamily:'ArenaSans',fontSize:13,lineHeight:21},example:{padding:16,gap:8,backgroundColor:'#14273a',borderRadius:10},source:{minHeight:40,justifyContent:'center'},
});
