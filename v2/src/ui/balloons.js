import { project } from '../render/cameras.js';
import { LINES, createDealer } from './lines.js';

const MAX = 5, EDGE = 10;

/** Speech balloons above people's heads, as plain DOM elements on top of the panel. */
export class Balloons {
  constructor(layer, button) {
    this.layer = layer;
    this.marker = layer.querySelector('#you');
    this.button = button;    // balloons stay clear of this
    this.active = [];
    this.deal = createDealer(LINES);
    this.quiet = 1;          // seconds until somebody says something out of the blue
    this.hush = 0;           // seconds until the next grumble
  }

  clear() {
    for (const b of this.active) b.element.remove();
    this.active.length = 0;
  }

  /** @param {object} speaker anything with x and z  @param {{kind?: string, text?: string, time?: number}} o */
  say(speaker, { kind = 'chatter', text = this.deal(kind), time = 1.3 + text.length * 0.05, height = 2.05 } = {}) {
    const old = this.active.findIndex((b) => b.speaker === speaker);
    if (old >= 0) this.#remove(old);
    if (this.active.length >= MAX) this.#remove(0);
    const element = document.createElement('div');
    element.className = `balloon ${kind}`;
    element.textContent = text;
    this.layer.append(element);
    const { offsetWidth: width, offsetHeight: tall } = element;
    this.active.push({ speaker, element, time, height, width, tall, kind });
  }

  /** Turns what happened in the room into conversation. */
  react(events, world, guard, dt) {
    this.hush -= dt;
    this.quiet -= dt;
    let answered = false;
    for (const { type, person } of events) {
      if (type === 'pardon') this.say(world.player, { kind: 'you', time: 1.1, height: 2.25 });
      if (type === 'bump' && this.hush <= 0) { this.say(person, { kind: 'bump' }); this.hush = 0.7; }
      if (type === 'yield' && !answered && Math.random() < 0.5) { this.say(person, { kind: 'yield' }); answered = true; }
    }
    if (this.quiet > 0 || this.active.length > 2) return;
    this.quiet = 1.6 + Math.random() * 2.2;
    if (Math.random() < 0.12) return this.say(guard, { kind: 'flash' });
    // Someone ahead of you, close enough to overhear
    const { player } = world;
    const near = world.people.filter((p) => {
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      return d > 1 && d < 7 && p.z < player.z - 0.5 && p.state !== 'exit' && p.state !== 'enter';
    });
    const guide = near.find((p) => p.guide);
    if (guide && Math.random() < 0.6) this.say(guide, { kind: 'guide', height: 2.2 });
    else if (near.length) this.say(near[Math.floor(Math.random() * near.length)]);
  }

  update(camera, rect, player, dt) {
    const you = project(camera, rect, player.x, 2.02, player.z);
    if (you) this.marker.style.transform = `translate(${you.x.toFixed(1)}px, ${you.y.toFixed(1)}px)`;

    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = this.button;
    const placed = [{ x: offsetLeft, y: offsetTop, w: offsetWidth, h: offsetHeight }];
    for (let i = this.active.length - 1; i >= 0; i--) {
      const b = this.active[i];
      b.time -= dt;
      const at = b.time > 0 && project(camera, rect, b.speaker.x, b.height, b.speaker.z);
      if (!at || at.x < 0 || at.x > rect.width || at.y > rect.height) { this.#remove(i); continue; }
      // Stay inside the panel, and above the balloons that were placed before
      const x = Math.min(rect.width - b.width - EDGE, Math.max(EDGE, at.x - b.width * 0.4));
      let y = Math.max(EDGE, at.y - b.tall - 16);
      for (const o of placed) {
        if (x < o.x + o.w + 4 && x + b.width + 4 > o.x && y < o.y + o.h + 4 && y + b.tall + 4 > o.y) y = Math.max(EDGE, o.y - b.tall - 6);
      }
      placed.push({ x, y, w: b.width, h: b.tall });
      const tail = Math.min(b.width - 22, Math.max(10, at.x - x - 6));
      b.element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      b.element.style.setProperty('--tail-x', `${tail.toFixed(1)}px`);
      b.element.style.setProperty('--tail-y', `${Math.max(8, Math.min(60, at.y - y - b.tall)).toFixed(1)}px`);
    }
  }

  #remove(i) {
    this.active[i].element.remove();
    this.active.splice(i, 1);
  }
}
