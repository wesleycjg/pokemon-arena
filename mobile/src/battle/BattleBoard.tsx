import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, ActivityIndicator, Alert, Animated, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Card, Game, Player, Prompt, Room, Slot } from '../types';
import { availableSlots, emptySetup, hitTarget, openingPrompt, setupResult, type Rect, type Setup } from './interaction';
import { FanHand } from './FanHand';
import { ActionButton, CardArt, CardBack, colors, EnergyDots, pretty } from './visuals';

type NativeView = ComponentRef<typeof View>;
type Props = {room: Room; game: Game; me: Player; rival: Player; server: string; connected: boolean; busy: boolean;
  error: string | null; clearError: () => void; reportError: (message: string) => void;
  act: (payload: Record<string, unknown>) => Promise<void>; leave: () => void; checkUpdate: () => void; checkingUpdate: boolean;
  renderPrompt: (prompt: Prompt) => ReactNode};
type Inspection = {kind: 'card'; card: Card; handIndex?: number; slot?: number; own?: boolean; revision: number};
type Sheet = Inspection | {kind: 'menu' | 'log' | 'ownDiscard' | 'rivalDiscard'} | null;
type Drag = {card: Card; index: number; revision: number; targets: number[]; origin: {x: number; y: number}};
const emptySlot: Slot = {card: null, hp: 0, damage: 0, energy: [], conditions: []};

function BattleSlot({slot, server, width, height, label, own, glow, hovered, attacking, onPress, register, measure}: {
  slot: Slot; server: string; width: number; height: number; label: string; own: boolean; glow: boolean; hovered: boolean; attacking?: boolean;
  onPress: () => void; register?: (view: NativeView | null) => void; measure?: () => void;
}) {
  return <View ref={register} collapsable={false} onLayout={measure} style={{width, height: height + 20}}>
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}${slot.card ? `, ${slot.card.name}, ${slot.hp} HP` : ', empty'}${glow ? ', drop target' : ''}`}
      style={[styles.slot, {height, borderColor: own ? '#4078af' : '#a96475'}, attacking && styles.attackable,
        glow && styles.dropSlot, hovered && styles.hoverSlot]}>
      {slot.card ? <CardArt card={slot.card} server={server}/> :
        <View style={styles.emptySlot}><Text style={[styles.emptySymbol, glow && {color: colors.cyan}]}>{glow ? '+' : '◇'}</Text><Text style={styles.slotLabel}>{label}</Text></View>}
      {!!slot.card && <View style={styles.hp}><Text style={styles.hpText}>{slot.hp}</Text></View>}
      {!!slot.conditions.length && <View style={styles.condition}><Text numberOfLines={1} style={styles.conditionText}>{slot.conditions.map(pretty).join(' · ')}</Text></View>}
    </Pressable>
    <View style={styles.slotEnergy}><EnergyDots small types={slot.energy.flatMap(e => e.types)}/></View>
  </View>;
}

function Pile({title, count, red = false, onPress}: {title: string; count: number; red?: boolean; onPress?: () => void}) {
  return <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${title}: ${count}`} style={styles.pile}>
    <View style={styles.pileBack}><View style={styles.pileUnder}/><CardBack red={red}/><View style={styles.pileCount}><Text style={styles.pileNumber}>{count}</Text></View></View>
    <Text style={styles.pileLabel}>{title}</Text>
  </Pressable>;
}

