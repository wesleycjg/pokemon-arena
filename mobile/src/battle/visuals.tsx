import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Card } from '../types';

export const colors = { ink: '#102439', background: '#0b182b', panel: '#142b43', line: '#31516b',
  cyan: '#62f2ec', blue: '#348de4', red: '#f18080', gold: '#ffdb69', white: '#f0f6fc', muted: '#9aafc6' };
export const pretty = (value: string) => value.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

export function CardArt({card, server}: {card: Card; server: string}) {
  const uri = `${server}/art/${encodeURIComponent(card.fullName)}.jpg`;
  const [failed, setFailed] = useState('');
  return <View style={styles.art}>
    {failed !== uri ? <Image source={{uri}} resizeMode="contain" style={StyleSheet.absoluteFill}
      onError={() => setFailed(uri)} accessibilityLabel={card.name}/> :
      <View style={[styles.fallback, {backgroundColor: card.types.includes('FIRE') ? '#a74d36' : '#276a8f'}]}>
        <Text style={styles.fallbackName}>{card.name}</Text><Text style={styles.fallbackType}>{card.hp ? `${card.hp} HP` : pretty(card.kind)}</Text>
        <Text style={styles.fallbackSymbol}>{card.kind === 'ENERGY' ? '◉' : '✦'}</Text>
      </View>}
  </View>;
}

export function CardBack({red = false}: {red?: boolean}) {
  return <View style={[styles.back, red && {backgroundColor: '#543a50', borderColor: '#b66d80'}]}>
    <View style={styles.backRing}><View style={styles.backBall}/></View>
  </View>;
}

export function EnergyDots({types, small = false}: {types: string[]; small?: boolean}) {
  return <View style={styles.energies}>{types.slice(0, 8).map((type, i) => <View key={i} style={[styles.energy,
    small && styles.energySmall, {backgroundColor: type === 'FIRE' ? '#d96541' : type === 'WATER' ? '#389de5' : type === 'GRASS' ? '#65a95c' : '#8396a9'}]}>
    <Text style={[styles.energyText, small && {fontSize: 8}]}>{type === 'COLORLESS' ? '★' : type[0]}</Text>
  </View>)}{types.length > 8 && <Text style={styles.moreEnergy}>+{types.length - 8}</Text>}</View>;
}

export function ActionButton({title, onPress, disabled = false, secondary = false}: {
  title: string; onPress: () => void; disabled?: boolean; secondary?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled}
    onPress={onPress} style={({pressed}) => [styles.button, secondary && styles.secondary, disabled && {opacity: 0.35}, pressed && {opacity: 0.7}]}>
    <Text style={[styles.buttonText, secondary && {color: colors.white}]}>{title}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  art: {width: '100%', height: '100%', borderRadius: 5, overflow: 'hidden', backgroundColor: '#202e42'},
  fallback: {flex: 1, padding: 5, justifyContent: 'space-between'}, fallbackName: {fontSize: 11, fontWeight: '900', color: '#fff'},
  fallbackType: {color: '#fff', fontSize: 10}, fallbackSymbol: {fontSize: 36, color: '#ffffffaa', textAlign: 'center'},
  back: {flex: 1, backgroundColor: '#183e69', borderColor: '#6ba6cd', borderWidth: 2, borderRadius: 5, alignItems: 'center', justifyContent: 'center'},
  backRing: {width: '65%', aspectRatio: 1, borderRadius: 100, borderWidth: 1, borderColor: '#cce7ef88', alignItems: 'center', justifyContent: 'center'},
  backBall: {width: '60%', aspectRatio: 1, borderRadius: 50, borderWidth: 3, borderColor: '#d7e5f1aa', backgroundColor: '#ffffff11'},
  energies: {flexDirection: 'row', gap: 3, flexWrap: 'wrap'}, energy: {width: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#ffffff66'},
  energySmall: {width: 14, height: 14, borderRadius: 7}, energyText: {color: '#fff', fontWeight: '900', fontSize: 10}, moreEnergy: {color: colors.white, fontSize: 9},
  button: {minHeight: 48, borderRadius: 12, backgroundColor: colors.gold, padding: 14, alignItems: 'center', justifyContent: 'center'},
  secondary: {backgroundColor: '#213d56', borderWidth: 1, borderColor: colors.line}, buttonText: {color: colors.ink, fontSize: 14, fontWeight: '900'},
});
