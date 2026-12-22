// The film: six shots, made with the game's own simulation, renderer and balloons.
// make.mjs opens this page once for every shot and asks for one frame at a time.
import * as THREE from 'three';
import { CONFIG, FENCE, STEP } from '../src/config.js';
import { World } from '../src/sim/world.js';
import { Stage } from '../src/render/stage.js';
import { Museum, MONA } from '../src/render/museum.js';
import { People } from '../src/render/people.js';
import { Cameras } from '../src/render/cameras.js';
import { shared } from '../src/render/ink.js';
import { Balloons } from '../src/ui/balloons.js';
import { formatTime } from '../src/ui/leaderboard.js';

const FPS = 30, DT = 1 / FPS;
const SEED = 29;               // a visit of 14.9 seconds that gets stuck twice, and is saved by a pardon both times
const GUTTER = 8;              // the page around a panel

const $ = (id) => document.getElementById(id);
const clamp = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (v) => { const t = clamp(v); return t * t * t * (t * (6 * t - 15) + 10); };
const pop = (v) => { const t = clamp(v) - 1; return 1 + 2.2 * t ** 3 + 1.2 * t ** 2; };      // 0 to 1, a little past it, and back

// --- The set -----------------------------------------------------------------------
await Promise.all(['900 40px "Londrina Solid"', '400 40px "Londrina Solid"', '20px "Patrick Hand SC"'].map((font) => document.fonts.load(font)));
const stage = new Stage($('print'));
const museum = new Museum();
const people = new People(museum.monaTexture, museum.floorId);
stage.scene.add(museum.object, people.object);
shared.uDot.value *= 1.15;                       // slightly coarser dots survive being compressed again
const cameras = new Cameras();
const crane = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
const balloons = new Balloons($('balloons'), $('pardon'));
$('touche').querySelector('path').setAttribute('d', burstPath());

function burstPath() {
  let d = '';
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2, r = i % 2 ? 0.72 : 0.94 + ((i * 7) % 5) * 0.03;
    d += `${i ? 'L' : 'M'}${(Math.cos(a) * 98 * r).toFixed(1)} ${(Math.sin(a) * 60 * r).toFixed(1)}`;
  }
  return `${d}Z`;
}

// --- The actor -----------------------------------------------------------------------
const world = new World({ seed: SEED });
let stuck = 0;                 // seconds without getting anywhere
let time = 0;

/** Heads straight for the railing, and says pardon after being stuck for a while. */
function walk() {
  const { player } = world;
  const angle = Math.atan2(FENCE.x - player.x, FENCE.z + FENCE.r - player.z);
  stuck = player.speed < 0.35 && world.clock > 1 ? stuck + STEP : 0;
  world.step(STEP, { x: Math.sin(angle), z: Math.cos(angle), pardon: stuck > 0.9 && world.pardonCooldown === 0 });
}
const wait = () => world.step(STEP);

/** One frame further. @returns what happened */
function advance(act) {
  for (let i = 0; i < DT / STEP; i++) act();
  time += DT;
  people.update(world, 1, DT, time);
  return world.takeEvents();
}

const settle = () => { for (let i = 0; i < 1.5 * FPS; i++) advance(wait); };

/** Plays the visit up to a moment on its clock, with a run-up so that everybody is already moving. */
function cutTo(clock) {
  while (world.clock < clock - 1.5) walk();
  world.takeEvents();
  time = world.clock;
  cameras.cut(world.player);
  cameras.travel = 1;
  while (world.clock < clock) {
    advance(walk);
    cameras.update(world.player, 1, DT, true, 1);
  }
}

// --- The page -------------------------------------------------------------------------
function dress(...classes) {
  document.body.className = classes.join(' ');
  $('clock').hidden = $('pardon').hidden = $('you').hidden = !classes.includes('play');
}

/** Lays out the panel. In the first moments it still has to land on the page. */
function panel(t, { top = GUTTER, bottom = GUTTER } = {}) {
  const landing = 26 * (1 - pop(t / 0.2));
  $('scene').style.inset = [top, GUTTER, bottom, GUTTER].map((v) => `${v + landing}px`).join(' ');
}

function picture(camera) {
  const { left, top, right, bottom } = $('scene').getBoundingClientRect(), line = 2;
  const rect = new DOMRect(left + line, top + line, right - left - 2 * line, bottom - top - 2 * line);
  return { camera, rect, aspect: rect.width / rect.height };
}

const show = (element, size) => { element.style.opacity = size === null ? 0 : 1; element.style.scale = size ?? 1; };

/** One frame of the game itself. */
function play() {
  const events = advance(world.won ? wait : walk);
  if (events.some((e) => e.type === 'pardon')) balloons.say(world.player, { kind: 'you', text: 'Pardon !', time: 1.2, height: 2.25 });
  $('time').textContent = formatTime(world.clock);
  $('togo').textContent = world.won ? 'there she is' : `${Math.ceil(world.distanceToGo)} m to go`;
  $('pardon').style.setProperty('--ready', (1 - world.pardonCooldown / CONFIG.PARDON_COOLDOWN).toFixed(3));
  $('pardon').style.translate = world.pardonCooldown > CONFIG.PARDON_COOLDOWN - 0.15 ? '0 3px' : '';
  museum.setExpression(world.player.x / 5, 0, 0);
  return events;
}

function shootGame() {
  const shot = picture(cameras.scene);
  cameras.update(world.player, 1, DT, true, shot.aspect);
  stage.render([shot]);
  balloons.update(cameras.scene, shot.rect, world.player, DT);
}

