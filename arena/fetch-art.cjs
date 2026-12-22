const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const { DECKS } = require('./engine.cjs');
const species = { Charmander: 4, Charmeleon: 5, Ponyta: 77, Growlithe: 58, Magmar: 126,
  Squirtle: 7, Wartortle: 8, Seel: 86, Dewgong: 87, Staryu: 120 };
async function main() {
  const directory = path.join(__dirname, 'public', 'art');
  await mkdir(directory, { recursive: true });
  const files = [
    ...[...new Set(DECKS.flatMap(d => d.cards))].map(name => ({ name: `${name}.jpg`, url: `https://ptcg.ryuu.eu/scans/BS/${encodeURIComponent(name)}.jpg` })),
    ...Object.entries(species).map(([name, id]) => ({ name: `${name}.png`, url: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png` }))
  ];
  let failed = 0;
  for (const file of files) {
    try {
      const response = await fetch(file.url, { signal: AbortSignal.timeout(20000) });
      if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw new Error(`HTTP ${response.status}`);
      await writeFile(path.join(directory, file.name), Buffer.from(await response.arrayBuffer()));
      console.log(`Saved ${file.name}`);
    } catch (error) { failed++; console.error(`${file.name}: ${error.message}`); }
  }
  if (failed) { console.error(`${failed} images unavailable. Text cards still work; rerun to retry.`); process.exitCode = 1; }
}
main();
