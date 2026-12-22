// Two simple players, to check that the room can be crossed and stays a challenge
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { FENCE, STEP } from '../src/config.js';

const goal = ({ player }) => Math.atan2(FENCE.x - player.x, FENCE.z + FENCE.r - player.z);
const walk = (angle, pardon = false) => ({ x: Math.sin(angle), z: Math.cos(angle), pardon });
const crowded = ({ people, player, distanceToGo }) =>
  distanceToGo < 5 && people.some((p) => Math.hypot(p.x - player.x, p.z - player.z) < 0.6);

/** Leans on the arrow key and hopes for the best. */
const stubborn = (world) => walk(goal(world));
/** The same, but says pardon whenever people are in the way. */
const polite = (world) => walk(goal(world), crowded(world));

function visit(seed, bot, limit = 180) {
  const world = new World({ seed });
  while (!world.won && world.clock < limit) world.step(STEP, bot(world));
  return world;
}

test('stubborn visitors get there too, but being polite is faster', () => {
  const seeds = [1, 2, 3, 4, 5, 6];
  const median = (bot) => seeds.map((seed) => visit(seed, bot)).map((w) => (w.won ? w.clock : Infinity)).sort((a, b) => a - b)[3];
  const stubbornTime = median(stubborn), politeTime = median(polite);
  assert.ok(stubbornTime > 20 && stubbornTime < 120, `stubborn: ${stubbornTime}`);
  assert.ok(politeTime > 10 && politeTime < stubbornTime, `polite: ${politeTime}, stubborn: ${stubbornTime}`);
});
