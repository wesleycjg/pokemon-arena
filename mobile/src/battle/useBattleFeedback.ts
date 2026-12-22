import {useCallback, useEffect, useRef, useState} from 'react';
import type {Game} from '../types';
import {BattleFeed, type BattleCue} from './feedback';

export function useBattleFeedback(game: Game, me: number, room: string, connected: boolean) {
  const feed = useRef(new BattleFeed());
  const [queue, setQueue] = useState<BattleCue[]>([]);
  useEffect(() => {
    const cues = feed.current.observe(game, me, room, connected);
    // Consume external server events after commit; changing the history during render is unsafe.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!connected || game.phase === 'SETUP') setQueue([]);
    else if (cues.length) setQueue(previous => [...previous.filter(cue => cue.kind === 'attack'), ...cues].slice(-4));
  }, [game, me, room, connected]);
  const complete = useCallback((id: string) => setQueue(previous => previous.filter(cue => cue.id !== id)), []);
  return {cue: queue[0] || null, complete};
}
