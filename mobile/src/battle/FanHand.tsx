import { useEffect, useMemo, useRef } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Card } from '../types';
import { fanLayout } from './interaction';
import { CardArt, colors } from './visuals';

type HandCard = {card: Card; index: number; playable: boolean; draggable: boolean};
type Gestures = {start: (index: number, x: number, y: number) => void; move: (x: number, y: number) => void;
  end: (x: number, y: number) => void; cancel: () => void; inspect: (index: number) => void};

function FanCard(props: HandCard & Gestures & {server: string; hidden: boolean; left: number; top: number; rotation: number; width: number}) {
  const latest = useRef(props);
  useEffect(() => { latest.current = props; });
  // PanResponder stores these callbacks; refs are read only when a touch event fires.
  // eslint-disable-next-line react-hooks/refs
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => latest.current.draggable && Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 0.7,
    onPanResponderGrant: (e) => latest.current.start(latest.current.index, e.nativeEvent.pageX, e.nativeEvent.pageY),
    onPanResponderMove: (_, g) => latest.current.move(g.moveX, g.moveY),
    onPanResponderRelease: (e) => latest.current.end(e.nativeEvent.pageX, e.nativeEvent.pageY),
    onPanResponderTerminate: () => latest.current.cancel(),
    onPanResponderTerminationRequest: () => false,
  }), []);
  return <View {...pan.panHandlers} style={[styles.card, {left: props.left, top: props.top, width: props.width,
    height: props.width * 1.4, transform: [{rotate: `${props.rotation}deg`}], opacity: props.hidden ? 0 : 1}]}>
    <Pressable onPress={() => props.inspect(props.index)} disabled={props.hidden} accessibilityRole="button"
      accessibilityLabel={`${props.card.name}${props.playable ? ', playable' : ''}. Tap to inspect or swipe up to drag.`}
      style={[styles.face, props.playable && styles.playable]}>
      <CardArt card={props.card} server={props.server}/>
      {props.playable && <View style={styles.notch}/>}
    </Pressable>
  </View>;
}

export function FanHand(props: Gestures & {cards: HandCard[]; width: number; server: string; dragging: number | null; compact: boolean}) {
  const cardWidth = props.compact ? 94 : 108;
  const layout = fanLayout(props.cards.length, props.width, cardWidth);
  return <View style={[styles.hand, {height: cardWidth * 1.4 + 34}]}>
    {!props.cards.length && <Text style={styles.empty}>Your hand is empty</Text>}
    <ScrollView horizontal scrollEnabled={props.dragging === null} showsHorizontalScrollIndicator={false}
      removeClippedSubviews={false} contentContainerStyle={{width: layout.width, height: cardWidth * 1.4 + 32}}>
      {props.cards.map((item, i) => <FanCard key={`${item.index}-${item.card.fullName}`} {...item} {...layout.cards[i]} width={cardWidth}
        server={props.server} hidden={props.dragging === item.index} start={props.start} move={props.move} end={props.end}
        cancel={props.cancel} inspect={props.inspect}/>)}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  hand: {overflow: 'visible'}, card: {position: 'absolute', padding: 2}, face: {flex: 1, borderRadius: 7, borderWidth: 2, borderColor: '#7890a2',
    shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 7, shadowOffset: {width: 0, height: 3}},
  playable: {borderColor: colors.cyan, shadowColor: colors.cyan, shadowOpacity: 0.9, shadowRadius: 8},
  notch: {position: 'absolute', top: -8, left: '40%', width: '20%', height: 6, borderRadius: 4, backgroundColor: colors.cyan},
  empty: {textAlign: 'center', color: colors.muted, padding: 35, fontSize: 13},
});
