// Linux only. Start a private X server, session and profile. Never use the caller's display.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { _electron as electron } from 'playwright-core';

// Add --scaled to repeat the run at 125% display scaling.
const scaled = process.argv.includes('--scaled');
const home = await mkdtemp(join(tmpdir(), 'cronline-smoke-'));
const cookie = randomBytes(16).toString('hex');
const env = {
  PATH: process.env.PATH, HOME: home, XAUTHORITY: join(home, '.Xauthority'), XDG_RUNTIME_DIR: home,
  XDG_SESSION_TYPE: 'x11', LANG: 'en_US.UTF-8', DBUS_SESSION_BUS_ADDRESS: 'unix:path=' + join(home, 'no-bus'),
};
function authorize(display) {
  execFileSync('xauth', ['source', '-'], { env, input: 'add ' + display + ' . ' + cookie + '\n' });
}

let server, wm, app, page;
try {
  await writeFile(env.XAUTHORITY, '', { mode: 0o600 });
  authorize(':0'); // Seed the server cookie before the assigned display number is known.
  server = spawn('Xvfb', ['-displayfd', '3', '-screen', '0', scaled ? '2400x1500x24' : '1900x1080x24', '-nolisten', 'tcp', '-auth', env.XAUTHORITY],
    { env, stdio: ['ignore', 'ignore', 'inherit', 'pipe'] });
  const number = await new Promise((ok, fail) => {
    server.on('error', fail);
    server.on('exit', () => fail(new Error('Xvfb failed to start')));
    server.stdio[3].once('data', data => ok(data.toString().trim()));
  });
  assert.match(number, /^\d+$/);
  env.DISPLAY = ':' + number;
  authorize(env.DISPLAY);
  // Chromium enumerates windows through the window manager.
  wm = spawn('fluxbox', [], { env, stdio: 'ignore' });
  await new Promise((ok, fail) => wm.once('error', fail).once('spawn', ok));
  await run();
} catch (error) {
  if (page && !page.isClosed()) {
    console.error(await page.locator('#status, #feedback, #result, #setupMessage, #items, #reviews').allTextContents());
  }
  throw error;
} finally {
  await app?.close();
  wm?.kill();
  server?.kill();
  await rm(home, { recursive: true, force: true });
}

async function launch() {
  const binary = process.argv.slice(2).find(arg => arg !== '--scaled');
  const executablePath = binary ? resolve(binary) : undefined;
  app = await electron.launch({
    executablePath, env, chromiumSandbox: true, cwd: resolve(import.meta.dirname, '..'),
    args: ['--ozone-platform=x11', '--disable-gpu', '--user-data-dir=' + join(home, 'profile'),
      ...(scaled ? ['--force-device-scale-factor=1.25'] : []), ...(executablePath ? [] : ['.'])],
  });
  page = await app.firstWindow();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => console.error(error));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setPosition(20, 20));
  await page.waitForSelector('#spot option', { state: 'attached' });
}

// A separate native window on the virtual desktop. Only the text changes.
// Real source enumeration, media stream, crop, OCR, tally, persistence and export.
async function fixture() {
  await app.evaluate(async ({ BrowserWindow }) => {
    const source = new BrowserWindow({ frame: false, x: 1220, y: 20, width: 580, height: 340 });
    await source.loadURL('data:text/html,<title>Simulated pickups</title><body style="margin:0;background:rgb(40,40,40);color:white;font:24px/46px sans-serif;white-space:pre;padding:40px">');
  });
  const source = app.windows().at(-1);
  return (...lines) => source.evaluate(text => { document.body.textContent = text; }, lines.join('\n'));
}

async function selectWindow() {
  await page.click('#connect');
  await page.locator('#sources button').filter({ hasText: 'Simulated pickups' }).click();
}

async function choose() {
  await selectWindow();
  await page.waitForSelector('#frame video');
  return page.locator('#frame video').evaluateHandle(video => video.srcObject.getVideoTracks()[0]);
}

async function start() {
  const track = await choose();
  const box = await page.locator('#frame video').boundingBox();
  await page.mouse.move(box.x + box.width * 0.04, box.y + box.height * 0.05);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.92, box.y + box.height * 0.93, { steps: 10 });
  await page.mouse.up();
  await page.click('#test');
  await page.waitForSelector('#start:enabled');
  assert.match(await page.innerText('#result'), /[1-9] readable/);
  await page.click('#start');
  await page.waitForSelector('#pause');
  return track;
}

async function state() {
  return page.evaluate(async () => {
    const { session } = await import('../app.js');
    return { ...session };
  });
}
async function waitForQuantity(item, quantity) {
  const start = performance.now();
  await page.locator('#items .entry').filter({ hasText: item }).getByText(String(quantity), { exact: true }).waitFor();
  console.log(item, quantity, Math.round(performance.now() - start) + ' ms');
}

