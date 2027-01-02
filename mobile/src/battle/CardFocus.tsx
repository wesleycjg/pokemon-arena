import {useEffect, useRef, useState, type ReactNode} from 'react';
import {ActivityIndicator, Animated, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View} from 'react-native';
import {StatusBar} from 'expo-status-bar';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import type {Card, Slot} from '../types';
import {CardArt, colors, pretty, typeColor} from './visuals';
import {FloatingHint} from './FloatingHint';
import type {BattleCue} from './feedback';
import {energyGroups, readableRuleText, selectedAttack, stageLabel} from './cardDetails';
import {CachedArtwork} from '../CachedArtwork';
import {pokemonArtworkUri} from '../artworkCacheModel';

type RetreatChoice = {index: number; slot: Slot; enabled: boolean};
type Mode = 'card' | 'moves' | 'retreat';
type Props = {
  embedded?: boolean; card: Card; slot?: Slot; initialMode: 'card' | 'moves'; server: string; reduceMotion: boolean; close: () => void;
  context: string; actionHint?: string; readOnly?:boolean; canAttack: boolean; available?: string[]; attack?: (name: string) => Promise<boolean>;
  power?: (name:string)=>Promise<boolean>; availablePowers?:string[];
  retreatChoices: RetreatChoice[]; retreat?: (index: number) => Promise<boolean>;
  actions?: ReactNode; error: string | null; clearError: () => void; cue: BattleCue | null;
};

function PokemonPortrait({card, server}: {card: Card; server: string}) {
  return <View style={[styles.portrait,{backgroundColor:`${typeColor(card.types[0])}12`}]}>
    <CachedArtwork uri={pokemonArtworkUri(server,card.species||card.name)} resizeMode="contain" style={styles.portraitImage} accessibilityLabel={card.name}
      fallback={<View style={styles.portraitFallback}><CardArt card={card} server={server}/></View>}/>
  </View>;
}

function EnergyChips({types, empty = 'None attached'}: {types: string[]; empty?: string}) {
  const groups = energyGroups(types);
  return <View style={styles.energyRow}>{groups.length ? groups.map(group => <View key={group.type} style={styles.energyChip}>
    <View style={[styles.energyDot, {backgroundColor: typeColor(group.type)}]}/>
    <Text style={styles.energyText}>{group.count} {group.label}</Text>
  </View>) : <Text style={styles.muted}>{empty}</Text>}</View>;
}

function AttackChoice({move, selected, ready, showAvailability, accent, select}: {
  move: Card['attacks'][number]; selected: boolean; ready: boolean; showAvailability: boolean; accent: string; select: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{selected}} accessibilityLabel={`${move.name}, ${move.damage || 'no printed'} damage. ${ready ? 'Ready to use.' : ''}`}
    onPress={select} style={[styles.attackChoice, selected && {borderColor: accent, backgroundColor: '#182e41'}]}>
    <View style={styles.attackTop}><View style={styles.grow}><Text style={styles.attackName}>{move.name}</Text>
      <View style={styles.cost}><EnergyChips types={move.cost} empty="No Energy cost"/></View></View>
      <View style={styles.damageBlock}><Text style={styles.damage}>{move.damage || '—'}</Text><Text style={styles.damageLabel}>DAMAGE</Text></View>
    </View>
    {selected && !!move.text && <Text style={styles.description}>{readableRuleText(move.text)}</Text>}
    {showAvailability && <View style={styles.attackBottom}><Text style={[styles.availability, ready && {color: accent}]}>{ready ? 'Ready to use' : 'Unavailable right now'}</Text>
      <View style={[styles.radio, selected && {borderColor: accent}]}>{selected && <View style={[styles.radioDot, {backgroundColor: accent}]}/>}</View></View>}
  </Pressable>;
}

