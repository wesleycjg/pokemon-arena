import {useCallback, useEffect, useRef, useState} from 'react';
import type {Game} from '../types';
import {BattleFeed, consumePresentation, completePresentation, initialPresentation, presentedBattle} from './feedback';

export function useBattleFeedback(game: Game, me: number, room: string, connected: boolean) {
  const feed = useRef(new BattleFeed());
  const [state, setState] = useState(() => initialPresentation(game, me, room, connected));
  useEffect(() => {
    const cues = feed.current.observe(game, me, room, connected);
    // Consume external server events after commit; changing the history during render is unsafe.
    setState(previous => consumePresentation(previous, game, me, room, connected, cues));
  }, [game, me, room, connected]);
  const complete = useCallback((id: string) => setState(previous => completePresentation(previous, id)), []);
  return {...presentedBattle(state, game, me, room, connected), complete};
}
