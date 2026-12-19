import { session, catalog, capture, save, reset, change, external, itemKey as key } from '../app.js';
import { chooseSource } from './setup.js';

const byId = id => document.getElementById(id);
const show = (id, visible) => byId(id).hidden = !visible;
const currentSpot = () => catalog.spots.find(spot => spot.id === session.spotId);
const vendor = () => session.items.find(row => key(row.item) === key(currentSpot().trashName));
const number = quantity => quantity.toLocaleString('en-US');
const iconIds = new Map(Object.entries(catalog.lootNames).map(([id, name]) => [key(name), id]));

function theme(light) {
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  byId('theme').querySelector('use').setAttribute('href', light ? '#moon' : '#sun');
  byId('theme').ariaLabel = light ? 'Switch to dark mode' : 'Switch to light mode';
  byId('theme').title = byId('theme').ariaLabel;
}
theme(localStorage.getItem('theme') === 'light');
byId('theme').onclick = () => {
  theme(document.documentElement.dataset.theme !== 'light');
  localStorage.setItem('theme', document.documentElement.dataset.theme);
};
for (const link of document.links) {
  link.onclick = event => {
    event.preventDefault();
    external(link.href);
  };
}

function feedback(message, error = false) {
  byId('feedback').textContent = message;
  byId('feedback').classList.toggle('error', error);
  show('feedback', Boolean(message));
}
function icon(name) {
  const box = document.createElement('span');
  box.className = 'icon';
  const id = iconIds.get(key(name));
  if (id) {
    const image = new Image();
    image.alt = '';
    image.src = '../data/icons/' + id + '.png';
    image.onerror = () => image.remove();
    box.append(image);
  }
  return box;
}

function example(spot) {
  byId('exampleSpot').textContent = spot.name;
  const labels = document.createElement('div');
  labels.className = 'example-crop';
  const icons = document.createElement('div');
  spot.drops.slice(0, 3).forEach(({ name }, index) => {
    const line = document.createElement('div');
    line.textContent = name + ' x ' + [2, 1, 5][index];
    labels.append(line);
    icons.append(icon(name));
  });
  byId('example').replaceChildren(icons, labels);
}

for (const { code, label } of catalog.regions) byId('region').add(new Option(label.replace(' (PC)', ''), code));
const spots = [...catalog.spots].sort((a, b) => a.name.localeCompare(b.name));
for (const { name, id } of spots) byId('spot').add(new Option(name, id));

byId('spot').onchange = () => {
  session.spotId = byId('spot').value;
  session.trashItem = vendor()?.item ?? null;
  change();
  if (session.items.length) feedback('Loot kept. Check the vendor item for this spot.');
};
byId('region').onchange = () => {
  session.region = byId('region').value;
  change();
};
byId('trash').onchange = () => {
  session.trashItem = byId('trash').value || null;
  change();
};

function renderRow(entry, review, running) {
  const { item, quantity } = entry;
  const row = document.createElement('div');
  row.className = 'entry';
  const label = document.createElement('div');
  label.textContent = item || 'Unknown item';
  if (review || item === session.trashItem) {
    const tag = document.createElement('small');
    tag.textContent = !review ? 'Trash loot' : quantity === null ? 'Unreadable amount' : 'Low confidence';
    label.append(tag);
  }
  const amount = document.createElement('strong');
  amount.textContent = quantity === null ? '?' : number(quantity);
  row.append(icon(item), label, amount);
  if (!running) {
    const button = document.createElement('button');
    button.textContent = review ? 'Review' : 'Edit';
    button.title = button.textContent + ' ' + item;
    button.onclick = () => edit(entry, review);
    row.append(button);
  }
  return row;
}

function tick() {
  const ms = session.elapsedMs;
  const seconds = Math.floor(ms / 1000);
  byId('elapsed').textContent = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(v => String(v).padStart(2, '0')).join(':');
  const trash = session.items.find(row => session.trashItem === row.item);
  const rate = trash && ms ? trash.quantity * currentSpot().price * (3600000 / ms) : null;
  byId('rate').textContent = rate ? number(Math.round(rate)) : '-';
}

let lastRender;
function render() {
  const { status, region, spotId, review, items, trashItem } = session;
  const running = status === 'running';
  const paused = status === 'paused';
  const stopped = status === 'stopped';
  byId('status').classList.toggle('on', running);
  byId('status').textContent = running ? 'Capture on' : paused ? 'Paused / Capture off' : 'Capture off';
  tick();
  if (capture.error) feedback(capture.error, true);
  else if (running) feedback(capture.info);
  else if (paused) feedback('Paused. Choose a source to resume. Rows already on screen will be skipped.');
  else feedback('');

  // Capture status changes much more often than the tally.
  const signature = JSON.stringify([status, region, spotId, items, review, trashItem]);
  if (signature === lastRender) return;
  lastRender = signature;
  byId('spot').value = spotId;
  byId('region').value = region;
  byId('region').disabled = byId('spot').disabled = running;
  show('connect', !(running || stopped));
  byId('connect').querySelector('span').textContent = paused ? 'Resume' : 'Choose source';
  show('pause', running);
  show('stop', running || paused);
  show('reset', stopped);
  show('save', stopped);
  byId('save').disabled = Boolean(review.length);
  const idle = status === 'idle';
  show('intro', idle);
  show('privacy', idle);
  show('session', !idle);
  if (idle) return example(currentSpot());

  show('pending', review.length > 0);
  byId('pendingCount').textContent = '(' + review.length + ')';
  byId('reviewHelp').textContent = running
    ? 'Not counted. Pause or stop to review these reads.'
    : 'Not counted. Correct each read or dismiss it before exporting.';
  byId('reviews').replaceChildren(...review.map(row => renderRow(row, true, running)));
  show('add', !running);
  show('empty', !items.length);
  byId('items').replaceChildren(...items.map(row => renderRow(row, false, running)));
  byId('editHelp').textContent = running
    ? 'Pause or stop to edit the tally and assign trash.'
    : 'Check for missed or rare-only drops. Assign trash before exporting to the website.';
  byId('vendor').textContent = 'Expected item is ' + currentSpot().trashName + '.';
  byId('trash').disabled = running || !items.length;
  byId('trash').replaceChildren(new Option('Choose an item', ''), ...items.map(({ item }) => new Option(item, item)));
  byId('trash').value = trashItem || '';
  const trash = items.find(row => trashItem === row.item);
  byId('count').textContent = trash ? number(trash.quantity) : '-';
  byId('price').textContent = number(currentSpot().price);
}