export function CardFocus(props: Props) {
  const {card, slot, server, reduceMotion, close, canAttack:allowAttack, available, attack:requestedAttack, actions:requestedActions, error, clearError, cue, retreatChoices, retreat:requestedRetreat} = props;
  const canAttack=!props.readOnly&&allowAttack,attack=props.readOnly?undefined:requestedAttack,retreat=props.readOnly?undefined:requestedRetreat,actions=props.readOnly?undefined:requestedActions;
  const {width, height} = useWindowDimensions(), insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>(props.initialMode);
  const [selection, setSelection] = useState(available?.find(name => card.attacks.some(move => move.name === name)) || card.attacks[0]?.name || '');
  const [bench, setBench] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false), locked = useRef(false);
  const [enter] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const accent = typeColor(card.types[0]), chosen = selectedAttack(card, selection, canAttack && !!attack, available);
  const retreatChoice = retreatChoices.find(choice => choice.index === bench);
  const maxHp = card.hp || (slot ? slot.hp + slot.damage : 0), hp = slot?.hp ?? maxHp;
  const health = maxHp ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
  const cardWidth = Math.min(width - 48, 410, Math.max(180, (height - insets.top - insets.bottom - 216) / 1.4));
  useEffect(() => {
    const animation = Animated.timing(enter, {toValue: 1, duration: reduceMotion ? 0 : 180, useNativeDriver: true});
    animation.start(); return () => animation.stop();
  }, [enter, reduceMotion]);

  async function submit(action?: () => Promise<boolean>) {
    if (!action || locked.current) return;
    locked.current = true; setSubmitting(true);
    try {await action();} finally {locked.current = false; setSubmitting(false);}
  }
  const isPokemon = card.kind === 'POKEMON' || card.playsAsPokemon;
  const actionDisabled = submitting || (mode === 'retreat' ? !retreatChoice?.enabled : !!attack && !chosen.ready);
  const actionTitle = mode === 'retreat' ? retreatChoice ? `Retreat to ${retreatChoice.slot.card?.name}` : 'Choose a Pokémon' :
    attack ? chosen.ready ? `Use ${chosen.move!.name}` : 'Attack unavailable' : 'View full card';
  const hint = mode === 'retreat' ? retreatChoices.some(choice => choice.enabled) ? 'Choose who takes the Active Spot.' : props.actionHint || 'Retreat is not available right now.' :
    props.readOnly?'Opponent’s card · view only':attack && !chosen.ready ? props.actionHint || 'Check the Energy cost and any attack requirements.' : chosen.ready ? 'This attack ends your turn.' : '';
  const content = <SafeAreaView style={styles.scene}>
      <StatusBar style="light"/>
      <View style={styles.header}><View style={styles.grow}><Text style={[styles.context, {color: accent}]}>{props.context.toUpperCase()}</Text>
        <Text numberOfLines={2} style={styles.title}>{card.name}</Text><Text style={styles.subtitle}>{stageLabel(card)}{card.types.length ? ` · ${card.types.map(pretty).join(' / ')}` : ''}</Text></View>
        <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close Pokémon details" hitSlop={8} style={styles.close}><Text style={styles.cross}>×</Text></Pressable></View>
      {isPokemon && <View style={styles.tabs}>{(['card', 'moves'] as const).map(tab => <Pressable key={tab} onPress={() => setMode(tab)} accessibilityRole="button"
        accessibilityState={{selected: mode === tab}} style={[styles.tab, mode === tab && styles.selectedTab]}>
        <Text style={[styles.tabText, mode === tab && styles.selectedTabText]}>{tab === 'moves' ? 'Battle details' : 'Full card'}</Text></Pressable>)}</View>}

      <View style={styles.body}>
        <ScrollView key={mode} showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, mode === 'card' && styles.cardContent]}>
          <Animated.View style={{opacity: enter, transform: [{translateY: reduceMotion ? 0 : enter.interpolate({inputRange: [0,1], outputRange: [8,0]})}]}}>
            {mode === 'card' ? <>
              <View style={[styles.fullCard, {width: cardWidth, height: cardWidth * 1.4}]}><CardArt card={card} server={server}/></View>
              {!!card.shinyHpBonus&&<Text style={styles.cardText}>✦ Shiny vitality · +{card.shinyHpBonus} HP{card.inheritedShinyBonus?' inherited from its evolution line':''}. {card.hp} HP in Arena. This bonus never stacks.</Text>}
              {!!card.text && <Text style={styles.cardText}>{card.text}</Text>}
            </> : mode === 'retreat' ? <>
              <Text style={styles.sectionTitle}>Choose your next Active</Text><Text style={styles.retreatHint}>Attached Energy and remaining HP stay with each Pokémon.</Text>
              <View style={styles.benchList}>{retreatChoices.map(choice => <Pressable key={choice.index} disabled={submitting} onPress={() => setBench(choice.index)}
                accessibilityRole="button" accessibilityState={{selected: bench === choice.index}} accessibilityLabel={`${choice.slot.card?.name}, ${choice.slot.hp} HP, ${choice.slot.energy.length} Energy cards. ${choice.enabled ? 'Can retreat here.' : 'Retreat unavailable.'}`}
                style={[styles.benchChoice, bench === choice.index && {borderColor: accent, backgroundColor: '#182e41'}]}>
                <View style={styles.benchArt}><CardArt card={choice.slot.card!} server={server}/></View>
                <View style={styles.grow}><Text style={styles.benchName}>{choice.slot.card?.name}</Text><Text style={styles.benchHp}>{choice.slot.hp} HP</Text><EnergyChips types={choice.slot.energy.flatMap(energy => energy.types)}/></View>
                <View style={[styles.radio, bench === choice.index && {borderColor: accent}]}>{bench === choice.index && <View style={[styles.radioDot, {backgroundColor: accent}]}/>}</View>
              </Pressable>)}</View>
              {!retreatChoices.length && <Text style={styles.description}>Your Bench is empty.</Text>}
            </> : <>
              <View style={styles.summary}>
                <Pressable accessibilityRole="button" accessibilityLabel="View full card" onPress={() => setMode('card')} style={styles.thumbnail}><PokemonPortrait card={card} server={server}/></Pressable>
                <View style={styles.summaryStats}>
                  <View style={styles.hpLine}><Text style={styles.hpValue}>{hp}</Text><Text style={styles.hpMax}>/ {maxHp} HP</Text></View>
                  <View style={styles.healthTrack}><View style={[styles.healthFill, {width: `${health*100}%`, backgroundColor: health <= 0.25 ? '#ef827f' : accent}]}/></View>
                  <Text style={styles.label}>{slot ? `${slot.energy.length} ENERGY ${slot.energy.length === 1 ? 'CARD' : 'CARDS'} ATTACHED` : 'PRINTED CARD STATS'}</Text>
                  {slot ? <EnergyChips types={slot.energy.flatMap(energy => energy.types)}/> : <Text style={styles.muted}>{card.evolvesFrom ? `Evolves from ${card.evolvesFrom}` : 'Basic Pokémon'}</Text>}
                  {!!slot?.conditions.length && <Text style={styles.condition}>{slot.conditions.map(pretty).join(' · ')}</Text>}
                </View>
              </View>
              {!!card.powers?.length&&<View style={{gap:10,marginBottom:20}}><Text style={styles.sectionTitle}>{card.playsAsPokemon?'Card action':'Abilities & powers'}</Text>{card.powers.map(power=><View key={power.name} style={styles.attackChoice}><Text style={styles.attackName}>{power.name}</Text><Text style={styles.description}>{readableRuleText(power.text)}</Text>{power.usable&&props.power&&!props.readOnly?<Pressable disabled={submitting||!props.availablePowers?.includes(power.name)} onPress={()=>void submit(()=>props.power!(power.name))} style={[styles.primaryButton,{backgroundColor:accent,marginTop:14},!props.availablePowers?.includes(power.name)&&styles.disabledButton]}><Text style={styles.primaryText}>Use {power.name}</Text></Pressable>:<Text style={[styles.availability,{marginTop:10}]}>{power.usable?props.readOnly?'Opponent may use while this Pokémon is in play':'Use while this Pokémon is in play':'Applied automatically while its conditions are met'}</Text>}</View>)}</View>}
              <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>Attacks</Text><Text style={styles.sectionHint}>{props.readOnly?'Tap to read':'Tap to select'}</Text></View>
              <View style={styles.attacks}>{card.attacks.map(move => <AttackChoice key={move.name} move={move} selected={selection === move.name}
                select={() => setSelection(move.name)} ready={selectedAttack(card, move.name, canAttack && !!attack, available).ready} showAvailability={!!attack} accent={accent}/>)}</View>
              {!card.attacks.length && <Text style={styles.description}>This card has no printed attacks.</Text>}
              {!!card.text && <Text style={styles.description}>{card.text}</Text>}
              <View style={styles.ruleLine}><View style={styles.rule}><Text style={styles.label}>WEAKNESS</Text><Text style={styles.ruleValue}>{card.weakness.length ? card.weakness.map(pretty).join(' / ') : 'None'}</Text></View>
                <View style={styles.ruleDivider}/><View style={styles.rule}><Text style={styles.label}>RETREAT COST</Text><Text style={styles.ruleValue}>{card.playsAsPokemon ? 'Cannot retreat' : card.retreat ? `${card.retreat} Energy` : 'Free'}</Text></View></View>
            </>}
            {!!actions && mode !== 'retreat' && <View style={styles.actions}>{actions}</View>}
          </Animated.View>
        </ScrollView>
        <FloatingHint message={error} error dismiss={clearError}/>
      </View>

      {mode !== 'card' && <View style={styles.dock}>
        <Text numberOfLines={2} style={styles.actionHint}>{cue?.incoming && cue.kind === 'move' ? cue.detail : hint}</Text>
        <View style={styles.dockButtons}>{(retreat || mode === 'retreat') && <Pressable accessibilityRole="button" disabled={submitting}
          onPress={() => setMode(mode === 'retreat' ? 'moves' : 'retreat')} style={styles.secondaryButton}><Text style={styles.secondaryText}>{mode === 'retreat' ? 'Cancel' : 'Retreat'}</Text></Pressable>}
          <Pressable accessibilityRole="button" disabled={actionDisabled} accessibilityState={{disabled: actionDisabled}} style={[styles.primaryButton, {backgroundColor: accent}, actionDisabled && styles.disabledButton]}
            onPress={() => mode === 'retreat' ? retreatChoice?.enabled && void submit(() => retreat!(retreatChoice.index)) : attack ? chosen.ready && void submit(() => attack(chosen.move!.name)) : setMode('card')}>
            {submitting ? <ActivityIndicator color={colors.ink}/> : <Text numberOfLines={2} style={[styles.primaryText, actionDisabled && {color: '#c0ccda'}]}>{actionTitle}</Text>}
          </Pressable></View>
      </View>}
    </SafeAreaView>;
  return props.embedded ? content : <Modal visible presentationStyle="fullScreen" animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={close}>{content}</Modal>;
}

