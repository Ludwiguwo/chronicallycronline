// Bundle just the site's static tables. No web app or root dependencies run in the companion.
import { build } from 'esbuild';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { mkdir, readdir, copyFile, writeFile } from 'node:fs/promises';

await build({
  stdin: { contents: `
    import { SPOTS } from '../src/grind/spots';
    import { drops, lootNames } from '../src/grind/rates';
    import { vendorItems } from '../src/grind/lootImport';
    import { REGIONS } from '../shared/types';
    export default {
      regions: REGIONS.filter(region => !region.code.startsWith('console_')),
      spots: SPOTS.map(({ id, name, area, price }) => ({ id, name, area, price, trashName: vendorItems[id], drops: drops(id) })),
      lootNames
    };
  `, resolveDir: process.cwd() },
  bundle: true, format: 'esm', outfile: 'data/catalog.js',
});
const { default: catalog } = await import('../data/catalog.js');
await mkdir('data/icons', { recursive: true });
// The site ships icons for only some of the names used for recognition.
const icons = new Set(await readdir('../public/bdo/grind'));
for (const id of Object.keys(catalog.lootNames)) {
  if (!icons.has(id + '.png')) continue;
  await copyFile('../public/bdo/grind/' + id + '.png', 'data/icons/' + id + '.png');
}

// Reuse the site's text monogram for the taskbar and Windows executable.
const canvas = createCanvas(256, 256);
canvas.getContext('2d').drawImage(await loadImage('../public/icon.svg'), 0, 0, 256, 256);
const png = canvas.toBuffer('image/png');
await writeFile('data/icon.png', png);
// One 256px PNG entry in an ICO directory. Zero denotes 256px.
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
header.writeUInt16LE(1, 10);
header.writeUInt16LE(32, 12);
header.writeUInt32LE(png.length, 14);
header.writeUInt32LE(header.length, 18);
await writeFile('data/icon.ico', Buffer.concat([header, png]));
