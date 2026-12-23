import {useEffect, useState, type ReactNode} from 'react';
import {Animated, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {Card, Slot} from '../types';
import {CardArt, colors, EnergyDots, pretty, typeColor} from './visuals';
import {FloatingHint} from './FloatingHint';
import {BattleNotice} from './BattleEffects';
import type {BattleCue} from './feedback';

function MovePanel({attack, ready, playable, expanded, toggle, use}: {
  attack: Card['attacks'][number]; ready: boolean; playable: boolean; expanded: boolean; toggle: () => void; use?: () => void;
}) {
  return <View style={[styles.move, ready && styles.readyMove]}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={toggle} style={styles.moveHeading}>
      <View style={styles.grow}><Text style={styles.moveName}>{attack.name}</Text><EnergyDots types={attack.cost}/></View>
      <Text style={styles.damage}>{attack.damage || '—'}</Text><Text style={styles.chevron}>{expanded ? '⌃' : '⌄'}</Text>
    </Pressable>
    {expanded && <View style={styles.moveBody}>
      {!!attack.text && <Text style={styles.moveText}>{attack.text}</Text>}
      {!!use && <Pressable accessibilityRole="button" disabled={!ready} onPress={use} accessibilityState={{disabled: !ready}}
        style={[styles.attackButton, !ready && styles.unavailable]}><Text style={styles.attackButtonText}>
          {ready ? `USE ${attack.name.toUpperCase()} →` : playable ? 'MORE ENERGY OR A REQUIREMENT NEEDED' : 'NOT AVAILABLE RIGHT NOW'}
        </Text></Pressable>}
    </View>}
  </View>;
}

export function CardFocus({card, slot, initialMode, server, reduceMotion, close, canAttack, available, attack, actions, error, clearError, cue}: {
  card: Card; slot?: Slot; initialMode: 'card' | 'moves'; server: string; reduceMotion: boolean; close: () => void;
  canAttack: boolean; available?: string[]; attack?: (name: string) => void; actions?: ReactNode; error: string | null; clearError: () => void; cue: BattleCue | null;
}) {
  const {width, height} = useWindowDimensions();
  const [mode, setMode] = useState(initialMode);
  const [expanded, setExpanded] = useState(available?.[0] || card.attacks[0]?.name || '');
  const [enter] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [shimmer] = useState(() => new Animated.Value(0));
  const color = typeColor(card.types[0]);
  const cardWidth = Math.min(width - 44, 410, (height - 190) / 1.4), cardHeight = cardWidth * 1.4;
  useEffect(() => {
    const animation = Animated.spring(enter, {toValue: 1, speed: 20, bounciness: 3, useNativeDriver: true, isInteraction: false});
    animation.start(); return () => animation.stop();
  }, [enter]);
  useEffect(() => {
    if (reduceMotion) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(shimmer, {toValue: 1, duration: 1700, useNativeDriver: true, isInteraction: false}),
      Animated.timing(shimmer, {toValue: 0, duration: 1700, useNativeDriver: true, isInteraction: false}),
    ]));
    animation.start(); return () => animation.stop();
  }, [shimmer, reduceMotion]);
  return <Modal transparent visible animationType="fade" onRequestClose={close}>
    <SafeAreaView style={styles.scene}>
      <Pressable accessibilityLabel="Close card" style={StyleSheet.absoluteFill} onPress={close}/>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Animated.View style={{opacity: enter, transform: [{translateY: reduceMotion ? 0 : enter.interpolate({inputRange: [0,1], outputRange: [32,0]})},
          {scale: reduceMotion ? 1 : enter.interpolate({inputRange: [0,1], outputRange: [0.88,1]})}]}}>
          <View style={[styles.cardStage, {width: cardWidth, height: cardHeight}]}>
            <Animated.View pointerEvents="none" style={[styles.halo, {borderColor: colors.cyan, backgroundColor: `${color}22`,
              opacity: reduceMotion ? 0.6 : shimmer.interpolate({inputRange: [0,1], outputRange: [0.4,0.85]}),
              transform: [{scale: reduceMotion ? 1 : shimmer.interpolate({inputRange: [0,1], outputRange: [1,1.035]})}]}]}/>
            <View style={[styles.art, mode === 'moves' && !reduceMotion && {transform: [{rotate: '-3deg'}]}]}><CardArt card={card} server={server}/></View>
            {Array.from({length: 6}, (_, i) => <Animated.Text key={i} pointerEvents="none" style={[styles.spark, {
              left: i % 2 ? cardWidth - 1 : -16, top: 35 + i * cardHeight / 7,
              opacity: reduceMotion ? 0.5 : shimmer.interpolate({inputRange: [0,1], outputRange: i % 2 ? [0.2,0.9] : [0.9,0.2]}),
            }]}>✦</Animated.Text>)}
            {!!slot && <View style={styles.hp}><Text style={styles.hpValue}>{slot.hp}</Text><Text style={styles.hpLabel}>HP</Text><EnergyDots types={card.types.slice(0,1)}/></View>}
          </View>
          {mode === 'moves' && <View style={[styles.moveStack, {marginTop: -cardHeight * 0.49}]}>
            <View style={[styles.namePlate, {backgroundColor: color}]}><Text style={styles.name}>{card.name}</Text><Text style={styles.stage}>{pretty(card.stage || card.kind)}</Text></View>
            {!!card.text && <View style={styles.move}><View style={[styles.textHeader, {backgroundColor: color}]}><Text style={styles.textHeading}>CARD TEXT</Text></View><Text style={styles.cardText}>{card.text}</Text></View>}
            {card.attacks.map(item => <MovePanel key={item.name} attack={item} ready={!!attack && canAttack && (!available || available.includes(item.name))}
              playable={canAttack} expanded={expanded === item.name} toggle={() => setExpanded(previous => previous === item.name ? '' : item.name)}
              use={attack ? () => attack(item.name) : undefined}/>)}
            <View style={styles.stats}><View style={styles.stat}><Text style={styles.statLabel}>WEAKNESS</Text><EnergyDots types={card.weakness}/>{!card.weakness.length && <Text style={styles.statLabel}>—</Text>}</View>
              <View style={styles.stat}><Text style={styles.statLabel}>RETREAT</Text>{card.retreat ? <EnergyDots types={Array(card.retreat).fill('COLORLESS')}/> : <Text style={styles.statLabel}>FREE</Text>}</View></View>
          </View>}
          {!!slot && <View style={styles.attached}><Text style={styles.attachedLabel}>{slot.energy.length} ENERGY ATTACHED</Text><EnergyDots types={slot.energy.flatMap(energy => energy.types)}/>
            {!!slot.conditions.length && <Text style={styles.condition}>{slot.conditions.map(pretty).join(' · ')}</Text>}</View>}
        </Animated.View>
        {card.kind === 'POKEMON' && <View style={styles.tabs}>{(['card', 'moves'] as const).map(tab => <Pressable key={tab} onPress={() => setMode(tab)}
          accessibilityRole="button" accessibilityState={{selected: mode === tab}} style={[styles.tab, mode === tab && styles.selectedTab]}>
          <Text style={[styles.tabText, mode === tab && {color: colors.ink}]}>{tab === 'card' ? 'FULL CARD' : 'MOVES & STATS'}</Text></Pressable>)}</View>}
        {!!actions && <View style={styles.actions}>{actions}</View>}
      </ScrollView>
      <View pointerEvents="none" style={styles.notice}><BattleNotice cue={cue}/></View>
      <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close card" hitSlop={6} style={styles.close}><Text style={styles.cross}>×</Text></Pressable>
      <FloatingHint message={error} error dismiss={clearError}/>
    </SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({
  scene: {flex: 1, backgroundColor: '#061322b8'}, content: {paddingTop: 60, paddingBottom: 32, paddingHorizontal: 20, gap: 16}, grow: {flex: 1, gap: 7},
  cardStage: {alignSelf: 'center'}, art: {...StyleSheet.absoluteFill, borderRadius: 12, shadowColor: colors.cyan, shadowOpacity: 0.9, shadowRadius: 19, shadowOffset: {width: 0, height: 0}},
  halo: {position: 'absolute', left: -10, right: -10, top: -10, bottom: -10, borderWidth: 2, borderRadius: 20, shadowColor: colors.cyan, shadowRadius: 20, shadowOpacity: 1, shadowOffset: {width: 0, height: 0}},
  spark: {position: 'absolute', color: '#c9ffff', fontSize: 20}, hp: {position: 'absolute', right: -9, top: -10, borderWidth: 3, borderColor: '#b5c8ce', backgroundColor: colors.white,
    borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 6}, hpValue: {color: '#13222d', fontSize: 32, fontWeight: '900'}, hpLabel: {color: '#3a5266', fontSize: 12, fontWeight: '800'},
  moveStack: {gap: 7, paddingHorizontal: 1}, namePlate: {borderWidth: 2, borderColor: '#f4ffff', borderRadius: 9, padding: 12, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'space-between'},
  name: {color: '#102439', fontSize: 23, fontWeight: '900', flexShrink: 1}, stage: {color: '#102439', fontSize: 11, fontWeight: '800'},
  move: {backgroundColor: '#f8fbfd', borderRadius: 10, borderWidth: 2, borderColor: '#a8bbc8', overflow: 'hidden', shadowColor: '#061322', shadowRadius: 4, shadowOpacity: 0.3, shadowOffset: {width: 0, height: 4}},
  readyMove: {borderColor: colors.gold}, moveHeading: {padding: 13, flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 72},
  moveName: {color: '#10202f', fontSize: 21, fontWeight: '900'}, damage: {fontSize: 31, color: '#10202f', fontWeight: '900'}, chevron: {fontSize: 22, color: '#536a7a'},
  moveBody: {paddingHorizontal: 13, paddingBottom: 13, gap: 11}, moveText: {color: '#253b4b', fontSize: 17, lineHeight: 24},
  attackButton: {backgroundColor: '#ffda59', borderRadius: 7, minHeight: 44, alignItems: 'center', justifyContent: 'center', padding: 10},
  attackButtonText: {color: '#172934', fontSize: 12, fontWeight: '900', textAlign: 'center'}, unavailable: {backgroundColor: '#dbe3e9'},
  stats: {backgroundColor: '#f1f6f9', borderRadius: 8, padding: 12, flexDirection: 'row', justifyContent: 'space-between', gap: 14, borderWidth: 2, borderColor: '#b4c4d0'},
  stat: {flex: 1, gap: 6}, statLabel: {color: '#3f5361', fontSize: 10, fontWeight: '800'}, textHeader: {padding: 10}, textHeading: {color: '#102439', fontSize: 12, fontWeight: '900'}, cardText: {padding: 13, color: '#253b4b', fontSize: 17, lineHeight: 24},
  attached: {alignSelf: 'center', marginTop: 17, alignItems: 'center', gap: 8, padding: 10, backgroundColor: '#0d2439e8', borderRadius: 12}, attachedLabel: {color: colors.white, fontSize: 11, fontWeight: '800'}, condition: {color: colors.gold, fontSize: 14},
  tabs: {flexDirection: 'row', alignSelf: 'center', backgroundColor: '#10283ee8', borderRadius: 22, borderWidth: 1, borderColor: '#76c9de', padding: 4},
  tab: {borderRadius: 18, paddingVertical: 12, paddingHorizontal: 18}, selectedTab: {backgroundColor: colors.cyan}, tabText: {color: colors.white, fontSize: 11, fontWeight: '900'},
  actions: {backgroundColor: '#0b2035ed', padding: 14, borderRadius: 15, gap: 12, borderWidth: 1, borderColor: colors.line},
  notice: {position: 'absolute', top: 45, left: 0, right: 60, zIndex: 150},
  close: {position: 'absolute', top: 54, right: 14, zIndex: 200, width: 46, height: 46, borderWidth: 2, borderColor: '#fff', borderRadius: 23, backgroundColor: '#153b55f5', justifyContent: 'center', alignItems: 'center'},
  cross: {fontSize: 35, lineHeight: 38, fontWeight: '700', color: '#fff'},
});
