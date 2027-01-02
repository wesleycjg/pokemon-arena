import {Animated, StyleSheet, Text, View} from 'react-native';
import type {BattleCue} from './feedback';
import type {Rect} from './interaction';
import {CardArt, colors, EnergyDots, typeColor} from './visuals';

export function CardPlayEffects({cue, progress, width, slots, server, reduceMotion,targetFrame}: {
  cue: BattleCue; progress: Animated.Value; width: number; slots: Rect[]; server: string; reduceMotion: boolean;targetFrame?:Rect;
}) {
  const color = typeColor(cue.element);
  const defaultFrame = {x: width / 2 - 60, y: 28, width: 120, height: 168};
  const frame = targetFrame || (cue.incoming ? {x: width - 110, y: 24, width: 84, height: 118} : slots[cue.targetSlot ?? 0] || defaultFrame);
  const centreX = frame.x + frame.width / 2, centreY = frame.y + frame.height / 2;
  const fade = progress.interpolate({inputRange: [0,0.12,0.73,1], outputRange: [0,1,1,0]});
  const burst = progress.interpolate({inputRange: [0,0.25,0.45,1], outputRange: [0,0,0.85,0]});
  const project = (outputRange: number[]) => progress.interpolate({inputRange: [0,0.35,1], outputRange});
  if (cue.action === 'turn') return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Animated.View style={[styles.turnRibbon, {top: 65, borderColor: cue.incoming ? '#ffb5ad' : colors.cyan, opacity: fade,
      transform: [{translateX: reduceMotion ? 0 : project([cue.incoming ? width : -width, 0, 0])}]}]}>
      <Text style={[styles.turnText, {color: cue.incoming ? '#ffb5ad' : colors.cyan}]}>{cue.title}</Text><Text style={styles.turnDetail}>{cue.detail}</Text>
    </Animated.View>
  </View>;
  if (cue.action === 'trainer') {
    const cardWidth = Math.min(145, width * 0.39);
    return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {!!cue.pokemon && <Animated.View style={{position: 'absolute', left: (width-cardWidth)/2, top: 15, width: cardWidth, height: cardWidth*1.4,
        opacity: fade, borderRadius: 9, borderWidth: 2, borderColor: colors.cyan, shadowColor: colors.cyan, shadowOpacity: 0.9, shadowRadius: 18, shadowOffset: {width: 0, height: 0},
        transform: [{scale: reduceMotion ? 1 : project([0.55,1,1])}, {rotate: reduceMotion ? '0deg' : progress.interpolate({inputRange: [0,0.35,1], outputRange: ['-12deg','0deg','0deg']})}]}}>
        <CardArt card={cue.pokemon} server={server}/>
      </Animated.View>}
      {!reduceMotion && <Animated.View style={[styles.sweep, {backgroundColor: '#c1ffff', opacity: progress.interpolate({inputRange: [0,0.25,0.5,0.7,1], outputRange: [0,0.5,0.3,0,0]}),
        transform: [{translateX: project([-width,width,width])}, {rotate: '20deg'}]}]}/>}
    </View>;
  }
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Animated.View style={{position: 'absolute', left: frame.x - 4, top: frame.y - 4, width: frame.width + 8, height: frame.height + 8,
      borderWidth: 3, borderRadius: 10, borderColor: color, backgroundColor: `${color}25`, opacity: fade}}/>
    {cue.action === 'energy' && <>
      {cue.incoming && !!cue.target && <Animated.View style={{position: 'absolute', ...{left: frame.x, top: frame.y, width: frame.width, height: frame.height}, opacity: fade}}><CardArt card={cue.target} server={server}/></Animated.View>}
      <Animated.View style={[styles.energy, {left: centreX - 22, top: centreY - 22, backgroundColor: color, opacity: fade,
        transform: [{translateY: reduceMotion ? 0 : project([cue.incoming ? -90 : 150,0,0])}, {translateX: reduceMotion ? 0 : project([cue.incoming ? -45 : 50,0,0])},
          {scale: reduceMotion ? 1 : project([1.5,1,0.3])}]}]}><EnergyDots types={[cue.element || 'COLORLESS']}/></Animated.View>
    </>}
    {cue.action !== 'energy' && !!cue.pokemon && <Animated.View style={{position: 'absolute', left: frame.x, top: frame.y, width: frame.width, height: frame.height,
      opacity: fade, transform: [{scale: reduceMotion ? 1 : project([cue.action === 'evolve' ? 1 : 0.7,1.07,1])},
        {translateY: reduceMotion || cue.action === 'evolve' ? 0 : project([60,0,0])}]}}>
      {cue.action === 'evolve' && !!cue.previousCard && <Animated.View style={[StyleSheet.absoluteFill, {opacity: progress.interpolate({inputRange: [0,0.35,0.5,1], outputRange: [1,1,0,0]})}]}><CardArt card={cue.previousCard} server={server}/></Animated.View>}
      <Animated.View style={[StyleSheet.absoluteFill, {opacity: cue.action === 'evolve' ? progress.interpolate({inputRange: [0,0.3,0.5,1], outputRange: [0,0,1,1]}) : 1}]}><CardArt card={cue.pokemon} server={server}/></Animated.View>
    </Animated.View>}
    {!reduceMotion && <>
      <Animated.View style={[styles.ring, {left: centreX-36, top: centreY-36, borderColor: color, opacity: burst,
        transform: [{scale: progress.interpolate({inputRange: [0,0.3,1], outputRange: [0.3,0.3,2.4]})}]}]}/>
      {Array.from({length: 8}, (_, i) => <Animated.Text key={i} style={[styles.spark, {left: centreX-6, top: centreY-7, color, opacity: burst,
        transform: [{translateX: project([0,0,Math.cos(i*Math.PI/4)*70])}, {translateY: project([0,0,Math.sin(i*Math.PI/4)*70])}]}]}>✦</Animated.Text>)}
    </>}
  </View>;
}
const styles = StyleSheet.create({
  ring: {position: 'absolute', width: 72, height: 72, borderWidth: 3, borderRadius: 36}, energy: {position: 'absolute', width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center'},
  spark: {position: 'absolute', fontSize: 15}, sweep: {position: 'absolute', width: 35, height: '130%', top: '-10%'},
  turnRibbon: {position: 'absolute', left: 0, right: 0, padding: 20, alignItems: 'center', backgroundColor: '#0c2239ed', borderTopWidth: 2, borderBottomWidth: 2, gap: 6},
  turnText: {fontSize: 30, fontWeight: '900', fontStyle: 'italic', letterSpacing: 1}, turnDetail: {fontSize: 13, fontWeight: '700', color: colors.white},
});
