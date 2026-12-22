export type Card = {
  name: string; fullName: string; kind: 'POKEMON' | 'ENERGY' | 'TRAINER';
  stage?: string; evolvesFrom?: string; hp?: number; types: string[];
  attacks: { name: string; damage: string; text: string; cost: string[] }[];
  text: string; retreat: number; weakness: string[];
};
export type Slot = { card: Card | null; hp: number; damage: number; energy: Card[]; conditions: string[] };
export type Player = { id: number; name: string; active: Slot; bench: Slot[]; hand?: Card[];
  handCount: number; deckCount: number; prizes: number; discard: Card[] };
export type Target = { player: number; slot: number; index: number };
export type Choice = { value: number | Target; label: string; card?: Card | null };
export type Prompt = { id: number; type: string; message: string; min: number; max: number;
  allowCancel: boolean; options: Choice[]; cards: Card[]; cost: string[] };
export type Game = { phase: string; turn: number; activePlayer: number; winner: number | 'draw' | null;
  legalMoves?: { plays: {handIndex: number; slots: number[]}[]; attacks: string[]; retreat: number[]; canPass: boolean };
  players: Player[]; prompts: Prompt[]; waitingFor: number[]; logs: {id:number; kind:string; text:string}[] };
export type Room = { code: string; role: 'player' | 'host'; playerId: number; revision: number; hostOnline: boolean;
  players: {id:number; name:string; deck:string; ready:boolean; online:boolean}[]; game: Game | null };
export type Session = { server: string; code: string; token: string };
