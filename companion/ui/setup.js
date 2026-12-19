import { capture, isLegible, session } from '../app.js';
import { validCrop } from '../crop.js';

const byId = id => document.getElementById(id);
const setup = byId('setup');
const frame = byId('frame');
const selection = byId('selection');
const detail = byId('detail');
const fields = ['x', 'y', 'width', 'height'];
let video, origin, revision = 0;

function message(text) {
  byId('setupMessage').textContent = text;
  byId('setupMessage').hidden = !text;
}

function clearPreview() {
  revision++;
  origin = null;
  // Chromium pauses a media element on detach. The capture owner removes
  // it on release. Keep it mounted inside the closed dialog while running.
  video = null;
  detail.width = detail.height = 0;
  detail.hidden = selection.hidden = true;
  byId('result').textContent = '';
  byId('sources').replaceChildren();
  byId('sources').inert = false;
  byId('crop').hidden = true;
  byId('crop').inert = false;
  byId('picker').hidden = false;
  if (session.status !== 'running') capture.close();
}
// Invalidate outstanding source and OCR requests synchronously. A queued
// dialog close event could otherwise arrive after a pending Start finishes.
function closeSetup() {
  clearPreview();
  setup.close();
}
setup.oncancel = event => {
  event.preventDefault();
  closeSetup();
};

function previousCrop(video) {
  try {
    const saved = JSON.parse(localStorage.getItem('lastCrop'));
    if (saved?.width === video.videoWidth && saved.height === video.videoHeight && validCrop(saved.area)) {
      return saved.area;
    }
  } catch {
    // Missing or damaged convenience settings must never block a new crop.
  }
  return { x: 0, y: 0, width: 0, height: 0 };
}

async function showSources() {
  clearPreview();
  const request = revision;
  message('');
  byId('setupTitle').textContent = 'Choose a source';
  const sources = byId('sources');
  byId('refresh').disabled = true;
  sources.textContent = 'Looking for windows and displays...';
  try {
    const choices = await capture.sources();
    if (request !== revision) return;
    sources.textContent = choices.length ? '' : 'No sources found. Check screen sharing permissions and refresh.';
    for (const { id, name } of choices) {
      const row = document.createElement('button');
      row.textContent = name || 'Untitled window';
      row.onclick = async () => {
        sources.inert = true;
        byId('refresh').disabled = true;
        byId('setupTitle').textContent = 'Opening preview...';
        try {
          const preview = await capture.open(id);
          if (!setup.open || request !== revision) return;
          if (!preview) throw new Error(capture.error || 'Select the source again.');
          video = preview;
          video.id = 'preview';
          frame.prepend(video);
          byId('picker').hidden = true;
          byId('crop').hidden = false;
          byId('setupTitle').textContent = 'Live preview / Select item text';
          frame.focus();
          select(previousCrop(video));
        } catch (error) {
          if (request === revision) {
            showSources();
            message(error.message);
          }
        }
      };
      sources.append(row);
    }
  } catch (error) {
    if (request !== revision) return;
    sources.replaceChildren();
    message(error.message);
  } finally {
    if (request === revision) byId('refresh').disabled = false;
  }
}

export function chooseSource() {
  setup.showModal();
  showSources();
}
byId('cancel').onclick = closeSetup;
byId('refresh').onclick = byId('back').onclick = showSources;
window.addEventListener('sessionchange', () => {
  if (setup.open && video && !capture.preview && session.status !== 'running') {
    const reason = capture.error;
    showSources();
    message(reason || 'The source closed. Choose a window or display again.');
  }
});

