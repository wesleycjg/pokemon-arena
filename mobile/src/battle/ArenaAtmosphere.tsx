import {useEffect, useState} from 'react';
import {Animated, StyleSheet, View} from 'react-native';
import {colors, typeColor} from './visuals';

export function ArenaAtmosphere({element, myTurn, reduceMotion}: {element?: string; myTurn: boolean; reduceMotion: boolean}) {
  const [pulse] = useState(() => new Animated.Value(0));
  const color = typeColor(element);
  useEffect(() => {
    if (reduceMotion) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(pulse, {toValue: 1, duration: 3200, useNativeDriver: true, isInteraction: false}),
      Animated.timing(pulse, {toValue: 0, duration: 3200, useNativeDriver: true, isInteraction: false}),
    ]));
    animation.start(); return () => animation.stop();
  }, [pulse, reduceMotion]);
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <View style={[styles.wash, {backgroundColor: `${color}17`}]}/>
    <Animated.View style={[styles.aura, {borderColor: `${color}55`, backgroundColor: `${color}0c`,
      opacity: reduceMotion ? 0.65 : pulse.interpolate({inputRange: [0,1], outputRange: [0.35,0.85]}),
      transform: [{scale: reduceMotion ? 1 : pulse.interpolate({inputRange: [0,1], outputRange: [0.94,1.05]})}]}]}/>
    <Animated.View style={[styles.turnEdge, {backgroundColor: myTurn ? colors.cyan : '#dd8daa', opacity: reduceMotion ? 0.8 : pulse.interpolate({inputRange: [0,1], outputRange: [0.45,1]})}]}/>
    {Array.from({length: 7}, (_, i) => <Animated.View key={i} style={[styles.mote, {left: `${7 + i * 14}%`, top: `${20 + (i * 23) % 70}%`, backgroundColor: color,
      opacity: reduceMotion ? 0.15 : pulse.interpolate({inputRange: [0,1], outputRange: i % 2 ? [0.12,0.55] : [0.55,0.12]}),
      transform: [{translateY: reduceMotion ? 0 : pulse.interpolate({inputRange: [0,1], outputRange: [0,-12-i*2]})}, {rotate: '45deg'}]}]}/>)}
  </View>;
}
const styles = StyleSheet.create({
  wash: {...StyleSheet.absoluteFill}, aura: {position: 'absolute', top: '-18%', left: '-10%', right: '-10%', height: '100%', borderWidth: 2, borderRadius: 250},
  turnEdge: {position: 'absolute', bottom: 0, left: 0, right: 0, height: 3}, mote: {position: 'absolute', width: 3, height: 3, borderRadius: 1},
});
