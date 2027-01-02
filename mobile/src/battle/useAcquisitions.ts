import {useCallback, useState} from 'react';
import type {Game} from '../types';
import {arrivalCues, pendingHandIndices, type Arrival} from './acquisitions';

type State = {game: Game; room: string; connected: boolean; queue: Arrival[]; focus: Arrival | null};

export function useAcquisitions(game: Game, me: number, room: string, connected: boolean) {
  const [state, setState] = useState<State>(() => ({game, room, connected, queue: [], focus: null}));
  if (state.game !== game || state.room !== room || state.connected !== connected) {
    const reset = !connected || !state.connected || game.phase === 'SETUP' || state.room !== room || game.turn < state.game.turn;
    const fresh = reset ? [] : arrivalCues(state.game, game, me, room);
    // Synchronise before React commits the new hand, so incoming artwork never
    // flashes into view during the frame before an effect builds the queue.
    setState({...state, game, room, connected, queue: reset ? [] : [...state.queue, ...fresh], focus: reset ? null : state.focus});
  }
  const complete = useCallback((id: string) => setState(previous => ({...previous,
    focus: previous.queue.find(item => item.id === id) || previous.focus,
    queue: previous.queue.filter(item => item.id !== id),
  })), []);
  return {cue: state.queue[0] || null, focus: state.focus, complete,
    hiddenIndices: pendingHandIndices(state.queue, game.players.find(player => player.id === me)?.hand),
    blocked: connected && (state.game !== game || state.queue.length > 0)};
}
