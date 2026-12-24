import {Pressable,StyleSheet,Text,View} from 'react-native';
import type {OpponentEntry} from './opponentCards';
import {CardArt,colors,EnergyBadge,pretty} from './visuals';

export function OpponentPanel({entries,server,select}:{entries:OpponentEntry[];server:string;select:(key:string)=>void}){
 return <View style={styles.list}>
  <Text style={styles.help}>Tap a card to read its attacks and abilities. Your opponent’s hand and deck stay private.</Text>
  {!entries.length&&<Text style={styles.help}>No revealed cards in play yet.</Text>}
  {['In play','Attached cards','Discard pile','Shared stadium'].map(section=>{
   const cards=entries.filter(entry=>entry.section===section);if(!cards.length)return null;
   return <View key={section} style={styles.section}><Text style={styles.heading}>{section.toUpperCase()}</Text>{cards.map(entry=><Pressable key={entry.key} onPress={()=>select(entry.key)} accessibilityRole="button" accessibilityLabel={`${entry.card.name}, ${entry.label}${entry.slot?`, ${entry.slot.hp} HP`:''}. View card details.`} style={styles.row}>
    <View style={styles.art}><CardArt card={entry.card} server={server}/></View>
    <View style={styles.copy}><Text style={styles.label}>{entry.label}</Text><Text style={styles.name}>{entry.card.name}{entry.count>1?` ×${entry.count}`:''}</Text>
     {entry.slot&&<><Text style={styles.hp}>{entry.slot.hp} HP remaining</Text><EnergyBadge cards={entry.slot.energy}/>{!!entry.slot.conditions.length&&<Text style={styles.label}>{entry.slot.conditions.map(pretty).join(' · ')}</Text>}</>}
     {!!entry.card.powers?.length&&<Text style={styles.ability}>{entry.card.powers.map(p=>p.name).join(' · ')}</Text>}
    </View><Text style={styles.arrow}>›</Text>
   </Pressable>)}</View>;
  })}
 </View>;
}
const styles=StyleSheet.create({
 list:{gap:20},help:{color:colors.muted,fontFamily:'ArenaSans',fontSize:14,lineHeight:21},section:{gap:12},heading:{color:colors.cyan,fontFamily:'ArenaSans',fontSize:11,letterSpacing:1.5},
 row:{flexDirection:'row',alignItems:'center',gap:16,padding:14,backgroundColor:'#203348',borderRadius:12},art:{width:68,height:95},copy:{flex:1,gap:6},label:{color:colors.muted,fontFamily:'ArenaSans',fontSize:12},name:{color:colors.white,fontFamily:'ArenaSans',fontSize:18,fontWeight:'700'},hp:{color:colors.white,fontFamily:'ArenaSans',fontSize:14},ability:{color:colors.gold,fontFamily:'ArenaSans',fontSize:13},arrow:{color:colors.cyan,fontSize:28},
});
