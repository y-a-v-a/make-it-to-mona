import { CONFIG } from '../config.js';

const KEY = 'make-it-to-mona-v2';

export const cleanName = (text) => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);

export function formatTime(seconds) {
  // Count in tenths, so 59.96 becomes 1:00.0 and not 0:60.0
  const tenths = Math.round(seconds * 10);
  return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`;
}

/** The fastest visits, kept in this browser. Works without storage too, it just forgets. */
export function readScores() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return list.filter((s) => typeof s?.name === 'string' && Number.isFinite(s.time)).sort((a, b) => a.time - b.time)
      .slice(0, CONFIG.LEADERBOARD_SIZE);
  } catch {
    return [];
  }
}

export function qualifies(time) {
  const list = readScores();
  return list.length < CONFIG.LEADERBOARD_SIZE || time < list.at(-1).time;
}

/** @returns the new entry, so it can be pointed out in the list; null when it could not be saved */
export function addScore(name, time) {
  const entry = { name, time, at: Date.now() };
  const list = [...readScores(), entry].sort((a, b) => a.time - b.time).slice(0, CONFIG.LEADERBOARD_SIZE);
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    return entry;
  } catch {
    return null;   // storage is full or off limits
  }
}