const styles = StyleSheet.create({
  scene: {flex: 1, backgroundColor: '#0c1928'}, grow: {flex: 1}, header: {paddingHorizontal: 22, paddingTop: 10, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 16},
  context: {fontFamily: 'ArenaSans', fontSize: 10, letterSpacing: 1.5, fontWeight: '800', marginBottom: 5}, title: {color: '#f5f7fa', fontFamily: 'ArenaSans', fontSize: 28, fontWeight: '800', letterSpacing: -0.7},
  subtitle: {color: '#9dabb9', fontFamily: 'ArenaSans', fontSize: 13, marginTop: 5}, close: {width: 44, height: 44, borderRadius: 22, backgroundColor: '#213144', alignItems: 'center', justifyContent: 'center'}, cross: {color: '#e9eff5', fontFamily: 'ArenaSans', fontSize: 29, lineHeight: 32},
  tabs: {flexDirection: 'row', marginHorizontal: 22, marginBottom: 8, borderRadius: 12, padding: 4, backgroundColor: '#07111e'},
  tab: {flex: 1, paddingVertical: 11, alignItems: 'center', borderRadius: 9}, selectedTab: {backgroundColor: '#24354a'}, tabText: {color: '#91a1b4', fontFamily: 'ArenaSans', fontSize: 13, fontWeight: '700'}, selectedTabText: {color: '#f5f7fa'},
  body: {flex: 1}, content: {paddingHorizontal: 22, paddingTop: 16, paddingBottom: 24}, cardContent: {flexGrow: 1, justifyContent: 'center'},
  summary: {flexDirection: 'row', gap: 19, alignItems: 'center', marginBottom: 20}, thumbnail: {width: 96, height: 106}, summaryStats: {flex: 1, gap: 8},
  portrait: {width: '100%', height: '100%', borderRadius: 18, alignItems: 'center', justifyContent: 'center'}, portraitImage: {width: '100%', height: '100%'}, portraitFallback: {width: 70, height: 98},
  hpLine: {flexDirection: 'row', alignItems: 'baseline', gap: 5}, hpValue: {color: '#f5f7fa', fontFamily: 'ArenaSans', fontSize: 34, lineHeight: 38, fontWeight: '800', letterSpacing: -0.7}, hpMax: {color: '#a6b4c5', fontFamily: 'ArenaSans', fontSize: 14, fontWeight: '600'},
  healthTrack: {height: 5, backgroundColor: '#2a3d51', borderRadius: 3, overflow: 'hidden', marginBottom: 5}, healthFill: {height: 5, borderRadius: 3},
  label: {color: '#8193a7', fontFamily: 'ArenaSans', fontSize: 9, letterSpacing: 0.8, fontWeight: '700'}, muted: {color: '#a7b6c7', fontFamily: 'ArenaSans', fontSize: 12, lineHeight: 18},
  energyRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 6}, energyChip: {flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 6, backgroundColor: '#22364b', paddingVertical: 4, paddingHorizontal: 7},
  energyDot: {width: 5, height: 5, borderRadius: 3}, energyText: {color: '#d7e1eb', fontFamily: 'ArenaSans', fontSize: 12, fontWeight: '600'},
  condition: {color: '#eaa77d', fontFamily: 'ArenaSans', fontSize: 12}, sectionHeading: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12}, sectionTitle: {color: '#f0f3f7', fontFamily: 'ArenaSans', fontSize: 17, fontWeight: '700'}, sectionHint: {color: '#8599af', fontFamily: 'ArenaSans', fontSize: 11},
  attacks: {gap: 10}, attackChoice: {padding: 15, borderRadius: 14, borderWidth: 1, borderColor: '#2a3c50', backgroundColor: '#122234'},
  attackTop: {flexDirection: 'row', alignItems: 'center', gap: 12}, attackName: {color: '#f3f6fa', fontFamily: 'ArenaSans', fontSize: 19, fontWeight: '700'}, cost: {marginTop: 8},
  damageBlock: {alignItems: 'flex-end'}, damage: {color: '#f3f6fa', fontFamily: 'ArenaSans', fontSize: 29, fontWeight: '800', lineHeight: 32}, damageLabel: {fontFamily: 'ArenaSans', fontSize: 8, color: '#7d93aa', letterSpacing: 1, marginTop: 2},
  description: {color: '#c0cddd', fontFamily: 'ArenaSans', fontSize: 15, lineHeight: 22, marginTop: 13}, attackBottom: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12}, availability: {fontFamily: 'ArenaSans', fontSize: 10, color: '#8494a7', fontWeight: '600'},
  radio: {width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: '#4b6074', alignItems: 'center', justifyContent: 'center'}, radioDot: {width: 8, height: 8, borderRadius: 4},
  ruleLine: {flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderColor: '#26364a', paddingTop: 18, marginTop: 20, gap: 22}, rule: {flex: 1, gap: 6}, ruleValue: {color: '#bdcbd9', fontFamily: 'ArenaSans', fontSize: 13, fontWeight: '600'}, ruleDivider: {width: 1, height: 26, backgroundColor: '#26364a'},
  fullCard: {alignSelf: 'center', borderRadius: 8}, cardText: {fontFamily: 'ArenaSans', fontSize: 16, lineHeight: 24, color: '#c4d1e0', marginTop: 20}, actions: {gap: 10, borderTopWidth: 1, borderColor: '#26364a', paddingTop: 20, marginTop: 20},
  dock: {paddingHorizontal: 22, paddingTop: 10, paddingBottom: 12, borderTopWidth: 1, borderColor: '#29394c', backgroundColor: '#0c1928'}, actionHint: {color: '#91a3b6', fontFamily: 'ArenaSans', fontSize: 11, lineHeight: 15, minHeight: 30, marginBottom: 7},
  dockButtons: {flexDirection: 'row', gap: 10}, primaryButton: {flex: 1, minHeight: 52, borderRadius: 12, padding: 12, alignItems: 'center', justifyContent: 'center'}, primaryText: {color: '#142235', fontFamily: 'ArenaSans', fontSize: 15, fontWeight: '800', textAlign: 'center'}, disabledButton: {backgroundColor: '#2b3a4d', opacity: 0.65},
  secondaryButton: {width: 88, minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: '#40546b', alignItems: 'center', justifyContent: 'center'}, secondaryText: {color: '#d4dfeb', fontFamily: 'ArenaSans', fontSize: 13, fontWeight: '700'},
  retreatHint: {color: '#9dafc1', fontFamily: 'ArenaSans', fontSize: 13, lineHeight: 20, marginTop: 8, marginBottom: 18}, benchList: {gap: 10}, benchChoice: {padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#2b4057', flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: '#122234'},
  benchArt: {width: 56, height: 78}, benchName: {color: '#f0f3f7', fontFamily: 'ArenaSans', fontSize: 17, fontWeight: '700', marginBottom: 5}, benchHp: {color: '#becddd', fontFamily: 'ArenaSans', fontSize: 13, marginBottom: 8},
});
