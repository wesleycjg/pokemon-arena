import {useCallback, useEffect, useRef, useState, type RefObject} from 'react';
import {Animated} from 'react-native';
import type {Card} from '../types';
import {smartDropTarget, type Rect} from './interaction';

type Point = {x: number; y: number};
type Drag = {card: Card; index: number; revision: number; targets: number[]; source: Rect; start: Point; pointer: Point;
  handStamp: string; reason: string; phase: 'moving' | 'returning' | 'submitting' | 'landing'};
type Options = {revision: number; connected: boolean; canStart: boolean; reduceMotion: boolean; handStamp: string;
  rootOrigin: RefObject<Point>; targetRects: RefObject<Map<number, Rect>>; prepare: () => void;
  cardAt: (index: number) => Card | undefined; targetsFor: (index: number) => number[]; reasonFor: (index: number) => string;
  play: (index: number, target: number, revision: number) => Promise<boolean>; reportError: (message: string) => void};

export function useCardDrag(options: Options) {
  const latest = useRef(options), current = useRef<Drag | null>(null), mounted = useRef(true);
  const [drag, setDrag] = useState<Drag | null>(null), [hover, setHover] = useState<number | null>(null);
  const [position] = useState(() => new Animated.ValueXY()), [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {latest.current = options;});
  const clear = useCallback((item: Drag) => {
    if (!mounted.current || current.current !== item) return;
    current.current = null; setDrag(null); setHover(null);
  }, []);
  const returnCard = useCallback(() => {
    const item = current.current;
    if (!item || item.phase === 'returning') return;
    item.phase = 'returning'; setDrag({...item}); setHover(null);
    position.stopAnimation(); scale.stopAnimation();
    const origin = latest.current.rootOrigin.current;
    const toValue = {x: item.source.x - origin.x, y: item.source.y - origin.y};
    if (latest.current.reduceMotion) {position.setValue(toValue); scale.setValue(1); clear(item); return;}
    // Keep the same card visible all the way back to its measured place in the fan.
    Animated.parallel([
      Animated.spring(position, {toValue, useNativeDriver: false, speed: 22, bounciness: 5}),
      Animated.spring(scale, {toValue: 1, useNativeDriver: false, speed: 22, bounciness: 0}),
    ]).start(({finished}) => {if (finished) clear(item);});
  }, [position, scale, clear]);
  useEffect(() => {
    const item = current.current;
    if (item && ((!options.connected && item.phase !== 'landing') ||
      (item.phase === 'moving' && item.revision !== options.revision))) returnCard();
  }, [options.revision, options.connected, returnCard]);
  useEffect(() => {mounted.current = true; return () => {
    mounted.current = false; current.current = null; position.stopAnimation(); scale.stopAnimation();
  };}, [position, scale]);

  function cardPoint(item: Drag, x: number, y: number): Point {
    return {x: item.source.x + item.source.width / 2 + x - item.pointer.x,
      y: item.source.y + item.source.height / 2 + y - item.pointer.y};
  }
  function targetAt(item: Drag, x: number, y: number) {
    const rects = latest.current.targetRects.current, board = rects.get(6);
    if (!board) return null;
    return smartDropTarget(cardPoint(item, x, y), item.start, board, item.targets.flatMap(id => {
      const rect = rects.get(id); return rect ? [{id, rect}] : [];
    }));
  }
  function start(index: number, x: number, y: number, source: Rect): boolean {
    const opts = latest.current, card = opts.cardAt(index);
    if (!card || !opts.canStart || current.current || !source.width || !source.height) return false;
    opts.prepare();
    const item: Drag = {card, index, revision: opts.revision, targets: opts.targetsFor(index), source,
      start: {x: source.x + source.width / 2, y: source.y + source.height / 2}, pointer: {x, y},
      handStamp: opts.handStamp, reason: opts.reasonFor(index), phase: 'moving'};
    position.stopAnimation(); scale.stopAnimation(); scale.setValue(1);
    position.setValue({x: source.x - opts.rootOrigin.current.x, y: source.y - opts.rootOrigin.current.y});
    current.current = item; setDrag(item); setHover(null); return true;
  }
  function move(x: number, y: number) {
    const item = current.current;
    if (!item || item.phase !== 'moving') return;
    const root = latest.current.rootOrigin.current;
    position.setValue({x: item.source.x - root.x + x - item.pointer.x, y: item.source.y - root.y + y - item.pointer.y});
    setHover(targetAt(item, x, y));
  }
  async function end(x: number, y: number) {
    const item = current.current;
    if (!item || item.phase !== 'moving') return;
    const opts = latest.current, target = targetAt(item, x, y);
    if (target === null || item.revision !== opts.revision) {
      if (item.reason && item.pointer.y - y >= 30) opts.reportError(item.reason);
      returnCard(); return;
    }
    item.phase = 'submitting'; setDrag({...item});
    let accepted = false;
    try {accepted = await opts.play(item.index, target, item.revision);}
    catch {opts.reportError('The move could not be completed. Please try again.');}
    if (!mounted.current || current.current !== item || item.phase !== 'submitting') return;
    if (!accepted) {returnCard(); return;}
    item.phase = 'landing'; setDrag({...item});
    const rect = latest.current.targetRects.current.get(target);
    if (opts.reduceMotion || !rect) {clear(item); return;}
    const root = latest.current.rootOrigin.current;
    Animated.parallel([
      Animated.timing(position, {toValue: {x: rect.x + rect.width / 2 - root.x - item.source.width / 2,
        y: rect.y + Math.min(rect.height, item.source.height) / 2 - root.y - item.source.height / 2}, duration: 180, useNativeDriver: false}),
      Animated.timing(scale, {toValue: Math.min(1, rect.width / item.source.width), duration: 180, useNativeDriver: false}),
    ]).start(({finished}) => {if (finished) clear(item);});
  }
  return {drag, hover, position, scale, start, move, end, cancel: returnCard};
}
