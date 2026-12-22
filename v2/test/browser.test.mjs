import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from '../../test/helpers.mjs';
import { serve } from '../serve.mjs';

const THREE_PATH = fileURLToPath(new URL('../../node_modules/three/build/three.module.js', import.meta.url));
const LAPTOP = { viewport: { width: 720, height: 540 } };        // small, because software rendering is slow
const PHONE = { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true };
const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

let browser, site;
before(async () => { [browser, site] = await Promise.all([launchBrowser(), serve()]); });
after(async () => { await browser?.close(); site?.server.close(); });

async function open(device = LAPTOP) {
  const context = await browser.newContext(device);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  // Three.js comes from node_modules instead of the CDN, so the tests run offline
  await page.route('**/three.module.js', (route) => route.fulfill({ path: THREE_PATH, contentType: 'text/javascript' }));
  await page.goto(`${site.url}?seed=11`);
  await page.waitForFunction(() => window.mona);
  return { page, context, errors };
}

const mode = (page, wanted) => page.waitForFunction((m) => window.mona.mode === m, wanted);

/** Puts you two steps from the railing in an empty room, and walks. */
async function win(page) {
  await page.evaluate(() => {
    const { world, FENCE, STEP } = window.mona;
    world.people.length = 0;
    Object.assign(world.player, { x: 0, z: FENCE.z + FENCE.r + 1, vx: 0, vz: 0 });
    while (!world.won) world.step(STEP, { x: 0, z: -1 });
  });
  await mode(page, 'won');
}

test('the cover opens without errors, with a picture on it', async () => {
  const { page, context, errors } = await open();
  await page.waitForTimeout(600);
  assert.equal(await page.isVisible('#cover h1'), true);
  assert.equal(await page.isVisible('#clock'), false);
  // An empty panel would compress to almost nothing
  const picture = await page.locator('#scene').screenshot();
  assert.ok(picture.length > 60_000, `the picture is only ${picture.length} bytes`);
  assert.deepEqual(errors, []);
  await context.close();
});

test('an arrow key takes you into the room and starts the clock', async () => {
  const { page, context } = await open();
  const z = await page.evaluate(() => window.mona.world.player.z);
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction((z0) => window.mona.world.player.z < z0 - 0.3, z);
  await page.keyboard.up('ArrowUp');
  assert.equal(await page.evaluate(() => window.mona.mode), 'play');
  assert.notEqual(await page.textContent('#time'), '0:00.0');
  await context.close();
});

test('waiting on the cover does not change the room you walk into', async () => {
  const { page, context } = await open();
  const [entered, fresh] = await page.evaluate(async () => {
    const { World } = await import('/src/sim/world.js');
    const { STEP, enter, seed } = window.mona;
    const where = (world) => [world.player, ...world.people].map(({ x, z }) => [x, z]);
    for (let i = 0; i < 30 / STEP; i++) window.mona.world.step(STEP);
    enter();
    return [where(window.mona.world), where(new World({ seed }))];
  });
  assert.deepEqual(entered, fresh);
  await context.close();
});

test('space says pardon, and the button shows when you can say it again', async () => {
  const { page, context } = await open();
  await page.click('#enter');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.mona.world.stats.pardons === 1);
  await page.waitForSelector('.balloon.you');
  const ready = await page.evaluate(() => Number(document.getElementById('pardon').style.getPropertyValue('--ready')));
  assert.ok(ready < 1);
  await context.close();
});

