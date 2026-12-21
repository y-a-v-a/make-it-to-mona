import { CONFIG, ROOM, FENCE, STEP } from '../config.js';
import { createRandom } from './random.js';
import { keepInside, fenceAngle, fenceDistance, fencePoint } from './bounds.js';

/**
 * The room and everyone in it. Knows nothing about rendering or the DOM: you give it input,
 * call step(), and read positions and events back. That keeps it fast to test and replayable.
 *
 * @typedef {'enter'|'approach'|'watch'|'leave'|'exit'} VisitorState
 * @typedef {{x: number, z: number, pardon?: boolean}} Input  walking direction (length 0..1)
 */

const HW = ROOM.HALF_WIDTH, HD = ROOM.HALF_DEPTH;
const PLAYER_START = { x: 1.5, z: HD - 1.4 }; // you begin at the back, somewhere in the middle
const REMOVE_AT = HW + ROOM.CORRIDOR - 0.4; // visitors are gone once they are this deep in the dark
const WARM_UP = 5;                          // seconds the crowd gets to settle before you arrive

export class World {
  constructor({ seed = Date.now(), config = CONFIG } = {}) {
    this.config = config;
    this.random = createRandom(seed);
    this.people = [];
    this.events = [];           // what happened since the last takeEvents()
    this.time = 0;              // how long the room has been open to you
    this.clock = 0;             // your time: starts when you first move
    this.started = false;
    this.won = false;
    this.stats = { bumps: 0, pardons: 0 };
    this.pardonCooldown = 0;
    this.nextId = 1;
    this.spawnCooldown = 0;
    this.tourTimer = this.random.range(6, 14);
    this.queue = [];            // tour members waiting to come through a door
    this.player = null;

    this.#populate();
    for (let t = 0; t < WARM_UP; t += STEP) this.step(STEP);
    this.time = 0;
    this.events.length = 0;
    this.#addPlayer();
  }

  /** How many visitors the room holds right now; it slowly rises. */
  get crowdTarget() {
    const { CROWD_START, CROWD_MAX, CROWD_GROWTH_PER_MINUTE } = this.config;
    return Math.floor(Math.min(CROWD_MAX, CROWD_START + (CROWD_GROWTH_PER_MINUTE * this.time) / 60));
  }

  /** Meters between you and the railing. */
  get distanceToGo() {
    return Math.max(0, fenceDistance(this.player.x, this.player.z) - FENCE.r - this.player.r);
  }

  takeEvents() {
    return this.events.splice(0);
  }

  /** @param {number} dt @param {Input} [input] */
  step(dt, input = { x: 0, z: 0 }) {
    this.time += dt;
    this.#admitVisitors(dt);

    const bodies = this.player ? [...this.people, this.player] : this.people;
    for (const b of bodies) { b.px = b.x; b.pz = b.z; }

    if (this.player) this.#steerPlayer(input, dt);
    const pairs = this.#findNeighbors(bodies);
    for (const p of this.people) this.#steerVisitor(p, dt);
    for (const b of bodies) { b.x += b.vx * dt; b.z += b.vz * dt; }

    this.#solveContacts(bodies, pairs);
    for (const b of bodies) this.#settle(b, dt);

    this.people = this.people.filter((p) => !(p.state === 'exit' && Math.abs(p.x) > REMOVE_AT));

    if (this.started && !this.won) {
      this.clock += dt;
      this.#checkWin();
    }
  }

  // --- Arriving -----------------------------------------------------------

  #populate() {
    const { random, config } = this;
    for (let i = 0; i < config.CROWD_START; i++) {
      const roll = random.next();
      const state = roll < 0.55 ? 'watch' : roll < 0.8 ? 'approach' : 'leave';
      for (let tries = 0; tries < 30; tries++) {
        const at = state === 'watch' ? this.#watchSpot()
          : { x: random.range(-HW + 0.5, HW - 0.5), z: random.range(-HD + 3, HD - 0.5) };
        if (fenceDistance(at.x, at.z) < FENCE.r + 0.3 || !this.#isFree(at.x, at.z)) continue;
        const p = this.#addVisitor(at.x, at.z, state);
        if (state === 'watch') p.timer = random.range(0, config.WATCH_TIME[1]);
        break;
      }
    }
  }

