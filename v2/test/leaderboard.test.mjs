import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { addScore, cleanName, formatTime, qualifies, readScores } from '../src/ui/leaderboard.js';
import { CONFIG } from '../src/config.js';

const useStorage = (storage) => Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });

beforeEach(() => {
  const data = new Map();
  useStorage({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) });
});

test('times are written as minutes, seconds and tenths', () => {
  assert.equal(formatTime(0), '0:00.0');
  assert.equal(formatTime(42.34), '0:42.3');
  assert.equal(formatTime(59.96), '1:00.0', 'should not become 0:60.0');
  assert.equal(formatTime(125.5), '2:05.5');
});

test('names are up to four letters or digits', () => {
  assert.equal(cleanName('lisa del giocondo'), 'LISA');
  assert.equal(cleanName(' <b>7!'), 'B7');
});

test('the leaderboard keeps the fastest times, in order', () => {
  for (let i = 0; i < CONFIG.LEADERBOARD_SIZE + 3; i++) addScore(`N${i}`, 100 - i);
  const scores = readScores();
  assert.equal(scores.length, CONFIG.LEADERBOARD_SIZE);
  assert.equal(scores[0].time, 100 - CONFIG.LEADERBOARD_SIZE - 2);
  assert.deepEqual(scores.map((s) => s.time), scores.map((s) => s.time).sort((a, b) => a - b));
  assert.equal(qualifies(scores.at(-1).time + 1), false);
  assert.equal(qualifies(scores.at(-1).time - 1), true);
});

test('broken or blocked storage is no reason not to play, but a lost score is reported', () => {
  useStorage({ getItem: () => '{"not": "a list"}', setItem: () => { throw new Error('full'); } });
  assert.deepEqual(readScores(), []);
  assert.equal(addScore('MONA', 12), null);
  useStorage(undefined);
  assert.equal(addScore('MONA', 12), null);
  assert.deepEqual(readScores(), []);
  assert.equal(qualifies(12), true);
});
