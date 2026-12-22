import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { CONFIG, FENCE, ROOM, STEP } from '../src/config.js';

const run = (world, seconds, input, each = () => {}) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) { world.step(STEP, input); each(world); }
  return world;
};
const emptyRoom = (seed = 1) =>
  new World({ seed, config: { ...CONFIG, CROWD_START: 0, CROWD_MAX: 0, CROWD_GROWTH_PER_MINUTE: 0 } });
const place = (world, x, z) => Object.assign(world.player, { x, z, px: x, pz: z, vx: 0, vz: 0 });
const SOUTH = { x: 0, z: 1 }, NORTH = { x: 0, z: -1 };

test('the same seed and input give exactly the same visit', () => {
  const trace = (seed) => {
    const w = run(new World({ seed }), 20, NORTH);
    return [w.player.x, w.player.z, w.people.length, ...w.people.map((p) => p.x)];
  };
  assert.deepEqual(trace(7), trace(7));
  assert.notDeepEqual(trace(7), trace(8));
});

test('nobody walks through walls, her wall or the railing', () => {
  const eps = 0.02, problems = [];
  const inHallway = (p) => ROOM.DOORS.some((d) => d.side === Math.sign(p.x) && p.z - p.r >= d.z0 - eps && p.z + p.r <= d.z1 + eps);
  run(new World({ seed: 3 }), 60, NORTH, (w) => {
    for (const p of [...w.people, w.player]) {
      if (Math.hypot(p.x - FENCE.x, p.z - FENCE.z) < FENCE.r + p.r - eps) problems.push(['railing', p.x, p.z]);
      if (Math.abs(p.z) > ROOM.HALF_DEPTH - p.r + eps) problems.push(['north or south wall', p.x, p.z]);
      if (Math.abs(p.x) > ROOM.HALF_WIDTH && !inHallway(p)) problems.push(['side wall', p.x, p.z]);
    }
  });
  assert.deepEqual(problems.slice(0, 5), [], `${problems.length} problems`);
});

test('the room fills up over time, but never past its maximum', () => {
  const world = new World({ seed: 5, config: { ...CONFIG, CROWD_GROWTH_PER_MINUTE: 90 } });
  const start = world.people.length;
  let most = 0;
  run(world, 75, SOUTH, (w) => { most = Math.max(most, w.people.length); });
  assert.ok(start >= CONFIG.CROWD_START * 0.9 && start <= CONFIG.CROWD_START + 10, `started with ${start}`);
  assert.ok(most <= CONFIG.CROWD_MAX, `${most} visitors`);
  assert.ok(world.people.length >= CONFIG.CROWD_MAX * 0.85, `only ${world.people.length} visitors in the end`);
});

test('the room does not fill up while you are still reading the instructions', () => {
  const world = run(new World({ seed: 11 }), 90);
  assert.equal(world.crowdTarget, CONFIG.CROWD_START);
  // A guided tour can still push it over for a moment
  assert.ok(world.people.length <= CONFIG.CROWD_START + CONFIG.TOUR_SIZE[1] + 1, `${world.people.length} visitors`);
});

test('visitors come in, watch, and leave through the doors near the front', () => {
  const world = new World({ seed: 9 });
  const seen = new Map();
  run(world, 100, undefined, (w) => {
    for (const p of w.people) {
      const states = seen.get(p) ?? seen.set(p, []).get(p);
      if (states.at(-1) !== p.state) states.push(p.state);
    }
  });
  const gone = [...seen.keys()].filter((p) => !world.people.includes(p));
  const complete = gone.filter((p) => seen.get(p).join() === 'enter,approach,watch,leave,exit');
  assert.ok(complete.length > 10, `only ${complete.length} complete visits`);
  assert.ok(gone.every((p) => p.state === 'exit' && p.z < -5), 'somebody vanished inside the room');
});

test('people gather right in front of her', () => {
  const world = run(new World({ seed: 2 }), 20);
  const watching = world.people.filter((p) => p.state === 'watch');
  const inFront = watching.filter((p) => Math.abs(Math.atan2(p.x - FENCE.x, p.z - FENCE.z)) < Math.PI / 4);
  assert.ok(watching.length > 35, `${watching.length} people watching`);
  assert.ok(inFront.length / watching.length > 0.55, `${inFront.length} of ${watching.length} in front`);
});

test('guided tours come in together and stand together', () => {
  const world = new World({ seed: 4 });
  let tour;
  run(world, 60, undefined, (w) => {
    const guide = w.people.find((p) => p.guide && p.state === 'watch');
    if (!tour && guide) tour = w.people.filter((p) => p.tour === guide.tour);
  });
  assert.ok(tour?.length >= CONFIG.TOUR_SIZE[0], `${tour?.length} people in the tour`);
  assert.equal(tour.filter((p) => p.guide).length, 1);
});

test('touching the railing in front of her wins, and freezes your time', () => {
  const world = emptyRoom();
  place(world, 0, FENCE.z + FENCE.r + 2);
  run(world, 2);
  assert.equal(world.clock, 0, 'standing still costs nothing');
  run(world, 3, NORTH);
  assert.equal(world.won, true);
  assert.ok(world.takeEvents().some((e) => e.type === 'win'));
  const { clock } = world, { z } = world.player;
  assert.ok(clock > 0.8 && clock < 2, `${clock} seconds for 2 meters`);
  run(world, 1, SOUTH);
  assert.equal(world.clock, clock);
  assert.ok(Math.abs(world.player.z - z) < 0.1, 'you stay where you are');
});

test('touching the railing from the side does not count', () => {
  const world = emptyRoom();
  place(world, 5, FENCE.z + 0.8);
  run(world, 3, { x: -1, z: 0 });
  assert.ok(world.distanceToGo < 0.1, 'should be at the railing');
  assert.equal(world.won, false);
});

test('you cannot leave the room', () => {
  const world = emptyRoom();
  for (const { side, z0, z1 } of ROOM.DOORS) {
    place(world, side * 6, (z0 + z1) / 2);
    run(world, 3, { x: side, z: 0 });
    assert.ok(Math.abs(world.player.x) < ROOM.HALF_WIDTH, `walked out at x ${world.player.x}`);
  }
});

test('half a push on the joystick walks at half speed', () => {
  const speed = (push) => {
    const world = emptyRoom();
    place(world, 0, 8);
    run(world, 1, { x: 0, z: -push });
    return -world.player.vz;
  };
  assert.ok(Math.abs(speed(1) - CONFIG.PLAYER_SPEED) < 0.01);
  assert.ok(Math.abs(speed(0.5) - CONFIG.PLAYER_SPEED / 2) < 0.01);
});

test('pardon: people ahead step aside, others do not, and it takes time before it works again', () => {
  const world = new World({ seed: 6 });
  run(world, 9, NORTH);
  const { player } = world;
  world.takeEvents();
  world.step(STEP, { ...NORTH, pardon: true });
  const events = world.takeEvents();
  const asked = events.filter((e) => e.type === 'yield').map((e) => e.person);
  assert.ok(events.some((e) => e.type === 'pardon'));
  assert.ok(asked.length > 0, 'nobody listened');
  for (const p of asked) {
    assert.ok(Math.hypot(p.x - player.x, p.z - player.z) <= CONFIG.PARDON_REACH + 0.05);
    assert.ok(p.z < player.z + 0.75, 'somebody behind you moved');
  }
  world.step(STEP, { ...NORTH, pardon: true });
  assert.equal(world.takeEvents().some((e) => e.type === 'pardon'), false, 'no second pardon right away');
  assert.equal(world.stats.pardons, 1);
});