  #addPlayer() {
    const player = {
      ...this.#body(this.random.range(-PLAYER_START.x, PLAYER_START.x), PLAYER_START.z),
      isPlayer: true, mass: this.config.MASS_PLAYER, heading: Math.PI, pressed: 0,
    };
    // Make room: nobody should be standing on top of you when you arrive
    this.people = this.people.filter((p) => Math.hypot(p.x - player.x, p.z - player.z) > 0.9);
    this.player = player;
  }

  #body(x, z) {
    return { x, z, px: x, pz: z, vx: 0, vz: 0, r: this.config.RADIUS, heading: 0, speed: 0, avoidX: 0, avoidZ: 0 };
  }

  #addVisitor(x, z, state, extra = {}) {
    const { random, config } = this;
    const p = {
      ...this.#body(x, z),
      id: this.nextId++,
      look: random.next(),        // the renderer dresses people based on this number
      pace: random.range(...config.VISITOR_SPEED),
      photographs: random.chance(0.72),
      selfie: random.chance(0.14),
      spot: this.#watchSpot(),
      side: random.sign(),        // which door to leave by
      lane: random.range(0.2, 0.8),
      drift: 0, driftTarget: 0, driftTimer: 0,
      stuck: 0, yieldTime: 0, yieldX: 0, yieldZ: 0, grumble: 0,
      tour: null, guide: false,
      ...extra,
    };
    p.heading = Math.atan2(FENCE.x - x, FENCE.z - z);
    this.#setState(p, state);
    this.people.push(p);
    return p;
  }

  #watchSpot() {
    // Everyone wants to stand right in front, as close as they can get
    const angle = Math.max(-1.35, Math.min(1.35, this.random.normal() * 0.6));
    return fencePoint(angle, FENCE.r + 0.45 + Math.abs(this.random.normal()) * 1.9);
  }

  #isFree(x, z, margin = 0.02) {
    const free = (b) => Math.hypot(b.x - x, b.z - z) >= b.r + this.config.RADIUS + margin;
    return this.people.every(free) && (!this.player || free(this.player));
  }

  #admitVisitors(dt) {
    const { random, config } = this;
    this.spawnCooldown -= dt;
    this.tourTimer -= dt;
    if (this.tourTimer <= 0) {
      this.tourTimer = random.range(...config.TOUR_INTERVAL);
      if (this.people.length < config.CROWD_MAX) this.#announceTour();
    }
    if (this.spawnCooldown > 0 || this.people.length >= config.CROWD_MAX) return;

    if (this.queue.length) {
      if (this.#admit(this.queue[0].entrance, this.queue[0])) this.queue.shift();
    } else if (this.people.length < this.crowdTarget) {
      const side = random.sign();
      this.#admit(side) || this.#admit(-side);
    }
  }

  #admit(side, extra = {}) {
    const door = ROOM.DOORS.find((d) => d.use === 'in' && d.side === side);
    const x = side * (HW + ROOM.CORRIDOR - 0.6);
    const z = this.random.range(door.z0 + 0.5, door.z1 - 0.5);
    if (!this.#isFree(x, z)) return false;
    this.#addVisitor(x, z, 'enter', extra).heading = -side * (Math.PI / 2);
    this.spawnCooldown = this.config.SPAWN_INTERVAL;
    return true;
  }

  // A guide with a flag, and a group that wants to stand wherever the guide stands
  #announceTour() {
    const { random, config } = this;
    const entrance = random.sign(), side = random.sign(), lane = random.range(0.3, 0.7);
    const center = fencePoint(random.range(-0.7, 0.7), FENCE.r + random.range(1, 2.2));
    const tour = { id: this.nextId++, watchTime: random.range(...config.WATCH_TIME) };
    for (let i = random.int(...config.TOUR_SIZE); i >= 0; i--) {
      this.queue.unshift({
        tour, entrance, side, lane, guide: i === 0, pace: i === 0 ? 1.15 : 1.25, selfie: false,
        spot: i === 0 ? center : { x: center.x + random.normal() * 0.6, z: center.z + Math.abs(random.normal()) * 0.8 },
      });
    }
  }

  // --- Steering -------------------------------------------------------------

  #setState(p, state) {
    const { config, random } = this;
    p.state = /** @type {VisitorState} */ (state);
    p.stuck = 0;
    if (state === 'watch') {
      p.timer = p.tour ? p.tour.watchTime : random.range(...config.WATCH_TIME);
      p.homeX = p.x; p.homeZ = p.z;
    }
  }

  #steerPlayer(input, dt) {
    const { config, player } = this;
    const length = this.won ? 0 : Math.hypot(input.x, input.z);
    if (length > 0 && !this.started) this.started = true;
    const scale = length > 1 ? 1 / length : 1;
    const wantX = length ? input.x * scale * config.PLAYER_SPEED : 0;
    const wantZ = length ? input.z * scale * config.PLAYER_SPEED : 0;
    const k = Math.min(1, config.PLAYER_ACCELERATION * dt);
    player.vx += (wantX - player.vx) * k;
    player.vz += (wantZ - player.vz) * k;

    // Pushing against people turns you sideways, which makes you a little narrower
    const wanted = Math.hypot(wantX, wantZ);
    const blocked = wanted > 0.4 && player.speed < wanted * 0.6;
    player.pressed += ((blocked ? 1 : 0) - player.pressed) * Math.min(1, dt * 7);
    player.r = config.RADIUS + (config.SQUEEZE_RADIUS - config.RADIUS) * player.pressed;
    if (wanted > 0.2) player.heading = turn(player.heading, Math.atan2(wantX, wantZ), dt * 12);

    this.pardonCooldown = Math.max(0, this.pardonCooldown - dt);
    if (input.pardon && this.pardonCooldown === 0 && !this.won) this.#pardon();
  }

  /** People ahead of you step out of your way for a moment, to whichever side is closest. */
  #pardon() {
    const { config, player } = this;
    this.pardonCooldown = config.PARDON_COOLDOWN;
    this.stats.pardons++;
    this.events.push({ type: 'pardon' });
    const fx = Math.sin(player.heading), fz = Math.cos(player.heading);
    const arc = Math.cos((config.PARDON_ARC * Math.PI) / 180);
    for (const p of this.people) {
      const dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz);
      if (d > config.PARDON_REACH || (d > 0.7 && (dx * fx + dz * fz) / d < arc)) continue;
      const side = Math.sign(dx * -fz + dz * fx) || 1;
      p.yieldTime = config.PARDON_TIME;
      p.yieldX = -fz * side; p.yieldZ = fx * side;
      this.events.push({ type: 'yield', person: p });
    }
  }

  #findNeighbors(bodies) {
    for (const b of bodies) { b.avoidX = 0; b.avoidZ = 0; }
    const pairs = [], reach = this.config.RADIUS * 2 + 0.4;
    // Sorted from west to east, so everyone only looks at the people just east of them
    const sorted = [...bodies].sort((a, b) => a.x - b.x);
    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i];
      for (let j = i + 1; j < sorted.length; j++) {
        const b = sorted[j], dx = a.x - b.x, dz = a.z - b.z;
        if (dx < -reach) break;
        if (Math.abs(dz) > reach) continue;
        const d = Math.hypot(dx, dz);
        if (d > reach || d === 0) continue;
        pairs.push(a, b);
        // Keep a polite distance from each other, but hardly notice you
        const f = 1 - d / reach, nx = (dx / d) * f, nz = (dz / d) * f;
        const forA = b.isPlayer ? 0.25 : 1, forB = a.isPlayer ? 0.25 : 1;
        a.avoidX += nx * forA; a.avoidZ += nz * forA;
        b.avoidX -= nx * forB; b.avoidZ -= nz * forB;
      }
    }
    return pairs;
  }

  #steerVisitor(p, dt) {
    const { config } = this;
    let want;
    switch (p.state) {
      case 'enter':
        want = this.#towards(p, Math.sign(p.x) * (HW - 1.5), p.z, 1);
        if (Math.abs(p.x) < HW - 0.7) this.#setState(p, 'approach');
        break;
      case 'approach': {
        want = this.#towards(p, p.spot.x, p.spot.z, p.pace);
        const left = Math.hypot(p.spot.x - p.x, p.spot.z - p.z);
        const closeEnough = fenceDistance(p.x, p.z) < FENCE.r + 5 && p.stuck > 1.1;
        if (left < 0.35 || closeEnough) this.#setState(p, 'watch');
        break;
      }
      case 'watch':
        want = this.#watch(p, dt);
        p.timer -= dt;
        if (p.timer <= 0) this.#setState(p, 'leave');
        break;
      case 'leave':
      case 'exit': {
        const door = ROOM.DOORS.find((d) => d.use === 'out' && d.side === p.side);
        const z = door.z0 + 0.4 + p.lane * (door.z1 - door.z0 - 0.8);
        const out = p.state === 'exit';
        want = this.#towards(p, p.side * (out ? HW + ROOM.CORRIDOR + 2 : HW - 0.6), z, p.pace);
        if (!out && p.x * p.side > HW - 1.1 && p.z > door.z0 && p.z < door.z1) this.#setState(p, 'exit');
        break;
      }
    }

    if (p.state === 'approach' || p.state === 'leave') this.#meander(p, want, dt);
    want.x += p.avoidX * 0.9;
    want.z += p.avoidZ * 0.9;
    if (p.yieldTime > 0) {
      p.yieldTime -= dt;
      want.x = want.x * 0.2 + p.yieldX * 1.5;
      want.z = want.z * 0.2 + p.yieldZ * 1.5;
      p.homeX = p.x; p.homeZ = p.z;   // people don't rush back to where they stood
    }
    p.grumble = Math.max(0, p.grumble - dt);
    p.mass = p.yieldTime > 0 ? config.MASS_YIELDING : p.state === 'watch' ? config.MASS_WATCHING : config.MASS_WALKING;

    const k = Math.min(1, 5 * dt);
    p.vx += (want.x - p.vx) * k;
    p.vz += (want.z - p.vz) * k;
  }

  #towards(p, x, z, pace) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1;
    const speed = pace * Math.min(1, d / 0.7);
    const want = { x: (dx / d) * speed, z: (dz / d) * speed };
    // Walk along the railing instead of into it
    const rx = p.x - FENCE.x, rz = p.z - FENCE.z, r = Math.hypot(rx, rz);
    if (r < FENCE.r + p.r + 0.5) {
      const nx = rx / r, nz = rz / r, inward = want.x * nx + want.z * nz;
      if (inward < -0.1) {
        const tx = want.x - inward * nx, tz = want.z - inward * nz, t = Math.hypot(tx, tz) || 1;
        want.x = (tx / t) * speed; want.z = (tz / t) * speed;
      }
    }
    return want;
  }

  #watch(p, dt) {
    // Hold your ground, but let the crowd carry you, and inch towards her
    const follow = Math.min(1, dt * 0.45);
    p.homeX += (p.x - p.homeX) * follow;
    p.homeZ += (p.z - p.homeZ) * follow;
    const want = { x: (p.homeX - p.x) * 0.9, z: (p.homeZ - p.z) * 0.9 };
    const dx = FENCE.x - p.x, dz = FENCE.z - p.z, d = Math.hypot(dx, dz);
    if (d > FENCE.r + p.r + 0.1) {
      want.x += (dx / d) * this.config.WATCHER_PUSH;
      want.z += (dz / d) * this.config.WATCHER_PUSH;
    }
    return want;
  }

  #meander(p, want, dt) {
    p.driftTimer -= dt;
    if (p.driftTimer <= 0) {
      p.driftTimer = this.random.range(1.2, 4);
      p.driftTarget = this.random.range(-0.6, 0.6);
    }
    p.drift += (p.driftTarget - p.drift) * Math.min(1, dt * 1.5);
    // Stuck behind someone: the detour gets bigger until there is a way past
    const angle = p.drift * (1 + Math.min(1.6, p.stuck * 0.5));
    const c = Math.cos(angle), s = Math.sin(angle), x = want.x;
    want.x = x * c - want.z * s;
    want.z = x * s + want.z * c;
  }

  // --- Contacts ---------------------------------------------------------------

  #solveContacts(bodies, pairs) {
    for (let n = 0; n < this.config.SOLVER_ITERATIONS; n++) {
      for (let i = 0; i < pairs.length; i += 2) {
        const a = pairs[i], b = pairs[i + 1];
        const dx = b.x - a.x, dz = b.z - a.z, touch = a.r + b.r;
        const d2 = dx * dx + dz * dz;
        if (d2 >= touch * touch) continue;
        const d = Math.sqrt(d2) || 1e-6;
        if (n === 0 && (a.isPlayer || b.isPlayer)) this.#bump(a.isPlayer ? b : a);
        const push = ((touch - d) * 0.55) / (1 / a.mass + 1 / b.mass) / d;
        a.x -= (dx * push) / a.mass; a.z -= (dz * push) / a.mass;
        b.x += (dx * push) / b.mass; b.z += (dz * push) / b.mass;
      }
      for (const b of bodies) keepInside(b);
    }
  }

  #bump(p) {
    // Only when you push into them, not when they lean on you
    const { player } = this;
    const towards = player.vx * (p.x - player.x) + player.vz * (p.z - player.z);
    if (this.won || towards < 0.12 || p.grumble > 0) return;
    p.grumble = 5;
    if (p.yieldTime > 0) return;
    this.stats.bumps++;
    this.events.push({ type: 'bump', person: p });
  }

  #settle(b, dt) {
    const mx = (b.x - b.px) / dt, mz = (b.z - b.pz) / dt;
    b.speed += (Math.hypot(mx, mz) - b.speed) * Math.min(1, dt * 7);
    if (b.isPlayer) return;
    // Being pushed around gives you some momentum, and being blocked takes it away
    b.vx += (mx - b.vx) * 0.3;
    b.vz += (mz - b.vz) * 0.3;
    const walking = b.state !== 'watch';
    b.stuck = walking && b.speed < b.pace * 0.35 ? b.stuck + dt : Math.max(0, b.stuck - dt * 2);

    let face = b.heading;
    if (b.state === 'watch') {
      face = Math.atan2(FENCE.x - b.x, -HD - b.z);
      if (b.selfie) face += Math.PI;
    } else if (Math.hypot(b.vx, b.vz) > 0.25) face = Math.atan2(b.vx, b.vz);
    b.heading = turn(b.heading, face, dt * 6);
  }

  #checkWin() {
    const { player, config } = this;
    const touching = fenceDistance(player.x, player.z) <= FENCE.r + player.r + 0.05;
    const inFront = Math.abs(fenceAngle(player.x, player.z)) <= (config.WIN_ANGLE * Math.PI) / 180;
    if (!touching || !inFront) return;
    this.won = true;
    this.events.push({ type: 'win', time: this.clock });
  }
}

/** Rotates an angle towards another one, the short way around. */
export function turn(from, to, amount) {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + d * Math.min(1, amount);
}
