import {useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import type {Prompt} from '../types';
import {CardArt} from './visuals';
import type {MulliganAnswer} from './mulligan';
export function MulliganChoice({prompt,server,disabled,choose}:{prompt:Prompt;server:string;disabled:boolean;choose:(answer:MulliganAnswer,remember:boolean)=>void}) {
  const [remember,setRemember]=useState(true);
  return <View style={styles.panel}>
    <Text style={styles.eyebrow}>OPPONENT’S MULLIGAN</Text>
    <Text style={styles.title}>Take a bonus card?</Text>
    <Text style={styles.body}>Your opponent has no Basic Pokémon and must reshuffle. You may draw 1 extra card from your deck.</Text>
    <Text style={styles.label}>Their revealed opening hand</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
      {prompt.cards.map((card,i)=><View key={i} accessibilityLabel={card.name} style={styles.card}><CardArt card={card} server={server}/></View>)}
    </ScrollView>
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked:remember,disabled}} disabled={disabled} onPress={()=>setRemember(v=>!v)} style={styles.remember}>
      <Text style={styles.check}>{remember?'✓':'○'}</Text><Text style={styles.rememberText}>Use this choice for further reshuffles in this setup</Text>
    </Pressable>
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}} onPress={()=>choose(true,remember)} style={[styles.button,disabled&&styles.disabled]}><Text style={styles.buttonText}>Draw 1 bonus card →</Text></Pressable>
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}} onPress={()=>choose(null,remember)} style={[styles.button,styles.secondary,disabled&&styles.disabled]}><Text style={styles.buttonText}>No bonus card</Text></Pressable>
    <Text style={styles.note}>Each new failed opening hand allows another bonus card. Your choice applies only to this match setup.</Text>
  </View>;
}
const styles=StyleSheet.create({panel:{gap:14},eyebrow:{fontSize:12,letterSpacing:2,color:'#526879',fontFamily:'ArenaSubheading'},title:{fontSize:28,lineHeight:34,color:'#19253b',fontFamily:'ArenaHeading'},body:{fontSize:16,lineHeight:23,color:'#334c61'},label:{fontSize:12,color:'#526879',letterSpacing:1},cards:{gap:10,paddingVertical:2},card:{width:86,height:120},remember:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:7},check:{fontSize:24,color:'#19253b'},rememberText:{flex:1,fontSize:14,lineHeight:20,color:'#334c61'},button:{backgroundColor:'#f5f81c',borderRadius:18,paddingVertical:18,alignItems:'center'},buttonText:{fontSize:17,fontWeight:'700',color:'#19253b'},secondary:{backgroundColor:'#dfe8f0'},disabled:{opacity:.5},note:{fontSize:12,lineHeight:18,color:'#526879'}});
