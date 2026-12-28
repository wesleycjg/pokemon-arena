import {quietMotion,hapticGate} from '../battlePreferences';
import {removablePlayers} from '../roomManagement';
import {coachTip} from './coach';
import {useBattlePreferences} from '../useBattlePreferences';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, ActivityIndicator, Alert, Animated, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Card, Game, Player, Prompt, Room, Slot } from '../types';
import { availableSlots, emptySetup, endTurnNotice, openingPrompt, playBlockedReason, playmatLayout, setupResult, type Rect } from './interaction';
import {StadiumAction, StadiumChip} from './StadiumAction';
import {PhonePlaymat} from './PhonePlaymat';
import {phonePlaymatLayout} from './phoneLayout';
import { FanHand } from './FanHand';
import {openingHandStamp, ownMulligan, validOpeningDraft, type OpeningDraft} from './setupState';
import { useCardDrag } from './useCardDrag';
import {useBattleFeedback} from './useBattleFeedback';
import {ruleBanner,type RuleBanner} from './feedback';
import {ActiveMotion, BattleEffects, BattleNotice} from './BattleEffects';
import {MatchResult} from './MatchResult';
import {CardFocus} from './CardFocus';
import {OpponentPanel} from './OpponentPanel';
import {opponentCards} from './opponentCards';
import {ArenaAtmosphere} from './ArenaAtmosphere';
import {ActivePicker} from './ActivePicker';
import {PrizePicker} from './PrizePicker';
import {MulliganChoice} from './MulliganChoice';
import {MulliganChoices,opponentMulligan,type MulliganAnswer} from './mulligan';
import {FloatingHint} from './FloatingHint';
import {OpeningDeal, CardArrival} from './DealEffects';
import {isActiveChoice} from './acquisitions';
import {useAcquisitions} from './useAcquisitions';
import {usePresentationAck} from './usePresentationAck';
import { ActionButton, CardArt, CardBack, colors, EnergyBadge, pretty } from './visuals';

type NativeView = ComponentRef<typeof View>;
type Props = {
  resultCatalog?:Card[];room: Room; game: Game; me: Player; rival: Player; server: string; connected: boolean; busy: boolean;
  error: string | null; clearError: () => void; reportError: (message: string) => void;
  manageCollection: () => void;
  removePlayer?: (seatId:string) => void;
  act: (payload: Record<string, unknown>) => Promise<boolean>; leave: () => void; exit: () => void; replay: () => Promise<boolean>; concede: () => Promise<boolean>; checkUpdate: () => void; checkingUpdate: boolean;
  renderPrompt: (prompt: Prompt) => ReactNode};
type Inspection = {kind: 'card'; card: Card; handIndex?: number; slot?: number; own?: boolean; revision: number};
type Sheet = Inspection | {kind: 'opponentCard'; key:string;fromBoard?:boolean} | {kind: 'moves'; revision: number} | {kind: 'menu' | 'log' | 'ownDiscard' | 'opponent' | 'stadium'} | null;
const emptySlot: Slot = {card: null, hp: 0, damage: 0, energy: [], conditions: []};

function BattleSlot({slot, server, width, height, label, own, glow, hovered, attacking, onPress, register, measure, small=false}: {
  slot: Slot; server: string; width: number; height: number; label: string; own: boolean; glow: boolean; hovered: boolean; attacking?: boolean;
  small?:boolean;onPress: () => void; register?: (view: NativeView | null) => void; measure?: () => void;
}) {
  return <View ref={register} collapsable={false} onLayout={measure} style={{width, height: height + (small?34:32)}}>
    <Pressable hitSlop={small?2:0} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}${slot.card ? `, ${slot.card.name}, ${slot.hp} HP` : ', empty'}${glow ? ', drop target' : ''}`}
      style={[styles.slot, {height, borderColor: own ? '#4078af' : '#a96475'}, attacking && styles.attackable,
        glow && styles.dropSlot, hovered && styles.hoverSlot]}>
      {slot.card ? <CardArt card={slot.card} server={server}/> :
        <View style={styles.emptySlot}><Text style={[styles.emptySymbol, glow && {color: colors.cyan}]}>{glow ? '+' : '◇'}</Text><Text style={styles.slotLabel}>{label}</Text></View>}
      {!!slot.card && <View style={styles.hp}><Text style={[styles.hpText,small&&{fontSize:9}]}>{slot.hp}</Text></View>}
      {!!slot.conditions.length && <View style={styles.condition}><Text numberOfLines={1} style={styles.conditionText}>{slot.conditions.map(pretty).join(' · ')}</Text></View>}
    </Pressable>
    {small&&<Pressable onPress={onPress} style={{height:14,justifyContent:'center'}}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.8} style={{fontSize:Math.min(11,width/Math.max(5,(slot.card?.name||label).length)*1.55),fontWeight:'800',color:own?colors.white:'#ffc8c8',textAlign:'center'}}>{slot.card?.name||label}</Text></Pressable>}
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${slot.energy.length} attached Energy. Open Pokémon details.`} style={[styles.slotEnergy,small&&{height:20,paddingTop:2}]}><EnergyBadge cards={slot.energy} small={small}/></Pressable>
  </View>;
}

