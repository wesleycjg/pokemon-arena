import {useRef, useState} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import type {Player, Prompt, Target} from '../types';
import {activeCandidates} from './acquisitions';
import {CardArt, colors, EnergyDots, pretty} from './visuals';

export function ActivePicker({prompt, player, server, disabled, choose}: {
  prompt: Prompt; player: Player; server: string; disabled: boolean; choose: (target: Target) => Promise<boolean>;
}) {
  const locked = useRef(false), [selected, setSelected] = useState<number | null>(null);
  async function take(target: Target) {
    if (disabled || locked.current) return;
    locked.current = true; setSelected(target.index);
    try {await choose(target);} finally {locked.current = false; setSelected(null);}
  }
  return <View style={styles.panel}>
    <Text style={styles.eyebrow}>SEND IN A POKÉMON</Text><Text style={styles.title}>Choose your Active</Text>
    <Text style={styles.hint}>Tap a Pokémon to send it in.</Text>
    <View style={styles.grid}>{activeCandidates(prompt, player).map(({target, slot}) => <Pressable key={target.index}
      disabled={disabled || selected !== null} onPress={() => void take(target)} accessibilityRole="button"
      accessibilityLabel={`Make ${slot.card!.name} Active. ${slot.hp} HP, ${slot.energy.length} Energy attached.`}
      style={({pressed}) => [styles.candidate, pressed && styles.pressed]}>
      <View style={styles.art}><CardArt card={slot.card!} server={server}/></View>
      <Text style={styles.name}>{slot.card!.name}</Text><Text style={styles.hp}>{slot.hp} HP remaining</Text>
      <View style={styles.energy}><Text style={styles.energyLabel}>{slot.energy.length ? `${slot.energy.length} ENERGY ATTACHED` : 'NO ENERGY YET'}</Text>
        <EnergyDots types={slot.energy.flatMap(card => card.types)}/></View>
      {!!slot.conditions.length && <Text style={styles.conditions}>{slot.conditions.map(pretty).join(' · ')}</Text>}
      <View style={styles.send}>{selected === target.index ? <ActivityIndicator color={colors.ink}/> : <Text style={styles.sendText}>MAKE ACTIVE ↑</Text>}</View>
    </Pressable>)}</View>
  </View>;
}
const styles = StyleSheet.create({
  panel: {gap: 10}, eyebrow: {color: colors.cyan, fontSize: 10, letterSpacing: 1.5, fontWeight: '900'},
  title: {fontSize: 27, fontWeight: '900', color: colors.white}, hint: {fontSize: 16, color: colors.muted, marginBottom: 8},
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center'},
  candidate: {width: '47%', maxWidth: 220, borderWidth: 1, borderColor: colors.line, borderRadius: 15, padding: 9, gap: 7, backgroundColor: colors.panel},
  pressed: {borderColor: colors.cyan, backgroundColor: '#23526a'}, art: {width: '100%', aspectRatio: 1 / 1.4},
  name: {fontSize: 17, fontWeight: '800', color: colors.white}, hp: {fontSize: 14, fontWeight: '800', color: colors.gold},
  energy: {gap: 7, minHeight: 48}, energyLabel: {fontSize: 9, fontWeight: '800', color: colors.muted},
  conditions: {fontSize: 12, color: colors.red}, send: {minHeight: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cyan},
  sendText: {fontSize: 11, fontWeight: '900', color: colors.ink},
});