async function run() {
  await launch();
  const paint = await fixture();
  const old = 'Tainted Ruins Fragment x 3';
  const cron = 'Cron Stone x 4';
  const trash = 'Tainted Ruins Fragment';
  const shard = 'Shard of the Furious Night';
  await paint(old);
  await page.selectOption('#region', 'na');
  await page.selectOption('#spot', 'orc-camp-elvia');

  // Simulate a user denying the OS prompt once, then use real capture.
  await page.evaluate(() => {
    navigator.mediaDevices.getDisplayMedia = async () => {
      delete navigator.mediaDevices.getDisplayMedia;
      throw new DOMException('Denied', 'NotAllowedError');
    };
  });
  await selectWindow();
  await page.waitForSelector('#setupMessage');
  assert.equal((await state()).status, 'idle');
  await page.click('#cancel');
  const preview = await choose();
  await page.click('#cancel');
  await page.waitForSelector('#frame video', { state: 'detached' });
  assert.equal(await preview.evaluate(track => track.readyState), 'ended');
  const first = await start();
  const win = await app.browserWindow(page);
  await win.evaluate(window => window.minimize());
  assert.deepEqual((await state()).items, []);
  await paint(old, cron);
  await waitForQuantity('Cron Stone', 4);
  await paint(old, cron, cron);
  await waitForQuantity('Cron Stone', 8);
  await paint(cron, cron, trash + ' x 3');
  await waitForQuantity(trash, 3);
  await win.evaluate(window => window.restore());
  await page.click('#pause');
  assert.equal(await first.evaluate(track => track.readyState), 'ended');
  const paused = (await state()).elapsedMs;
  await paint('Black Stone x 7');
  await delay(1100);
  assert.equal((await state()).elapsedMs, paused);

  const second = await start();
  await paint('Black Stone x 7', shard + ' x 2');
  await waitForQuantity(shard, 2);
  await paint('Black Stone x 7', shard + ' x 2', 'Cron Stone x ?');
  await page.waitForSelector('#reviews .entry');
  await delay(1500); // Keep the same rows visible across repeated reads.
  await page.click('#stop');
  assert.equal(await second.evaluate(track => track.readyState), 'ended');
  assert.equal(await page.isDisabled('#save'), true);
  assert.equal((await state()).review[0].quantity, null);
  await page.click('#reviews button');
  assert.equal(await page.inputValue('#quantity'), '');
  await page.fill('#quantity', '1');
  await page.click('#apply');
  await page.selectOption('#trash', { label: trash });
  const row = page.locator('#items .entry').filter({ hasText: trash });
  await row.getByRole('button').click();
  await page.fill('#quantity', '9');
  await page.click('#apply');
  const draft = await state();
  assert.equal(draft.status, 'stopped');
  assert.equal(draft.review.length, 0);
  assert.equal(draft.trashItem, trash);
  assert.equal(draft.items.find(item => item.item === trash).quantity, 9);
  await app.close();
  await launch();
  assert.deepEqual(await state(), draft);

  // Substitute only the native save dialog, never the serializer or file write.
  const path = join(home, 'loot.json');
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath });
  }, path);
  await page.click('#save');
  await page.waitForSelector('#feedback');
  const loot = JSON.parse(await readFile(path, 'utf8'));
  assert.ok(draft.elapsedMs > paused && paused > 0);
  assert.deepEqual(loot, {
    format: 'chronically-cronline/loot-v1', region: 'na', spotId: 'orc-camp-elvia',
    durationMs: draft.elapsedMs, trash: 9,
    drops: [{ item: 'Cron Stone', quantity: 9 }, { item: shard, quantity: 2, id: 8145 }],
  });
  await page.click('#reset');
  await page.click('#confirmReset');
  assert.equal((await state()).status, 'idle');
  assert.deepEqual((await state()).items, []);
  const repaint = await fixture();
  await repaint(old);
  const visible = await start();
  const source = app.windows().at(-1);
  await source.evaluate(() => {
    document.body.style.backgroundColor = 'black';
    document.body.textContent = '';
  });
  await page.waitForSelector('#connect');
  assert.equal((await state()).status, 'paused');
  assert.match(await page.innerText('#feedback'), /black/i);
  assert.equal(await visible.evaluate(track => track.readyState), 'ended');
  await source.evaluate(() => { document.body.style.backgroundColor = 'rgb(40,40,40)'; });
  await repaint(old);
  const last = await start();
  await source.close();
  await page.waitForSelector('#connect');
  assert.equal((await state()).status, 'paused');
  assert.equal(await last.evaluate(track => track.readyState), 'ended');
  console.log('Verified capture, repeated and scrolling rows, pause, review, restart, export, reset and source loss.', loot);
}
