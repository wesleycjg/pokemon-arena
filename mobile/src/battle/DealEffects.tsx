import {useCallback, useEffect, useRef, useState} from 'react';
import {Animated, Easing, Pressable, StyleSheet, Text, View} from 'react-native';
import type {Card} from '../types';
import {CardArt, CardBack, colors} from './visuals';

type Point = {x: number; y: number};
type FlightProps = {card: Card; kind: 'opening' | 'draw' | 'prize'; server: string; width: number; height: number;
  source?: Point; reduceMotion: boolean; complete: () => void; caption?: string};

// All three arrivals use the actual card from the private server projection.
// Native transforms keep the face visible continuously from pile to hand.
export function CardArrival(props: FlightProps) {
  const {card, kind, server, width, height, reduceMotion, caption} = props;
  const [travel] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [flip] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [ready, setReady] = useState(false);
  const done = useRef(props.complete), sending = useRef(false);
  useEffect(() => {done.current = props.complete;}, [props.complete]);
  const send = useCallback(() => {
    if (sending.current) return;
    sending.current = true;
    Animated.timing(travel, {toValue: 2, duration: reduceMotion ? 120 : kind === 'opening' ? 130 : 360, easing: Easing.inOut(Easing.cubic), useNativeDriver: true})
      .start(({finished}) => {if (finished) done.current();});
  }, [travel, reduceMotion, kind]);
  useEffect(() => {
    const animation = Animated.sequence([
      Animated.parallel([
        Animated.timing(travel, {toValue: 1, duration: reduceMotion ? 0 : kind === 'opening' ? 170 : 460, easing: Easing.out(Easing.cubic), useNativeDriver: true}),
        Animated.sequence([Animated.delay(reduceMotion ? 0 : kind === 'opening' ? 25 : 160), Animated.timing(flip, {toValue: 1, duration: reduceMotion ? 0 : kind === 'opening' ? 150 : 460, useNativeDriver: true})]),
      ]),
      Animated.delay(kind === 'prize' ? 0 : kind === 'opening' ? 75 : 180),
    ]);
    animation.start(({finished}) => {if (finished) {setReady(true); if (kind !== 'prize') send();}});
    return () => {animation.stop(); travel.stopAnimation();};
  }, [travel, flip, kind, reduceMotion, send]);
  const cardWidth = Math.min(width - 70, 250), cardHeight = cardWidth * 1.4;
  const left = (width - cardWidth) / 2, top = Math.max(80, (height - cardHeight) / 2 - 45);
  const source = props.source || {x: width - 40, y: height * 0.3};
  const project = (outputRange: number[]) => travel.interpolate({inputRange: [0, 1, 2], outputRange});
  // A single plane closes to a hairline and opens again. Swap its face at the
  // edge, avoiding two perspective surfaces that can look like a thick block.
  const faceOpacity = (back: boolean) => flip.interpolate({inputRange: [0, 0.499, 0.5, 1], outputRange: back ? [1,1,0,0] : [0,0,1,1]});
  return <View style={[styles.overlay, kind === 'draw' && {backgroundColor: '#07172599'}]} accessibilityViewIsModal>
    <View style={styles.heading}><Text style={styles.eyebrow}>{kind === 'prize' ? 'YOUR PRIZE' : kind === 'draw' ? 'YOUR TURN · DRAW A CARD' : 'YOUR OPENING HAND'}</Text>
      <Text accessibilityLiveRegion="polite" style={styles.title}>{card.name}</Text>
      {!!caption && <Text style={styles.caption}>{caption}</Text>}</View>
    <Animated.View pointerEvents="none" style={{position: 'absolute', left, top, width: cardWidth, height: cardHeight,
      opacity: reduceMotion ? project([1, 1, 0]) : 1,
      transform: [{translateX: reduceMotion ? 0 : project([source.x - width / 2, 0, 0])},
        {translateY: reduceMotion ? 0 : project([source.y - top - cardHeight / 2, 0, height - 140 - top - cardHeight / 2])},
        {scale: reduceMotion ? 1 : project([0.22, 1, 0.58])}]}}>
      <Animated.View style={[styles.face, {transform: [{scaleX: flip.interpolate({inputRange: [0,0.5,1], outputRange: [1,0.003,1]})}]}]}>
        <Animated.View style={[StyleSheet.absoluteFill, {opacity: faceOpacity(true)}]}><CardBack/></Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, {opacity: faceOpacity(false)}]}><CardArt card={card} server={server}/></Animated.View>
      </Animated.View>
    </Animated.View>
    {kind === 'prize' && ready && <Pressable accessibilityRole="button" onPress={send} style={styles.keep}><Text style={styles.keepText}>ADD TO HAND ↓</Text></Pressable>}
    {kind !== 'prize' && <Text style={styles.destination}>↓ YOUR HAND</Text>}
  </View>;
}