// --- The shots, in order ------------------------------------------------------------------
// The music counts on these lengths: one second is one bar, and the railing is touched at 11 seconds.
const shots = {
  /** She is all yours. Then the camera backs away. */
  alone: {
    frames: 120,
    start() { dress(); settle(); },
    frame(t, i) {
      advance(wait);
      panel(1);
      $('one').textContent = t < 2.1 ? 'You came to see her.' : '';
      $('two').textContent = t >= 2.4 ? 'So did everybody else.' : '';
      const back = ease((t - 0.7) / 2.5), creep = Math.max(0, t - 2.6) * 0.12;
      crane.position.set(lerp(0, 0.5, back), lerp(MONA.y, 3.5, back), lerp(MONA.z + 3.35, 8.9, back) + creep);
      crane.lookAt(0, lerp(MONA.y, 1.35, back), lerp(MONA.z, -5, back));
      crane.fov = lerp(30, 42, back);
      const shot = picture(crane);
      stage.render([shot]);
      if (i === 86) {
        const [critic] = world.people.filter((p) => p.state === 'watch' && p.x < -1.6 && p.z > -3.2).sort((a, b) => b.z - a.z);
        balloons.say(critic, { kind: 'bump', text: 'Is that it?', time: 9 });
      }
      balloons.update(crane, shot.rect, world.player, DT);
    },
  },

  title: {
    frames: 60,
    start() { dress('red'); $('title').hidden = $('what').hidden = false; settle(); cameras.cut(world.player); },
    frame(t) {
      advance(wait);
      panel(t, { top: 285 });
      // Three words, three beats
      const land = (at, from) => (t < at ? null : lerp(from, 1, pop((t - at) / 0.17)));
      const [makeIt, toMona] = $('title').querySelectorAll('span');
      show(makeIt, land(0, 1.7));
      show(toMona, land(1 / 3, 1.7));
      show($('what'), land(0.66, 0.6));
      const shot = picture(cameras.scene);
      cameras.update(world.player, 1, DT, false, shot.aspect);
      cameras.scene.translateZ(-t * 0.25);
      stage.render([shot]);
    },
  },

  push: {
    frames: 60,
    start() { dress('play'); cutTo(5.3); this.grumbles = ['Hé !', 'My foot!']; },
    frame(t) {
      panel(t);
      $('one').textContent = 'Get through the crowd.';
      const bump = play().find((e) => e.type === 'bump');
      if (bump && !balloons.active.length && this.grumbles.length) balloons.say(bump.person, { kind: 'bump', text: this.grumbles.shift(), time: 1.05 });
      shootGame();
    },
  },

  pardon: {
    frames: 55,
    start() { dress('play'); cutTo(8.2); this.polite = []; },
    frame(t, i) {
      panel(t);
      $('one').textContent = 'Say pardon. It helps.';
      const yielding = play().filter((e) => e.type === 'yield').map((e) => e.person);
      if (yielding.length) Object.assign(this, { polite: yielding, answerAt: i + 11 });
      if (i === this.answerAt) {
        const { x, z } = world.player;
        balloons.say(this.polite.find((p) => p.x < x - 0.5 && p.z < z - 0.3), { kind: 'yield', text: 'Oh, sorry!', time: 1.3 });
      }
      shootGame();
    },
  },

  touch: {
    frames: 65,
    start() { dress('play'); cutTo(13.73); },
    frame(t) {
      panel(t);
      if (world.won && this.wonAt === undefined) {
        this.wonAt = t;
        balloons.clear();
        balloons.say(people.guard, { kind: 'flash', text: 'Do not touch the railing.', time: 9, height: 2.5 });
      }
      $('one').textContent = world.won ? '' : 'Touch the railing.';
      $('pardon').hidden = $('you').hidden = world.won;
      $('touche').hidden = !world.won;
      if (world.won) $('touche').style.scale = lerp(0.3, 1, pop((t - this.wonAt + DT) / 0.2));
      play();
      shootGame();
    },
  },

  /** She looks at you, and then the page makes room for the address. */
  wink: {
    frames: 135,
    start() { while (!world.won) walk(); world.takeEvents(); time = world.clock; },
    frame(t) {
      advance(wait);
      const turn = ease((t - 1.75) / 0.55);
      dress(t > 1.75 ? 'red' : '');
      panel(t, { bottom: lerp(GUTTER, 172, turn) });
      $('one').innerHTML = turn > 0 ? '' : `<b>${formatTime(world.clock)}</b>She looks right at you.`;
      $('card').hidden = t < 2.1;
      $('card').style.scale = lerp(0.7, 1, pop((t - 2.1) / 0.2));
      const lookingAway = 1 - clamp((t - 0.35) * 4), winking = t > 3 && t < 3.5;
      museum.setExpression((world.player.x / 3) * lookingAway, clamp((t - 0.8) * 2), winking ? 1 : 0);
      const shot = picture(cameras.closeUp), { position } = cameras.closeUp;
      cameras.updateEnding(world.player, shot.aspect, time);
      position.z = lerp(position.z - 0.5 * ease(t / 2), MONA.z + 1.75 - 0.02 * t, turn);
      position.y = lerp(MONA.y, MONA.y + 0.42, turn);
      cameras.closeUp.lookAt(0, position.y, MONA.z);
      stage.render([shot]);
    },
  },
};

let shot = null, frame = 0;
window.film = {
  FPS,
  shots: Object.entries(shots).map(([name, { frames }]) => ({ name, frames })),
  start(name) { shot = shots[name]; shot.start(); },
  next() { shot.frame(frame / FPS, frame); frame++; },
};
