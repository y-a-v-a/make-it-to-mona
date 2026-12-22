import { CONFIG, STEP, FENCE } from './config.js';
import { World } from './sim/world.js';
import { Stage } from './render/stage.js';
import { Museum } from './render/museum.js';
import { People } from './render/people.js';
import { Cameras } from './render/cameras.js';
import { Input } from './ui/input.js';
import { Balloons } from './ui/balloons.js';
import { addScore, cleanName, formatTime, qualifies, readScores } from './ui/leaderboard.js';
import { setUpFullscreen } from './ui/fullscreen.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TOUCHE_TIME = 1.25;      // how long "Touché!" stays before the page turns

// --- Setting the scene ----------------------------------------------------------
let stage;
try {
  stage = new Stage($('print'));
} catch (error) {
  $('sorry').textContent = 'This comic is printed with WebGL 2, and this browser does not seem to have it.';
  $('sorry').hidden = false;
  throw error;
}
const museum = new Museum();
const people = new People(museum.monaTexture, museum.floorId);
stage.scene.add(museum.object, people.object);
const cameras = new Cameras();
const balloons = new Balloons($('balloons'), $('pardon'));

/** @type {'cover' | 'play' | 'won'} */
let mode = 'cover';
let lastSeed = 0;
let world = newWorld();
let wonFor = 0;                // seconds since you touched the railing

function newWorld(seed = pickSeed()) {
  lastSeed = seed;
  return new World({ seed });
}

function pickSeed() {
  const fixed = new URLSearchParams(location.search).get('seed');
  return fixed ? Number(fixed) : Math.floor(Math.random() * 2 ** 31);
}

function setMode(next) {
  mode = next;
  document.body.dataset.mode = next;
}

// --- Turning pages ----------------------------------------------------------------
function enter() {
  if (mode !== 'cover') return;
  world = newWorld(lastSeed);     // the crowd kept moving on the cover; everyone gets the same start
  setMode('play');
  $('enter').blur();
}

function restart() {
  world = newWorld();
  wonFor = 0;
  balloons.clear();
  input.release();
  cameras.cut(world.player);
  cameras.travel = 1;
  $('touche').hidden = $('ending').hidden = true;
  document.activeElement?.blur();
  setMode('play');
}

function showEnding() {
  const time = world.clock;
  const best = readScores()[0]?.time ?? Infinity;
  const topTime = qualifies(time);
  $('result').innerHTML = `<b>${formatTime(time)}</b>She looks right at you.`;
  $('verdict').textContent = formatTime(time) !== formatTime(best) && time < best ? 'You made it. Nobody was faster.' : 'You made it to Mona!';
  $('manners').textContent = describeManners(world.stats);
  $('nameForm').hidden = !topTime;
  $('again').hidden = topTime;
  $('touche').hidden = true;
  $('ending').hidden = false;
  balloons.clear();
  showScores();
  $('notice').textContent = '';
  setMode('won');
  $('name').value = '';
  // On a phone, the on-screen keyboard would cover the pictures
  if (!document.body.classList.contains('touch')) $(topTime ? 'name' : 'again').focus({ preventScroll: true });
}

function describeManners({ bumps, pardons }) {
  const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
  const bumped = bumps === 0 ? 'You bumped into nobody at all' : `You bumped into ${bumps} ${bumps === 1 ? 'person' : 'people'}`;
  return `${bumped} and ${pardons ? `said pardon ${times(pardons)}` : 'never said pardon'}.`;
}

function finishSigning(sign) {
  if (!signing()) return;
  const name = cleanName($('name').value);
  const entry = sign && name ? addScore(name, world.clock) : null;
  $('nameForm').hidden = true;
  $('again').hidden = false;
  $('again').focus({ preventScroll: true });
  showScores(entry);
  if (sign && name && !entry) $('notice').textContent = "Your score couldn't be saved: this browser's storage is full or turned off.";
}

function showScores(added = null) {
  const scores = readScores();
  $('leaderboard').replaceChildren(...scores.map(({ name, time, at }) => {
    const row = document.createElement('li');
    if (added && added.at === at && added.name === name) row.className = 'new';
    for (const [cls, text] of [['who', name], ['', formatTime(time)]]) {
      const cell = document.createElement('span');
      cell.className = cls;
      cell.textContent = text;
      row.append(cell);
    }
    return row;
  }));
  $('best').textContent = scores.length ? `Fastest visit so far: ${scores[0].name}, ${formatTime(scores[0].time)}` : '';
}