export function OpeningDeal({cards, server, width, height, reduceMotion, complete}: {
  cards: Card[]; server: string; width: number; height: number; reduceMotion: boolean; complete: () => void;
}) {
  const [hand] = useState(cards);
  const [index, setIndex] = useState(-1);
  const [shuffle] = useState(() => new Animated.Value(0));
  const done = useRef(complete);
  useEffect(() => {done.current = complete;}, [complete]);
  useEffect(() => {
    const animation = reduceMotion ? Animated.delay(250) : Animated.loop(Animated.sequence([
      Animated.timing(shuffle, {toValue: 1, duration: 100, useNativeDriver: true}),
      Animated.timing(shuffle, {toValue: -1, duration: 100, useNativeDriver: true}),
      Animated.timing(shuffle, {toValue: 0, duration: 80, useNativeDriver: true}),
    ]), {iterations: 2});
    animation.start(({finished}) => {if (finished) setIndex(0);});
    return () => animation.stop();
  }, [shuffle, reduceMotion]);
  const next = useCallback(() => {
    if (index + 1 >= hand.length) done.current();
    else setIndex(index + 1);
  }, [index, hand.length]);
  return <View style={styles.overlay} accessibilityViewIsModal onStartShouldSetResponder={() => true}>
    {index < 0 ? <>
      <View style={styles.heading}><Text style={styles.eyebrow}>A NEW BATTLE</Text><Text style={styles.title}>Shuffling your deck</Text></View>
      <View style={{position: 'absolute', top: height * 0.32, left: width / 2 - 65, width: 130, height: 182}}>
        {[-1, 0, 1].map((direction, i) => <Animated.View key={i} style={[styles.face, {transform: [
          {translateX: Animated.multiply(shuffle, direction * 65)}, {translateY: i * -4},
          {rotate: shuffle.interpolate({inputRange: [-1, 1], outputRange: [`${direction * -13}deg`, `${direction * 13}deg`]})},
        ]}]}><CardBack/></Animated.View>)}
      </View>
    </> : hand[index] && <CardArrival key={index} card={hand[index]} kind="opening" server={server} width={width} height={height}
      reduceMotion={reduceMotion} complete={next} caption={`CARD ${index + 1} OF ${hand.length}`}/>}
    <Pressable accessibilityRole="button" onPress={complete} style={styles.skip}><Text style={styles.skipText}>Skip deal ×</Text></Pressable>
  </View>;
}

const styles = StyleSheet.create({
  overlay: {...StyleSheet.absoluteFill, zIndex: 220, elevation: 35, backgroundColor: '#071725f5'},
  heading: {position: 'absolute', top: 28, left: 20, right: 20, alignItems: 'center', gap: 9},
  eyebrow: {color: colors.cyan, fontSize: 11, letterSpacing: 1.8, fontWeight: '900'},
  title: {color: colors.white, fontSize: 25, fontWeight: '900', textAlign: 'center'}, caption: {color: colors.muted, fontSize: 12, fontWeight: '800'},
  face: {...StyleSheet.absoluteFill, borderRadius: 5, overflow: 'hidden'},
  destination: {position: 'absolute', bottom: 45, alignSelf: 'center', color: colors.muted, fontSize: 12, letterSpacing: 2, fontWeight: '800'},
  keep: {position: 'absolute', bottom: 45, left: 35, right: 35, backgroundColor: colors.gold, borderRadius: 14, minHeight: 54, alignItems: 'center', justifyContent: 'center'},
  keepText: {color: colors.ink, fontSize: 14, fontWeight: '900'},
  skip: {position: 'absolute', bottom: 3, right: 14, padding: 14, zIndex: 240}, skipText: {color: colors.white, fontSize: 13, fontWeight: '700'},
});
