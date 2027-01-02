import {test} from 'node:test';
import assert from 'node:assert/strict';
import {COLLECTION_SERVICE,collectionOrigin,profileStorageKey,retiredArena} from '../src/collectionConnection.ts';
test('collection service is independent of the previous or scanned TV address',()=>{
 for(const previous of ['', 'http://192.168.0.235:3000','http://different-tv:3000'])assert.equal(collectionOrigin(previous),COLLECTION_SERVICE.origin);
});
test('fresh household profiles cannot accidentally reuse the old arena credentials',()=>{
 for(const previous of COLLECTION_SERVICE.previousOrigins)assert.notEqual(profileStorageKey(previous),profileStorageKey(COLLECTION_SERVICE.origin));
 assert.equal(retiredArena(COLLECTION_SERVICE.origin),false);assert.equal(retiredArena('http://different-tv:3000'),false);
 assert.ok(COLLECTION_SERVICE.previousOrigins.every(origin=>retiredArena(origin)));
});
