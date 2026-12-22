import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import type { Card } from '../types';
import { fanLayout, focusedFanIndex, type Rect } from './interaction';
import { CardArt, colors } from './visuals';

type HandCard = {card: Card; index: number; playable: boolean; draggable: boolean};
type Gestures = {start: (index: number, x: number, y: number, source: Rect) => boolean; move: (x: number, y: number) => void;
  end: (x: number, y: number) => void; cancel: () => void; inspect: (index: number) => void};

function FanCard(props: HandCard & Gestures & {server: string; hidden: boolean; left: number; width: number;
  ordinal: number; step: number; scrollX: Animated.Value; focused: number; reduceMotion: boolean; focus: (ordinal: number) => void}) {
  const latest = useRef(props);
  const node = useRef<ComponentRef<typeof View>>(null);
  const gesture = useRef<{active: boolean; started: boolean; x: number; y: number} | null>(null);
  useEffect(() => { latest.current = props; });
  // PanResponder stores these callbacks; refs are read only when a touch event fires.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => latest.current.draggable && Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 0.7,
    onPanResponderGrant: (e) => {
      const startX = e.nativeEvent.pageX, startY = e.nativeEvent.pageY;
      const current = {active: true, started: false, x: startX, y: startY}; gesture.current = current;
      node.current?.measureInWindow((x, y, width, height) => {
        if (!current.active || gesture.current !== current) return;
        current.started = latest.current.start(latest.current.index, startX, startY, {x, y, width, height});
        if (current.started) latest.current.move(current.x, current.y);
      });
    },
    onPanResponderMove: (_, g) => {
      const current = gesture.current;
      if (current) {current.x = g.moveX; current.y = g.moveY; if (current.started) latest.current.move(g.moveX, g.moveY);}
    },
    onPanResponderRelease: (e) => {
      const current = gesture.current;
      if (current) {current.active = false; if (current.started) latest.current.end(e.nativeEvent.pageX, e.nativeEvent.pageY);}
    },
    onPanResponderTerminate: () => {
      const current = gesture.current;
      if (current) {current.active = false; if (current.started) latest.current.cancel();}
    },
    onPanResponderTerminationRequest: () => false,
  }));
  const range = [-2, -1, 0, 1, 2].map(delta => (props.ordinal + delta) * props.step);
  const interpolate = (outputRange: number[]) => props.scrollX.interpolate({inputRange: range, outputRange, extrapolate: 'clamp'});
  const spread = props.width * 0.34;
  const focused = props.focused === props.ordinal;
  return <Animated.View ref={node} collapsable={false} {...pan.panHandlers} style={[styles.card, {left: props.left, top: 20, width: props.width,
    height: props.width * 1.4, zIndex: focused ? 200 : Math.max(1, 100 - Math.abs(props.focused - props.ordinal)),
    transform: [{translateX: interpolate([spread, spread, 0, -spread, -spread])},
      {translateY: interpolate(props.reduceMotion ? [12, 12, 0, 12, 12] : [25, 12, 0, 12, 25])},
      {rotate: props.scrollX.interpolate({inputRange: range, outputRange: props.reduceMotion ? ['0deg', '0deg', '0deg', '0deg', '0deg'] :
        ['12deg', '8deg', '0deg', '-8deg', '-12deg'], extrapolate: 'clamp'})},
      {scale: interpolate(props.reduceMotion ? [1, 1, 1, 1, 1] : [0.86, 0.93, 1.06, 0.93, 0.86])}], opacity: props.hidden ? 0 : 1}]}>
    <Pressable onPress={() => focused ? props.inspect(props.index) : props.focus(props.ordinal)} disabled={props.hidden} accessibilityRole="button"
      accessibilityLabel={`${props.card.name}${props.playable ? ', playable' : ''}. ${focused ? 'Tap to inspect or drag up to play.' : 'Tap to bring to the centre.'}`}
      style={[styles.face, props.playable && styles.playable]}>
      <CardArt card={props.card} server={props.server}/>
      {props.playable && <View style={styles.notch}/>}
    </Pressable>
  </Animated.View>;
}

