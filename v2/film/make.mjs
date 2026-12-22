// Makes the 16.5 second video about the game: npm run film:v2
// Films every shot frame by frame, however long that takes, so the result is smooth on any computer.
// Name one or more shots to film only those again: npm run film:v2 -- push wink
// Needs ffmpeg, and Python with numpy and scipy for the music.
import { spawn } from 'node:child_process';
import { mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from '../../test/helpers.mjs';
import { serve } from '../serve.mjs';

const OUT = fileURLToPath(new URL('out/', import.meta.url));
const FRAMES = `${OUT}frames/`, MUSIC = `${OUT}music.wav`, FILM = `${OUT}make-it-to-mona.mp4`;
const THREE_PATH = fileURLToPath(new URL('../../node_modules/three/build/three.module.js', import.meta.url));

const { server, url } = await serve();

/** Opens the film set in a browser of its own, which is what makes filming in parallel worth it. */
async function onSet(work) {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: { width: 540, height: 540 }, deviceScaleFactor: 2 });
    let problem = null;
    page.on('pageerror', (error) => { problem ??= error; });
    await page.route('**/three.module.js', (route) => route.fulfill({ path: THREE_PATH, contentType: 'text/javascript' }));
    await page.goto(`${url}film/film.html`);
    await page.waitForFunction(() => window.film).catch((error) => { throw problem ?? error; });
    const result = await work(page);
    if (problem) throw problem;
    return result;
  } finally {
    await browser.close();
  }
}

const nameOf = (shot, i) => `${shot}-${String(i).padStart(3, '0')}.png`;

async function film({ name, frames }) {
  const old = (await readdir(FRAMES)).filter((file) => file.startsWith(`${name}-`));
  await Promise.all(old.map((file) => rm(FRAMES + file)));
  await onSet(async (page) => {
    await page.evaluate((shot) => window.film.start(shot), name);
    for (let i = 0; i < frames; i++) {
      // Draw, and give the browser a frame to put it on the screen
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => { window.film.next(); requestAnimationFrame(done); })));
      await page.screenshot({ path: FRAMES + nameOf(name, i) });
    }
  });
  console.log(`  ${name}: ${frames} frames`);
}

/** Runs a program, optionally feeding it a series of files. */
async function run(command, args, files = []) {
  const program = spawn(command, args, { stdio: ['pipe', 'inherit', 'inherit'] });
  const finished = new Promise((resolve, reject) => {
    program.on('error', () => reject(new Error(`Could not start ${command}. Is it installed?`)));
    program.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${command} stopped with code ${code}`))));
  });
  const feed = async function* () { for (const file of files) yield readFile(file); };
  // When the program quits early, its exit code says more than the broken pipe
  await Promise.all([finished, pipeline(Readable.from(feed()), program.stdin).catch(() => finished)]);
}

try {
  await mkdir(FRAMES, { recursive: true });
  const { shots, FPS } = await onSet((page) => page.evaluate(() => ({ shots: window.film.shots, FPS: window.film.FPS })));
  const wanted = process.argv.slice(2);
  const unknown = wanted.filter((name) => !shots.some((shot) => shot.name === name));
  if (unknown.length) throw new Error(`No such shot: ${unknown.join(', ')}. There are ${shots.map((s) => s.name).join(', ')}.`);

  console.log('Filming');
  // Longest first, so nobody is left waiting for it at the end
  const queue = shots.filter(({ name }) => !wanted.length || wanted.includes(name)).sort((a, b) => b.frames - a.frames);
  const crew = Array.from({ length: Math.min(4, availableParallelism()) }, async () => { while (queue.length) await film(queue.shift()); });
  await Promise.all(crew);

  console.log('Making music');
  await run(process.env.PYTHON ?? 'python3', [fileURLToPath(new URL('music.py', import.meta.url)), MUSIC]);

  console.log('Editing');
  const order = shots.flatMap(({ name, frames }) => Array.from({ length: frames }, (_, i) => nameOf(name, i)));
  const present = new Set(await readdir(FRAMES));
  const missing = order.filter((file) => !present.has(file));
  if (missing.length) throw new Error(`${missing.length} frames are missing, starting with ${missing[0]}. Film everything first.`);
  await run('ffmpeg', [
    '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-i', MUSIC,
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-maxrate', '20M', '-bufsize', '20M', '-profile:v', 'high', '-level', '4.1', '-g', '60', '-bf', '2',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k',
    '-t', String(order.length / FPS), '-movflags', '+faststart', FILM,
  ], order.map((file) => FRAMES + file));
  console.log(`Done: ${FILM}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  server.close();
}
