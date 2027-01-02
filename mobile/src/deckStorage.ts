import * as SecureStore from 'expo-secure-store';
export type SavedDeck={id:string;name:string;cards:string[]};
const INDEX='arena.decks.index.v1';
type Entry={id:string;version:string;chunks:number};
async function entries():Promise<Entry[]>{const raw=await SecureStore.getItemAsync(INDEX);return raw?JSON.parse(raw):[];}
export async function loadDecks():Promise<SavedDeck[]>{
 const list=await entries();return (await Promise.all(list.map(async e=>{try{let text='';for(let i=0;i<e.chunks;i++)text+=await SecureStore.getItemAsync(`arena.deck.${e.id}.${e.version}.${i}`)||'';return JSON.parse(text) as SavedDeck;}catch{return null;}}))).filter((d):d is SavedDeck=>!!d);
}
export async function saveDeck(deck:SavedDeck){
 const list=await entries(),old=list.find(e=>e.id===deck.id);if(!old&&list.length>=20)throw Error('You can save up to 20 decks. Edit an existing deck first.');
 const text=JSON.stringify(deck),version=Date.now().toString(36),chunks=Math.ceil(text.length/700);
 for(let i=0;i<chunks;i++)await SecureStore.setItemAsync(`arena.deck.${deck.id}.${version}.${i}`,text.slice(i*700,(i+1)*700));
 await SecureStore.setItemAsync(INDEX,JSON.stringify([...list.filter(e=>e.id!==deck.id),{id:deck.id,version,chunks}]));
 if(old)for(let i=0;i<old.chunks;i++)await SecureStore.deleteItemAsync(`arena.deck.${old.id}.${old.version}.${i}`).catch(()=>{});
}
