import {useRef, useState, type ComponentRef} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import type {Prompt} from '../types';
import type {Rect} from './interaction';
import {CardBack} from './visuals';
import {prizeChoices, prizeSelection} from './prizes';

export function PrizePicker({prompt, disabled, choose}: {prompt: Prompt; disabled: boolean; choose: (values: number[], source?: Rect) => Promise<boolean>}) {
  const [selected, setSelected] = useState<number[]>([]), [submitting, setSubmitting] = useState(false);
  const locked = useRef(false);
  const nodes = useRef(new Map<number, ComponentRef<typeof View>>());
  const options = prizeChoices(prompt), single = prompt.min === 1 && prompt.max === 1;
  async function take(values: number[]) {
    const result = prizeSelection(prompt, values);
    if (disabled || locked.current || !result) return;
    locked.current = true; setSubmitting(true); setSelected(values);
    try {
      const node = nodes.current.get(values[0]);
      const source = node ? await new Promise<Rect>(resolve => node.measureInWindow((x, y, width, height) => resolve({x, y, width, height}))) : undefined;
      if (!await choose(result, source)) setSelected([]);
    }
    finally {locked.current = false; setSubmitting(false);}
  }
  function select(value: number) {
    if (disabled || locked.current) return;
    if (single) {void take([value]); return;}
    setSelected(previous => previous.includes(value) ? previous.filter(item => item !== value) :
      previous.length < prompt.max ? [...previous, value] : previous);
  }
  return <View style={styles.panel}>
    <Text style={styles.eyebrow}>YOUR PRIZES</Text><Text style={styles.title}>{single ? 'Take a prize card' : `Take ${prompt.min === prompt.max ? prompt.min : `${prompt.min}–${prompt.max}`} prize cards`}</Text>
    <Text style={styles.hint}>{single ? 'Tap a face-down card to reveal your prize.' : 'Tap the cards you want, then take your prizes.'} {options.length} remaining.</Text>
    <View style={styles.grid}>{options.map(option => {
      const picked = selected.includes(option.value);
      return <Pressable key={option.value} ref={node => {if (node) nodes.current.set(option.value, node); else nodes.current.delete(option.value);}} collapsable={false} accessibilityRole="button" accessibilityLabel={option.label}
        accessibilityHint={single ? 'Take this prize card' : 'Select this prize card'} accessibilityState={{selected: picked, disabled: disabled || submitting}}
        disabled={disabled || submitting} onPress={() => select(option.value)}
        style={({pressed}) => [styles.card, picked && styles.selected, pressed && styles.pressed]}>
        <CardBack/>
        {picked && <View style={styles.chosen}>{submitting ? <ActivityIndicator color="#102439"/> : <Text style={styles.tick}>✓</Text>}</View>}
      </Pressable>;
    })}</View>
    {!single && <Pressable accessibilityRole="button" disabled={disabled || submitting || !prizeSelection(prompt, selected)}
      onPress={() => void take(selected)} style={[styles.take, (disabled || submitting || !prizeSelection(prompt, selected)) && styles.disabled]}>
      <Text style={styles.takeText}>{submitting ? 'Taking prizes…' : `Take ${selected.length} ${selected.length === 1 ? 'prize' : 'prizes'}`}</Text>
    </Pressable>}
    {submitting && <Text accessibilityRole="alert" style={styles.hint}>Turning over your prize…</Text>}
  </View>;
}

const styles = StyleSheet.create({
  panel: {padding: 16, gap: 14}, eyebrow: {color: '#60748a', fontSize: 10, fontWeight: '900', letterSpacing: 2},
  title: {color: '#102439', fontSize: 25, fontWeight: '800'}, hint: {color: '#526b83', fontSize: 14, lineHeight: 21},
  grid: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, paddingVertical: 12},
  card: {width: '28%', maxWidth: 108, aspectRatio: 0.714, borderWidth: 3, borderColor: 'transparent', borderRadius: 9,
    shadowColor: '#102439', shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: {width: 0, height: 4}},
  selected: {borderColor: '#d6a818', transform: [{translateY: -5}]}, pressed: {transform: [{translateY: -5}, {scale: 1.04}]},
  chosen: {position: 'absolute', bottom: 8, alignSelf: 'center', backgroundColor: '#ffdb69', borderRadius: 16, width: 30, height: 30, justifyContent: 'center', alignItems: 'center'},
  tick: {color: '#102439', fontSize: 21, fontWeight: '900'}, take: {backgroundColor: '#102439', padding: 16, borderRadius: 12, alignItems: 'center'},
  takeText: {color: '#fff', fontWeight: '800', fontSize: 16}, disabled: {opacity: 0.4},
});
