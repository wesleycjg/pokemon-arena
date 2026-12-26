// The household service runs independently of the TV and never follows a scan.
export const COLLECTION_SERVICE = {
  origin: 'https://arena.wgdigital.net',
  previousOrigins: ['http://192.168.0.235:3000','http://192.168.0.81:3000'],
};
export const LAST_COLLECTION_SERVER = 'arena.collection.last-server';
export const profileStorageKey = (origin: string) => `arena.profile.${Array.from(origin).map(c=>c.charCodeAt(0).toString(16)).join('')}`;
export const collectionOrigin = (saved: string, service=COLLECTION_SERVICE) => service.origin || saved;
export const retiredArena = (origin:string, service=COLLECTION_SERVICE) => !!service.origin && origin!==service.origin && service.previousOrigins.includes(origin);
