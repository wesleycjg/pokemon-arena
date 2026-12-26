import {useMemo,useState} from 'react';
import {FlatList,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import type {CardCatalog} from './cardCatalog';
import {CardArt} from './battle/visuals';
import {speciesEntries} from './pokedex';
import {generateDeck,loanInventory,type DeckPlan} from './deckAssistant';
import {theme,ui} from './theme';
export function DeckPlannerPanel({catalog,inventory,server,close,review}:{catalog:CardCatalog;inventory:Record<string,number>;server:string;close:()=>void;review:(plan:DeckPlan,loan:boolean)=>void}){
 const [loan,setLoan]=useState(false),[selected,setSelected]=useState<string[]>([]),[query,setQuery]=useState(''),[plan,setPlan]=useState<DeckPlan|null>(null);
 const rows=useMemo(()=>speciesEntries(catalog,inventory),[catalog,inventory]);
 const visible=rows.filter(s=>s.representative&&(loan||s.ownedPrints>0)&&(`${s.name} #${String(s.id).padStart(3,'0')}`.toLowerCase().includes(query.trim().toLowerCase())));
 function mode(value:boolean){setLoan(value);setPlan(null);if(!value)setSelected(s=>s.filter(id=>(inventory[id]||0)>0));}
 const button=(label:string,fn:()=>void,disabled=false)=><Pressable accessibilityRole="button" disabled={disabled} onPress={fn} style={[ui.button,disabled&&ui.disabled]}><Text style={ui.buttonText}>{label}</Text></Pressable>;
 return <FlatList data={plan?[]:visible} numColumns={3} keyExtractor={s=>String(s.id)} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content} columnWrapperStyle={s.row} initialNumToRender={6} windowSize={5}
  ListHeaderComponent={<View style={s.header}><Pressable onPress={close} style={s.back}><Text style={ui.body}>← Back to Deck Builder</Text></Pressable><Text style={ui.title}>Build around your favourites.</Text><Text style={ui.body}>Choose one or two Pokémon. Review the cards and reasons before saving or testing.</Text>
   <View style={ui.row}>{[false,true].map(value=><Pressable key={String(value)} accessibilityRole="button" accessibilityState={{selected:loan===value}} onPress={()=>mode(value)} style={[s.mode,loan===value&&s.active]}><Text style={[ui.text,loan===value&&{color:theme.navy}]}>{value?'Loan-card test':'Owned cards'}</Text></Pressable>)}</View>
   <Text style={ui.body}>{loan?'Borrow cards for solo demo practice only. They cannot be saved, collected or used for badges.':'Uses only your collection, including alternate prints. Works offline.'}</Text>
   {plan?<>
    <Text style={ui.label}>{plan.complete?'60-CARD PLAN':'DRAFT · REVIEW THE PLAN'}</Text><Text style={ui.text}>{plan.name} · {plan.cards.length}/60</Text>
    {plan.reasons.map(text=><Text key={text} style={ui.body}>{text}</Text>)}{plan.warnings.map(text=><Text key={text} style={s.warning}>{text}</Text>)}
    {button(`Review ${plan.cards.length} cards →`,()=>review(plan,loan),!plan.cards.length)}
    <Pressable onPress={()=>setPlan(null)} style={s.back}><Text style={ui.body}>Choose different favourites</Text></Pressable>
   </>:<>
    <TextInput accessibilityLabel="Find a favourite Pokémon" value={query} onChangeText={setQuery} placeholder="Name or # number" placeholderTextColor={theme.muted} autoCorrect={false} style={ui.input}/>
    <Text style={ui.body}>{selected.length}/2 favourites{selected.length?` · ${selected.map(id=>catalog.cards.find(c=>c.fullName===id)?.name).join(' & ')}`:''}</Text>
    {button('Generate a deck plan →',()=>setPlan(generateDeck(catalog.cards,loan?loanInventory(catalog.cards):inventory,selected)),!selected.length)}
   </>}
  </View>}
  ListEmptyComponent={!plan?<Text style={ui.body}>{query?'No Pokémon match.':'Open your starter pack to build from owned cards, or explore a loan-card test.'}</Text>:undefined}
  renderItem={({item})=>{const card=item.representative!,chosen=selected.includes(card.fullName);return <Pressable accessibilityRole="button" accessibilityLabel={`Choose ${card.name}`} accessibilityState={{selected:chosen}} onPress={()=>{setSelected(old=>old.includes(card.fullName)?old.filter(id=>id!==card.fullName):old.length<2?[...old,card.fullName]:old);}} style={[s.card,chosen&&s.chosen]}><View style={s.art}><CardArt card={card} server={server}/></View><Text style={ui.text}>{chosen?'★ ':''}{item.name}</Text><Text style={s.small}>{item.copies} owned</Text></Pressable>;}}/>;
}
const s=StyleSheet.create({content:{padding:20,paddingBottom:35},header:{gap:16,paddingBottom:24},back:{minHeight:44,justifyContent:'center'},mode:{flex:1,minHeight:48,justifyContent:'center',alignItems:'center',padding:12,borderRadius:12,backgroundColor:theme.line},active:{backgroundColor:theme.yellow},row:{gap:12},card:{flex:1,maxWidth:'33.333%',gap:8,marginBottom:18,padding:5,borderRadius:10,borderWidth:1,borderColor:'transparent'},chosen:{borderColor:theme.mint,backgroundColor:theme.line},art:{aspectRatio:600/825,width:'100%'},small:{fontFamily:theme.font,color:theme.muted,fontSize:11},warning:{fontFamily:theme.font,color:'#ffd3a8',fontSize:14,lineHeight:21}});
