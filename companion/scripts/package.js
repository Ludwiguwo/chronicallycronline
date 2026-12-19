import { packager } from '@electron/packager';
import './catalog.js';

const out = process.argv[2] || 'build';
const paths = await packager({
  dir: '.', out, name: 'Cronline Loot', executableName: 'cronline-loot',
  platform: ['linux', 'win32'], arch: 'x64', overwrite: true, icon: 'data/icon.ico',
  // Keep the worker script, trained data, and WASM directly addressable.
  asar: false,
  ignore: [
    /^\/(?:build|test|verify|scripts|\.git)(?:\/|$)/, /\.test\.js$/,
    /^\/start\.(?:sh|cmd)$/,
    /^\/recognition\/samples\.js$/, /^\/node_modules\/@tesseract\.js-data\/eng\/4\.0\.0\//,
    /^\/node_modules\/tesseract\.js-core\/.*\.wasm\.js$/,
  ],
});
for (const path of paths) console.log(path);