test('winning turns the page; your name goes in the guest book and stays there', async () => {
  const { page, context, errors } = await open();
  await page.click('#enter');
  await win(page);
  assert.equal(await page.isVisible('#closeUp'), true);
  assert.equal(await page.isVisible('#reverse'), true);
  assert.match(await page.textContent('#result'), /^0:0\d\.\d/);

  await page.waitForFunction(() => document.activeElement.id === 'name');
  await page.keyboard.type('r2!d');        // the R must be typed, not restart the game
  await page.keyboard.press('Enter');
  assert.match(await page.textContent('#leaderboard .new'), /R2D/);
  assert.equal(await page.evaluate(() => window.mona.mode), 'won');

  await page.keyboard.press('Enter');
  await mode(page, 'play');
  assert.equal(await page.isVisible('#ending'), false);
  assert.equal(await page.evaluate(() => window.mona.world.clock), 0);

  await page.reload();
  await page.waitForFunction(() => window.mona);
  assert.match(await page.textContent('#best'), /R2D/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('you are told when your score could not be saved', async () => {
  const { page, context } = await open();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await page.click('#enter');
  await win(page);
  await page.fill('#name', 'MONA');
  await page.click('#nameForm [type=submit]');
  assert.match(await page.textContent('#notice'), /couldn't be saved/);
  assert.equal(await page.isVisible('#notice'), true);
  assert.equal(await page.isVisible('#again'), true);
  await context.close();
});

test('on a phone, dragging walks and a second finger says pardon', async () => {
  const { page, context, errors } = await open(PHONE);
  assert.equal(await page.isVisible('#cover .with-touch'), true);
  await page.tap('#enter');
  await mode(page, 'play');
  await page.waitForSelector('#pardon', { state: 'visible' });
  const touch = await context.newCDPSession(page);
  const send = (type, ...touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
  const finger = { x: 120, y: 450, id: 1 };
  const z = await page.evaluate(() => window.mona.world.player.z);
  await send('touchStart', finger);
  await send('touchMove', { ...finger, y: 380 });
  assert.equal(await page.isVisible('#stick'), true);
  await page.waitForFunction((z0) => window.mona.world.player.z < z0 - 0.2, z);

  const box = await page.locator('#pardon').boundingBox();
  await send('touchStart', { ...finger, y: 380 }, { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 2 });
  await page.waitForFunction(() => window.mona.world.stats.pardons === 1);
  await send('touchEnd');
  assert.equal(await page.isVisible('#stick'), false);
  assert.deepEqual(await page.evaluate(() => window.mona.input.read()), { x: 0, z: 0, pardon: false });
  assert.deepEqual(errors, []);
  await context.close();
});

test('nothing falls off the page, on any kind of screen', async () => {
  const screens = [[1280, 800], [390, 664], [360, 740], [844, 390], [667, 375], [820, 1180]];
  const { page, context } = await open(PHONE);
  const cutOff = (ids) => page.evaluate((list) => list.filter((selector) => {
    const { left, top, right, bottom, width } = document.querySelector(selector).getBoundingClientRect();
    return !width || left < -1 || top < -1 || right > innerWidth + 1 || bottom > innerHeight + 1;
  }), ids);
  const everywhere = async (ids) => {
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(50);
      assert.deepEqual(await cutOff(ids), [], `at ${width} x ${height}`);
    }
  };
  await everywhere(['#cover h1', '#cover .blurb', '#enter', '#cover .with-touch']);
  await page.tap('#enter');
  await page.waitForTimeout(700);
  await everywhere(['#clock', '#crowd', '#pardon', '#restart']);
  await page.evaluate(() => localStorage.setItem('make-it-to-mona-v2',
    JSON.stringify(Array.from({ length: 10 }, (_, i) => ({ name: `N${i}`, time: 50 + i, at: i })))));
  await win(page);
  await everywhere(['#closeUp', '#reverse', '#result', '#verdict', '#name', '#nameForm [type=submit]', '#skip']);
  await page.tap('#skip');
  await everywhere(['#again', '#leaderboard li:first-child']);
  await context.close();
});

test('the page only links to files that exist, and pins the Three.js version of package.json', async () => {
  const html = await read('index.html'), css = await read('style.css');
  const manifest = JSON.parse(await read('manifest.webmanifest'));
  const links = [
    ...[...html.matchAll(/(?:href|src)="([^"#:]+)"/g)].map((m) => m[1]),
    ...[...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]),
    ...manifest.icons.map((icon) => icon.src),
  ];
  assert.ok(links.length > 8);
  for (const link of links) assert.equal((await fetch(new URL(link, site.url))).status, 200, link);
  // ...and GitHub Pages gets all of them, plus the modules that main.js imports
  const workflow = await readFile(new URL('../../.github/workflows/pages.yml', import.meta.url), 'utf8');
  const published = workflow.match(/cp -r (.+) _site\/v2\//)[1].split(' ');
  for (const link of [...links, 'src/sim/world.js']) assert.ok(published.includes(`v2/${link.split('/')[0]}`), `${link} is not published`);
  for (const icon of manifest.icons) {
    const png = await readFile(new URL(`../${icon.src}`, import.meta.url));
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes);
  }
  const { devDependencies } = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.equal(html.match(/three@([\d.]+)\//)[1], devDependencies.three);
});
