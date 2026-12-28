import { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import {RoomScanner} from '../RoomScanner';
import { useLocalSearchParams } from 'expo-router';
import * as Updates from 'expo-updates';
import { parseJoinLink, useArena } from '../useArena';
import type { Card, Prompt } from '../types';
import { BattleBoard } from '../battle/BattleBoard';
import {DeckBuilder} from '../DeckBuilder';
import {PrizePicker} from '../battle/PrizePicker';
import {ArenaHome} from '../ArenaHome';
import {GymChallenge} from '../GymChallenge';
import {GymPreparation} from '../GymPreparation';
import {gymEntry,gymPreparationKey} from '../gym';
import {friendlyEntry} from '../playEntry';
import {roomRemoval} from '../roomManagement';
import {useCollection} from '../collection';
import {COLLECTION_SERVICE} from '../collectionConnection';
import {CardArt} from '../battle/visuals';

const palette = { ink: '#19253b', paper: '#f4f4f6', cream: '#dfe8f0', gold: '#f5f81c', muted: '#60748a', fire: '#d96541', water: '#348de4' };
type Action = (payload: Record<string,unknown>) => Promise<boolean>;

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
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${card.name}${card.hp?`, ${card.hp} HP`:''}`} accessibilityState={{selected}}
    style={[styles.card,selected&&styles.cardSelected]}>
    <View style={styles.cardImage}><CardArt card={card} server={server}/></View>
    <Text numberOfLines={1} style={styles.cardTitle}>{card.name}</Text>
    {!!order&&<View style={styles.orderBadge}><Text style={styles.badgeText}>{order}</Text></View>}
  </Pressable>;
}
function PromptPanel({prompt,server,disabled,act}:{prompt:Prompt;server:string;disabled:boolean;act:Action}) {
  const [selection,setSelection]=useState<number[]>([]);
  const choose=['Choose cards','Choose pokemon','Choose energy','Choose prize','Order cards','Choose attack','Attach energy','Move energy','Move damage'].includes(prompt.type);
  const transfer=['Attach energy','Move energy','Move damage','Choose attack'].includes(prompt.type);
  const cycling=prompt.message.startsWith('Cycling Road:');
  const mulligan=prompt.type==='Alert'&&prompt.message==='You have no Basic Pokémon in the hand.';
  const resolve=(result:unknown)=>act({type:'resolve',promptId:prompt.id,result});
  function toggle(i:number) {
    if(disabled)return;
    if(prompt.type==='Select'){ void resolve(prompt.options[i].value); return; }
    if(prompt.differentTypes&&!selection.includes(i)&&selection.some(j=>prompt.options[j].card?.types.some(t=>prompt.options[i].card?.types.includes(t))))return;
    setSelection(old=>old.includes(i)?old.filter(v=>v!==i):old.length<prompt.max?[...old,i]:old);
  }
  if(prompt.type==='Choose prize')return <PrizePicker prompt={prompt} disabled={disabled} choose={values=>resolve(values)}/>;
  return <View style={styles.prompt}>
    <Text style={styles.eyebrow}>{mulligan?'OPENING HAND':'YOUR MOVE'}</Text><Text style={styles.h2}>{mulligan?'Let’s draw a fresh hand':prompt.message}</Text>
    {mulligan&&<Text style={styles.body}>This draw has no Basic Pokémon. Reshuffle and draw seven new cards to begin.</Text>}
    {prompt.message.includes('Active and Benched')&&<Text style={styles.body}>Choose your Active Pokémon first, then your Bench. Selection order is numbered.</Text>}
    {prompt.type==='Order cards'&&<Text style={styles.body}>Tap cards in their new order. Card 1 goes on top.</Text>}
    {!!prompt.cost.length&&<Energy types={prompt.cost}/>}
    {prompt.differentTypes&&<Text style={styles.hint}>Choose Pokémon with different types.</Text>}
    {choose&&<Text style={styles.hint}>Choose {prompt.min===prompt.max?prompt.min:`${prompt.min}–${prompt.max}`} · {selection.length} selected</Text>}
    <ScrollView horizontal={!transfer} showsHorizontalScrollIndicator={false} style={transfer?{maxHeight:360}:undefined} contentContainerStyle={transfer?{gap:8,paddingVertical:8}:styles.cardsRow}>
      {prompt.options.map((option,i)=><View key={i}>{option.card&&!transfer?<CardTile card={option.card} server={server} selected={selection.includes(i)} order={selection.includes(i)?selection.indexOf(i)+1:undefined} onPress={()=>toggle(i)}/>:<Pressable disabled={disabled} onPress={()=>toggle(i)} style={[styles.choice,selection.includes(i)&&styles.choiceSelected]}><Text style={styles.cardTitle}>{option.label}</Text></Pressable>}{prompt.type==='Choose pokemon'&&<Text style={styles.hint}>{option.label}</Text>}</View>)}
      {prompt.cards.map((card,i)=><CardTile key={i} card={card} server={server}/>)}
    </ScrollView>
    {choose?<Button title={cycling?"Discard Energy & draw 1 →":"Confirm selection →"} disabled={disabled||selection.length<prompt.min||selection.length>prompt.max} onPress={()=>void resolve(prompt.type==='Choose attack'?prompt.options[selection[0]].value:selection.map(i=>prompt.options[i].value))}/>:prompt.type!=='Select'&&<Button title={mulligan?'Reshuffle hand':prompt.type==='Confirm'?'Yes':'Continue →'} disabled={disabled} onPress={()=>void resolve(true)}/>}
    {prompt.type==='Confirm'?<Button title="No" secondary disabled={disabled} onPress={()=>void resolve(false)}/>:prompt.allowCancel&&<Button title={cycling?"Cancel · keep my Energy":"Skip / cancel"} secondary disabled={disabled} onPress={()=>void resolve(null)}/>}
  </View>;
}
export default function ArenaScreen() {
  const arena=useArena();
  const {room,server,connected,busy,restoring,error}=arena;
  const params=useLocalSearchParams<{server?:string;room?:string}>();
  const [address,setAddress]=useState(params.server || COLLECTION_SERVICE.origin);
  const [code,setCode]=useState(params.room || '');
  const collection=useCollection();
  const [scanning,setScanning]=useState(false);
  const [permission,requestPermission]=useCameraPermissions();
  const [building,setBuilding]=useState(false);
  const [atHome,setAtHome]=useState(true);
  const [gymsOpen,setGymsOpen]=useState(false);
  const [dismissedGym,setDismissedGym]=useState<string|null>(null);
  const [selectingGym,setSelectingGym]=useState(false);
  const gymRequest=useRef(false);
  const friendlyRequest=useRef(false);
  const [checkingUpdate,setCheckingUpdate]=useState(false);
  const incomingLink = `${params.server || ''}|${params.room || ''}`;
  const [lastLink,setLastLink] = useState(incomingLink);
  if (lastLink !== incomingLink) {
    setLastLink(incomingLink);
    setAddress(params.server || COLLECTION_SERVICE.origin);
    setCode(params.room || '');
  }
  const game=room?.game;
  const gymResultId=room?.challenge?.result?.matchId||room?.leagueResult?.matchId||room?.insights?.matchId,refreshCollection=collection.refresh;
  useEffect(()=>{if(gymResultId)void refreshCollection();},[gymResultId,refreshCollection]);
  const me=game?.players.find(p=>p.id===room?.playerId);
  const rival=game?.players.find(p=>p.id!==room?.playerId);
  const act:Action=payload=>arena.command('move',payload);
  const preparationKey=gymPreparationKey(room,collection.profile?.id);
  const preparingGym=!!preparationKey&&preparationKey!==dismissedGym;
  async function chooseGym(id:string){
    if(gymRequest.current||busy||restoring||collection.busy)return false;
    const blocked=gymEntry(room,connected,collection.profile?.id,collection.online);
    if(blocked){arena.setError(blocked);return false;}
    gymRequest.current=true;setSelectingGym(true);
    try{
      const target=room||await arena.createPhone(collection.base,collection.token);
      if(!target)return false;
      // Phone creation can recover an existing room. Never replace a running
      // match, series, test deck or another trainer with the requested gym.
      const recoveredIssue=gymEntry(target,true,collection.profile?.id,collection.online);
      if(recoveredIssue){arena.setError(recoveredIssue);return false;}
      const accepted=await arena.command('challenge',{id});
      if(accepted){setDismissedGym(null);setAtHome(true);setGymsOpen(false);}
      return accepted;
    }finally{gymRequest.current=false;setSelectingGym(false);}
  }
  function closeGymMap(){if(!gymRequest.current&&!busy){setGymsOpen(false);}}
  function resumeChallenge(){setDismissedGym(null);setAtHome(!room?.game);}
  async function startGym(){if(await arena.command('ready')){setDismissedGym(null);setAtHome(false);}}
  async function returnToPractice(){if(await arena.command('challenge',{id:null})){setDismissedGym(null);setAtHome(true);}}
  async function friendlyBattle(){
    if(friendlyRequest.current||gymRequest.current||busy||restoring||collection.busy)return;
    friendlyRequest.current=true;
    try{
      let entry=friendlyEntry(room,connected,collection.profile?.id,collection.online);
      if(entry.action==='create'){
        const recovered=await arena.createPhone(collection.base,collection.token);
        if(!recovered)return;
        entry=friendlyEntry(recovered,true,collection.profile?.id,collection.online);
      }
      if(entry.action==='blocked'){arena.setError(entry.issue||'This room is not ready.');return;}
      if(entry.action==='clearChallenge'&&!await arena.command('challenge',{id:null}))return;
      setDismissedGym(null);setAtHome(entry.action!=='resume');
    }finally{friendlyRequest.current=false;}
  }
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
  const activeMatch=!!game&&game.phase!=='FINISHED';
  const leave=()=>Alert.alert('Leave this room?',room?.series?'Leaving closes this series. Completed rounds stay in your records. If a round is running, you concede that round.':activeMatch?'Leaving concedes this match to your opponent and frees your seat.':'Your seat will be freed. You can join again from your phone.',[
    {text:'Cancel',style:'cancel'},{text:activeMatch?'Concede and leave':'Leave room',style:'destructive',onPress:()=>{
      void (async()=>{if(activeMatch&&!await arena.command('concede'))return;await arena.leave();})();
    }}]);
  const removePlayer=(seatId:string)=>{
    if(!room)return;
    const removal=roomRemoval(room,seatId);if(!removal)return;
    Alert.alert(removal.title,removal.message,[{text:'Cancel',style:'cancel'},{text:'Remove player',style:'destructive',onPress:()=>{
      void arena.command('kick',removal.payload).then(ok=>{if(ok){setDismissedGym(null);setAtHome(true);}});
    }}]);
  };
  const lobby=()=>{
    if(!room?.phoneControls){arena.setError('Phone lobby controls need the pending arena server update.');return;}
    void arena.command('lobby').then(ok=>{if(ok){setDismissedGym(null);setAtHome(true);}});
  };
  if (!atHome && room && game && me && rival) return <BattleBoard key={`${room.code}:${arena.boardKey}`} room={room} game={game} me={me} rival={rival} server={server} resultCatalog={collection.catalog?.cards}
    manageCollection={()=>setAtHome(true)} connected={connected} busy={busy} error={error} clearError={()=>arena.setError(null)} reportError={arena.setError}
    act={act} leave={leave} removePlayer={removePlayer} exit={lobby} replay={()=>arena.command('rematch')} concede={()=>arena.command('concede')} checkUpdate={()=>void checkUpdate()} checkingUpdate={checkingUpdate}
    renderPrompt={prompt=><PromptPanel key={prompt.id} prompt={prompt} server={server} disabled={busy||!connected} act={act}/>}/>;
  return <>
    {preparingGym&&room?<GymPreparation room={room} collection={collection} connected={connected} busy={busy||restoring||collection.busy} error={error}
      home={()=>setDismissedGym(preparationKey)} map={()=>setGymsOpen(true)} build={()=>setBuilding(true)} start={()=>void startGym()} quickBattle={()=>void returnToPractice()}/>:<ArenaHome room={room} connected={connected} busy={busy||restoring} error={error} clearError={()=>arena.setError(null)} address={address||server||collection.base} setAddress={setAddress} code={code} setCode={setCode}
      scan={()=>void scan()} friendlyBattle={()=>void friendlyBattle()} join={()=>arena.join(address||server||collection.base,code,collection.profile?.name||'Trainer',collection.profile?.starterDeck||'ember',collection.token)} leave={leave}
      removePlayer={removePlayer} openGyms={()=>setGymsOpen(true)} resumeChallenge={resumeChallenge} resumeMatch={()=>setAtHome(false)} command={async(event,payload)=>{const accepted=await arena.command(event,payload);if(accepted&&event==='ready')setAtHome(false);return accepted;}} collection={collection} build={()=>setBuilding(true)} checkUpdate={()=>void checkUpdate()} checkingUpdate={checkingUpdate}/>}
    {gymsOpen&&<GymChallenge collection={collection} room={room} connected={connected} busy={busy||restoring||collection.busy||selectingGym} error={error} choose={chooseGym} close={closeGymMap}/>}
    {building&&collection.profile&&<DeckBuilder catalog={collection.catalog} catalogError={collection.catalogError} reloadCatalog={collection.reloadCatalog} syncStatus={collection.online?((collection.pendingCount+collection.pendingDefaultCount)?`${collection.pendingCount+collection.pendingDefaultCount} deck changes waiting to sync`:'Decks synced'):'Offline · decks save on this iPhone and sync when connected'} server={collection.base} busy={busy||collection.busy} close={()=>setBuilding(false)} inventory={collection.profile.inventory} canSelectDeck={!!room&&!room.game&&!room.testDeck&&!room.series&&connected&&collection.online} selectedDeck={room?.customDeck||collection.catalog?.starters.find(d=>d.id===room?.players.find(p=>p.id===room.playerId)?.deck)} defaultDeckId={collection.profile.defaultDeckId} pendingDefault={!!collection.pendingDefaultCount} defaultDeckError={collection.defaultDeckError} setDefaultDeck={collection.setDefaultDeck} accountDecks={collection.profile.decks} saveAccountDeck={collection.save}
      canTestDeck={!!room?.testDecks&&!room.game&&!room.challenge&&!room.series&&room.players.every(p=>p.id===room.playerId||p.isDemo)&&connected&&collection.online} testDeck={async deck=>{if(!await arena.command('testDeck',{enabled:true,customDeck:{name:deck.name,cards:deck.cards}}))return false;if(!await arena.command('ready'))return false;setAtHome(false);return true;}}
      selectDeck={async deck=>{if(!room||room.game){setBuilding(false);return true;}return arena.command('configure',{customDeck:{name:deck.name,cards:deck.cards}});}}/>}
    <Modal visible={scanning} animationType="slide" onRequestClose={()=>setScanning(false)}>{scanning&&<RoomScanner scanned={scanned} close={()=>setScanning(false)}/>}</Modal>
  </>;
}

const styles=StyleSheet.create({
  safe:{flex:1,backgroundColor:palette.ink},flex:{flex:1},header:{paddingHorizontal:22,paddingVertical:16,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},brand:{color:palette.gold,fontWeight:'900',letterSpacing:2,fontFamily:'ArenaSans',fontSize:15},connection:{color:'#c5d3c8',fontFamily:'ArenaSans',fontSize:9,fontWeight:'800',letterSpacing:1},content:{backgroundColor:palette.paper,padding:22,gap:16,paddingBottom:50,flexGrow:1},eyebrow:{fontFamily:'ArenaSans',fontSize:10,fontWeight:'800',letterSpacing:2,color:palette.muted},title:{fontFamily:'ArenaSans',fontSize:40,lineHeight:45,fontWeight:'800',color:palette.ink,letterSpacing:-1.5},italic:{fontFamily:Platform.OS==='ios'?'Georgia':undefined,fontStyle:'italic',fontWeight:'400'},h2:{fontFamily:'ArenaSubheading',fontSize:21,fontWeight:'700',color:palette.ink},body:{fontFamily:'ArenaSans',fontSize:16,lineHeight:24,color:palette.ink},hint:{fontFamily:'ArenaSans',fontSize:12,lineHeight:18,color:palette.muted},label:{fontFamily:'ArenaSans',fontSize:11,fontWeight:'800',letterSpacing:1.6,color:palette.muted,marginTop:6},button:{backgroundColor:palette.ink,paddingVertical:16,paddingHorizontal:18,borderRadius:14,alignItems:'center',justifyContent:'center',minHeight:52},buttonText:{color:palette.paper,fontFamily:'ArenaSans',fontSize:15,fontWeight:'700'},secondary:{backgroundColor:palette.cream},disabled:{opacity:0.42},input:{backgroundColor:'#fffdf7',borderWidth:1,borderColor:'#d6d8ca',borderRadius:12,padding:16,minHeight:52,fontFamily:'ArenaSans',fontSize:16,color:palette.ink},codeInput:{letterSpacing:7,fontWeight:'800',fontFamily:'ArenaSans',fontSize:25},nameChoices:{flexDirection:'row',gap:12},nameChoice:{flex:1,padding:16,borderRadius:12,borderWidth:1,borderColor:'#d6d8ca'},deck:{flexDirection:'row',alignItems:'center',gap:14,padding:18,borderRadius:18,borderWidth:2,borderColor:palette.cream},deckSelected:{borderColor:palette.ink,backgroundColor:'#eeefdf'},deckSymbol:{fontFamily:'ArenaSans',fontSize:40},seat:{borderBottomWidth:1,borderColor:'#d5d7c8',paddingVertical:20,flexDirection:'row',alignItems:'center',gap:18},seatNumber:{fontFamily:'ArenaSans',fontSize:30,color:'#9fa99c',fontWeight:'700'},counts:{flexDirection:'row',justifyContent:'space-between',borderRadius:10,backgroundColor:palette.cream,padding:12},count:{color:palette.ink,fontWeight:'700',fontFamily:'ArenaSans',fontSize:12},prompt:{backgroundColor:'#fff5ce',padding:16,borderRadius:18,gap:14,borderWidth:1,borderColor:'#e3d4a3'},cardsRow:{gap:12,paddingVertical:8},card:{width:126,gap:8,padding:4,borderRadius:10,borderWidth:2,borderColor:'transparent'},cardSelected:{borderColor:palette.ink,backgroundColor:'#f0d87d'},cardImage:{width:114,height:160,backgroundColor:palette.cream,borderRadius:8,overflow:'hidden'},cardScan:{width:'100%',height:'100%'},cardFallback:{padding:12,gap:10},cardTitle:{fontFamily:'ArenaSans',fontSize:14,fontWeight:'700',color:palette.ink},orderBadge:{position:'absolute',top:0,right:0,width:28,height:28,borderRadius:14,backgroundColor:palette.ink,alignItems:'center',justifyContent:'center'},badgeText:{color:'white',fontWeight:'800'},energyRow:{flexDirection:'row',gap:4,flexWrap:'wrap'},energy:{width:22,height:22,borderRadius:11,alignItems:'center',justifyContent:'center'},energyText:{color:'white',fontWeight:'800',fontFamily:'ArenaSans',fontSize:10},choice:{minWidth:110,padding:20,borderRadius:14,backgroundColor:palette.cream,borderWidth:2,borderColor:'transparent'},choiceSelected:{borderColor:palette.ink,backgroundColor:palette.gold},miniMatch:{flexDirection:'row',gap:12,backgroundColor:palette.cream,borderRadius:18,padding:16},miniSide:{flex:1,gap:7},sectionHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12},attack:{padding:18,borderWidth:1,borderColor:'#d2d6c8',borderRadius:16,gap:10},condition:{color:'#a95040',fontFamily:'ArenaSans',fontSize:12,fontWeight:'700'},log:{color:palette.muted,fontFamily:'ArenaSans',fontSize:13,lineHeight:20},footer:{marginTop:25,gap:15},error:{backgroundColor:'#f8dcd0',borderRadius:12,padding:16,gap:8},errorText:{color:'#73391f',fontFamily:'ArenaSans',fontSize:14,lineHeight:20},sheet:{flex:1,backgroundColor:palette.paper},sheetContent:{padding:24,paddingTop:36,gap:18,paddingBottom:60}
});
