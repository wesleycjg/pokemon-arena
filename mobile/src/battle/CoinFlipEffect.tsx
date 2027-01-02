import {useEffect, useState} from 'react';
import {AccessibilityInfo, Animated, Easing, StyleSheet, Text, View} from 'react-native';
import type {BattleCue} from './feedback';
import {colors} from './visuals';

// Visualise public, server-confirmed results. Never roll a new result on the phone.
export function CoinFlipEffect({cue, reduceMotion, complete}: {cue: BattleCue; reduceMotion: boolean; complete: (id: string) => void}) {
  const [index, setIndex] = useState(0), [landed, setLanded] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));
  const flips = cue.flips || [], flip = flips[index];
  useEffect(() => {
    if (!flip) {complete(cue.id); return;}
    progress.setValue(0);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const animation = Animated.timing(progress, {toValue: 1, duration: reduceMotion ? 120 : flips.length > 5 ? 420 : 650,
      easing: Easing.out(Easing.quad), useNativeDriver: true, isInteraction: false});
    animation.start(({finished}) => {
      if (!finished) return;
      setLanded(true);
      AccessibilityInfo.announceForAccessibility(`Coin ${index + 1} of ${flips.length}: ${flip.result}.`);
      timer = setTimeout(() => {
        if (index + 1 === flips.length) complete(cue.id);
        else {setLanded(false); setIndex(index + 1);}
      }, reduceMotion ? 350 : index + 1 === flips.length ? 650 : 350);
    });
    return () => {animation.stop(); if (timer) clearTimeout(timer);};
  }, [cue.id, flip, flips.length, index, progress, reduceMotion, complete]);
  if (!flip) return null;
  const angle = flip.result === 'heads' ? 1080 : 1260;
  const rotation = progress.interpolate({inputRange: [0, 1], outputRange: ['0deg', `${angle}deg`]});
  const reverse = progress.interpolate({inputRange: [0, 1], outputRange: ['180deg', `${angle + 180}deg`]});
  const revealed = flips.slice(0, index + (landed ? 1 : 0));
  return <View pointerEvents="none" style={s.overlay}>
    <View style={s.panel} accessible accessibilityLabel={`Coin ${index + 1} of ${flips.length}. ${landed ? flip.result : 'Flipping'}`}>
      <Text style={s.eyebrow}>COIN {index + 1} / {flips.length}</Text>
      <Animated.View style={[s.coinSpace, {transform: [{translateY: reduceMotion ? 0 : progress.interpolate({inputRange: [0, .35, 1], outputRange: [8, -30, 0]})}]}]}>
        {(['heads', 'tails'] as const).map(side => <Animated.View key={side} style={[s.coin, side === 'tails' && s.reverse,
          reduceMotion ? {opacity: side === flip.result ? 1 : 0} : {transform: [{perspective: 650}, {rotateY: side === 'heads' ? rotation : reverse}]}]}>
          {side === 'heads' ? <View style={s.ball}><View style={s.ballTop}/><View style={s.ballBand}/><View style={s.ballButton}/></View> : <Text style={s.star}>✦</Text>}
          <Text style={s.faceLabel}>{side.toUpperCase()}</Text>
        </Animated.View>)}
      </Animated.View>
      <Text style={s.result}>{landed ? flip.result.toUpperCase() : 'FLIPPING…'}</Text>
      <View style={s.results}>{flips.slice(0, 12).map((item, i) => <View key={item.id} style={[s.pip, i < revealed.length && (item.result === 'heads' ? s.head : s.tail)]}>
        <Text style={s.pipText}>{i < revealed.length ? item.result === 'heads' ? 'H' : 'T' : '·'}</Text>
      </View>)}</View>
      <Text style={s.count}>{revealed.filter(item => item.result === 'heads').length} heads · {revealed.filter(item => item.result === 'tails').length} tails</Text>
    </View>
  </View>;
}
const s = StyleSheet.create({
  overlay: {position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', zIndex: 180, backgroundColor: '#07142155'},
  panel: {alignItems: 'center', paddingHorizontal: 28, paddingVertical: 22, borderRadius: 24, backgroundColor: '#10283df5', borderWidth: 1, borderColor: '#c7b35c', maxWidth: '92%'},
  eyebrow: {color: colors.gold, fontFamily: 'ArenaSubheading', letterSpacing: 2, fontSize: 12},
  coinSpace: {width: 128, height: 128, marginTop: 36, marginBottom: 10},
  coin: {position: 'absolute', width: 128, height: 128, borderRadius: 64, borderWidth: 6, borderColor: '#f6d66b', backgroundColor: '#c49236', alignItems: 'center', justifyContent: 'center', backfaceVisibility: 'hidden'},
  reverse: {backgroundColor: '#173d65'},
  ball: {width: 68, height: 68, borderRadius: 34, backgroundColor: '#fff4d6', borderWidth: 3, borderColor: '#292f3b', overflow: 'hidden'},
  ballTop: {position: 'absolute', top: 0, left: 0, right: 0, height: 31, backgroundColor: '#de5350'},
  ballBand: {position: 'absolute', top: 28, left: 0, right: 0, height: 7, backgroundColor: '#292f3b'},
  ballButton: {position: 'absolute', top: 22, left: 22, width: 20, height: 20, borderRadius: 10, borderWidth: 4, borderColor: '#292f3b', backgroundColor: '#fff4d6'},
  faceLabel: {color: '#fff4cf', fontSize: 9, letterSpacing: 2, fontWeight: '900', marginTop: 4},
  star: {color: '#f6d66b', fontSize: 62, lineHeight: 68},
  result: {color: colors.white, fontFamily: 'ArenaHeading', fontSize: 26, minWidth: 150, textAlign: 'center'},
  results: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 5, marginTop: 12, maxWidth: 240},
  pip: {width: 22, height: 22, borderRadius: 11, backgroundColor: '#304657', alignItems: 'center', justifyContent: 'center'},
  head: {backgroundColor: '#b28729'}, tail: {backgroundColor: '#346c98'}, pipText: {color: colors.white, fontSize: 11, fontWeight: '800'},
  count: {color: colors.muted, fontSize: 12, marginTop: 10},
});
