import { DAY, exportLoot, fresh, record, recover } from './session.js';
import { isBlack, pixels } from './crop.js';
import { createTracker } from './recognition/tracker.js';

export { isLegible } from './recognition/tracker.js';
export { catalog, itemKey } from './session.js';
export const external = url => window.loot.external(url);

const key = 'loot-draft-v1';
let warning = '';
let draft = fresh();
try {
  const saved = localStorage.getItem(key);
  if (saved) draft = recover(JSON.parse(saved));
} catch {
  warning = 'Previous draft unavailable. Check your last export.';
}
let banked = draft.elapsedMs;
let started = null;
export const session = {
  ...draft,
  get elapsedMs() {
    return Math.min(DAY, banked + (started === null ? 0 : Math.floor(performance.now() - started)));
  },
};

function announce() {
  window.dispatchEvent(new Event('sessionchange'));
}

export function change() {
  try {
    localStorage.setItem(key, JSON.stringify(session));
  } catch {
    warning = 'Local draft could not be saved. Export before closing.';
  }
  announce();
}

export async function save() {
  exportLoot(session); // Report actionable errors before opening the native save dialog.
  return window.loot.save({ ...session });
}

export function reset() {
  capture.close();
  const next = fresh(session.region, session.spotId);
  banked = 0;
  delete next.elapsedMs;
  Object.assign(session, next);
  warning = '';
  change();
}

const canvas = document.createElement('canvas');
let video;
let generation = 0;
let timer;
let dayLimit;
let info = '';
let error = '';

function release() {
  generation++;
  clearTimeout(timer);
  clearTimeout(dayLimit);
  if (video) {
    for (const track of video.srcObject.getTracks()) track.stop();
    video.srcObject = null;
    video.remove();
    video = null;
  }
  canvas.width = canvas.height = 0;
  info = '';
}

function finish(status, message = '') {
  banked = session.elapsedMs;
  started = null;
  release();
  session.status = status;
  error = message;
  change();
}

function lost(message) {
  finish(session.status === 'running' ? 'paused' : session.status, message);
}

async function open(id) {
  if (session.status === 'running') throw new Error('Pause before changing the source.');
  release();
  error = '';
  const token = generation;
  try {
    await window.loot.select(id);
    if (token !== generation) return;
    const stream = await navigator.mediaDevices.getDisplayMedia({ audio: false, video: { frameRate: 4 } });
    if (token !== generation) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    const preview = document.createElement('video');
    video = preview;
    preview.muted = true;
    preview.srcObject = stream;
    const [track] = stream.getVideoTracks();
    const ended = () => {
      if (token === generation) lost('Source lost. Restore the window and select it again. Check for missed drops.');
    };
    track.addEventListener('ended', ended);
    track.addEventListener('mute', ended);
    preview.addEventListener('error', ended);
    preview.addEventListener('pause', ended);
    await preview.play();
    if (token !== generation) return;
    const { videoWidth, videoHeight } = preview;
    preview.addEventListener('resize', () => {
      if (token === generation && (preview.videoWidth !== videoWidth || preview.videoHeight !== videoHeight)) {
        lost('The source size changed. Select the item area again.');
      }
    });
    return preview;
  } catch {
    if (token !== generation) return;
    release();
    throw new Error('Could not open the source. Check screen sharing permissions, restore the window and try again.');
  }
}

async function read(crop) {
  if (!video || video.readyState < 2) throw new Error('Source unavailable. Select the window again.');
  const frame = pixels(video, crop, canvas);
  if (isBlack(frame)) throw new Error('The crop is black. Restore the window and check the selection.');
  return window.loot.read(frame);
}

function samePixels(first, second) {
  for (let i = 0; i < first.length; i++) {
    if (first[i] !== second[i]) return false;
  }
  return true;
}

async function start(crop) {
  if (session.status === 'running' || session.status === 'stopped') throw new Error('Start a new session first.');
  const token = generation;
  const tracker = createTracker();
  const area = { ...crop };
  const existing = await read(area);
  if (token !== generation) return;
  tracker.push(existing);
  session.status = 'running';
  started = performance.now();
  dayLimit = setTimeout(() => finish('stopped', 'Reached the 24-hour session limit.'), DAY - banked);
  info = 'Watching for new drops. Existing rows skipped.';
  change();

  // At most one OCR job and two reads per second. A late result after pause,
  // cancellation, or source loss belongs to a different generation.
  let previous;
  let previousRows = existing;
  let lastFrame = performance.now();
  async function scan() {
    const now = performance.now();
    try {
      const current = pixels(video, area, canvas);
      if (isBlack(current)) return lost('The log went black. Restore the window, resume and check for missed drops.');
      if (previous && samePixels(current.rgba, previous)) {
        // Refresh the time of the last sighting even if OCR can be skipped.
        tracker.push(previousRows, now);
        if (now - lastFrame > 30_000 && !info.startsWith('Unchanged')) {
          info = 'Unchanged for 30 seconds. Check that the log is visible.';
          announce();
        }
      } else {
        const rows = await window.loot.read(current);
        if (token !== generation) return;
        previous = current.rgba;
        previousRows = rows;
        lastFrame = now;
        const result = tracker.push(rows, now);
        const before = info;
        info = rows.length ? 'Reading the selected item log.' : 'Waiting for visible item text.';
        if (result.accepted.length || result.review.length) {
          record(session, result);
          // Stop a misplaced or very noisy crop from filling the draft indefinitely.
          if (session.review.length >= 100 || session.items.length >= 100) {
            return lost('Large backlog. Review the tally and check the crop before resuming.');
          }
          change();
        } else if (info !== before) announce();
      }
    } catch (reason) {
      if (token === generation) lost(reason.message + ' Resume to retry.');
      return;
    }
    if (token === generation) timer = setTimeout(scan, Math.max(100, 500 - (performance.now() - now)));
  }
  timer = setTimeout(scan, 500);
}

export const capture = {
  get info() { return info; },
  get error() { return error || warning; },
  get preview() { return video ?? null; },
  sources: () => window.loot.sources(),
  open, start, test: read,
  pause: () => finish('paused'),
  stop: () => finish('stopped'),
  close() {
    if (session.status === 'running') finish('paused');
    else release();
    error = '';
  },
};

window.loot.onSuspend(() => { if (video) lost('Screen sharing ended. Select the source again to continue.'); });
window.addEventListener('pagehide', () => capture.close());
setInterval(() => { if (session.status === 'running') change(); }, 10_000);
