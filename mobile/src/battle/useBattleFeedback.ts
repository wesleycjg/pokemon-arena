import {useCallback, useEffect, useRef, useState} from 'react';
import type {Game} from '../types';
import {BattleFeed, battleMarker, choicesBlocked, enqueueCues, type BattleCue} from './feedback';

export function useBattleFeedback(game: Game, me: number, room: string, connected: boolean) {
  const feed = useRef(new BattleFeed());
  const marker = battleMarker(game, room);
  const [state, setState] = useState<{marker: string; queue: BattleCue[]}>(() => ({marker, queue: []}));
  useEffect(() => {
    const cues = feed.current.observe(game, me, room, connected);
    // Consume external server events after commit; changing the history during render is unsafe.
    setState(previous => {
      const queue = !connected || game.phase === 'SETUP' ? [] : enqueueCues(previous.queue, cues);
      return previous.marker === marker && queue === previous.queue ? previous : {marker, queue};
    });
  }, [game, me, room, connected, marker]);
  const complete = useCallback((id: string) => setState(previous => ({...previous, queue: previous.queue.filter(cue => cue.id !== id)})), []);
  return {cue: state.queue[0] || null, complete, blocksChoices: connected && choicesBlocked(state.marker, marker, state.queue)};
}
