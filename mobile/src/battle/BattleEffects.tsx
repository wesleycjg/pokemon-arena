import {useEffect, useState, type ReactNode} from 'react';
import {AccessibilityInfo, Animated, Easing, StyleSheet, Text, View} from 'react-native';
import type {BattleCue} from './feedback';
import {CardArt, colors} from './visuals';

const tint = (cue: BattleCue) => cue.element === 'FIRE' ? '#ffab63' : cue.element === 'WATER' ? '#74deff' : colors.gold;

export function ActiveMotion({cue, reduceMotion, children}: {cue: BattleCue | null; reduceMotion: boolean; children: ReactNode}) {
  const [motion] = useState(() => new Animated.Value(0));
  useEffect(() => {
    motion.setValue(0);
    if (!cue || cue.kind !== 'attack' || reduceMotion) return;
    const animation = Animated.sequence([
      Animated.delay(cue.incoming ? 420 : 0),
      Animated.timing(motion, {toValue: 1, duration: 440, easing: Easing.linear, useNativeDriver: true, isInteraction: false}),
    ]);
    animation.start();
    return () => animation.stop();
  }, [cue, reduceMotion, motion]);
  return <Animated.View style={{transform: [
    {translateX: cue?.kind === 'attack' && cue.incoming && !reduceMotion ? motion.interpolate({inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [0, -5, 5, -3, 3, 0]}) : 0},
    {translateY: cue?.kind === 'attack' && !cue.incoming && !reduceMotion ? motion.interpolate({inputRange: [0, 0.4, 1], outputRange: [0, -16, 0]}) : 0},
  ]}}>{children}</Animated.View>;
}

export function BattleNotice({cue}: {cue: BattleCue | null}) {
  if (!cue) return null;
  return <View pointerEvents="none" style={[styles.notice, {borderColor: cue.kind === 'attack' ? tint(cue) : colors.cyan}]}>
    <Text style={styles.eyebrow}>{cue.kind === 'attack' ? cue.incoming ? 'INCOMING ATTACK' : 'YOUR ATTACK' : cue.title}</Text>
    {cue.kind === 'attack' && <Text numberOfLines={2} style={styles.title}>{cue.title}</Text>}
    <Text numberOfLines={3} style={styles.detail}>{cue.detail}</Text>
  </View>;
}

export function BattleEffects({cue, width, activeTop, activeHeight, server, reduceMotion, complete}: {
  cue: BattleCue; width: number; activeTop: number; activeHeight: number; server: string; reduceMotion: boolean; complete: (id: string) => void;
}) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${cue.kind === 'attack' ? cue.incoming ? 'Opponent attack. ' : 'Your attack. ' : ''}${cue.title}. ${cue.detail}`);
    progress.setValue(0);
    const animation = Animated.timing(progress, {toValue: 1, duration: cue.kind === 'attack' ? 2100 : 1500,
      easing: Easing.linear, useNativeDriver: true, isInteraction: false});
    animation.start(({finished}) => {if (finished) complete(cue.id);});
    return () => animation.stop();
  }, [cue, reduceMotion, progress, complete]);
  if (cue.kind !== 'attack') return null;
  const middle = activeTop + activeHeight / 2, color = tint(cue);
  const impact = progress.interpolate({inputRange: [0, 0.2, 0.24, 0.4, 0.62, 1], outputRange: [0, 0, 0.9, 0.5, 0, 0]});
  const targetWidth = activeHeight / 1.4;
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    {!reduceMotion && <>
      <Animated.View style={[styles.projectile, {left: width / 2 - 12, top: -24, backgroundColor: color,
        opacity: progress.interpolate({inputRange: [0, 0.05, 0.23, 0.28, 1], outputRange: [0, 1, 1, 0, 0]}),
        transform: [{translateY: progress.interpolate({inputRange: [0, 0.23, 1], outputRange: cue.incoming ? [0, middle + 24, middle + 24] : [middle + 24, 0, 0]})},
          {scale: progress.interpolate({inputRange: [0, 0.23, 1], outputRange: [0.4, 1.8, 1.8]})}]}]}/>
      <Animated.View style={[styles.ring, {left: width / 2 - 48, top: (cue.incoming ? middle : 0) - 48, borderColor: color, opacity: impact,
        transform: [{scale: progress.interpolate({inputRange: [0, 0.2, 0.55, 1], outputRange: [0.3, 0.3, 2.8, 2.8]})}]}]}/>
    </>}
    {cue.incoming && <Animated.View style={{position: 'absolute', left: width / 2 - targetWidth / 2 - 3, top: activeTop - 3,
      width: targetWidth + 6, height: activeHeight + 6, borderWidth: 3, borderRadius: 8, borderColor: color,
      backgroundColor: `${color}33`, opacity: reduceMotion ? 0.65 : impact}}/>}
    {cue.incoming && cue.knockedOut && cue.target && <Animated.View style={{position: 'absolute', left: width / 2 - targetWidth / 2,
      top: activeTop, width: targetWidth, height: activeHeight,
      opacity: progress.interpolate({inputRange: [0, 0.45, 0.8, 1], outputRange: [1, 1, 0, 0]}),
      transform: [{translateY: reduceMotion ? 0 : progress.interpolate({inputRange: [0, 0.45, 1], outputRange: [0, 0, 50]})}]}}>
      <CardArt card={cue.target} server={server}/></Animated.View>}
    <Animated.View style={[styles.damage, {top: activeTop + activeHeight + 3, opacity: progress.interpolate({inputRange: [0, 0.2, 0.26, 0.8, 1], outputRange: [0, 0, 1, 1, 0]}),
      transform: [{translateY: reduceMotion ? 0 : progress.interpolate({inputRange: [0, 0.2, 1], outputRange: [8, 8, -18]})}]}]}>
      <Text style={[styles.damageText, {color}]}>{cue.knockedOut ? cue.incoming ? 'KNOCKED OUT' : 'OPPONENT KNOCKED OUT' :
        cue.damage ? cue.incoming ? `−${cue.damage} HP` : `DEALT ${cue.damage} DAMAGE` : 'ATTACK RESOLVED'}</Text>
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  notice: {position: 'absolute', top: 6, left: 12, right: 12, zIndex: 150, borderWidth: 1, borderRadius: 12,
    backgroundColor: '#0a1929f5', paddingHorizontal: 16, paddingVertical: 10, gap: 4, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: {width: 0, height: 4}},
  eyebrow: {color: colors.gold, fontWeight: '900', fontSize: 10, letterSpacing: 1.5},
  title: {color: colors.white, fontWeight: '900', fontSize: 23}, detail: {color: '#d5e5f4', fontSize: 13, lineHeight: 18},
  projectile: {position: 'absolute', width: 24, height: 36, borderRadius: 18},
  ring: {position: 'absolute', width: 96, height: 96, borderRadius: 48, borderWidth: 4},
  damage: {position: 'absolute', left: 4, right: 4, alignItems: 'center'},
  damageText: {fontSize: 21, fontWeight: '900', textAlign: 'center', textShadowColor: '#07101c', textShadowRadius: 5, textShadowOffset: {width: 1, height: 2}},
});
