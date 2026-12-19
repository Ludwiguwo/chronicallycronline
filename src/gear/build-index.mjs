// Run with node from any directory after regenerating the PC catalog.
// Keep the full database lazy. Restore, Market and the dashboard only need
// slot, class, exact listing identities and the six stored stat fields.
import { readFileSync, writeFileSync } from 'node:fs';

const json = readFileSync(new URL('./data/equipment.json', import.meta.url));
const { items, curves, caphras } = JSON.parse(json);
const labels = [];
const rows = curves.map(curve => {
  const pattern = curve.map(t => t.label).join(',');
  if (!labels.includes(pattern)) labels.push(pattern);
  return [labels.indexOf(pattern), ...curve.map(({ level, ap, aap, dp, all, monster, dr, caphras }, i) => {
    if (level !== i) throw new Error('Non-contiguous equipment levels');
    return [ap, aap, dp, all, monster, dr, caphras ?? -1];
  })];
});
const index = {
  labels,
  items: Object.fromEntries(items.map(({ id, name, slot, curve, classes, market, variant }) =>
    [id, [name, slot, curve, classes, market, variant ?? '']])),
  rows,
  steps: caphras.map(steps => steps.map(({ level, ap, aap, dp }, i) => {
    if (level !== i + 1) throw new Error('Non-contiguous Caphras levels');
    return [ap, aap, dp];
  })),
};
const content = JSON.stringify(index) + '\n';
writeFileSync(new URL('./identity.json', import.meta.url), content);
console.log(Buffer.byteLength(content), 'bytes of', json.length);
