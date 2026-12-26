// Public Pokémon card-back artwork, downloaded locally like the arena's card scans.
const {mkdir, writeFile} = require('node:fs/promises');
const path = require('node:path');
async function main() {
  const response = await fetch('https://tcg.pokemon.com/assets/img/global/tcg-card-back-2x.jpg', {signal: AbortSignal.timeout(20000)});
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw new Error(`Card back: HTTP ${response.status}`);
  await mkdir(path.join(__dirname, 'assets'), {recursive: true});
  await writeFile(path.join(__dirname, 'assets/card-back.jpg'), Buffer.from(await response.arrayBuffer()));
  console.log('Saved the Pokémon card back for offline play.');
}
main().catch(error => {console.error(error.message); process.exitCode = 1;});
