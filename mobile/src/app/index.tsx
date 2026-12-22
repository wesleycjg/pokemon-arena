import { useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams } from 'expo-router';
import * as Updates from 'expo-updates';
import { parseJoinLink, useArena } from '../useArena';
import type { Card, Game, Player, Prompt, Slot } from '../types';

const palette = { ink: '#17372f', paper: '#f7f3e8', cream: '#e8e4d7', gold: '#f4cd6b', muted: '#66746d', fire: '#c96947', water: '#3b8d9d' };
const decks = [{id:'ember',name:'Ember Club',description:'Charmander, Charmeleon & Magmar',type:'Fire'}, {id:'tide',name:'Tidal Club',description:'Squirtle, Wartortle & Dewgong',type:'Water'}];
const pretty = (s:string) => s.toLowerCase().replace(/\b\w/g, c=>c.toUpperCase());
type Action = (payload: Record<string,unknown>) => Promise<void>;

function Button({title,onPress,disabled=false,secondary=false}:{title:string;onPress:()=>void;disabled?:boolean;secondary?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
    style={({pressed})=>[styles.button,secondary&&styles.secondary,disabled&&styles.disabled,pressed&&{opacity:0.7}]}>
    <Text style={[styles.buttonText,secondary&&{color:palette.ink}]}>{title}</Text>
  </Pressable>;
}
function Energy({types}:{types:string[]}) {
  return <View style={styles.energyRow}>{types.map((t,i)=><View key={i} style={[styles.energy,{backgroundColor:t==='FIRE'?palette.fire:t==='WATER'?palette.water:'#87938b'}]}><Text style={styles.energyText}>{t==='COLORLESS'?'★':t[0]}</Text></View>)}</View>;
}
function CardTile({card,server,onPress,selected=false,order}:{card:Card;server:string;onPress?:()=>void;selected?:boolean;order?:number}) {
  const [failed,setFailed]=useState(false);
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${card.name}${card.hp?`, ${card.hp} HP`:''}`} accessibilityState={{selected}}
    style={[styles.card,selected&&styles.cardSelected]}>
    <View style={styles.cardImage}>{!failed ? <Image onError={()=>setFailed(true)} source={{uri:`${server}/art/${encodeURIComponent(card.fullName)}.jpg`}} style={styles.cardScan} resizeMode="contain" /> : <View style={styles.cardFallback}><Text style={styles.cardTitle}>{card.name}</Text><Text>{card.hp?`${card.hp} HP`:pretty(card.kind)}</Text><Energy types={card.types}/></View>}</View>
    <Text numberOfLines={1} style={styles.cardTitle}>{card.name}</Text>
    {!!order&&<View style={styles.orderBadge}><Text style={styles.badgeText}>{order}</Text></View>}
  </Pressable>;
}
function PromptPanel({prompt,server,disabled,act}:{prompt:Prompt;server:string;disabled:boolean;act:Action}) {
  const [selection,setSelection]=useState<number[]>([]);
  const choose=['Choose cards','Choose pokemon','Choose energy','Choose prize'].includes(prompt.type);
  const resolve=(result:unknown)=>act({type:'resolve',promptId:prompt.id,result});
  function toggle(i:number) {
    if(disabled)return;
    if(prompt.type==='Select'){ void resolve(prompt.options[i].value); return; }
    setSelection(old=>old.includes(i)?old.filter(v=>v!==i):old.length<prompt.max?[...old,i]:old);
  }
  return <View style={styles.prompt}>
    <Text style={styles.eyebrow}>YOUR MOVE</Text><Text style={styles.h2}>{prompt.message}</Text>
    {prompt.message.includes('Active and Benched')&&<Text style={styles.body}>Choose your Active Pokémon first, then your Bench. Selection order is numbered.</Text>}
    {!!prompt.cost.length&&<Energy types={prompt.cost}/>}
    {choose&&<Text style={styles.hint}>Choose {prompt.min===prompt.max?prompt.min:`${prompt.min}–${prompt.max}`} · {selection.length} selected</Text>}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardsRow}>
      {prompt.options.map((option,i)=><View key={i}>{option.card?<CardTile card={option.card} server={server} selected={selection.includes(i)} order={selection.includes(i)?selection.indexOf(i)+1:undefined} onPress={()=>toggle(i)}/>:<Pressable disabled={disabled} onPress={()=>toggle(i)} style={[styles.choice,selection.includes(i)&&styles.choiceSelected]}><Text style={styles.cardTitle}>{option.label}</Text></Pressable>}{prompt.type==='Choose pokemon'&&<Text style={styles.hint}>{option.label}</Text>}</View>)}
      {prompt.cards.map((card,i)=><CardTile key={i} card={card} server={server}/>)}
    </ScrollView>
    {choose?<Button title="Confirm selection →" disabled={disabled||selection.length<prompt.min||selection.length>prompt.max} onPress={()=>void resolve(selection.map(i=>prompt.options[i].value))}/>:prompt.type!=='Select'&&<Button title={prompt.type==='Confirm'?'Yes':'Continue →'} disabled={disabled} onPress={()=>void resolve(true)}/>}
    {prompt.type==='Confirm'?<Button title="No" secondary disabled={disabled} onPress={()=>void resolve(false)}/>:prompt.allowCancel&&<Button title="Skip / cancel" secondary disabled={disabled} onPress={()=>void resolve(null)}/>}
  </View>;
}
function slotLabel(slot:Slot,i:number) { return `${i===0?'Active':`Bench ${i}`} · ${slot.card?.name||'Empty'}`; }
function CardDetail({card,player,canAct,play,close}:{card:Card;player:Player;canAct:boolean;play:(slot:number)=>void;close:()=>void}) {
  return <View style={styles.sheet}><ScrollView contentContainerStyle={styles.sheetContent}>
    <Text style={styles.eyebrow}>{card.evolvesFrom?`EVOLVES FROM ${card.evolvesFrom.toUpperCase()}`:card.stage==='BASIC'?'BASIC POKÉMON':card.kind}</Text>
    <Text style={styles.title}>{card.name}</Text>{!!card.hp&&<Text style={styles.h2}>{card.hp} HP</Text>}
    {card.attacks.map(a=><View key={a.name} style={styles.attack}><Text style={styles.h2}>{a.name} · {a.damage||'—'}</Text><Energy types={a.cost}/>{!!a.text&&<Text style={styles.body}>{a.text}</Text>}</View>)}
    {!!card.text&&<Text style={styles.body}>{card.text}</Text>}
    {card.kind==='POKEMON'&&<Text style={styles.hint}>Retreat: {card.retreat} energy · Weakness: {card.weakness.map(pretty).join(', ')||'None'}</Text>}
    {canAct?<><Text style={styles.h2}>{card.kind==='TRAINER'?'Ready to play?':'Choose where to play it'}</Text>{card.kind==='TRAINER'?<Button title="Play Trainer →" onPress={()=>play(0)}/>: [player.active,...player.bench].map((slot,i)=><Button key={i} title={slotLabel(slot,i)} secondary onPress={()=>play(i)}/>)}</>:<Text style={styles.body}>You can play cards on your turn, after completing any pending choices.</Text>}
    <Button title="Close card" secondary onPress={close}/>
  </ScrollView></View>;
}
function status(game:Game) {
  if(game.phase==='FINISHED')return game.winner==='draw'?'An even match.':`${game.players.find(p=>p.id===game.winner)?.name||'Nobody'} wins!`;
  if(game.phase==='SETUP')return 'Choose your starting Pokémon';
  if(game.waitingFor.length)return `${game.waitingFor.map(id=>game.players.find(p=>p.id===id)?.name).join(' & ')}: make your choice`;
  return `${game.players.find(p=>p.id===game.activePlayer)?.name}’s turn`;
}

export default function ArenaScreen() {
  const arena=useArena();
  const {room,server,connected,busy,restoring,error}=arena;
  const params=useLocalSearchParams<{server?:string;room?:string}>();
  const [address,setAddress]=useState(params.server || '');
  const [code,setCode]=useState(params.room || '');
  const [name,setName]=useState('Wesley');
  const [deck,setDeck]=useState('ember');
  const [scanning,setScanning]=useState(false);
  const [permission,requestPermission]=useCameraPermissions();
  const [selected,setSelected]=useState<{index:number;revision:number}|null>(null);
  const [showBoard,setShowBoard]=useState(false);
  const [checkingUpdate,setCheckingUpdate]=useState(false);
  const incomingLink = `${params.server || ''}|${params.room || ''}`;
  const [lastLink,setLastLink] = useState(incomingLink);
  if (lastLink !== incomingLink) {
    setLastLink(incomingLink);
    setAddress(params.server || '');
    setCode(params.room || '');
  }
  const game=room?.game;
  const me=game?.players.find(p=>p.id===room?.playerId);
  const rival=game?.players.find(p=>p.id!==room?.playerId);
  const seat=room?.players.find(p=>p.id===room.playerId);
  const canAct=!!game&&game.phase==='PLAYER_TURN'&&game.activePlayer===room?.playerId&&!game.waitingFor.length&&connected&&!busy;
  const act:Action=payload=>arena.command('move',payload);
  const selectedIndex=selected?.revision===room?.revision?selected?.index:undefined;
  const selectedCard=selectedIndex===undefined?undefined:me?.hand?.[selectedIndex];
  async function scan() {
    const p=permission?.granted?permission:await requestPermission();
    if(p.granted)setScanning(true);else arena.setError('Allow Camera access in Settings to scan, or enter the address and room code below.');
  }
  function scanned(data:string) {
    setScanning(false);
    try {const result=parseJoinLink(data);setAddress(result.server);setCode(result.code);arena.setError(null);}
    catch(e){arena.setError((e as Error).message);}
  }
  async function checkUpdate() {
    if(!Updates.isEnabled){Alert.alert('Updates','Updates are available in the installed EAS preview app.');return;}
    setCheckingUpdate(true);
    try {
      const result=await Updates.checkForUpdateAsync();
      if(result.isAvailable){await Updates.fetchUpdateAsync();Alert.alert('Update ready','Restart Pokémon Arena to apply it. Your match will reconnect.',[{text:'Later'},{text:'Restart',onPress:()=>void Updates.reloadAsync()}]);}
      else Alert.alert('All up to date','You have the latest compatible preview.');
    }catch{Alert.alert('Could not check','An internet connection is needed to download app updates.');}
    finally{setCheckingUpdate(false);}
  }
  const leave=()=>Alert.alert('Change room?','Your current seat stays reserved on this server. To keep playing, cancel and leave the app open.',[{text:'Cancel',style:'cancel'},{text:'Change room',style:'destructive',onPress:()=>void arena.leave()}]);
  return <SafeAreaView style={styles.safe} edges={['top','left','right']}>
    <View style={styles.header}><Text style={styles.brand}>◉ BATTLE CLUB</Text><Text style={styles.connection}>{connected?'● CONNECTED':'○ OFFLINE'}</Text></View>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS==='ios'?'padding':undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      {!!error&&<Pressable onPress={()=>arena.setError(null)} style={styles.error} accessibilityRole="alert"><Text style={styles.errorText}>{error}</Text><Text style={styles.hint}>Tap to dismiss</Text></Pressable>}
      {(busy||restoring)&&<ActivityIndicator color={palette.ink}/>}
      {!room?<>
        <Text style={styles.eyebrow}>WESLEY & TARYN’S BATTLE CLUB</Text><Text style={styles.title}>A little friendly{ '\n' }<Text style={styles.italic}>competition.</Text></Text>
        <Text style={styles.body}>Your cards in your hands. Your battle on the big screen.</Text>
        <Button title="Scan the TV’s room code" onPress={()=>void scan()}/>
        <Text style={styles.label}>SERVER ADDRESS</Text><TextInput accessibilityLabel="Server address" style={styles.input} value={address} onChangeText={setAddress} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="http://192.168.1.100:3000" placeholderTextColor={palette.muted}/>
        <Text style={styles.label}>ROOM CODE</Text><TextInput accessibilityLabel="Room code" style={[styles.input,styles.codeInput]} value={code} onChangeText={s=>setCode(s.toUpperCase())} autoCapitalize="characters" autoCorrect={false} maxLength={6} placeholder="ABC234" placeholderTextColor={palette.muted}/>
        <View style={styles.nameChoices}>{['Wesley','Taryn'].map(n=><Pressable key={n} onPress={()=>setName(n)} style={[styles.nameChoice,name===n&&{borderColor:palette.ink,backgroundColor:n==='Wesley'?'#dfebf7':'#f4dfe9'}]}><Text style={styles.cardTitle}>{n==='Wesley'?'W':'T'} · {n}</Text></Pressable>)}</View>
        <TextInput accessibilityLabel="Trainer name" style={styles.input} value={name} onChangeText={setName} maxLength={24} placeholder="Trainer name"/>
        <Text style={styles.label}>PICK A STARTER DECK</Text>
        {decks.map(d=><Pressable key={d.id} onPress={()=>setDeck(d.id)} accessibilityRole="radio" accessibilityState={{checked:deck===d.id}} style={[styles.deck,deck===d.id&&styles.deckSelected]}><Text style={[styles.deckSymbol,{color:d.id==='ember'?palette.fire:palette.water}]}>{d.id==='ember'?'✹':'◈'}</Text><View style={styles.flex}><Text style={styles.h2}>{d.name}</Text><Text style={styles.hint}>{d.description}</Text><Text style={styles.hint}>60 cards · {d.type}</Text></View><Text>{deck===d.id?'●':'○'}</Text></Pressable>)}
        <Button title="Join the battle →" disabled={busy||restoring||!address||code.length!==6||!name.trim()} onPress={()=>arena.join(address,code,name,deck)}/>
        <Text style={styles.hint}>Connect both iPhones to the same home Wi-Fi as the BC-250. Allow Local Network access when asked.</Text>
      </>:!game?<>
        <Text style={styles.eyebrow}>ROOM {room.code}</Text><Text style={styles.title}>You’re in,{ '\n' }<Text style={styles.italic}>{seat?.name}.</Text></Text>
        <Text style={styles.body}>Your cards will appear here. The battle belongs on the big screen.</Text>
        {[0,1].map(i=><View key={i} style={styles.seat}><Text style={styles.seatNumber}>0{i+1}</Text><View style={styles.flex}><Text style={styles.h2}>{room.players[i]?.name||'Waiting for a trainer'}</Text><Text style={styles.hint}>{room.players[i]?`${decks.find(d=>d.id===room.players[i].deck)?.name} · ${room.players[i].ready?'Ready':'Not ready yet'}`:'Join with the other iPhone'}</Text></View><Text>{room.players[i]?.online?'●':'○'}</Text></View>)}
        <Button title={seat?.ready?'Ready! Waiting for your opponent…':'I’m ready to battle →'} disabled={busy||!connected||seat?.ready} onPress={()=>void arena.command('ready')}/>
        <Text style={styles.hint}>{room.hostOnline?'TV arena connected':'TV disconnected — your room is still here.'}</Text>
      </>:me&&rival?<>
        <Text style={styles.eyebrow}>{me.name.toUpperCase()} · ROOM {room.code}</Text><Text style={styles.h2}>{status(game)}</Text>
        <View style={styles.counts}><Text style={styles.count}>{me.prizes} prizes left</Text><Text style={styles.count}>Deck {me.deckCount}</Text><Text style={styles.count}>Turn {game.turn}</Text></View>
        {game.prompts[0]&&<PromptPanel key={game.prompts[0].id} prompt={game.prompts[0]} server={server} disabled={busy||!connected} act={act}/>}
        <View style={styles.miniMatch}>{[me,rival].map((p,i)=><View key={p.id} style={styles.miniSide}><Text style={styles.eyebrow}>{i===0?'YOUR ACTIVE':p.name.toUpperCase()}</Text><Text style={styles.cardTitle}>{p.active.card?.name||'Choosing…'}</Text><Text style={styles.body}>{p.active.hp} HP</Text><Energy types={p.active.energy.flatMap(e=>e.types)}/>{!!p.active.conditions.length&&<Text style={styles.condition}>{p.active.conditions.map(pretty).join(' · ')}</Text>}</View>)}</View>
        {game.phase==='FINISHED'&&<View style={styles.prompt}><Text style={styles.h2}>Good game.</Text><Text style={styles.body}>Start a rematch from the TV.</Text></View>}
        <View style={styles.sectionHeading}><Text style={styles.h2}>Your hand</Text><Text style={styles.hint}>{me.hand?.length} private cards</Text></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardsRow}>{me.hand?.map((c,i)=><CardTile key={`${room.revision}-${i}`} card={c} server={server} onPress={()=>setSelected({index:i,revision:room.revision})}/>)}</ScrollView>
        <Text style={styles.hint}>Tap a card to read it or play it.</Text>
        <Text style={styles.h2}>Your Active Pokémon</Text>{me.active.card?.attacks.map(a=><Pressable key={a.name} disabled={!canAct} onPress={()=>void act({type:'attack',name:a.name})} style={[styles.attack,!canAct&&styles.disabled]} accessibilityRole="button"><View style={styles.sectionHeading}><Text style={styles.cardTitle}>{a.name}</Text><Text style={styles.h2}>{a.damage||'—'}</Text></View><Energy types={a.cost}/>{!!a.text&&<Text style={styles.hint}>{a.text}</Text>}</Pressable>)}
        <Text style={styles.label}>RETREAT · {me.active.card?.retreat||0} ENERGY</Text>
        <ScrollView horizontal contentContainerStyle={styles.cardsRow}>{me.bench.map((s,i)=>s.card&&<Button key={i} title={`${s.card.name} · ${s.hp} HP`} secondary disabled={!canAct} onPress={()=>void act({type:'retreat',index:i})}/>)}</ScrollView>
        <Button title="End my turn →" disabled={!canAct} onPress={()=>void act({type:'pass'})}/>
        <Button title={showBoard?'Hide board & discard piles':'Board & discard piles'} secondary onPress={()=>setShowBoard(!showBoard)}/>
        {showBoard&&game.players.map(p=><View key={p.id}><Text style={styles.h2}>{p.name}’s Bench</Text>{p.bench.map((s,i)=><Text key={i} style={styles.body}>{i+1}. {s.card?`${s.card.name} · ${s.hp} HP · ${s.energy.length} energy${s.conditions.length?` · ${s.conditions.map(pretty).join(', ')}`:''}`:'Empty'}</Text>)}<Text style={styles.label}>DISCARD · {p.discard.length}</Text><ScrollView horizontal contentContainerStyle={styles.cardsRow}>{p.discard.map((c,i)=><CardTile key={i} card={c} server={server}/>)}</ScrollView></View>)}
        <Text style={styles.label}>BATTLE LOG</Text>{game.logs.slice(-8).reverse().map(l=><Text key={l.id} style={styles.log}>{l.text}</Text>)}
      </>:null}
      <View style={styles.footer}>{room&&<Button title="Change room" secondary onPress={leave}/>}<Button title={checkingUpdate?'Checking…':'Check for app updates'} secondary disabled={checkingUpdate} onPress={()=>void checkUpdate()}/><Text style={styles.hint}>POKÉMON ARENA · CLASSICS PREVIEW 0.1</Text></View>
    </ScrollView></KeyboardAvoidingView>
    <Modal visible={scanning} animationType="slide" onRequestClose={()=>setScanning(false)}><SafeAreaView style={styles.scanner}><Text style={styles.scannerTitle}>Scan your TV’s room code</Text>{scanning&&<CameraView style={styles.flex} facing="back" barcodeScannerSettings={{barcodeTypes:['qr']}} onBarcodeScanned={({data})=>scanned(data)}/>}<Button title="Enter the code instead" onPress={()=>setScanning(false)}/></SafeAreaView></Modal>
    <Modal visible={!!selectedCard} animationType="slide" presentationStyle="pageSheet" onRequestClose={()=>setSelected(null)}>{selectedCard&&me&&<CardDetail card={selectedCard} player={me} canAct={canAct} close={()=>setSelected(null)} play={slot=>{void act({type:'play',handIndex:selectedIndex,slot});setSelected(null);}}/>}</Modal>
  </SafeAreaView>;
}

const styles=StyleSheet.create({
  safe:{flex:1,backgroundColor:palette.ink},flex:{flex:1},header:{paddingHorizontal:22,paddingVertical:16,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},brand:{color:palette.gold,fontWeight:'900',letterSpacing:2,fontSize:15},connection:{color:'#c5d3c8',fontSize:9,fontWeight:'800',letterSpacing:1},content:{backgroundColor:palette.paper,padding:22,gap:16,paddingBottom:50,flexGrow:1},eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:2,color:palette.muted},title:{fontSize:40,lineHeight:45,fontWeight:'800',color:palette.ink,letterSpacing:-1.5},italic:{fontFamily:Platform.OS==='ios'?'Georgia':undefined,fontStyle:'italic',fontWeight:'400'},h2:{fontSize:21,fontWeight:'700',color:palette.ink},body:{fontSize:16,lineHeight:24,color:palette.ink},hint:{fontSize:12,lineHeight:18,color:palette.muted},label:{fontSize:11,fontWeight:'800',letterSpacing:1.6,color:palette.muted,marginTop:6},button:{backgroundColor:palette.ink,paddingVertical:16,paddingHorizontal:18,borderRadius:14,alignItems:'center',justifyContent:'center',minHeight:52},buttonText:{color:palette.paper,fontSize:15,fontWeight:'700'},secondary:{backgroundColor:palette.cream},disabled:{opacity:0.42},input:{backgroundColor:'#fffdf7',borderWidth:1,borderColor:'#d6d8ca',borderRadius:12,padding:16,minHeight:52,fontSize:16,color:palette.ink},codeInput:{letterSpacing:7,fontWeight:'800',fontSize:25},nameChoices:{flexDirection:'row',gap:12},nameChoice:{flex:1,padding:16,borderRadius:12,borderWidth:1,borderColor:'#d6d8ca'},deck:{flexDirection:'row',alignItems:'center',gap:14,padding:18,borderRadius:18,borderWidth:2,borderColor:palette.cream},deckSelected:{borderColor:palette.ink,backgroundColor:'#eeefdf'},deckSymbol:{fontSize:40},seat:{borderBottomWidth:1,borderColor:'#d5d7c8',paddingVertical:20,flexDirection:'row',alignItems:'center',gap:18},seatNumber:{fontSize:30,color:'#9fa99c',fontWeight:'700'},counts:{flexDirection:'row',justifyContent:'space-between',borderRadius:10,backgroundColor:palette.cream,padding:12},count:{color:palette.ink,fontWeight:'700',fontSize:12},prompt:{backgroundColor:'#fff5ce',padding:16,borderRadius:18,gap:14,borderWidth:1,borderColor:'#e3d4a3'},cardsRow:{gap:12,paddingVertical:8},card:{width:126,gap:8,padding:4,borderRadius:10,borderWidth:2,borderColor:'transparent'},cardSelected:{borderColor:palette.ink,backgroundColor:'#f0d87d'},cardImage:{width:114,height:160,backgroundColor:palette.cream,borderRadius:8,overflow:'hidden'},cardScan:{width:'100%',height:'100%'},cardFallback:{padding:12,gap:10},cardTitle:{fontSize:14,fontWeight:'700',color:palette.ink},orderBadge:{position:'absolute',top:0,right:0,width:28,height:28,borderRadius:14,backgroundColor:palette.ink,alignItems:'center',justifyContent:'center'},badgeText:{color:'white',fontWeight:'800'},energyRow:{flexDirection:'row',gap:4,flexWrap:'wrap'},energy:{width:22,height:22,borderRadius:11,alignItems:'center',justifyContent:'center'},energyText:{color:'white',fontWeight:'800',fontSize:10},choice:{minWidth:110,padding:20,borderRadius:14,backgroundColor:palette.cream,borderWidth:2,borderColor:'transparent'},choiceSelected:{borderColor:palette.ink,backgroundColor:palette.gold},miniMatch:{flexDirection:'row',gap:12,backgroundColor:palette.cream,borderRadius:18,padding:16},miniSide:{flex:1,gap:7},sectionHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12},attack:{padding:18,borderWidth:1,borderColor:'#d2d6c8',borderRadius:16,gap:10},condition:{color:'#a95040',fontSize:12,fontWeight:'700'},log:{color:palette.muted,fontSize:13,lineHeight:20},footer:{marginTop:25,gap:15},error:{backgroundColor:'#f8dcd0',borderRadius:12,padding:16,gap:8},errorText:{color:'#73391f',fontSize:14,lineHeight:20},sheet:{flex:1,backgroundColor:palette.paper},sheetContent:{padding:24,paddingTop:36,gap:18,paddingBottom:60},scanner:{flex:1,backgroundColor:palette.ink,padding:20,gap:20},scannerTitle:{color:palette.paper,fontSize:24,fontWeight:'700'}
});
