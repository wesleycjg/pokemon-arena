import {useMemo,useState,type ReactNode} from 'react';
import {FlatList,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import type {CollectionController} from './collection';
import type {LibraryCard} from './deckRules';
import {CardArt} from './battle/visuals';
import {CardFocus} from './battle/CardFocus';
import {CutPanel} from './CutPanel';
import {theme,ui} from './theme';
import {dexLabel,discoveryProgress,filterPrints,filterSpecies,printWish,speciesEntries,speciesWish,type SpeciesEntry} from './pokedex';

type Tab='Pokédex'|'Cards'|'Family';
type Row={id:string;species?:SpeciesEntry;card?:LibraryCard};
const emptyInventory:Record<string,number>={};
const emptyCatalog={cards:[],starters:[],species:[]};
function Choice({label,selected,onPress}:{label:string;selected:boolean;onPress:()=>void}){
 return <Pressable accessibilityRole="button" accessibilityState={{selected}} onPress={onPress} style={[s.chip,selected&&s.selected]}><Text style={[s.chipText,selected&&s.selectedText]}>{label}</Text></Pressable>;
}
function Wish({wanted,disabled,label,onPress,compact=false}:{wanted:boolean;disabled:boolean;label:string;onPress:()=>void;compact?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityLabel={`${wanted?'Remove':'Add'} ${label} ${wanted?'from':'to'} wishlist`} accessibilityState={{selected:wanted,disabled}} disabled={disabled} onPress={onPress} style={[s.wish,compact&&s.wishCompact,disabled&&{opacity:.4}]}><Text style={[s.wishText,wanted&&{color:theme.yellow}]}>{wanted?'★':'☆'}{compact?'':wanted?' On your wishlist':' Add to wishlist'}</Text></Pressable>;
}
export function CollectionBrowser({collection:c,notices,openNursery}:{collection:CollectionController;notices:ReactNode;openNursery:()=>void}){
 const [tab,setTab]=useState<Tab>('Pokédex'),[query,setQuery]=useState(''),[filter,setFilter]=useState('All'),[detail,setDetail]=useState<number|null>(null),[inspect,setInspect]=useState<LibraryCard|null>(null);
 const catalog=c.catalog||emptyCatalog,inventory=c.profile?.inventory||emptyInventory,wishes=c.profile?.wishlist?.keys||[],family=c.profile?.family;
 const entries=useMemo(()=>speciesEntries(catalog,inventory),[catalog,inventory]);
 const progress=useMemo(()=>discoveryProgress(catalog,inventory),[catalog,inventory]);
 const species=entries.find(s=>s.id===detail),familyMode=tab==='Family';
 const found=familyMode?family?.species||[]:progress.species;
 const toggle=(key:string)=>void c.setWish(key,!wishes.includes(key));
 const canWish=!!c.profile?.wishlist;
 const rows:Row[]=familyMode&&!family?[]:species?species.prints.map(card=>({id:card.fullName,card})):tab==='Cards'?filterPrints(catalog.cards,inventory,query,filter,wishes).map(card=>({id:card.fullName,card})):filterSpecies(entries,query,filter,wishes,familyMode?found:undefined).map(species=>({id:`dex:${species.id}`,species}));
 const filters=tab==='Cards'?['Owned','All','Rare','Shiny','Wishlist']:familyMode?['All','Owned','Missing']:['All','Owned','Missing','Wishlist'];
 const selectTab=(next:Tab)=>{setTab(next);setDetail(null);setQuery('');setFilter(next==='Cards'?'Owned':'All');};
 const owners=(id:number)=>family?.members.filter(m=>m.species.includes(id)).map(m=>m.name)||[];
 return <>
  <FlatList key={`${tab}:${detail||'list'}`} data={rows} numColumns={3} keyExtractor={row=>row.id} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content} columnWrapperStyle={s.row} initialNumToRender={6} maxToRenderPerBatch={6} windowSize={5}
   ListHeaderComponent={<View style={s.header}>
    {notices}
    {!!c.profile?.breeding&&<Pressable accessibilityRole="button" onPress={openNursery} style={[ui.button,ui.secondary]}><Text style={[ui.buttonText,ui.secondaryText]}>Pokémon Nursery · {c.profile.breeding.egg?'visit your egg':'pair & hatch'} →</Text></Pressable>}
    <View style={s.tabs}>{(['Pokédex','Cards','Family'] as Tab[]).map(v=><Choice key={v} label={v} selected={tab===v} onPress={()=>selectTab(v)}/>)}</View>
    {species?<>
     <Pressable accessibilityRole="button" onPress={()=>setDetail(null)} style={s.back}><Text style={s.wishText}>← Back to {tab}</Text></Pressable>
     <Text style={ui.label}>{dexLabel(species.id)} · KANTO POKÉDEX</Text><Text style={ui.title}>{species.name}</Text>
     <Text style={ui.body}>{species.ownedPrints} of {species.prints.length} prints collected · {species.copies} cards owned</Text>
     {familyMode&&<Text style={ui.body}>{owners(species.id).length?`Discovered by ${owners(species.id).join(' & ')}.`:'Still waiting to be discovered by your family.'} Print counts below are yours.</Text>}
     <Wish wanted={wishes.includes(speciesWish(species.id))} disabled={!canWish} label={`any ${species.name} print`} onPress={()=>toggle(speciesWish(species.id))}/>
     <Text style={s.caption}>Wish for any version above, or star a particular print below. A discovery counts once, however many versions you collect.</Text>
    </>:<>
     <Text style={s.title}>{familyMode?'Discover together.':tab==='Cards'?'Your card collection.':'Kanto Pokédex.'}</Text>
     {tab==='Cards'?<>
      <View style={s.total}><Text style={s.number}>{progress.prints}<Text style={s.denominator}> / {progress.totalPrints}</Text></Text><Text style={ui.body}>distinct prints collected</Text></View>
      <Text style={ui.body}>{progress.pokemonPrints} Pokémon prints · {progress.rarePrints} rare · {progress.shinyPrints} shiny</Text>
      <Text style={s.caption}>Rare and shiny are overlapping categories. Extra copies don’t increase print or species progress.</Text>
     </>:familyMode&&!family?<Text style={ui.body}>Connect to the updated collection server once to save your family’s progress for offline viewing.</Text>:<CutPanel style={s.progressPanel}>
      <View style={s.progressHeading}><Text style={s.number}>{found.length}<Text style={s.denominator}> / 151</Text></Text><Text style={[s.caption,ui.grow]}>{familyMode?'Pokémon discovered together':'Pokémon species discovered'}</Text></View>
      <View accessibilityLabel={`${found.length} of 151 species discovered`} style={s.track}><View style={[s.fill,{width:`${Math.min(100,found.length/151*100)}%`}]}/></View>
      <Text style={s.caption}>{familyMode?'A species counts once across the family.':'Alternate artwork, ex and shiny versions count as the same species.'}</Text>
     </CutPanel>}
     {familyMode? <>
      {family?.members.map(member=><View key={member.id} style={s.member}><View style={ui.grow}><Text style={ui.text}>{member.name}</Text><Text style={s.caption}>{member.prints} prints · {member.shinyPrints} shiny</Text></View><Text style={s.memberCount}>{member.species.length}<Text style={s.caption}> / 151</Text></Text></View>)}
      <Text style={s.caption}>Only discovery progress is shared. Your cards, wishlist and decks remain your own.</Text>
      {!!c.lastSynced&&<Text style={s.caption}>{c.online?'Last checked':'Saved offline snapshot'} · {new Date(c.lastSynced).toLocaleString()}</Text>}
     </>:<>
      {tab==='Pokédex'&&<Text style={ui.body}>{progress.prints} distinct prints · {c.profile?.totalCards||0} cards owned</Text>}
     </>}
     {!c.profile&&<Text style={ui.body}>Pair your profile on the Play tab to see your discoveries and save wishes.</Text>}
     <TextInput accessibilityLabel="Search collection by name or Pokédex number" value={query} onChangeText={setQuery} placeholder={tab==='Cards'?'Name, rarity or # number':'Name or # number'} placeholderTextColor={theme.muted} autoCorrect={false} style={ui.input}/>
     <View style={s.filters}>{filters.map(v=><Choice key={v} label={v==='Owned'&&familyMode?'Found':v} selected={filter===v} onPress={()=>setFilter(v)}/>)}</View>
     {filter==='Wishlist'&&<Text style={s.caption}>{tab==='Cards'?'Exact prints you’ve starred. Species wishes live in the Pokédex.':'Species you’ve wished for, including those with a starred print.'} Collected wishes stay starred until you remove them.</Text>}
     {!canWish&&!!c.profile&&<Text style={s.caption}>Connect to the updated server once to enable wishlists.</Text>}
    </>}
   </View>}
   ListEmptyComponent={<View style={s.empty}><Text style={ui.body}>{c.catalogLoading?'Loading the card library…':familyMode&&!family?'Family progress will appear after connecting.':filter==='Wishlist'?'No wishes yet. Star a Pokémon or a card print to save it here.':'No cards match. Try another name or filter.'}</Text></View>}
   renderItem={({item})=>{if(item.species){const row=item.species,discovered=found.includes(row.id),starred=wishes.includes(speciesWish(row.id))||row.prints.some(p=>wishes.includes(printWish(p)));
    return <View style={s.tile}><Pressable accessibilityRole="button" accessibilityLabel={`${dexLabel(row.id)} ${row.name}, ${discovered?'discovered':'missing'}. View prints.`} onPress={()=>setDetail(row.id)} style={s.tileBody}>
     <View style={[s.art,!discovered&&s.unfound]}>{row.representative&&<CardArt card={row.representative} server={c.base}/>}</View>
     <Text style={s.dex}>{dexLabel(row.id)}{starred?' ★':''}</Text><Text numberOfLines={2} style={s.name}>{row.name}</Text>
     <Text style={s.caption}>{familyMode?(owners(row.id).join(' & ')||'Not found'):row.ownedPrints?`${row.ownedPrints} / ${row.prints.length} prints`:'Not found'}</Text>
    </Pressable></View>;
   }
   const card=item.card!,count=inventory[card.fullName]||0;
   return <View style={s.tile}><Pressable accessibilityRole="button" accessibilityLabel={`Inspect ${card.name}, ${card.fullName}, ${count} owned`} onPress={()=>setInspect(card)} style={s.tileBody}>
    <View style={[s.art,!count&&s.unfound]}><CardArt card={card} server={c.base}/></View>
    {!!card.dex&&<Text style={s.dex}>{dexLabel(card.dex)}</Text>}<Text numberOfLines={2} style={s.name}>{card.name}</Text><Text numberOfLines={2} style={s.caption}>{card.fullName.startsWith(card.name)?card.fullName.slice(card.name.length).trim():card.fullName}</Text><Text style={s.caption}>{count} owned{card.shiny?' · ✦ +10 HP':''}</Text><Text numberOfLines={2} style={s.caption}>{card.rarity||card.kind}</Text>
    {card.kind==='POKEMON'&&card.stage==='BASIC'&&count>0&&!!c.profile?.breeding&&<Text accessibilityLabel={`Female ${c.profile.breeding.parents.filter(p=>p.card===card.fullName&&p.gender==='female').length}, male ${c.profile.breeding.parents.filter(p=>p.card===card.fullName&&p.gender==='male').length}`} style={s.caption}>♀ {c.profile.breeding.parents.filter(p=>p.card===card.fullName&&p.gender==='female').length} · ♂ {c.profile.breeding.parents.filter(p=>p.card===card.fullName&&p.gender==='male').length}</Text>}
   </Pressable><Wish compact wanted={wishes.includes(printWish(card))} disabled={!canWish} label={card.fullName} onPress={()=>toggle(printWish(card))}/></View>;
  }}/>
  {inspect&&<CardFocus card={inspect} context={`${inventory[inspect.fullName]||0} owned · ${inspect.rarity||inspect.kind}`} initialMode="card" server={c.base} reduceMotion close={()=>setInspect(null)} canAttack={false} retreatChoices={[]} error={c.error||null} clearError={()=>c.setError('')} cue={null} actions={<Wish wanted={wishes.includes(printWish(inspect))} disabled={!canWish} label={inspect.fullName} onPress={()=>toggle(printWish(inspect))}/>}/>}
 </>;
}
const s=StyleSheet.create({
 content:{padding:22,paddingTop:12,paddingBottom:32},header:{gap:14,paddingBottom:24},tabs:{flexDirection:'row',gap:8,flexWrap:'wrap'},filters:{flexDirection:'row',flexWrap:'wrap',gap:8},chip:{minHeight:44,paddingHorizontal:12,paddingVertical:12,justifyContent:'center',alignItems:'center',backgroundColor:theme.line,borderRadius:24},selected:{backgroundColor:theme.yellow},chipText:{fontFamily:theme.font,fontSize:12,fontWeight:'700',color:theme.paper},selectedText:{color:theme.navy},title:{fontFamily:'ArenaHeading',fontSize:26,color:theme.paper},progressHeading:{flexDirection:'row',gap:16,alignItems:'center'},progressPanel:{padding:20,gap:10},total:{gap:4},number:{fontFamily:theme.font,fontSize:34,fontWeight:'800',color:theme.yellow},denominator:{fontSize:22,fontWeight:'400',color:theme.muted},track:{height:6,borderRadius:3,overflow:'hidden',backgroundColor:theme.line},fill:{height:6,backgroundColor:theme.mint},caption:{fontFamily:theme.font,color:theme.muted,fontSize:11,lineHeight:17},member:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:12,borderBottomWidth:1,borderColor:theme.line},memberCount:{fontFamily:theme.font,color:theme.mint,fontSize:24,fontWeight:'700'},row:{gap:12},tile:{flex:1,maxWidth:'33.333%',minWidth:0,paddingBottom:22},tileBody:{gap:7},art:{width:'100%',aspectRatio:600/825},unfound:{opacity:.28},dex:{fontFamily:theme.font,color:theme.mint,fontSize:11,fontWeight:'700'},name:{fontFamily:theme.font,color:theme.paper,fontSize:12,fontWeight:'700',lineHeight:17},wish:{minHeight:46,justifyContent:'center',alignItems:'center',borderRadius:12,backgroundColor:theme.line,padding:10},wishCompact:{marginTop:8},wishText:{fontFamily:theme.font,color:theme.mint,fontSize:15,fontWeight:'600'},back:{minHeight:44,justifyContent:'center'},empty:{paddingVertical:24}
});