function edit(entry, review) {
  const editor = byId('editor');
  const item = byId('item');
  const quantity = byId('quantity');
  const original = !review && entry;
  const other = () => session.items.find(row => row !== original && key(row.item) === key(item.value));
  byId('editTitle').textContent = review ? 'Review read' : entry ? 'Edit tally' : 'Add item';
  byId('reason').textContent = review ? 'Verify the item and quantity. This read has not been counted.' : '';
  item.value = entry?.item || '';
  quantity.value = entry?.quantity ?? '';
  const names = new Set([...session.items.map(row => row.item), currentSpot().trashName, ...currentSpot().drops.map(d => d.name),
    ...Object.values(catalog.lootNames)]);
  byId('names').replaceChildren(...Array.from(names, name => new Option(name, name)));

  function check() {
    const name = item.value.trim();
    const count = Number(quantity.value);
    const match = other();
    let error = '';
    if (!name || name.length > 80 || /[\p{Cc}\p{Cf}\p{Cs}]/u.test(name))
      error = 'Use an item name of 1 to 80 visible characters.';
    else if (!/^\d+$/.test(quantity.value) || count < 1 || count > 1000000)
      error = 'Enter a whole quantity from 1 to 1,000,000.';
    else if (match && match.quantity + count > 1000000)
      error = 'The combined count would exceed 1,000,000.';
    byId('apply').disabled = Boolean(error);
    byId('apply').textContent = match ? 'Merge counts' : original ? 'Save changes' : 'Add to tally';
    byId('editInfo').textContent = error || (match
      ? 'New total for ' + match.item + ' will be ' + number(match.quantity + count) + '.' : '');
    return !error;
  }
  function finish() {
    if (review) session.review.splice(session.review.indexOf(entry), 1);
    editor.close();
    change();
  }
  item.oninput = quantity.oninput = check;
  show('remove', Boolean(entry));
  byId('remove').textContent = review ? 'Dismiss read' : 'Remove item';
  byId('remove').onclick = () => {
    if (original) {
      if (session.trashItem === entry.item) session.trashItem = null;
      session.items.splice(session.items.indexOf(entry), 1);
    }
    finish();
  };
  byId('editForm').onsubmit = event => {
    event.preventDefault();
    if (!check()) return;
    const match = other();
    const amount = Number(quantity.value);
    const name = match?.item || item.value.trim();
    if (original && session.trashItem === original.item && key(name) !== key(original.item)) session.trashItem = null;
    else if (original && session.trashItem === original.item) session.trashItem = name;
    if (match) {
      match.quantity += amount;
      if (original) session.items.splice(session.items.indexOf(original), 1);
    } else if (original) {
      Object.assign(original, { item: name, quantity: amount });
    } else {
      session.items.push({ item: name, quantity: amount });
    }
    session.trashItem ??= vendor()?.item ?? null;
    finish();
  };
  check();
  editor.showModal();
  (item.value ? quantity : item).select();
}

async function exportLoot() {
  byId('confirm').close();
  byId('save').disabled = true;
  try {
    const saved = await save();
    feedback(saved ? 'Saved. Open the JSON file in the website grind log to check prices and save the session.' : 'Export canceled.');
  } catch (error) {
    feedback(error.message, true);
  } finally {
    byId('save').disabled = false;
  }
}
function confirmAction(resetSession) {
  byId('confirmTitle').textContent = resetSession ? 'Start a new session?' : 'No trash assigned';
  byId('confirmInfo').textContent = resetSession
    ? 'This clears the current tally and any unresolved reads. Export first to keep a copy.'
    : 'All items will be listed as drops with zero trash. Cancel to choose a vendor item.';
  show('confirmReset', resetSession);
  show('confirmSave', !resetSession);
  byId('confirm').showModal();
}
byId('cancelEdit').onclick = () => byId('editor').close();
byId('add').onclick = () => edit(null, false);
byId('connect').onclick = chooseSource;
byId('pause').onclick = () => capture.pause();
byId('stop').onclick = () => capture.stop();
byId('save').onclick = () => session.trashItem || !session.items.length ? exportLoot() : confirmAction(false);
byId('reset').onclick = () => confirmAction(true);
byId('confirmReset').onclick = () => {
  byId('confirm').close();
  reset();
};
byId('confirmSave').onclick = exportLoot;
byId('keep').onclick = () => byId('confirm').close();
window.addEventListener('sessionchange', render);
render();
setInterval(() => { if (session.status === 'running') tick(); }, 1000);
