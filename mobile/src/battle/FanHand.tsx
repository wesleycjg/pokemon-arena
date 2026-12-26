import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import {handStacks, type HandCard} from './handStacks';
import { fanLayout, focusedFanIndex, type Rect } from './interaction';
import { CardArt, colors } from './visuals';

type Gestures = {start: (index: number, x: number, y: number, source: Rect) => boolean; move: (x: number, y: number) => void;
  end: (x: number, y: number) => void; cancel: () => void; inspect: (index: number) => void};

function FanCard(props: HandCard & Gestures & {server: string; hidden: boolean; count: number; left: number; width: number;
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
  return <Animated.View ref={node} collapsable={false} shouldRasterizeIOS {...pan.panHandlers} style={[styles.card, {left: props.left, top: 24, width: props.width,
    height: props.width * 1.4, zIndex: focused ? 200 : Math.max(1, 100 - Math.abs(props.focused - props.ordinal)),
    transform: [{translateX: interpolate([spread, spread, 0, -spread, -spread])},
      {translateY: interpolate(props.reduceMotion ? [12, 12, 0, 12, 12] : [25, 12, 0, 12, 25])},
      {rotate: props.scrollX.interpolate({inputRange: range, outputRange: props.reduceMotion ? ['0deg', '0deg', '0deg', '0deg', '0deg'] :
        ['12deg', '8deg', '0deg', '-8deg', '-12deg'], extrapolate: 'clamp'})},
      {scale: interpolate(props.reduceMotion ? [1, 1, 1, 1, 1] : [0.86, 0.93, 1.06, 0.93, 0.86])}], opacity: props.hidden ? 0 : 1}]}>
    {props.count > 1 && <View pointerEvents="none" style={styles.stackUnder}><CardArt card={props.card} server={props.server}/></View>}
    <Pressable onPress={() => focused ? props.inspect(props.index) : props.focus(props.ordinal)} disabled={props.hidden} accessibilityRole="button"
      accessibilityLabel={`${props.card.name}, ${props.count} ${props.count === 1 ? 'card' : 'copies'}${props.playable ? ', playable' : ''}. ${focused ? 'Tap to inspect or drag up to play.' : 'Tap to bring to the centre.'}`}
      style={[styles.face, props.playable && styles.playable]}>
      <CardArt card={props.card} server={props.server}/>
    </Pressable>
    {props.count > 1 && <View pointerEvents="none" style={[styles.stackCount, props.playable && styles.stackCountPlayable]}><Text style={styles.stackCountText}>{props.count}</Text></View>}
  </Animated.View>;
}

export function FanHand(props: Gestures & {cards: HandCard[]; width: number; server: string; dragging: number | null; hiddenIndices?: number[]; focusRequest?: {id: string; index: number}; compact: boolean; reduceMotion: boolean;maxCardWidth?:number}) {
  const stacks = handStacks(props.cards, [props.dragging, ...(props.hiddenIndices || [])]);
  const cardWidth = Math.min(props.maxCardWidth??(props.compact ? 126 : 150), props.width * 0.4);
  const layout = fanLayout(stacks.length, props.width, cardWidth);
  const [scrollX] = useState(() => new Animated.Value(0));
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const selection = useRef(0);
  const [focusState, setFocusState] = useState({count: stacks.length, index: 0});
  const focused = Math.min(focusState.index, Math.max(0, stacks.length - 1));
  if (focusState.count !== stacks.length) setFocusState({count: stacks.length, index: focused});
  useEffect(() => { selection.current = focused; }, [focused]);
  useEffect(() => {
    const offset = selection.current * layout.step;
    scroll.current?.scrollTo({x: offset, animated: false});
    scrollX.setValue(offset);
  }, [stacks.length, props.width, layout.step, scrollX]);
  const requestedOrdinal = props.focusRequest ? stacks.findIndex(item => item.indices.includes(props.focusRequest!.index)) : -1;
  useEffect(() => {
    if (requestedOrdinal >= 0) scroll.current?.scrollTo({x: requestedOrdinal * layout.step, animated: !props.reduceMotion});
  }, [props.focusRequest?.id, requestedOrdinal, layout.step, props.reduceMotion]);
  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const index = focusedFanIndex(event.nativeEvent.contentOffset.x, layout.step, stacks.length);
    setFocusState(previous => previous.index === index && previous.count === stacks.length ? previous : {count: stacks.length, index});
  }
  function focus(ordinal: number) {
    scroll.current?.scrollTo({x: ordinal * layout.step, animated: !props.reduceMotion});
  }
  const fanHeight = cardWidth * 1.4 + 36;
  const focusedCard = stacks[focused];
  return <View style={[styles.hand, {height: fanHeight + 24}]}>
    {!stacks.length && <Text style={styles.empty}>Your hand is empty</Text>}
    <Animated.ScrollView ref={scroll} horizontal style={{height: fanHeight}} scrollEnabled={props.dragging === null} showsHorizontalScrollIndicator={false}
      bounces={false} decelerationRate="fast" snapToInterval={layout.step} scrollEventThrottle={16}
      onScroll={Animated.event([{nativeEvent: {contentOffset: {x: scrollX}}}], {useNativeDriver: true, listener: onScroll})}
      removeClippedSubviews={false} contentContainerStyle={{width: layout.width, height: fanHeight}}>
      {stacks.map(({key, ...item}, i) => <FanCard key={key} {...item} left={layout.cards[i].left} width={cardWidth}
        ordinal={i} step={layout.step} scrollX={scrollX} focused={focused} focus={focus} reduceMotion={props.reduceMotion}
        server={props.server} hidden={item.count === 0} start={props.start} move={props.move} end={props.end}
        cancel={props.cancel} inspect={props.inspect}/>)}
    </Animated.ScrollView>
    {!!focusedCard?.count && <View style={styles.caption}><Text numberOfLines={1} style={styles.captionName}>{focusedCard.card.name}</Text>
      {focusedCard.playable && <Text style={styles.playableLabel}>PLAYABLE</Text>}
      <Text style={styles.captionCount}>{focused + 1} / {stacks.length} stacks</Text></View>}
  </View>;
}

const styles = StyleSheet.create({
  // Transparent padding lets Core Animation filter the retina-resolution card
  // layer into the background as it rotates, including the rear copy of a stack.
  hand: {overflow: 'visible'}, card: {position: 'absolute', padding: 2}, face: {flex: 1, borderRadius: 5},
  stackUnder: {...StyleSheet.absoluteFill, left: -4, right: 6, top: -4, bottom: 6, borderRadius: 5, transform: [{rotate: '-2deg'}]},
  stackCount: {position: 'absolute', top: -14, right: 8, height: 22, minWidth: 28, paddingHorizontal: 7, borderRadius: 11, backgroundColor: '#203b51', alignItems: 'center', justifyContent: 'center', zIndex: 3},
  stackCountPlayable: {backgroundColor: '#1e5f64'}, stackCountText: {color: colors.white, fontSize: 12, fontWeight: '900'},
  playable: {shadowColor: colors.cyan, shadowOpacity: 0.65, shadowRadius: 12, shadowOffset: {width: 0, height: 0}},
  empty: {position: 'absolute', top: 40, left: 0, right: 0, textAlign: 'center', color: colors.muted, padding: 35, fontSize: 13},
  caption: {height: 24, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22},
  captionName: {color: colors.white, fontSize: 12, fontWeight: '800', flexShrink: 1}, captionCount: {color: colors.muted, fontSize: 10},
  playableLabel: {color: colors.cyan, fontSize: 9, fontWeight: '800', letterSpacing: 0.7},
});