const area = () => Object.fromEntries(fields.map(key => [key, byId(key).valueAsNumber]));
const startLabel = () => session.status === 'paused' ? 'Resume session' : 'Start session';
function select(crop) {
  for (const key of fields) byId(key).value = crop[key];
  update();
}
function update() {
  if (!video) return;
  const { videoWidth: w, videoHeight: h } = video;
  const { x, y, width, height } = area();
  const inside = Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 &&
    width > 0 && height > 0 && x + width <= w && y + height <= h;
  const valid = inside && validCrop({ width, height });
  selection.hidden = !inside;
  if (inside) Object.assign(selection.style, {
    left: x / w * 100 + '%', top: y / h * 100 + '%',
    width: width / w * 100 + '%', height: height / h * 100 + '%',
  });
  byId('start').disabled = true;
  byId('start').textContent = startLabel();
  byId('test').disabled = !valid;
  message('');
  detail.hidden = !valid;
  if (valid) {
    detail.width = width;
    detail.height = height;
    detail.getContext('2d').drawImage(video, x, y, width, height, 0, 0, width, height);
  }
  byId('result').textContent = valid
    ? width + ' x ' + height + ' px. Test this area to check the text.'
    : !width && !height ? 'Drag to select, or enter crop coordinates in source pixels.'
    : 'Select 100-1,400 px across and 18-1,000 px down inside the preview, up to 700,000 pixels.';
}
for (const key of fields) byId(key).oninput = update;

function point(event) {
  const box = frame.getBoundingClientRect();
  const relative = n => Math.min(1, Math.max(0, n));
  return {
    x: Math.round(relative((event.clientX - box.left) / box.width) * video.videoWidth),
    y: Math.round(relative((event.clientY - box.top) / box.height) * video.videoHeight),
  };
}
frame.onpointerdown = event => {
  if (event.button || !event.isPrimary) return;
  origin = point(event);
  frame.setPointerCapture(event.pointerId);
};
frame.onpointermove = event => {
  if (!origin || !event.isPrimary) return;
  const end = point(event);
  select({
    x: Math.min(origin.x, end.x), y: Math.min(origin.y, end.y),
    width: Math.abs(end.x - origin.x), height: Math.abs(end.y - origin.y),
  });
};
frame.onlostpointercapture = () => { origin = null; };
frame.onkeydown = event => {
  const axis = { ArrowLeft: 'x', ArrowRight: 'x', ArrowUp: 'y', ArrowDown: 'y' }[event.key];
  if (!axis || !video) return;
  event.preventDefault();
  const step = (event.ctrlKey ? 10 : 1) * (['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1);
  const crop = area();
  if (!crop.width || !crop.height) return select({ x: 0, y: 0, width: 250, height: 100 });
  const size = axis === 'x' ? 'width' : 'height';
  const field = event.shiftKey ? size : axis;
  const limit = (axis === 'x' ? video.videoWidth : video.videoHeight) - crop[event.shiftKey ? axis : size];
  crop[field] = Math.min(limit, Math.max(0, crop[field] + step));
  select(crop);
};

async function read(start) {
  const request = revision;
  const crop = area();
  const result = byId('result');
  byId('crop').inert = true;
  message('');
  try {
    if (start) {
      result.textContent = 'Reading the starting rows...';
      const prefs = { width: video.videoWidth, height: video.videoHeight, area: crop };
      await capture.start(crop);
      if (request !== revision) return;
      closeSetup();
      localStorage.setItem('lastCrop', JSON.stringify(prefs));
    } else {
      update();
      result.textContent = 'Reading the selected text...';
      const rows = await capture.test(crop);
      if (request !== revision) return;
      const count = rows.filter(isLegible).length;
      const lines = rows.map(row => row.item + ' x ' + (row.quantity ?? '?') + (isLegible(row) ? '' : ' (check)'));
      const advice = count === rows.length && count ? 'Check the names and amounts below.'
        : 'Try a tighter crop while full lines are visible. Unclear drops may be missed.';
      result.textContent = [count + ' readable. ' + advice, ...lines].join('\n');
      byId('start').textContent = count ? startLabel() : 'Start anyway';
      byId('start').disabled = false;
    }
  } catch (error) {
    if (request === revision) {
      result.textContent = '';
      message(error.message);
    }
  } finally {
    if (request === revision) byId('crop').inert = false;
  }
}
byId('test').onclick = () => read(false);
byId('start').onclick = () => read(true);