function Pile({title, count, red = false, onPress}: {title: string; count: number; red?: boolean; onPress?: () => void}) {
  return <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${title}: ${count}`} style={styles.pile}>
    <View style={styles.pileBack}><View style={styles.pileUnder}/><CardBack red={red}/><View style={styles.pileCount}><Text style={styles.pileNumber}>{count}</Text></View></View>
    <Text style={styles.pileLabel}>{title}</Text>
  </Pressable>;
}

function SheetHeader({close, light = false}: {close: () => void; light?: boolean}) {
  return <View style={styles.sheetHeader}><View style={styles.handle}/>
    <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close pop-up" hitSlop={8} style={styles.closeButton}>
      <Text style={[styles.closeText, light && {color: colors.ink}]}>×</Text>
    </Pressable>
  </View>;
}

export function BattleBoard(props: Props) {
  const {room, game, me, rival, server, connected, busy} = props;
  const {width: screenWidth, height: screenHeight} = useWindowDimensions();
  const {preferences,change:changePreference,error:preferenceError}=useBattlePreferences();
  const compact = screenHeight < 780;
  const fullBoard=room.presentation==='phone';
  const [boardSize, setBoardSize] = useState({width: screenWidth, height: 340});
  const [rootHeight, setRootHeight] = useState(screenHeight - 90);
  const [deckPoint, setDeckPoint] = useState({x: screenWidth - 40, y: 180});
  const [prizePoint, setPrizePoint] = useState<{x: number; y: number} | undefined>();
  const [dismissedHint, setDismissedHint] = useState<string | null>(null);
  const [intro, setIntro] = useState({phase: game.phase, done: game.phase !== 'SETUP'});
  if (intro.phase !== game.phase) setIntro({phase: game.phase, done: game.phase === 'SETUP' ? false : intro.done});
  const [sheet, setSheet] = useState<Sheet>(null);
  const [hiddenPrompt, setHiddenPrompt] = useState<number | null>(null);
  const [draft, setDraft] = useState<OpeningDraft>({promptId: -1, handStamp: '', slots: emptySetup()});
  const [systemReduced, setReduceMotion] = useState(false);
  const reduceMotion=quietMotion(preferences,systemReduced);
  const haptics=useRef(hapticGate());
  const [resultHidden, setResultHidden] = useState(false);
  const feedback = useBattleFeedback(game, me.id, room.code, connected);
  const shownMe = feedback.players.find(player => player.id === me.id) || me;
  const shownRival = feedback.players.find(player => player.id === rival.id) || rival;
  const opponentMotion=useMemo(()=>feedback.cue?{...feedback.cue,incoming:!feedback.cue.incoming}:null,[feedback.cue]);
  const [ruleState,setRuleState]=useState<RuleBanner>({id:'',message:null});
  const nextRule=ruleBanner(ruleState,feedback.cue,connected,game.phase);
  if(nextRule!==ruleState)setRuleState(nextRule);
  const ruleMessage=nextRule.message;
  const opponentEntries=opponentCards(rival,game.stadium,game.phase!=='SETUP');
  const browsingOpponent=sheet?.kind==='opponent'||sheet?.kind==='opponentCard';
  const opponentEntry=sheet?.kind==='opponentCard'?opponentEntries.find(entry=>entry.key===sheet.key):undefined;
  const acquisitions = useAcquisitions(game, me.id, room.code, connected);
  useEffect(()=>{if(game.phase==='SETUP')haptics.current.reset();},[game.phase]);
  useEffect(()=>{const cue=feedback.cue;if(!cue||game.phase==='SETUP')return;const meaningful=(cue.incoming&&(cue.kind==='attack'||cue.kind==='knockout'))||(cue.action==='turn'&&!cue.incoming);if(meaningful&&haptics.current.accept(cue.id,preferences.haptics,connected,Date.now()))Vibration.vibrate();},[feedback.cue,preferences.haptics,connected,game.phase]);

  const [lastElimination, setLastElimination] = useState<string | null>(null);
  if (feedback.cue?.kind === 'knockout' && feedback.cue.id !== lastElimination) {
    setLastElimination(feedback.cue.id);
    if (!browsingOpponent) setSheet(null);
  }
  const finished = game.phase === 'FINISHED';
  if (!finished && resultHidden) setResultHidden(false);
  const root = useRef<NativeView>(null);
  const rootOrigin = useRef({x: 0, y: 0});
  const targetNodes = useRef(new Map<number, NativeView>());
  const targetRects = useRef(new Map<number, Rect>());
  const latest = useRef(props);
  useEffect(() => { latest.current = props; });
  const opening = openingPrompt(game);
  const mulligan = ownMulligan(game);
  const bonus = opponentMulligan(game);
  const bonusChoices = useRef(new MulliganChoices());
  const [bonusState,setBonusState] = useState<{remembered:MulliganAnswer|undefined;accepted:number[]}>({remembered:undefined,accepted:[]});
  const acknowledgedMulligans = useRef(new Set<string>());
  const showDeal = !!opening && !intro.done && connected && !!me.hand?.length;
  const animationBlocked = feedback.blocksChoices || acquisitions.blocked || showDeal;
  usePresentationAck(room.battlePresentation?.receipt,connected,animationBlocked||!!feedback.cue,props.act);
  const presentationWaiting=!!room.battlePresentation?.waitingFor.length;
  const validDraft = validOpeningDraft(draft, game, me, opening);
  const waitingWithOpening = !opening && validDraft;
  const plan = validDraft ? draft.slots : emptySetup();
  const prompt = game.prompts[0];
  const canAct = connected && !busy && !animationBlocked && !presentationWaiting && game.phase === 'PLAYER_TURN' && game.activePlayer === me.id && !game.waitingFor.length;
  const canInteract = connected && !busy && !animationBlocked && !presentationWaiting;
  const stadiumReady = canAct && !!game.legalMoves?.canUseStadium;
  const stadiumHint = !connected ? 'Reconnect to use this Stadium.' : animationBlocked || busy || game.waitingFor.length ? 'Finish the current move first.' : game.activePlayer !== me.id ? 'Available on your turn.' :
    game.stadium?.name === 'Cycling Road' && !me.hand?.some(card => card.kind === 'ENERGY' && /^Basic .* Energy$/.test(card.name)) ? 'You need a Basic Energy card in your hand.' :
    !stadiumReady ? 'This effect is unavailable or has already been used this turn.' : 'Choose a card, then confirm the discard. You can cancel before confirming.';
  const inspectStadium = () => {if(game.stadium && !animationBlocked)setSheet({kind:'stadium'});};
  async function activateStadium() {
    if(stadiumReady && await props.act({type:'stadium',revision:room.revision}))setSheet(null);
  }
  const confident = !!opening || !!game.legalMoves;
  const targetsFor = (index: number) => availableSlots(game, me, index, plan);
  const phoneLayout=phonePlaymatLayout(boardSize.width,boardSize.height);
  const layout = fullBoard?phoneLayout:playmatLayout(boardSize.height);
  const {activeHeight, benchHeight} = layout;
  const activeWidth = activeHeight / 1.4;
  const benchWidth = Math.min((boardSize.width - 48) / 5, benchHeight / 1.4);
  const handStamp = openingHandStamp(me);
  const dragging = useCardDrag({revision: room.revision, connected, canStart: canInteract && (!!opening || canAct), reduceMotion,
    handStamp, rootOrigin, targetRects, prepare: measure, cardAt: index => me.hand?.[index],
    targetsFor: index => me.hand?.[index]?.kind === 'TRAINER' && me.hand[index].trainerType!=='TOOL' && !me.hand[index].playsAsPokemon && !opening && targetsFor(index).length ? [6] : targetsFor(index),
    reasonFor: index => playBlockedReason(game, me, index, plan), play: (index, target, revision) => place(index, target === 6 ? 0 : target, revision),
    reportError: props.reportError});
  const {drag, hover} = dragging;

  useEffect(() => {
    if (!mulligan || !connected || busy || props.error || animationBlocked || presentationWaiting) return;
    const key = `${mulligan.id}:${handStamp}`;
    if (acknowledgedMulligans.current.has(key)) return;
    const timer = setTimeout(() => {
      acknowledgedMulligans.current.add(key);
      void latest.current.act({type: 'resolve', promptId: mulligan.id, result: true, revision: room.revision})
        .then(accepted => {if (!accepted) acknowledgedMulligans.current.delete(key);});
    }, 400);
    return () => clearTimeout(timer);
  }, [mulligan, connected, busy, props.error, handStamp, room.revision,animationBlocked,presentationWaiting]);

  const answerMulligan = useCallback(async (choice: Prompt, answer: MulliganAnswer, remember: boolean) => {
    if (!bonusChoices.current.begin(choice.id)) return;
    let accepted=false;
    try { accepted=await latest.current.act({type:'resolve',promptId:choice.id,result:answer,revision:latest.current.room.revision}); }
    catch { latest.current.reportError('Could not confirm your bonus-card choice. Please try again.'); }
    finally { bonusChoices.current.complete(choice.id,accepted,answer,remember); setBonusState(bonusChoices.current.snapshot()); }
  },[]);
  useEffect(()=>{
    const answer=bonusChoices.current.remembered;
    if (!bonus || answer===undefined || !canInteract || props.error || bonusChoices.current.handled(bonus.id)) return;
    void answerMulligan(bonus,answer,true);
  },[bonus,bonusState,canInteract,props.error,answerMulligan]);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

  function measure() {
    root.current?.measureInWindow((x, y) => { rootOrigin.current = {x, y}; });
    targetNodes.current.forEach((node, id) => node.measureInWindow((x, y, width, height) => {
      if (width && height) {
        targetRects.current.set(id, {x, y, width, height});
        if (id === 7) {
          const point = {x: x + width / 2 - rootOrigin.current.x, y: y + height / 2 - rootOrigin.current.y};
          setDeckPoint(previous => Math.abs(previous.x - point.x) < 1 && Math.abs(previous.y - point.y) < 1 ? previous : point);
        }
      }
    }));
  }
  function register(id: number, node: NativeView | null) {
    if (node) targetNodes.current.set(id, node);
    else targetNodes.current.delete(id);
  }
  async function place(index: number, slot: number, revision: number): Promise<boolean> {
    if (!canInteract || latest.current.room.revision !== revision || !latest.current.connected || latest.current.busy) {
      props.reportError('The board changed. Please try your move again.'); return false;
    }
    if (!targetsFor(index).includes(slot)) {props.reportError(playBlockedReason(game, me, index, plan)); return false;}
    if (opening) {
      const next = [...plan]; next[slot] = index;
      setDraft({promptId: opening.id, handStamp, slots: next});
    } else if (!await props.act({type: 'play', handIndex: index, slot, revision})) return false;
    // A tap on the Active Pokémon can open its moves while the attachment RPC
    // finishes. Only close the sheet that initiated this play, not the newer one.
    setSheet(current => current === sheet ? null : current); return true;
  }
  function inspectHand(index: number) {
    const card = me.hand?.[index];
    if (card) setSheet({kind: 'card', card, handIndex: index, revision: room.revision});
  }
  function displayed(slot: number): Slot {
    const index = plan[slot];
    const card = (opening || waitingWithOpening) && index !== null ? me.hand?.[index] : undefined;
    return card ? {card, hp: card.hp || 0, damage: 0, energy: [], conditions: []} : [shownMe.active, ...shownMe.bench][slot] || emptySlot;
  }
  function inspectSlot(slot: number) {
    if (feedback.blocksChoices) return;
    const card = displayed(slot).card;
    if (card) setSheet({kind: 'card', card, slot, own: true, revision: room.revision});
  }
  function finishTurn() {
    if (finished) {setResultHidden(false); return;}
    if (!canAct) return;
    const notice = endTurnNotice(game);
    const pass = () => void props.act({type: 'pass', revision: room.revision});
    if (notice) Alert.alert('End your turn?', notice, [{text: 'Keep playing', style: 'cancel'}, {text: 'End turn', onPress: pass}]);
    else pass();
  }
  async function attack(name: string): Promise<boolean> {
    const slot=sheet?.kind==='card'&&sheet.own?sheet.slot||0:0;
    const accepted = await props.act({type: 'attack', name,slot, revision: room.revision});
    if (accepted) setSheet(null);
    return accepted;
  }
  const winningName = game.players.find(p => p.id === game.winner)?.name;
  const status = !connected ? 'Reconnecting to your arena…' : mulligan ? 'No Basic Pokémon—reshuffling your opening hand…' : busy ? 'Playing your move…' : opening ?
    (plan[0] === null ? 'Drag a Basic Pokémon into your Active Spot' : 'Add Pokémon to your Bench, then confirm') :
    feedback.blocksChoices ? feedback.cue?.kind === 'knockout' ? `${feedback.cue.target?.name || 'Pokémon'} was Knocked Out…` : 'Resolving the attack…' :
    prompt ? (bonus ? bonusState.remembered===undefined?'Choose whether to draw a bonus card.':'Opponent is reshuffling · using your bonus-card choice…':prompt.message) : game.phase === 'FINISHED' ? (game.winner === 'draw' ? 'A draw. Good game!' : `${winningName} wins!`) : presentationWaiting ? 'Waiting for both phones to finish showing the move…' :
    canAct ? (confident ? 'Your turn. Drag a glowing card to play it.' : 'Your turn. Drag a card or tap to play.') : game.phase === 'SETUP' ? 'Waiting for the other trainer…' : `${rival.name} is making their move`;
  const mySlots = Array.from({length: 6}, (_, i) => displayed(i));
  const selectedCard = sheet?.kind === 'card' ? sheet : null;
  const currentInspection = selectedCard?.revision === room.revision;
  const handTargets = selectedCard?.handIndex !== undefined && currentInspection ? targetsFor(selectedCard.handIndex) : [];
  const setupSelection = opening ? setupResult(plan, opening) : null;
  const visibleHand = (me.hand || []).flatMap((card, index) => (opening || waitingWithOpening) && plan.includes(index) ? [] : [{card, index,
    playable: confident && canInteract && targetsFor(index).length > 0,
    draggable: canInteract && (!!opening || canAct)}]);
  const hoveredSlot = hover === null || hover === 6 ? null : mySlots[hover];
  const dragInstruction = !drag ? null : drag.phase === 'returning' ? 'Returning to your hand…' : drag.phase !== 'moving' ? 'Playing your card…' :
    drag.reason || (hover === null ? 'Lift toward a highlighted Pokémon' : hover === 6 ? 'Release to play this Trainer' :
      `Release to ${drag.card.kind === 'ENERGY' ? 'attach Energy to' : drag.card.evolvesFrom ? 'evolve' : 'place in'} ${hoveredSlot?.card?.name || (hover === 0 ? 'your Active Spot' : `Bench ${hover}`)}`);

  const help = dragInstruction || (mulligan ? 'No Basic Pokémon in this draw. Your opening hand is being reshuffled.' : !confident && game.phase === 'PLAYER_TURN' ? 'This arena needs the server update for playable-card highlights.' :
    opening ? status : prompt && !isActiveChoice(prompt) ? (bonus ? null : prompt.message) : canAct ? preferences.coach?coachTip(game,me.id):'Slide your hand to read each card. Lift a glowing card to play it.' : null);
  const hint = props.error || (help !== dismissedHint ? help : null);
  const dismissHint = () => {if (props.error) props.clearError(); else setDismissedHint(help);};
  const trainerPlaying = feedback.cue?.kind === 'move' && feedback.cue.action === 'trainer';
  const arrival = !feedback.blocksChoices && !trainerPlaying && !showDeal ? acquisitions.cue : null;
  const activeChoice = isActiveChoice(prompt);
  const shortStatus = !connected ? 'RECONNECTING' : mulligan ? 'RESHUFFLING' : busy ? 'PLAYING…' : opening ? 'SETUP' : finished ? 'MATCH OVER' :
    animationBlocked ? 'RESOLVING…' : presentationWaiting ? 'FINISHING THE MOVE' : prompt ? (bonus?'BONUS CARD':'CHOOSE A CARD') : canAct ? 'YOUR TURN' : 'OPPONENT’S TURN';

  const focusCard = selectedCard?.card || (sheet?.kind === 'moves' ? me.active.card : null);
  const inspectedSlot = sheet?.kind === 'moves' ? me.active : selectedCard?.own && selectedCard.slot !== undefined ? mySlots[selectedCard.slot] : undefined;
  const focusSlot = inspectedSlot?.card?.fullName === focusCard?.fullName ? inspectedSlot : undefined;
  // Presentation receipts also advance the room revision. Keep a played
  // Pokémon's reader live through Energy/HP/legal-move updates, while retaining
  // strict revision checks for hand/setup selections and replaced Pokémon.
  const liveSlotInspection = !!selectedCard?.own && selectedCard.slot !== undefined && !opening && !waitingWithOpening &&
    !!focusSlot && focusSlot.card?.fullName === selectedCard.card.fullName;
  const focusFresh = sheet?.kind === 'moves' || currentInspection || liveSlotInspection;
  const focusActive = sheet?.kind === 'moves' || (selectedCard?.own && selectedCard.slot === 0 && !opening);
  const focusBenchAttacks=selectedCard?.own&&selectedCard.slot?game.legalMoves?.benchAttacks?.filter(a=>a.slot===selectedCard.slot).map(a=>a.name)||[]:[];
  const focusRevision = sheet?.kind === 'moves' || liveSlotInspection ? room.revision : selectedCard?.revision ?? room.revision;
  const focusActions = (selectedCard?.handIndex !== undefined || (opening && selectedCard?.own) || (selectedCard && !focusFresh)) ? <>
    {selectedCard?.handIndex !== undefined && <>
      <Text style={styles.detailEyebrow}>{handTargets.length ? 'PLAY THIS CARD' : 'NOT PLAYABLE RIGHT NOW'}</Text>
      {!handTargets.length && <Text style={styles.detailText}>{playBlockedReason(game, me, selectedCard.handIndex, plan)}</Text>}
      {handTargets.map(slot => <ActionButton key={slot} disabled={!canInteract} title={selectedCard.card.kind === 'TRAINER' && selectedCard.card.trainerType!=='TOOL' && !selectedCard.card.playsAsPokemon ? 'Play Trainer' :
        `${selectedCard.card.kind === 'ENERGY' ? 'Attach to' : selectedCard.card.evolvesFrom ? 'Evolve' : 'Place in'} ${slot === 0 ? 'Active Spot' : `Bench ${slot}`}${mySlots[slot].card ? ` · ${mySlots[slot].card?.name}` : ''}`}
        onPress={() => place(selectedCard.handIndex!, slot, selectedCard.revision)}/>)}</>}
    {opening && selectedCard?.own && selectedCard.slot !== undefined && <ActionButton title="Return to hand" secondary disabled={!canInteract || !currentInspection} onPress={() => {
      const next = [...plan]; next[selectedCard.slot!] = null; setDraft({promptId: opening.id, handStamp, slots: next}); setSheet(null);
    }}/>}
    {!focusFresh && <Text style={styles.detailText}>The board has changed. Close this card and select it again to play.</Text>}
  </> : undefined;
  const focusContext = focusActive || (selectedCard?.own && selectedCard.slot === 0) ? 'Active Pokémon' : selectedCard?.own ? 'Benched Pokémon' : selectedCard?.handIndex !== undefined ? 'In your hand' : 'Card details';
  const focusHint = !focusFresh ? 'The board changed. Reopen this Pokémon.' : !connected ? 'Reconnecting to your arena…' :
    busy ? 'Playing your move…' : presentationWaiting ? feedback.cue?.action === 'energy' ? 'Finishing the Energy attachment…' : 'Finishing the card animation…' :
    game.activePlayer !== me.id ? 'Waiting for your turn.' : game.waitingFor.length ? 'Complete the pending choice first.' : undefined;
  const retreatChoices = me.bench.flatMap((slot, index) => slot.card ? [{index, slot,
    enabled: canAct && focusFresh && (!game.legalMoves || game.legalMoves.retreat.includes(index))}] : []);
  async function focusRetreat(index: number): Promise<boolean> {
    const accepted = await props.act({type: 'retreat', index, revision: focusRevision});
    if (accepted) setSheet(null);
    return accepted;
  }
  const slotFrames = fullBoard?phoneLayout.own:[{x: boardSize.width / 2 - activeWidth / 2, y: layout.activeTop, width: activeWidth, height: activeHeight},
    ...Array.from({length: 5}, (_, i) => ({x: 16 + i * (boardSize.width - 32 - benchWidth) / 4, y: layout.benchTop, width: benchWidth, height: benchHeight}))];

  return <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
    <View ref={root} onLayout={e => {setRootHeight(e.nativeEvent.layout.height); measure();}} style={styles.root}>
      <View style={styles.topbar}><Pressable style={styles.flex} accessibilityRole="button" accessibilityLabel="See opponent’s played cards" onPress={()=>setSheet({kind:'opponent'})}>
        <Text numberOfLines={1} style={styles.room}>{connected ? '●' : '○'} {room.code} · VS {rival.name} · {fullBoard?'PHONE PLAY':room.hostOnline ? 'TV LIVE' : 'TV OFFLINE'}</Text><Text style={styles.opponentLink}>Opponent’s cards ›</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Match menu" onPress={() => setSheet({kind: 'menu'})} style={styles.menuButton}><Text style={styles.menuIcon}>☰</Text></Pressable></View>
      <View style={[styles.notificationRail,fullBoard&&{height:46}]}>
        {props.error ? <FloatingHint docked message={props.error} error dismiss={props.clearError}/> : ruleMessage ? <FloatingHint docked message={ruleMessage} dismiss={()=>setRuleState({...nextRule,message:null})}/> : fullBoard&&feedback.cue&&feedback.cue.kind!=='rule'?<BattleNotice docked cue={feedback.cue}/>: !feedback.cue && !arrival && !showDeal && hint ? <FloatingHint docked message={hint} dismiss={dismissHint}/> :
          <View style={styles.quietStatus}><Text numberOfLines={2} style={styles.quietStatusText}>{shortStatus} · {status}</Text></View>}
      </View>

      <View collapsable={false} ref={node => register(6, node)} onLayout={e => {setBoardSize(e.nativeEvent.layout); measure();}} style={styles.playmat}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <ArenaAtmosphere element={mySlots[0].card?.types[0]} myTurn={game.activePlayer === me.id} reduceMotion={reduceMotion}/><View style={styles.outerRing}/><View style={styles.innerRing}/>
          <View style={styles.centerLine}/><View style={styles.centerBall}><View style={styles.centerDot}/></View>
          <Text style={[styles.matWord,fullBoard&&{display:'none'}]}>{room.testDeck?'LOAN PRACTICE':'BATTLE CLUB'}</Text>
        </View>
        {fullBoard?<PhonePlaymat layout={phoneLayout} me={{...me,active:mySlots[0],bench:mySlots.slice(1)}} rival={{...rival,active:shownRival.active,bench:shownRival.bench}} revealed={game.phase!=='SETUP'} stadium={game.stadium} stadiumReady={stadiumReady} turn={game.turn} server={server}
          registerDeck={node=>register(7,node)} measure={measure} inspectDiscard={own=>setSheet({kind:own?'ownDiscard':'opponent'})}
          inspectStadium={inspectStadium}
          renderSlot={(slot,index,own)=>{
            const frame=(own?phoneLayout.own:phoneLayout.opponent)[index];
            const card=<BattleSlot slot={slot} server={server} width={frame.width} height={frame.height} small own={own}
              label={index===0?'ACTIVE':`BENCH ${index}`} glow={own&&!!drag?.targets.includes(index)} hovered={own&&hover===index}
              attacking={own&&index===0&&canAct&&!!game.legalMoves?.attacks.length}
              register={own?node=>register(index,node):undefined} measure={own?measure:undefined}
              onPress={()=>{if(feedback.blocksChoices)return;if(own)inspectSlot(index);else if(slot.card)setSheet({kind:'opponentCard',key:`slot:${index}:${slot.card.fullName}`,fromBoard:true});}}/>;
            return index===0?<ActiveMotion cue={own?feedback.cue:opponentMotion} reverse={!own} reduceMotion={reduceMotion}>{card}</ActiveMotion>:card;
          }}/>:<>
        <View style={[styles.active, {top: layout.activeTop, marginLeft: -activeWidth / 2}]}><ActiveMotion cue={feedback.cue} reduceMotion={reduceMotion}><BattleSlot server={server} slot={mySlots[0]} width={activeWidth} height={activeHeight}
          label="ACTIVE" own glow={!!drag?.targets.includes(0)} hovered={hover === 0} attacking={canAct && !!game.legalMoves?.attacks.length}
          register={node => register(0, node)} measure={measure} onPress={() => inspectSlot(0)}/></ActiveMotion></View>
        <View style={[styles.benchRow, styles.myBench]}>{mySlots.slice(1).map((slot, i) => <BattleSlot key={i} server={server} slot={slot} width={benchWidth} height={benchHeight}
          label={`BENCH ${i + 1}`} own glow={!!drag?.targets.includes(i + 1)} hovered={hover === i + 1}
          register={node => register(i + 1, node)} measure={measure} onPress={() => inspectSlot(i + 1)}/>)}</View>
        <View style={[styles.rail, styles.leftRail, {top: '28%'}]}><Pile title="PRIZES" count={me.prizes}/></View>
        <View style={[styles.rail, styles.rightRail, {top: '28%'}]}><View ref={node => register(7, node)} collapsable={false} onLayout={measure}><Pile title="DECK" count={me.deckCount}/></View>
          <Pressable onPress={() => setSheet({kind: 'ownDiscard'})} accessibilityRole="button" style={styles.discard}><Text style={styles.discardText}>↙ {me.discard.length}</Text><Text style={styles.pileLabel}>DISCARD</Text></Pressable></View>
        <View pointerEvents="none" style={styles.turnChip}><Text style={styles.turnText}>{game.phase === 'SETUP' ? 'SETUP' : game.phase === 'FINISHED' ? 'FINAL' : `TURN ${game.turn}`}</Text></View>
        </>}
        {drag?.targets.includes(6) && <View pointerEvents="none" style={[styles.trainerDrop, hover === 6 && styles.hoverSlot]}><Text style={styles.trainerDropText}>RELEASE TO PLAY TRAINER</Text></View>}
        {!fullBoard&&game.stadium&&<View style={{position:'absolute',left:14,top:8}}><StadiumChip card={game.stadium} server={server} ready={stadiumReady} open={inspectStadium}/></View>}
        {feedback.cue && <BattleEffects key={feedback.cue.id} cue={feedback.cue} width={boardSize.width} activeTop={layout.activeTop} activeHeight={activeHeight}
          server={server} reduceMotion={reduceMotion} complete={feedback.complete} slots={slotFrames} opponentSlots={fullBoard?phoneLayout.opponent:undefined}/>}
      </View>

      <View style={styles.commandBar}>
        <View style={styles.flex}><Text numberOfLines={1} style={styles.yourName}>{me.name.toUpperCase()}</Text>
          <Text numberOfLines={1} style={styles.turnLabel}>{shortStatus}</Text></View>
        {busy && <ActivityIndicator color={colors.cyan}/>}
        {me.active.card && !opening && <Pressable accessibilityRole="button" onPress={() => setSheet({kind: 'moves', revision: room.revision})} style={styles.movesButton}><Text style={styles.movesButtonText}>MOVES</Text></Pressable>}
        {opening ? <Pressable accessibilityRole="button" disabled={!setupSelection || !canInteract} onPress={() => {
          if (setupSelection) void props.act({type: 'resolve', promptId: opening.id, result: setupSelection, revision: room.revision});
        }} style={[styles.turnButton, (!setupSelection || !canInteract) && styles.disabled]}><Text style={styles.turnButtonText}>CONFIRM</Text></Pressable> :
          prompt ? <Pressable accessibilityRole="button" disabled={animationBlocked} onPress={() => setHiddenPrompt(null)} style={[styles.turnButton, animationBlocked && styles.disabled]}><Text style={styles.turnButtonText}>{animationBlocked ? 'RESOLVING' : 'CHOOSE'}</Text></Pressable> :
          <Pressable accessibilityRole="button" disabled={!canAct && !finished} style={[styles.turnButton, !canAct && !finished && styles.disabled]} onPress={finishTurn}><Text style={styles.turnButtonText}>{finished ? 'RESULT' : 'END TURN'}</Text></Pressable>}
      </View>
      <View style={styles.handHeader}><Text style={styles.handTitle}>YOUR HAND <Text style={styles.handCount}> {me.handCount}</Text></Text><Text style={styles.handHint}>Slide to spread · lift to play</Text></View>
      <FanHand cards={visibleHand} width={boardSize.width} server={server} dragging={drag && drag.handStamp === handStamp ? drag.index : null} compact={compact} reduceMotion={reduceMotion} maxCardWidth={fullBoard?(screenHeight<700?68:screenHeight<800?82:94):undefined}
        hiddenIndices={acquisitions.hiddenIndices}
        focusRequest={acquisitions.cue?.handStamp === handStamp ? acquisitions.cue : acquisitions.focus?.handStamp === handStamp ? acquisitions.focus : undefined}
        start={dragging.start} move={dragging.move} end={(x, y) => void dragging.end(x, y)} cancel={dragging.cancel} inspect={inspectHand}/>

      {drag && <Animated.View shouldRasterizeIOS pointerEvents="none" style={[styles.dragCard, {width: drag.source.width, height: drag.source.height, transform: [...dragging.position.getTranslateTransform(), {scale: dragging.scale}]}]}><CardArt card={drag.card} server={server}/></Animated.View>}
      {!fullBoard&&<BattleNotice cue={feedback.cue}/>}
      {showDeal && <OpeningDeal key={`${opening!.id}:${handStamp}`} cards={me.hand!} server={server} width={screenWidth} height={rootHeight} reduceMotion={reduceMotion}
        complete={() => setIntro({phase: game.phase, done: true})}/>}
      {arrival && <CardArrival key={arrival.id} card={arrival.card} kind={arrival.kind} server={server} width={screenWidth} height={rootHeight}
        source={arrival.kind === 'prize' ? prizePoint : deckPoint} caption={arrival.caption} reduceMotion={reduceMotion} complete={() => acquisitions.complete(arrival.id)}/>}
    </View>

    <Modal visible={!!prompt && !opening && (!bonus || (bonusState.remembered===undefined && !bonusState.accepted.includes(bonus.id)) || !!props.error) && (!mulligan || !!props.error) && hiddenPrompt !== prompt.id && !sheet && !animationBlocked && !presentationWaiting && !finished} transparent animationType="fade" onRequestClose={() => setHiddenPrompt(prompt?.id ?? null)}>
      <View style={styles.scrim}><View style={[styles.promptSheet, activeChoice && styles.activePromptSheet]}><SheetHeader light={!activeChoice} close={() => setHiddenPrompt(prompt?.id ?? null)}/><ScrollView contentContainerStyle={styles.promptContent}>{prompt && (bonus ? <MulliganChoice key={bonus.id} prompt={bonus} server={server} disabled={!canInteract} choose={(answer,remember)=>void answerMulligan(bonus,answer,remember)}/> : activeChoice ?
        <ActivePicker key={prompt.id} prompt={prompt} player={me} server={server} disabled={!canInteract} choose={target => props.act({type: 'resolve', promptId: prompt.id, result: [target], revision: room.revision})}/> :
        prompt.type === 'Choose prize' ? <PrizePicker key={prompt.id} prompt={prompt} disabled={!canInteract} choose={(values, source) => {
          if (source) setPrizePoint({x: source.x + source.width / 2 - rootOrigin.current.x, y: source.y + source.height / 2 - rootOrigin.current.y});
          return props.act({type: 'resolve', promptId: prompt.id, result: values, revision: room.revision});
        }}/> : props.renderPrompt(prompt))}</ScrollView>
        <Pressable onPress={() => setHiddenPrompt(prompt?.id ?? null)} style={styles.inspectBoard} accessibilityRole="button"><Text style={[styles.inspectBoardText, activeChoice && {color: colors.muted}]}>Inspect board ↓</Text></Pressable></View><FloatingHint message={props.error} error dismiss={props.clearError}/><BattleNotice cue={feedback.cue}/></View>
    </Modal>
    {/* One stable native host for the opponent list and card inspector. Incoming
        moves must not unmount a full-screen modal and present another over it. */}
    <Modal visible={!!sheet && !focusCard && (!animationBlocked || browsingOpponent) && !(finished && !resultHidden)} transparent animationType="none" onRequestClose={() => setSheet(null)}>
      {opponentEntry ? <CardFocus key={`opponent:${opponentEntry.key}`} embedded card={opponentEntry.card} slot={opponentEntry.slot}
        initialMode="card" server={server} reduceMotion={reduceMotion} close={()=>setSheet(sheet?.kind==='opponentCard'&&sheet.fromBoard?null:{kind:'opponent'})}
        context={`${rival.name} · ${opponentEntry.label}`} readOnly canAttack={false} available={[]} retreatChoices={[]} error={null} clearError={()=>{}} cue={null}/> :
      <View style={styles.scrim}><Pressable style={StyleSheet.absoluteFill} onPress={() => setSheet(null)} accessibilityLabel="Close details"/>
        <View style={styles.sheet}><SheetHeader close={() => setSheet(null)}/><ScrollView contentContainerStyle={styles.sheetContent}>
          {sheet?.kind === 'stadium' && game.stadium ? <StadiumAction card={game.stadium} server={server} enabled={stadiumReady} hint={stadiumHint} use={()=>void activateStadium()}/> : sheet?.kind === 'moves' ? <><Text style={styles.sheetTitle}>Choose your next Active Pokémon</Text><Text style={styles.detailText}>Close this panel to complete the pending choice.</Text></> : sheet?.kind === 'menu' ? <>
            <Text style={styles.detailEyebrow}>ROOM {room.code} · {game.format||'ARENA'}</Text><Text style={styles.sheetTitle}>Match menu</Text>
            <ActionButton title="See opponent’s played cards" secondary onPress={()=>setSheet({kind:'opponent'})}/>
            {!!game.stadium&&<ActionButton title={`${game.stadium.name} · Stadium effect`} secondary onPress={inspectStadium}/>}
            <Text style={styles.detailText}>Slide your hand to bring each card forward. Tap the centre card to read it, or lift a glowing card onto your playmat. Tap your Active Pokémon to attack or retreat. {fullBoard?'Both sides are on this screen. Tap any opponent Pokémon to read its moves, abilities and attached cards.':'Your opponent’s board is on the TV.'}</Text>
            <ActionButton title="Collection & profile" secondary onPress={props.manageCollection}/>
            <ActionButton title={`Beginner coach: ${preferences.coach?'On':'Off'}`} secondary onPress={()=>changePreference({coach:!preferences.coach})}/>
            <ActionButton title={`Phone vibration: ${preferences.haptics?'On':'Off'}`} secondary onPress={()=>changePreference({haptics:!preferences.haptics})}/>
            <Text style={styles.detailText}>Optional vibration marks incoming attacks and your turn. Strength follows your iPhone settings.</Text>
            <Text style={styles.detailEyebrow}>PRESENTATION</Text>
            {(['cinematic','express','reduced'] as const).map(mode=><ActionButton key={mode} title={`${preferences.motion===mode?'✓ ':''}${mode==='cinematic'?'Cinematic':mode==='express'?'Express · faster effects':'Reduced motion'}`} secondary onPress={()=>changePreference({motion:mode})}/>)}
            {systemReduced&&<Text style={styles.detailText}>Your iPhone’s Reduce Motion setting takes priority.</Text>}
            <Text style={styles.detailText}>Coaching explains legal moves using only what your phone can see. It never plays for you.</Text>
            {preferences.coach&&<Text style={styles.detailText}>{coachTip(game,me.id)||'Tips appear when a legal choice is available.'}</Text>}
            {!!preferenceError&&<Text style={styles.detailText}>{preferenceError}</Text>}
            <ActionButton title="Battle log" secondary onPress={() => setSheet({kind: 'log'})}/>
            {!!props.removePlayer&&removablePlayers(room).map(player=><ActionButton key={player.seatId} title={`Remove ${player.name} from room…`} secondary disabled={!connected||busy} onPress={()=>props.removePlayer?.(player.seatId!)}/>)}
            {finished ? <ActionButton title="Return to lobby" secondary onPress={props.exit}/> : room.phoneControls &&
              <ActionButton title="Concede match" secondary disabled={!connected || busy} onPress={()=>Alert.alert('Concede this match?',
                'Your opponent wins this round. You can replay or return to the lobby afterwards.',[
                  {text:'Keep playing',style:'cancel'},{text:'Concede',style:'destructive',onPress:()=>{void props.concede().then(accepted=>{if(accepted)setSheet(null);});}},
                ])}/>}
            <ActionButton title={props.checkingUpdate ? 'Checking…' : 'Check for app updates'} secondary disabled={props.checkingUpdate} onPress={props.checkUpdate}/>
            <ActionButton title="Change room" secondary onPress={() => {setSheet(null); props.leave();}}/>
          </> : sheet?.kind === 'opponent'||sheet?.kind==='opponentCard' ? <><Text style={styles.sheetTitle}>{rival.name}’s played cards</Text>
            {sheet.kind==='opponentCard'&&<Text style={styles.detailText}>That card moved. Choose it from the updated board below.</Text>}
            {game.phase==='SETUP'&&<Text style={styles.detailText}>Pokémon are revealed when setup is complete.</Text>}
            <OpponentPanel entries={opponentEntries} server={server} select={key=>setSheet({kind:'opponentCard',key})}/>
          </> : sheet?.kind === 'log' ? <><Text style={styles.sheetTitle}>Battle log</Text>{[...game.logs].reverse().map(log => <Text key={log.id} style={styles.log}>{log.text}</Text>)}</> : sheet ? <>
            <Text style={styles.sheetTitle}>Your discard pile</Text>
            <View style={styles.discardGrid}>{me.discard.map((card, i) => <Pressable key={i} accessibilityRole="button" accessibilityLabel={card.name}
              style={styles.discardCard} onPress={() => setSheet({kind: 'card', card, revision: room.revision})}><CardArt card={card} server={server}/></Pressable>)}</View>
          </> : null}
          <ActionButton title="Back to board" secondary onPress={() => setSheet(null)}/>
        </ScrollView></View><FloatingHint message={props.error} error dismiss={props.clearError}/><BattleNotice cue={feedback.cue}/>
      </View>}
    </Modal>
    {!!focusCard && !animationBlocked && !(finished && !resultHidden) && <CardFocus key={`${focusCard.fullName}:${selectedCard?.handIndex ?? selectedCard?.slot ?? 'active'}:${sheet?.kind}`}
      card={focusCard} slot={focusSlot} initialMode={focusActive ? 'moves' : 'card'} server={server} reduceMotion={reduceMotion}
      close={() => setSheet(null)} canAttack={canAct && focusFresh} available={focusActive?game.legalMoves?.attacks:focusBenchAttacks} attack={focusActive||focusBenchAttacks.length?attack:undefined}
      power={focusSlot&&!opening?async name=>{const accepted=await props.act({type:'power',name,slot:focusActive?0:selectedCard?.slot,revision:focusRevision});if(accepted)setSheet(null);return accepted;}:undefined}
      availablePowers={canAct&&focusFresh?game.legalMoves?.powers?.filter(p=>p.slot===(focusActive?0:selectedCard?.slot)).map(p=>p.name):[]}
      context={focusContext} actionHint={focusHint} retreatChoices={retreatChoices} retreat={focusActive ? focusRetreat : undefined}
      actions={focusActions} error={props.error} clearError={props.clearError} cue={feedback.cue}/>}
    <MatchResult room={room} server={server} catalog={props.resultCatalog} game={game} me={me.id} visible={finished && !resultHidden && !animationBlocked} reduceMotion={reduceMotion}
      waiting={!!room.replayPlayerIds?.includes(me.id)} disabled={!connected || busy} error={props.error} exit={props.exit}
      close={()=>setResultHidden(true)} replay={()=>{
        if (!room.canReplayFromPhone) {props.reportError('Phone Replay needs the pending arena server update. Your app is ready.'); return;}
        void props.replay();
      }}/>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.background}, root: {flex: 1}, flex: {flex: 1},
  topbar: {height: 40, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  opponentLink:{color:colors.cyan,fontFamily:'ArenaSans',fontSize:11,fontWeight:'700',marginTop:3},
  notificationRail: {height: 54, paddingHorizontal: 12, paddingBottom: 5, flexShrink: 0},
  quietStatus: {flex: 1, justifyContent: 'center', paddingHorizontal: 10},
  quietStatusText: {color: colors.muted, fontFamily: 'ArenaSans', fontSize: 11, lineHeight: 16},
  brand: {fontFamily: 'ArenaSans', fontSize: 15, fontWeight: '900', color: colors.white, letterSpacing: 1.5}, brandAccent: {color: colors.cyan},
  room: {color: colors.muted, fontFamily: 'ArenaSans', fontSize: 8, fontWeight: '800', letterSpacing: 1.3, marginTop: 4},
  menuButton: {width: 44, height: 32, alignItems: 'center', justifyContent: 'center'}, menuIcon: {fontFamily: 'ArenaSans', fontSize: 24, color: colors.white},
  playmat: {flex: 1, minHeight: 180, backgroundColor: '#172f46', overflow: 'hidden', borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#5b6a7f'},
  blueGlow: {position: 'absolute', bottom: '-35%', left: '-20%', width: '140%', height: '80%', borderRadius: 300, backgroundColor: '#198dc82e'},
  outerRing: {position: 'absolute', left: '8%', top: '9%', width: '84%', height: '82%', borderRadius: 250, borderWidth: 2, borderColor: '#6bb2bf35'},
  innerRing: {position: 'absolute', left: '13%', top: '13%', width: '74%', height: '74%', borderRadius: 250, borderWidth: 1, borderColor: '#97b7cd18'},
  centerLine: {position: 'absolute', left: 0, right: 0, top: '50%', height: 2, backgroundColor: '#8ab6c433', transform: [{rotate: '-14deg'}]},
  centerBall: {position: 'absolute', left: '50%', top: '50%', marginLeft: -23, marginTop: -23, width: 46, height: 46, borderRadius: 23, backgroundColor: '#172f46', borderWidth: 2, borderColor: '#8ab6c44d', alignItems: 'center', justifyContent: 'center'},
  centerDot: {width: 26, height: 26, borderWidth: 1, borderColor: '#8ab6c44d', borderRadius: 13}, matWord: {position: 'absolute', top: 15, right: 17, color: '#afd9e244', fontFamily: 'ArenaSans', fontSize: 9, fontWeight: '900', letterSpacing: 1.5},
  benchRow: {position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between'}, myBench: {bottom: 6},
  active: {position: 'absolute', left: '50%'}, slot: {borderWidth: 1.5, borderRadius: 6, padding: 1, backgroundColor: '#0c213a55'},
  emptySlot: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3}, emptySymbol: {fontFamily: 'ArenaSans', fontSize: 20, color: '#8ca6bd77'}, slotLabel: {fontFamily: 'ArenaSans', fontSize: 6, color: '#b4cbdf88', fontWeight: '800', letterSpacing: 0.6},
  attackable: {borderColor: colors.gold, shadowColor: colors.gold, shadowOpacity: 0.7, shadowRadius: 9, shadowOffset: {width: 0, height: 0}},
  dropSlot: {borderColor: colors.cyan, borderWidth: 2, backgroundColor: '#35e7e536', shadowColor: colors.cyan, shadowOpacity: 0.8, shadowRadius: 10, shadowOffset: {width: 0, height: 0}},
  hoverSlot: {borderColor: '#ffffff', backgroundColor: '#4fffff55', borderWidth: 3}, hp: {position: 'absolute', top: -5, right: -6, paddingHorizontal: 5, paddingVertical: 1, backgroundColor: '#f1f7ff', borderRadius: 4},
  hpText: {color: colors.ink, fontFamily: 'ArenaSans', fontSize: 12, fontWeight: '900'}, slotEnergy: {paddingTop: 4, height: 32},
  condition: {position: 'absolute', bottom: 2, left: 0, right: 0, backgroundColor: '#942e5b', padding: 2}, conditionText: {fontFamily: 'ArenaSans', fontSize: 7, color: '#fff', fontWeight: '800'},
  rail: {position: 'absolute', width: 46, alignItems: 'center'}, leftRail: {left: 12}, rightRail: {right: 12}, pile: {alignItems: 'center', gap: 4},
  pileBack: {width: 38, height: 53}, pileUnder: {position: 'absolute', left: -3, right: 3, top: 3, bottom: -3, borderRadius: 4, borderWidth: 1, borderColor: '#8eacbd'},
  pileCount: {position: 'absolute', bottom: -3, right: -5, backgroundColor: colors.white, paddingHorizontal: 4, borderRadius: 3}, pileNumber: {color: colors.ink, fontFamily: 'ArenaSans', fontSize: 10, fontWeight: '900'},
  pileLabel: {color: '#bdcce0', fontFamily: 'ArenaSans', fontSize: 6, fontWeight: '800', letterSpacing: 0.8}, discard: {alignItems: 'center', marginTop: 5, minHeight: 30, justifyContent: 'center'}, discardText: {color: colors.muted, fontFamily: 'ArenaSans', fontSize: 10, fontWeight: '800'},
  turnChip: {position: 'absolute', left: 12, top: 14, backgroundColor: '#0d2034', borderWidth: 1, borderColor: '#476278', paddingVertical: 4, paddingHorizontal: 6, borderRadius: 5},
  turnText: {fontFamily: 'ArenaSans', fontSize: 8, color: colors.white, fontWeight: '900', letterSpacing: 1}, trainerDrop: {position: 'absolute', top: '40%', left: '20%', right: '20%', height: '20%', borderRadius: 14, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.cyan, backgroundColor: '#15364ef0', alignItems: 'center', justifyContent: 'center'},
  trainerDropText: {color: colors.cyan, fontFamily: 'ArenaSans', fontSize: 10, fontWeight: '900'}, commandBar: {height: 50, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#112a42'},
  yourName: {color: colors.white, fontFamily: 'ArenaSans', fontSize: 10, fontWeight: '900', letterSpacing: 1}, turnLabel: {color: colors.cyan, fontFamily: 'ArenaSans', fontSize: 9, fontWeight: '800', marginTop: 4},
  movesButton: {borderWidth: 1, borderColor: colors.cyan, minHeight: 40, borderRadius: 8, paddingHorizontal: 10, justifyContent: 'center'}, movesButtonText: {color: colors.cyan, fontFamily: 'ArenaSans', fontSize: 10, fontWeight: '900'},
  turnButton: {backgroundColor: colors.gold, paddingHorizontal: 12, minHeight: 38, borderRadius: 8, justifyContent: 'center'}, turnButtonText: {color: colors.ink, fontFamily: 'ArenaSans', fontSize: 9, fontWeight: '900'}, disabled: {opacity: 0.28},
  handHeader: {paddingHorizontal: 18, paddingTop: 5, paddingBottom: 2, flexDirection: 'row', justifyContent: 'space-between'}, handTitle: {color: colors.white, fontFamily: 'ArenaSans', fontSize: 9, letterSpacing: 1, fontWeight: '900'}, handCount: {color: colors.cyan}, handHint: {color: colors.muted, fontFamily: 'ArenaSans', fontSize: 8},
  dragCard: {position: 'absolute', top: 0, left: 0, padding: 2, zIndex: 100, elevation: 20},
  scrim: {flex: 1, backgroundColor: '#020913b8', justifyContent: 'flex-end'}, sheet: {maxHeight: '96%', backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderColor: colors.line},
  sheetHeader: {height: 52, flexShrink: 0, justifyContent: 'center', alignItems: 'center'}, closeButton: {position: 'absolute', right: 10, top: 4, width: 44, height: 44, alignItems: 'center', justifyContent: 'center'}, closeText: {color: colors.white, fontFamily: 'ArenaSans', fontSize: 32, lineHeight: 36, fontWeight: '600'},
  handle: {width: 40, height: 4, borderRadius: 2, backgroundColor: '#6d849a'}, sheetContent: {paddingHorizontal: 22, paddingBottom: 40, gap: 16},
  sheetTitle: {color: colors.white, fontFamily: 'ArenaHeading', fontSize: 25, fontWeight: '900'}, detailEyebrow: {color: colors.cyan, fontFamily: 'ArenaSubheading', fontSize: 9, fontWeight: '800', letterSpacing: 1.3},
  detailHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12}, detailHP: {color: colors.gold, fontWeight: '900', fontFamily: 'ArenaSans', fontSize: 16},
  detailCard: {width: 164, height: 230, alignSelf: 'center', borderRadius: 9, shadowColor: '#000', shadowRadius: 10, shadowOpacity: 0.4, shadowOffset: {width: 0, height: 5}},
  detailText: {color: '#d6e2ef', fontFamily: 'ArenaSans', fontSize: 18, lineHeight: 27}, attackRow: {borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel, padding: 15, gap: 9},
  attackName: {color: colors.white, fontWeight: '800', fontFamily: 'ArenaSans', fontSize: 22, lineHeight: 28}, attackDamage: {color: colors.gold, fontWeight: '900', fontFamily: 'ArenaSans', fontSize: 26}, attackCost: {gap: 7}, attachedEnergy: {gap: 8, padding: 12, backgroundColor: colors.panel, borderRadius: 12}, promptSheet: {maxHeight: '85%', backgroundColor: '#f0f4fa', borderTopLeftRadius: 24, borderTopRightRadius: 24},
  activePromptSheet: {backgroundColor: colors.background, borderWidth: 1, borderColor: colors.line},
  promptContent: {padding: 16}, inspectBoard: {padding: 18, paddingBottom: 34, alignItems: 'center'}, inspectBoardText: {color: colors.ink, fontWeight: '800', fontFamily: 'ArenaSans', fontSize: 13},
  log: {color: '#bacbde', fontFamily: 'ArenaSans', fontSize: 14, lineHeight: 21, borderBottomWidth: 1, borderColor: colors.line, paddingBottom: 12},
  discardGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: 12}, discardCard: {width: 86, height: 120},
});