export function FanHand(props: Gestures & {cards: HandCard[]; width: number; server: string; dragging: number | null; drawing?: number | null; focusRequest?: {id: string; index: number}; compact: boolean; reduceMotion: boolean}) {
  const cardWidth = Math.min(props.compact ? 126 : 150, props.width * 0.4);
  const layout = fanLayout(props.cards.length, props.width, cardWidth);
  const [scrollX] = useState(() => new Animated.Value(0));
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const selection = useRef(0);
  const [focusState, setFocusState] = useState({count: props.cards.length, index: 0});
  const focused = Math.min(focusState.index, Math.max(0, props.cards.length - 1));
  if (focusState.count !== props.cards.length) setFocusState({count: props.cards.length, index: focused});
  useEffect(() => { selection.current = focused; }, [focused]);
  useEffect(() => {
    const offset = selection.current * layout.step;
    scroll.current?.scrollTo({x: offset, animated: false});
    scrollX.setValue(offset);
  }, [props.cards.length, props.width, layout.step, scrollX]);
  const requestedOrdinal = props.focusRequest ? props.cards.findIndex(item => item.index === props.focusRequest!.index) : -1;
  useEffect(() => {
    if (requestedOrdinal >= 0) scroll.current?.scrollTo({x: requestedOrdinal * layout.step, animated: !props.reduceMotion});
  }, [props.focusRequest?.id, requestedOrdinal, layout.step, props.reduceMotion]);
  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const index = focusedFanIndex(event.nativeEvent.contentOffset.x, layout.step, props.cards.length);
    setFocusState(previous => previous.index === index && previous.count === props.cards.length ? previous : {count: props.cards.length, index});
  }
  function focus(ordinal: number) {
    scroll.current?.scrollTo({x: ordinal * layout.step, animated: !props.reduceMotion});
  }
  const fanHeight = cardWidth * 1.4 + 36;
  const focusedCard = props.cards[focused];
  return <View style={[styles.hand, {height: fanHeight + 24}]}>
    {!props.cards.length && <Text style={styles.empty}>Your hand is empty</Text>}
    <Animated.ScrollView ref={scroll} horizontal style={{height: fanHeight}} scrollEnabled={props.dragging === null} showsHorizontalScrollIndicator={false}
      bounces={false} decelerationRate="fast" snapToInterval={layout.step} scrollEventThrottle={16}
      onScroll={Animated.event([{nativeEvent: {contentOffset: {x: scrollX}}}], {useNativeDriver: true, listener: onScroll})}
      removeClippedSubviews={false} contentContainerStyle={{width: layout.width, height: fanHeight}}>
      {props.cards.map((item, i) => <FanCard key={`${item.index}-${item.card.fullName}`} {...item} left={layout.cards[i].left} width={cardWidth}
        ordinal={i} step={layout.step} scrollX={scrollX} focused={focused} focus={focus} reduceMotion={props.reduceMotion}
        server={props.server} hidden={props.dragging === item.index || props.drawing === item.index} start={props.start} move={props.move} end={props.end}
        cancel={props.cancel} inspect={props.inspect}/>)}
    </Animated.ScrollView>
    {!!focusedCard && <View style={styles.caption}><Text numberOfLines={1} style={styles.captionName}>{focusedCard.card.name}</Text>
      <Text style={styles.captionCount}>{focused + 1} / {props.cards.length}</Text></View>}
  </View>;
}

const styles = StyleSheet.create({
  hand: {overflow: 'visible'}, card: {position: 'absolute', padding: 2}, face: {flex: 1, borderRadius: 7, borderWidth: 2, borderColor: '#7890a2',
    shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 7, shadowOffset: {width: 0, height: 3}},
  playable: {borderColor: colors.cyan, shadowColor: colors.cyan, shadowOpacity: 0.9, shadowRadius: 8},
  notch: {position: 'absolute', top: -8, left: '40%', width: '20%', height: 6, borderRadius: 4, backgroundColor: colors.cyan},
  empty: {position: 'absolute', top: 40, left: 0, right: 0, textAlign: 'center', color: colors.muted, padding: 35, fontSize: 13},
  caption: {height: 24, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22},
  captionName: {color: colors.white, fontSize: 12, fontWeight: '800', maxWidth: '75%'}, captionCount: {color: colors.muted, fontSize: 10},
});