export function BattleBoard(props: Props) {
  const {room, game, me, rival, server, connected, busy} = props;
  const {width: screenWidth, height: screenHeight} = useWindowDimensions();
  const compact = screenHeight < 780;
  const [boardSize, setBoardSize] = useState({width: screenWidth, height: 420});
  const [sheet, setSheet] = useState<Sheet>(null);
  const [hiddenPrompt, setHiddenPrompt] = useState<number | null>(null);
  const [draft, setDraft] = useState<{promptId: number; slots: Setup}>({promptId: -1, slots: emptySetup()});
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const root = useRef<NativeView>(null);
  const rootOrigin = useRef({x: 0, y: 0});
  const targetNodes = useRef(new Map<number, NativeView>());
  const targetRects = useRef(new Map<number, Rect>());
  const dragRef = useRef<Drag | null>(null);
  const [position] = useState(() => new Animated.ValueXY());
  const [opacity] = useState(() => new Animated.Value(1));
  const latest = useRef(props);
  useEffect(() => { latest.current = props; });
  const opening = openingPrompt(game);
  const waitingWithOpening = !opening && game.phase === 'SETUP' && !me.active.card && draft.promptId >= 0;
  const plan = draft.promptId === opening?.id || waitingWithOpening ? draft.slots : emptySetup();
  const prompt = game.prompts[0];
  const canAct = connected && !busy && game.phase === 'PLAYER_TURN' && game.activePlayer === me.id && !game.waitingFor.length;
  const canInteract = connected && !busy;
  const confident = !!opening || !!game.legalMoves;
  const targetsFor = (index: number) => availableSlots(game, me, index, plan);
  const activeHeight = Math.min(130, boardSize.height * 0.25);
  const activeWidth = activeHeight / 1.4;
  const benchHeight = Math.min(72, boardSize.height * 0.165);
  const benchWidth = Math.min(52, benchHeight / 1.4);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (dragRef.current && (dragRef.current.revision !== room.revision || !connected)) {
      position.stopAnimation(); opacity.stopAnimation(); dragRef.current = null; setDrag(null); setHover(null);
    }
  }, [room.revision, connected, position, opacity]);
  useEffect(() => () => { position.stopAnimation(); opacity.stopAnimation(); }, [position, opacity]);

  function measure() {
    root.current?.measureInWindow((x, y) => { rootOrigin.current = {x, y}; });
    targetNodes.current.forEach((node, id) => node.measureInWindow((x, y, width, height) => {
      if (width && height) targetRects.current.set(id, {x, y, width, height});
    }));
  }
  function register(id: number, node: NativeView | null) {
    if (node) targetNodes.current.set(id, node);
    else targetNodes.current.delete(id);
  }
  function clearDrag() { dragRef.current = null; setDrag(null); setHover(null); }
  function cancelDrag() {
    const current = dragRef.current;
    if (!current) return;
    if (reduceMotion) { clearDrag(); return; }
    Animated.parallel([
      Animated.spring(position, {toValue: current.origin, useNativeDriver: false, speed: 24, bounciness: 3}),
      Animated.timing(opacity, {toValue: 0, duration: 180, useNativeDriver: false}),
    ]).start(clearDrag);
  }
  function targetAt(x: number, y: number, current: Drag) {
    return hitTarget({x, y: y - 46}, current.targets.flatMap(id => {
      const rect = targetRects.current.get(id); return rect ? [{id, rect}] : [];
    }));
  }
  function startDrag(index: number, x: number, y: number) {
    const card = me.hand?.[index], slots = targetsFor(index);
    if (!card || !slots.length || !canInteract || dragRef.current) return;
    measure();
    const origin = {x: x - rootOrigin.current.x - 57, y: y - rootOrigin.current.y - 126};
    const next = {card, index, revision: room.revision, origin, targets: card.kind === 'TRAINER' && !opening ? [6] : slots};
    position.stopAnimation(); opacity.stopAnimation(); position.setValue(origin); opacity.setValue(1);
    dragRef.current = next; setDrag(next); setHover(targetAt(x, y, next));
  }
  function moveDrag(x: number, y: number) {
    const current = dragRef.current;
    if (!current) return;
    position.setValue({x: x - rootOrigin.current.x - 57, y: y - rootOrigin.current.y - 126});
    setHover(targetAt(x, y, current));
  }
  function place(index: number, slot: number, revision: number) {
    if (latest.current.room.revision !== revision || !latest.current.connected || latest.current.busy) {
      props.reportError('The board changed. Please try your move again.'); return;
    }
    if (!targetsFor(index).includes(slot)) return;
    if (opening) {
      const next = [...plan]; next[slot] = index;
      setDraft({promptId: opening.id, slots: next});
    } else void props.act({type: 'play', handIndex: index, slot, revision});
    setSheet(null);
  }
  function endDrag(x: number, y: number) {
    const current = dragRef.current;
    if (!current) return;
    const target = targetAt(x, y, current);
    if (target === null || current.revision !== latest.current.room.revision) { cancelDrag(); return; }
    const rect = targetRects.current.get(target)!;
    place(current.index, target === 6 ? 0 : target, current.revision);
    if (reduceMotion) { clearDrag(); return; }
    Animated.parallel([
      Animated.timing(position, {toValue: {x: rect.x + rect.width / 2 - rootOrigin.current.x - 57,
        y: rect.y + rect.height / 2 - rootOrigin.current.y - 80}, duration: 140, useNativeDriver: false}),
      Animated.timing(opacity, {toValue: 0, duration: 170, useNativeDriver: false}),
    ]).start(clearDrag);
  }
  function inspectHand(index: number) {
    const card = me.hand?.[index];
    if (card) setSheet({kind: 'card', card, handIndex: index, revision: room.revision});
  }
  function displayed(slot: number): Slot {
    const index = plan[slot];
    const card = (opening || waitingWithOpening) && index !== null ? me.hand?.[index] : undefined;
    return card ? {card, hp: card.hp || 0, damage: 0, energy: [], conditions: []} : [me.active, ...me.bench][slot] || emptySlot;
  }
  function inspectSlot(slot: number, own: boolean) {
    const card = (own ? displayed(slot) : [rival.active, ...rival.bench][slot]).card;
    if (card) setSheet({kind: 'card', card, slot, own, revision: room.revision});
  }
  const winningName = game.players.find(p => p.id === game.winner)?.name;
  const status = !connected ? 'Reconnecting to your arena…' : busy ? 'Playing your move…' : opening ?
    (plan[0] === null ? 'Drag a Basic Pokémon into your Active Spot' : 'Add Pokémon to your Bench, then confirm') :
    prompt ? prompt.message : game.phase === 'FINISHED' ? (game.winner === 'draw' ? 'A draw. Good game!' : `${winningName} wins!`) :
    canAct ? (confident ? 'Your turn. Drag a glowing card to play it.' : 'Your turn. Drag a card or tap to play.') : game.phase === 'SETUP' ? 'Waiting for the other trainer…' : `${rival.name} is making their move`;
  const mySlots = Array.from({length: 6}, (_, i) => displayed(i));
  const selectedCard = sheet?.kind === 'card' ? sheet : null;
  const currentInspection = selectedCard?.revision === room.revision;
  const handTargets = selectedCard?.handIndex !== undefined && currentInspection ? targetsFor(selectedCard.handIndex) : [];
  const setupSelection = opening ? setupResult(plan, opening) : null;
  const visibleHand = (me.hand || []).flatMap((card, index) => (opening || waitingWithOpening) && plan.includes(index) ? [] : [{card, index,
    playable: confident && canInteract && targetsFor(index).length > 0,
    draggable: canInteract && targetsFor(index).length > 0}]);

  return <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
    <View ref={root} onLayout={measure} style={styles.root}>
      <View style={styles.topbar}><View><Text style={styles.brand}>POKÉMON <Text style={styles.brandAccent}>ARENA</Text></Text>
        <Text style={styles.room}>ROOM {room.code}   ·   {connected ? '● LIVE' : '○ CONNECTING'}</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Match menu" onPress={() => setSheet({kind: 'menu'})} style={styles.menuButton}><Text style={styles.menuIcon}>☰</Text></Pressable></View>
      <View style={styles.opponentBar}><View style={[styles.avatar, styles.rivalAvatar]}><Text style={styles.avatarText}>{rival.name[0]}</Text></View>
        <View style={styles.flex}><Text style={styles.playerName}>{rival.name}</Text><Text style={styles.subtitle}>{rival.handCount} cards in hand</Text></View>
        <View style={styles.hiddenHand}>{Array.from({length: Math.min(7, rival.handCount)}, (_, i) => <View key={i} style={[styles.smallBack, {transform: [{rotate: `${(i - 3) * 4}deg`}]}]}><CardBack red/></View>)}</View>
      </View>

      <View collapsable={false} ref={node => register(6, node)} onLayout={e => {setBoardSize(e.nativeEvent.layout); measure();}} style={styles.playmat}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={styles.redGlow}/><View style={styles.blueGlow}/><View style={styles.outerRing}/><View style={styles.innerRing}/>
          <View style={styles.centerLine}/><View style={styles.centerBall}><View style={styles.centerDot}/></View>
          <Text style={styles.matWord}>BATTLE CLUB</Text>
        </View>
        <View style={[styles.benchRow, styles.rivalBench]}>{rival.bench.map((slot, i) => <BattleSlot key={i} server={server} slot={slot} width={benchWidth} height={benchHeight}
          label={`Bench ${i + 1}`} own={false} glow={false} hovered={false} onPress={() => inspectSlot(i + 1, false)}/>)}</View>
        <View style={[styles.active, {top: '22%', marginLeft: -activeWidth / 2}]}><BattleSlot server={server} slot={rival.active} width={activeWidth} height={activeHeight}
          label="ACTIVE" own={false} glow={false} hovered={false} onPress={() => inspectSlot(0, false)}/></View>
        <View style={[styles.active, {top: '53%', marginLeft: -activeWidth / 2}]}><BattleSlot server={server} slot={mySlots[0]} width={activeWidth} height={activeHeight}
          label="ACTIVE" own glow={!!drag?.targets.includes(0)} hovered={hover === 0} attacking={canAct && !!game.legalMoves?.attacks.length}
          register={node => register(0, node)} measure={measure} onPress={() => inspectSlot(0, true)}/></View>
        <View style={[styles.benchRow, styles.myBench]}>{mySlots.slice(1).map((slot, i) => <BattleSlot key={i} server={server} slot={slot} width={benchWidth} height={benchHeight}
          label={`BENCH ${i + 1}`} own glow={!!drag?.targets.includes(i + 1)} hovered={hover === i + 1}
          register={node => register(i + 1, node)} measure={measure} onPress={() => inspectSlot(i + 1, true)}/>)}</View>
        <View style={[styles.rail, styles.leftRail, {top: '24%'}]}><Pile title="PRIZES" count={rival.prizes} red/></View>
        <View style={[styles.rail, styles.rightRail, {top: '24%'}]}><Pile title="DECK" count={rival.deckCount} red/>
          <Pressable onPress={() => setSheet({kind: 'rivalDiscard'})} accessibilityRole="button" style={styles.discard}><Text style={styles.discardText}>↙ {rival.discard.length}</Text><Text style={styles.pileLabel}>DISCARD</Text></Pressable></View>
        <View style={[styles.rail, styles.leftRail, {top: '57%'}]}><Pile title="PRIZES" count={me.prizes}/></View>
        <View style={[styles.rail, styles.rightRail, {top: '57%'}]}><Pile title="DECK" count={me.deckCount}/>
          <Pressable onPress={() => setSheet({kind: 'ownDiscard'})} accessibilityRole="button" style={styles.discard}><Text style={styles.discardText}>↙ {me.discard.length}</Text><Text style={styles.pileLabel}>DISCARD</Text></Pressable></View>
        <View pointerEvents="none" style={styles.turnChip}><Text style={styles.turnText}>{game.phase === 'SETUP' ? 'SETUP' : game.phase === 'FINISHED' ? 'FINAL' : `TURN ${game.turn}`}</Text></View>
        {drag?.targets.includes(6) && <View pointerEvents="none" style={[styles.trainerDrop, hover === 6 && styles.hoverSlot]}><Text style={styles.trainerDropText}>RELEASE TO PLAY TRAINER</Text></View>}
      </View>

      <View style={styles.commandBar}>
        <View style={styles.flex}><Text style={styles.yourName}>{me.name.toUpperCase()} <Text style={styles.turnLabel}>{canAct ? ' · YOUR TURN' : ''}</Text></Text>
          <Pressable onPress={() => prompt && !opening && setHiddenPrompt(null)} disabled={!prompt || !!opening} accessibilityRole={prompt && !opening ? 'button' : undefined}>
            <Text numberOfLines={2} style={styles.instruction}>{status}</Text>
          </Pressable></View>
        {busy && <ActivityIndicator color={colors.cyan}/>}
        {opening ? <Pressable accessibilityRole="button" disabled={!setupSelection || !canInteract} onPress={() => {
          if (setupSelection) void props.act({type: 'resolve', promptId: opening.id, result: setupSelection, revision: room.revision});
        }} style={[styles.turnButton, (!setupSelection || !canInteract) && styles.disabled]}><Text style={styles.turnButtonText}>CONFIRM</Text></Pressable> :
          prompt ? <Pressable accessibilityRole="button" onPress={() => setHiddenPrompt(null)} style={styles.turnButton}><Text style={styles.turnButtonText}>CHOOSE</Text></Pressable> :
          <Pressable accessibilityRole="button" disabled={!canAct} style={[styles.turnButton, !canAct && styles.disabled]} onPress={() => Alert.alert('End your turn?', 'You can still play cards or attack before ending your turn.',
            [{text: 'Keep playing', style: 'cancel'}, {text: 'End turn', onPress: () => void props.act({type: 'pass', revision: room.revision})}])}><Text style={styles.turnButtonText}>END TURN</Text></Pressable>}
      </View>
      {props.error && <Pressable onPress={props.clearError} accessibilityRole="alert" style={styles.error}><Text style={styles.errorText}>{props.error}  ×</Text></Pressable>}
      {!confident && game.phase === 'PLAYER_TURN' && <Text style={styles.oldServer}>This arena needs the server update for playable-card highlights.</Text>}
      <View style={styles.handHeader}><Text style={styles.handTitle}>YOUR HAND <Text style={styles.handCount}> {me.handCount}</Text></Text><Text style={styles.handHint}>{opening ? 'Drag to place · tap to inspect' : 'Swipe to browse · lift to play'}</Text></View>
      <FanHand cards={visibleHand} width={boardSize.width} server={server} dragging={drag?.index ?? null} compact={compact}
        start={startDrag} move={moveDrag} end={endDrag} cancel={cancelDrag} inspect={inspectHand}/>

      {drag && <Animated.View pointerEvents="none" style={[styles.dragCard, {opacity, transform: position.getTranslateTransform()}]}><CardArt card={drag.card} server={server}/></Animated.View>}
    </View>

    <Modal visible={!!prompt && !opening && hiddenPrompt !== prompt.id && !sheet} transparent animationType="fade" onRequestClose={() => setHiddenPrompt(prompt?.id ?? null)}>
      <View style={styles.scrim}><View style={styles.promptSheet}><View style={styles.handle}/><ScrollView contentContainerStyle={styles.promptContent}>{prompt && props.renderPrompt(prompt)}</ScrollView>
        <Pressable onPress={() => setHiddenPrompt(prompt?.id ?? null)} style={styles.inspectBoard} accessibilityRole="button"><Text style={styles.inspectBoardText}>Inspect board ↓</Text></Pressable></View></View>
    </Modal>
    <Modal visible={!!sheet} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
      <View style={styles.scrim}><Pressable style={StyleSheet.absoluteFill} onPress={() => setSheet(null)} accessibilityLabel="Close details"/>
        <View style={styles.sheet}><View style={styles.handle}/><ScrollView contentContainerStyle={styles.sheetContent}>
          {selectedCard ? <>
            <View style={styles.detailHeader}><View style={styles.flex}><Text style={styles.detailEyebrow}>{selectedCard.card.evolvesFrom ? `EVOLVES FROM ${selectedCard.card.evolvesFrom.toUpperCase()}` : pretty(selectedCard.card.stage || selectedCard.card.kind)}</Text>
              <Text style={styles.sheetTitle}>{selectedCard.card.name}</Text></View><Text style={styles.detailHP}>{selectedCard.card.hp ? `${selectedCard.card.hp} HP` : ''}</Text></View>
            <View style={styles.detailCard}><CardArt card={selectedCard.card} server={server}/></View>
            {!!selectedCard.card.text && <Text style={styles.detailText}>{selectedCard.card.text}</Text>}
            {selectedCard.card.attacks.map(attack => <View key={attack.name} style={styles.attackRow}><View style={styles.detailHeader}><Text style={styles.attackName}>{attack.name}</Text><Text style={styles.attackName}>{attack.damage || '—'}</Text></View>
              <EnergyDots types={attack.cost}/>{!!attack.text && <Text style={styles.detailText}>{attack.text}</Text>}
              {selectedCard.own && selectedCard.slot === 0 && !opening && <ActionButton title={`Use ${attack.name}`} disabled={!canAct || !currentInspection || (game.legalMoves && !game.legalMoves.attacks.includes(attack.name))}
                onPress={() => {void props.act({type: 'attack', name: attack.name, revision: selectedCard.revision}); setSheet(null);}}/>}</View>)}
            {selectedCard.handIndex !== undefined && <>
              <Text style={styles.detailEyebrow}>{handTargets.length ? 'PLAY THIS CARD' : 'NOT PLAYABLE RIGHT NOW'}</Text>
              {handTargets.map(slot => <ActionButton key={slot} disabled={!canInteract} title={selectedCard.card.kind === 'TRAINER' ? 'Play Trainer' :
                `${selectedCard.card.kind === 'ENERGY' ? 'Attach to' : selectedCard.card.evolvesFrom ? 'Evolve' : 'Place in'} ${slot === 0 ? 'Active Spot' : `Bench ${slot}`}${mySlots[slot].card ? ` · ${mySlots[slot].card?.name}` : ''}`}
                onPress={() => place(selectedCard.handIndex!, slot, selectedCard.revision)}/>)}</>}
            {opening && selectedCard.own && selectedCard.slot !== undefined && <ActionButton title="Return to hand" secondary disabled={!canInteract || !currentInspection} onPress={() => {
              const next = [...plan]; next[selectedCard.slot!] = null; setDraft({promptId: opening.id, slots: next}); setSheet(null);
            }}/>}
            {!opening && selectedCard.own && selectedCard.slot === 0 && <>
              <Text style={styles.detailEyebrow}>RETREAT · {selectedCard.card.retreat} ENERGY</Text>
              {me.bench.map((slot, i) => slot.card && <ActionButton key={i} title={`Retreat to ${slot.card.name}`} secondary
                disabled={!canAct || !currentInspection || (game.legalMoves && !game.legalMoves.retreat.includes(i))}
                onPress={() => {void props.act({type: 'retreat', index: i, revision: selectedCard.revision}); setSheet(null);}}/>)}</>}
            {!currentInspection && <Text style={styles.detailText}>The board has changed. Close this card and select it again to play.</Text>}
          </> : sheet?.kind === 'menu' ? <>
            <Text style={styles.detailEyebrow}>ROOM {room.code} · CLASSICS</Text><Text style={styles.sheetTitle}>Match menu</Text>
            <Text style={styles.detailText}>Drag glowing cards from your hand onto the highlighted board spaces. Tap any card to read it. Tap your Active Pokémon to attack or retreat.</Text>
            <ActionButton title="Battle log" secondary onPress={() => setSheet({kind: 'log'})}/>
            <ActionButton title={props.checkingUpdate ? 'Checking…' : 'Check for app updates'} secondary disabled={props.checkingUpdate} onPress={props.checkUpdate}/>
            <ActionButton title="Change room" secondary onPress={() => {setSheet(null); props.leave();}}/>
          </> : sheet?.kind === 'log' ? <><Text style={styles.sheetTitle}>Battle log</Text>{[...game.logs].reverse().map(log => <Text key={log.id} style={styles.log}>{log.text}</Text>)}</> : sheet ? <>
            <Text style={styles.sheetTitle}>{sheet.kind === 'ownDiscard' ? 'Your' : `${rival.name}’s`} discard pile</Text>
            <View style={styles.discardGrid}>{(sheet.kind === 'ownDiscard' ? me : rival).discard.map((card, i) => <Pressable key={i} accessibilityRole="button" accessibilityLabel={card.name}
              style={styles.discardCard} onPress={() => setSheet({kind: 'card', card, revision: room.revision})}><CardArt card={card} server={server}/></Pressable>)}</View>
          </> : null}
          <ActionButton title="Back to board" secondary onPress={() => setSheet(null)}/>
        </ScrollView></View>
      </View>
    </Modal>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.background}, root: {flex: 1}, flex: {flex: 1},
  topbar: {height: 50, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  brand: {fontSize: 15, fontWeight: '900', color: colors.white, letterSpacing: 1.5}, brandAccent: {color: colors.cyan},
  room: {color: colors.muted, fontSize: 8, fontWeight: '800', letterSpacing: 1.3, marginTop: 4},
  menuButton: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center'}, menuIcon: {fontSize: 24, color: colors.white},
  opponentBar: {height: 43, paddingHorizontal: 18, flexDirection: 'row', gap: 9, alignItems: 'center', backgroundColor: '#2a2439', borderTopWidth: 1, borderColor: '#604254'},
  avatar: {width: 27, height: 27, borderRadius: 8, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center'}, rivalAvatar: {backgroundColor: '#ab5366'}, avatarText: {color: '#fff', fontWeight: '900', fontSize: 14},
  playerName: {color: colors.white, fontWeight: '800', fontSize: 12}, subtitle: {color: colors.muted, fontSize: 9, marginTop: 2},
  hiddenHand: {flexDirection: 'row', paddingRight: 8}, smallBack: {width: 20, height: 27, marginRight: -8},
  playmat: {flex: 1, minHeight: 200, backgroundColor: '#172f46', overflow: 'hidden', borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#5b6a7f'},
  redGlow: {position: 'absolute', top: '-35%', left: '-20%', width: '140%', height: '80%', borderRadius: 300, backgroundColor: '#49344f44'},
  blueGlow: {position: 'absolute', bottom: '-35%', left: '-20%', width: '140%', height: '80%', borderRadius: 300, backgroundColor: '#198dc82e'},
  outerRing: {position: 'absolute', left: '8%', top: '9%', width: '84%', height: '82%', borderRadius: 250, borderWidth: 2, borderColor: '#6bb2bf35'},
  innerRing: {position: 'absolute', left: '13%', top: '13%', width: '74%', height: '74%', borderRadius: 250, borderWidth: 1, borderColor: '#97b7cd18'},
  centerLine: {position: 'absolute', left: 0, right: 0, top: '50%', height: 2, backgroundColor: '#8ab6c433', transform: [{rotate: '-14deg'}]},
  centerBall: {position: 'absolute', left: '50%', top: '50%', marginLeft: -23, marginTop: -23, width: 46, height: 46, borderRadius: 23, backgroundColor: '#172f46', borderWidth: 2, borderColor: '#8ab6c44d', alignItems: 'center', justifyContent: 'center'},
  centerDot: {width: 26, height: 26, borderWidth: 1, borderColor: '#8ab6c44d', borderRadius: 13}, matWord: {position: 'absolute', top: '49%', right: 17, color: '#afd9e244', fontSize: 9, fontWeight: '900', letterSpacing: 1.5},
  benchRow: {position: 'absolute', left: '13%', right: '13%', flexDirection: 'row', justifyContent: 'space-between'}, rivalBench: {top: '2%'}, myBench: {bottom: 0},
  active: {position: 'absolute', left: '50%'}, slot: {borderWidth: 1.5, borderRadius: 6, padding: 1, backgroundColor: '#0c213a55'},
  emptySlot: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3}, emptySymbol: {fontSize: 20, color: '#8ca6bd77'}, slotLabel: {fontSize: 6, color: '#b4cbdf88', fontWeight: '800', letterSpacing: 0.6},
  attackable: {borderColor: colors.gold, shadowColor: colors.gold, shadowOpacity: 0.7, shadowRadius: 9, shadowOffset: {width: 0, height: 0}},
  dropSlot: {borderColor: colors.cyan, borderWidth: 2, backgroundColor: '#35e7e536', shadowColor: colors.cyan, shadowOpacity: 0.8, shadowRadius: 10, shadowOffset: {width: 0, height: 0}},
  hoverSlot: {borderColor: '#ffffff', backgroundColor: '#4fffff55', borderWidth: 3}, hp: {position: 'absolute', top: -5, right: -6, paddingHorizontal: 5, paddingVertical: 1, backgroundColor: '#f1f7ff', borderRadius: 4},
  hpText: {color: colors.ink, fontSize: 10, fontWeight: '900'}, slotEnergy: {paddingTop: 2, height: 18},
  condition: {position: 'absolute', bottom: 2, left: 0, right: 0, backgroundColor: '#942e5b', padding: 2}, conditionText: {fontSize: 7, color: '#fff', fontWeight: '800'},
  rail: {position: 'absolute', width: 46, alignItems: 'center'}, leftRail: {left: 12}, rightRail: {right: 12}, pile: {alignItems: 'center', gap: 4},
  pileBack: {width: 32, height: 43}, pileUnder: {position: 'absolute', left: -3, right: 3, top: 3, bottom: -3, borderRadius: 4, borderWidth: 1, borderColor: '#8eacbd'},
  pileCount: {position: 'absolute', bottom: -3, right: -5, backgroundColor: colors.white, paddingHorizontal: 4, borderRadius: 3}, pileNumber: {color: colors.ink, fontSize: 10, fontWeight: '900'},
  pileLabel: {color: '#bdcce0', fontSize: 6, fontWeight: '800', letterSpacing: 0.8}, discard: {alignItems: 'center', marginTop: 5, minHeight: 30, justifyContent: 'center'}, discardText: {color: colors.muted, fontSize: 10, fontWeight: '800'},
  turnChip: {position: 'absolute', left: 12, top: '48%', backgroundColor: '#0d2034', borderWidth: 1, borderColor: '#476278', paddingVertical: 4, paddingHorizontal: 6, borderRadius: 5},
  turnText: {fontSize: 8, color: colors.white, fontWeight: '900', letterSpacing: 1}, trainerDrop: {position: 'absolute', top: '40%', left: '20%', right: '20%', height: '20%', borderRadius: 14, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.cyan, backgroundColor: '#15364ef0', alignItems: 'center', justifyContent: 'center'},
  trainerDropText: {color: colors.cyan, fontSize: 10, fontWeight: '900'}, commandBar: {minHeight: 58, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#112a42'},
  yourName: {color: colors.white, fontSize: 10, fontWeight: '900', letterSpacing: 1}, turnLabel: {color: colors.cyan}, instruction: {color: '#bdcfe0', fontSize: 11, lineHeight: 15, marginTop: 3},
  turnButton: {backgroundColor: colors.gold, paddingHorizontal: 12, minHeight: 38, borderRadius: 8, justifyContent: 'center'}, turnButtonText: {color: colors.ink, fontSize: 9, fontWeight: '900'}, disabled: {opacity: 0.28},
  handHeader: {paddingHorizontal: 18, paddingTop: 10, paddingBottom: 4, flexDirection: 'row', justifyContent: 'space-between'}, handTitle: {color: colors.white, fontSize: 9, letterSpacing: 1, fontWeight: '900'}, handCount: {color: colors.cyan}, handHint: {color: colors.muted, fontSize: 8},
  error: {backgroundColor: '#722c40', padding: 9}, errorText: {color: '#fff', fontSize: 12, textAlign: 'center'}, oldServer: {color: colors.gold, fontSize: 9, textAlign: 'center', padding: 4},
  dragCard: {position: 'absolute', top: 0, left: 0, width: 114, height: 160, borderRadius: 8, borderWidth: 2, borderColor: colors.cyan, zIndex: 100, elevation: 20,
    shadowColor: '#000', shadowOpacity: 0.6, shadowRadius: 18, shadowOffset: {width: 0, height: 10}},
  scrim: {flex: 1, backgroundColor: '#020913b8', justifyContent: 'flex-end'}, sheet: {maxHeight: '90%', backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderColor: colors.line},
  handle: {width: 40, height: 4, borderRadius: 2, backgroundColor: '#6d849a', alignSelf: 'center', marginVertical: 12}, sheetContent: {paddingHorizontal: 22, paddingBottom: 40, gap: 16},
  sheetTitle: {color: colors.white, fontSize: 25, fontWeight: '900'}, detailEyebrow: {color: colors.cyan, fontSize: 9, fontWeight: '800', letterSpacing: 1.3},
  detailHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12}, detailHP: {color: colors.gold, fontWeight: '900', fontSize: 16},
  detailCard: {width: 164, height: 230, alignSelf: 'center', borderRadius: 9, shadowColor: '#000', shadowRadius: 10, shadowOpacity: 0.4, shadowOffset: {width: 0, height: 5}},
  detailText: {color: '#c0d1e2', fontSize: 14, lineHeight: 21}, attackRow: {borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel, padding: 15, gap: 9},
  attackName: {color: colors.white, fontWeight: '800', fontSize: 15}, promptSheet: {maxHeight: '85%', backgroundColor: '#f0f4fa', borderTopLeftRadius: 24, borderTopRightRadius: 24},
  promptContent: {padding: 16}, inspectBoard: {padding: 18, paddingBottom: 34, alignItems: 'center'}, inspectBoardText: {color: colors.ink, fontWeight: '800', fontSize: 13},
  log: {color: '#bacbde', fontSize: 14, lineHeight: 21, borderBottomWidth: 1, borderColor: colors.line, paddingBottom: 12},
  discardGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: 12}, discardCard: {width: 86, height: 120},
});
