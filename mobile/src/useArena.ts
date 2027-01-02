import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { io, Socket } from 'socket.io-client';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import type { Room, Session } from './types';
import {isNewMatch} from './battle/setupState';
import {retiredArena} from './collectionConnection';

const SESSION_KEY = 'arena.session.v1';
type Reply = { ok: boolean; error?: string; token?: string; code?: string };

export function normaliseServer(input: string) {
  const raw = input.trim();
  const url = new URL(/^https?:\/\//i.test(raw) ? raw : `http://${raw}`);
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) throw new Error('Enter the server address shown on the TV.');
  return url.origin;
}
export function parseJoinLink(link: string) {
  const url = new URL(link);
  if (url.protocol !== 'pokemonarena:' || url.hostname !== 'join') throw new Error('Scan the room code shown by Pokémon Arena.');
  const server = normaliseServer(url.searchParams.get('server') || '');
  const code = (url.searchParams.get('room') || '').toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(code)) throw new Error('This room code is not valid.');
  return { server, code };
}

export function useArena() {
  const [room, setRoom] = useState<Room | null>(null);
  const [boardKey, setBoardKey] = useState(0);
  const [server, setServer] = useState('');
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const roomRef = useRef<Room | null>(null);
  const busyRef = useRef(false);
  const pendingJoin = useRef<{event:'join'|'createPhone';payload:Record<string,string>} | null>(null);
  const phoneCreation = useRef<((room:Room|null)=>void)|null>(null);
  function finishPhoneCreation(next:Room|null){const resolve=phoneCreation.current;phoneCreation.current=null;resolve?.(next);}

  function rpc(socket: Socket, event: string, payload: object): Promise<Reply> {
    return new Promise((resolve, reject) => {
      socket.timeout(10000).emit(event, payload, (err: Error | null, reply: Reply) => {
        if (err) reject(new Error('Connection interrupted. Your seat will reconnect automatically.'));
        else if (!reply?.ok) reject(new Error(reply?.error || 'The move could not be completed.'));
        else resolve(reply);
      });
    });
  }
  async function forgetSeat() {
    finishPhoneCreation(null);
    socketRef.current?.removeAllListeners(); socketRef.current?.disconnect();
    socketRef.current = null; sessionRef.current = null; pendingJoin.current = null;
    roomRef.current = null; setRoom(null); setConnected(false); setBusy(false); busyRef.current = false;
    await SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {});
  }
  function connect(base: string) {
    socketRef.current?.removeAllListeners();
    socketRef.current?.disconnect();
    setConnected(false);
    setServer(base);
    const socket = io(base, { transports: ['websocket'], autoConnect: false, reconnection: true });
    socketRef.current = socket;
    socket.on('state', (next: Room) => {
      if (isNewMatch(roomRef.current, next)) {setBoardKey(key => key + 1); setError(null);}
      roomRef.current = next; setRoom(next); setConnected(true);
    });
    socket.on('seat-ended', (notice?:{reason?:string}) => {
      if(notice?.reason==='removed')setError('You were removed from the room. Your cards, decks and points are unchanged.');
      void forgetSeat();
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => { setConnected(false); setError('Cannot reach Arena. Check your internet or Wi-Fi connection and the server address.'); setBusy(false); busyRef.current = false; finishPhoneCreation(null); });
    socket.on('connect', async () => {
      setError(null);
      const creating=phoneCreation.current;let created:Room|null=null;
      try {
        if (sessionRef.current) await rpc(socket, 'resume', sessionRef.current);
        else if (pendingJoin.current) {
          const result = await rpc(socket, pendingJoin.current.event, pendingJoin.current.payload);
          if(socketRef.current!==socket)return;
          const session = { server: base, code: result.code!, token: result.token! };
          sessionRef.current = session;
          pendingJoin.current = null;
          try { await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session)); }
          catch { setError('Your seat is connected, but could not be saved. Keep the app open for this match.'); }
          created=roomRef.current;
        }
      } catch (e) {
        setError((e as Error).message);
        // Invalid sessions should return to Join; network timeouts retain the token.
        if ((e as Error).message.includes('expired') || (e as Error).message.includes('Room not found')) {
          sessionRef.current = null; setRoom(null); roomRef.current = null;
          await SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {});
        }
      } finally { setBusy(false); busyRef.current = false; if(creating&&phoneCreation.current===creating)finishPhoneCreation(created); }
    });
    socket.connect();
  }
  useEffect(() => {
    let alive = true;
    SecureStore.getItemAsync(SESSION_KEY).then(saved => {
      if (!alive || !saved) return;
      try {
        const session = JSON.parse(saved) as Session;
        if (!session.token || !session.code) return;
        session.server = normaliseServer(session.server);
        if(retiredArena(session.server)){void SecureStore.deleteItemAsync(SESSION_KEY);return;}
        sessionRef.current = session;
        connect(session.server);
      } catch { setError('Your previous room could not be restored. Join a new room.'); }
    }).catch(() => { if (alive) setError('Could not restore your last seat. You can still join a room.'); })
      .finally(() => { if (alive) setRestoring(false); });
    const subscription = AppState.addEventListener('change', status => {
      const socket = socketRef.current;
      if (status === 'active' && socket) {
        // Reconnect even if iOS suspended a socket without delivering its close event.
        socket.disconnect(); socket.connect();
      }
    });
    return () => { alive = false; subscription.remove(); socketRef.current?.removeAllListeners(); socketRef.current?.disconnect(); finishPhoneCreation(null); };
    // Session restore and lifecycle registration run once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function join(address: string, code: string, name: string, deck: string, profileToken?:string) {
    if (busyRef.current) return;
    try {
      const base = normaliseServer(address);
      if (!/^[A-Z2-9]{6}$/.test(code.trim().toUpperCase())) throw new Error('Enter the six-character room code.');
      if (!name.trim()) throw new Error('Enter your trainer name.');
      busyRef.current = true; setBusy(true); setError(null);
      const previous = pendingJoin.current?.payload;
      pendingJoin.current = {event:'join',payload:{ code: code.trim().toUpperCase(), name: name.trim(), deck, ...(profileToken?{profileToken}:{}),
        joinKey: previous?.code === code.trim().toUpperCase() && previous.name === name.trim() ? previous.joinKey : Crypto.randomUUID() }};
      sessionRef.current = null;
      connect(base);
    } catch (e) { setError((e as Error).message); busyRef.current = false; setBusy(false); }
  }
  function createPhone(address: string, profileToken?:string):Promise<Room|null> {
    if (busyRef.current || roomRef.current) return Promise.resolve(null);
    return new Promise(resolve=>{phoneCreation.current=resolve;try {
      const base=normaliseServer(address);
      if(!profileToken)throw new Error('Pair your trainer profile to play on this phone.');
      busyRef.current=true;setBusy(true);setError(null);
      const previous=pendingJoin.current;
      pendingJoin.current={event:'createPhone',payload:{profileToken,joinKey:previous?.event==='createPhone'?previous.payload.joinKey:Crypto.randomUUID()}};
      sessionRef.current=null;connect(base);
    } catch(e){setError((e as Error).message);busyRef.current=false;setBusy(false);finishPhoneCreation(null);}});
  }
  async function command(event: 'ready' | 'move' | 'rematch' | 'lobby' | 'configure' | 'demo' | 'concede' | 'leave' | 'profile' | 'challenge' | 'testDeck' | 'league' | 'opponent' | 'kick', payload: Record<string, unknown> = {}) {
    const socket = socketRef.current;
    if (busyRef.current || !socket?.connected) return false;
    if (event === 'move' && payload.type!=='presentationComplete' && payload.revision !== undefined && payload.revision !== roomRef.current?.revision) {
      setError('The board changed. Please try your move again.'); return false;
    }
    busyRef.current = true; setBusy(true); setError(null);
    try {
      await rpc(socket, event, event === 'move' || event === 'challenge' || event === 'testDeck' || event === 'league' || event === 'opponent' || event === 'kick' ? { ...payload,
        ...(event==='move'&&roomRef.current?.battlePresentation?.version===1?{presentationVersion:1}:{}),
        revision: payload.revision ?? roomRef.current?.revision, requestId: Crypto.randomUUID() } : payload);
      return true;
    } catch (e) { setError((e as Error).message); return false; }
    finally { busyRef.current = false; setBusy(false); }
  }
  async function leave() {
    if (roomRef.current?.phoneControls && !await command('leave')) return;
    await forgetSeat();
  }
  return { room, boardKey, server, connected, busy, restoring, error, setError, join, createPhone, command, leave };
}
