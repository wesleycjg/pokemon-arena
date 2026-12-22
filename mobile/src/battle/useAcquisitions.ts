import {useCallback, useEffect, useRef, useState} from 'react';
import type {Game} from '../types';
import {AcquisitionFeed, acquisitionMarker, type Arrival} from './acquisitions';

export function useAcquisitions(game: Game, me: number, room: string, connected: boolean) {
  const feed = useRef(new AcquisitionFeed());
  const marker = acquisitionMarker(game, me, room);
  const [state, setState] = useState<{marker: string; room: string; turn: number; queue: Arrival[]; focus: Arrival | null}>(() => ({marker, room, turn: game.turn, queue: [], focus: null}));
  useEffect(() => {
    const fresh = feed.current.observe(game, me, room, connected);
    setState(previous => {
      const reset = !connected || game.phase === 'SETUP' || previous.room !== room || game.turn < previous.turn;
      const queue = reset ? [] : fresh.length ? [...previous.queue, ...fresh] : previous.queue;
      return previous.marker === marker && queue === previous.queue ? previous : {...previous, marker, room, turn: game.turn, queue, focus: reset ? null : previous.focus};
    });
  }, [game, me, room, connected, marker]);
  const complete = useCallback((id: string) => setState(previous => ({...previous,
    focus: previous.queue.find(item => item.id === id) || previous.focus,
    queue: previous.queue.filter(item => item.id !== id),
  })), []);
  return {cue: state.queue[0] || null, focus: state.focus, complete,
    blocked: connected && (marker !== state.marker || state.queue.length > 0)};
}