// --- Input -----------------------------------------------------------------------------
const signing = () => mode === 'won' && !$('nameForm').hidden;
const pardon = () => { if (mode === 'play') input.pardon = true; };
const input = new Input({
  surface: $('scene'), stick: $('stick'),
  onMove: enter,
  onPardon: () => (mode === 'cover' ? enter() : pardon()),
  onRestart: () => { if (signing()) $('name').focus(); else if (mode !== 'cover') restart(); },
  onConfirm: () => { if (mode === 'cover') enter(); else if (mode === 'won' && !signing()) restart(); },
});
$('enter').addEventListener('click', enter);
$('restart').addEventListener('click', restart);
$('again').addEventListener('click', restart);
// On pointerdown, because phones don't send clicks for a second finger while the first one is steering
$('pardon').addEventListener('pointerdown', (e) => { e.preventDefault(); pardon(); });
$('pardon').addEventListener('click', (e) => { if (e.detail === 0) pardon(); });     // pressed from the keyboard
$('skip').addEventListener('click', () => finishSigning(false));
$('nameForm').addEventListener('submit', (e) => { e.preventDefault(); finishSigning(true); });
$('name').addEventListener('input', (e) => { e.target.value = cleanName(e.target.value); });
$('name').addEventListener('keydown', (e) => { if (e.key === 'Escape') finishSigning(false); });

const useTouch = () => document.body.classList.add('touch');
if (matchMedia('(pointer: coarse)').matches) useTouch();
window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') useTouch(); }, { capture: true });
window.addEventListener('resize', () => stage.resize());
setUpFullscreen({ button: $('fullscreen'), tip: $('homeTip') });

// --- Every frame --------------------------------------------------------------------------
$('touche').querySelector('path').setAttribute('d', burstPath());

function burstPath() {
  let d = '';
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2, r = i % 2 ? 0.72 : 0.94 + ((i * 7) % 5) * 0.03;
    d += `${i ? 'L' : 'M'}${(Math.cos(a) * 98 * r).toFixed(1)} ${(Math.sin(a) * 60 * r).toFixed(1)}`;
  }
  return `${d}Z`;
}

const setText = (element, text) => { if (element.textContent !== text) element.textContent = text; };

function updateCaptions() {
  setText($('time'), formatTime(world.clock));
  setText($('togo'), world.won ? 'there she is' : `${Math.ceil(world.distanceToGo)} m to go`);
  setText($('crowd'), `${world.people.length} visitors in the room`);
  $('pardon').style.setProperty('--ready', (1 - world.pardonCooldown / CONFIG.PARDON_COOLDOWN).toFixed(3));
}

/** She keeps an eye on you. When you make it, she lets you know. */
function updateMona() {
  if (!world.won) return museum.setExpression(world.player.x / 5, 0, 0);
  const t = wonFor - TOUCHE_TIME, blink = t > 1.9 ? (t - 1.9) % 6.5 : 9;
  const straightAhead = Math.max(0, Math.min(1, (t - 0.4) * 3));
  museum.setExpression((world.player.x / 3) * (1 - straightAhead), Math.max(0, Math.min(1, (t - 1) * 1.6)), blink < 0.42 ? 1 : 0);
}

function touch() {
  $('touche').hidden = false;
  balloons.clear();
  balloons.say(people.guard, { kind: 'flash', text: 'Do not touch the railing.', time: TOUCHE_TIME });
}

let last = performance.now(), behind = 0, time = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = (now - last) / 1000;
  last = now;
  const dt = Math.min(0.1, Math.max(0, elapsed));
  time += dt;
  behind += dt;
  while (behind >= STEP) {
    world.step(STEP, mode === 'play' ? input.read() : undefined);
    behind -= STEP;
  }
  const blend = behind / STEP;
  const events = world.takeEvents();

  if (world.won) {
    if (events.some((e) => e.type === 'win')) touch();
    wonFor += dt;
    if (mode === 'play' && wonFor > TOUCHE_TIME) showEnding();
  } else if (mode === 'play') balloons.react(events, world, people.guard, dt);

  updateCaptions();
  updateMona();
  people.update(world, blend, dt, time, calm.matches);
  draw(blend, dt);
  if (elapsed < 0.25) stage.watchSpeed(elapsed);
}

function draw(blend, dt) {
  const panel = (id, camera) => {
    // The picture goes inside the border
    const { left, top, right, bottom } = $(id).getBoundingClientRect(), line = $(id).clientLeft - 1;
    return { camera, rect: new DOMRect(left + line, top + line, right - left - 2 * line, bottom - top - 2 * line) };
  };
  const scene = panel('scene', cameras.scene);
  cameras.update(world.player, blend, dt, mode !== 'cover', scene.rect.width / scene.rect.height);
  if (mode === 'won') {
    const her = panel('closeUp', cameras.closeUp);
    cameras.updateEnding(world.player, her.rect.width / her.rect.height, calm.matches ? 0 : time);
    stage.render([her, panel('reverse', cameras.reverse)]);
  } else {
    stage.render([scene]);
    balloons.update(cameras.scene, scene.rect, world.player, dt);
  }
}

showScores();
cameras.cut(world.player);
requestAnimationFrame(frame);

// For the tests, and for anyone with the console open
window.mona = {
  CONFIG, FENCE, STEP, stage, cameras, input, restart, enter,
  get world() { return world; }, get mode() { return mode; }, get seed() { return lastSeed; },
};
