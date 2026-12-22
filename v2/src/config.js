// Everything worth tweaking. Distances are in meters, times in seconds, speeds in m/s.

export const CONFIG = {
  // --- The crowd --------------------------------------------------------
  CROWD_START: 120,            // visitors in the room when you walk in
  CROWD_MAX: 185,             // the room never holds more than this
  CROWD_GROWTH_PER_MINUTE: 26,
  VISITOR_SPEED: [0.85, 1.3], // slowest and fastest walkers
  WATCH_TIME: [25, 55],        // how long people stand in front of her
  WATCHER_PUSH: 0.3,         // how eagerly watchers shuffle into free space towards the railing
  SPAWN_INTERVAL: 0.22,
  TOUR_INTERVAL: [28, 45],    // time between two guided tours
  TOUR_SIZE: [6, 9],

  // --- You --------------------------------------------------------------
  PLAYER_SPEED: 1.7,
  PLAYER_ACCELERATION: 12,
  SQUEEZE_RADIUS: 0.21,       // turning sideways: your body radius while pushing against people
  PARDON_COOLDOWN: 5,
  PARDON_REACH: 2.6,          // how far a "Pardon!" carries
  PARDON_ARC: 38,             // degrees either side of where you are heading
  PARDON_TIME: 1.5,           // how long people keep stepping aside

  // --- Bodies (a higher mass is harder to push aside) --------------------
  RADIUS: 0.25,
  MASS_PLAYER: 1,
  MASS_WALKING: 4,
  MASS_WATCHING: 16,
  MASS_YIELDING: 0.6,
  SOLVER_ITERATIONS: 4,

  // --- Winning ------------------------------------------------------------
  WIN_ANGLE: 28,              // degrees either side of dead center that count as "in front of her"
  LEADERBOARD_SIZE: 10,
};

// The room: x runs west to east, z north to south. She hangs on the north side.
export const ROOM = {
  HALF_WIDTH: 8,
  HALF_DEPTH: 10,
  HEIGHT: 6.4,
  CORRIDOR: 3.2,                                    // length of the dark hallways behind the doors
  BLOCK: { halfWidth: 3.4, depth: 0.6, height: 5 }, // the freestanding wall she hangs on
  FENCE_RADIUS: 3,
  // Visitors come in at the back and leave near the front, on both sides
  DOORS: [
    { side: -1, z0: 5.2, z1: 8.2, use: 'in' },
    { side: 1, z0: 5.2, z1: 8.2, use: 'in' },
    { side: -1, z0: -8.6, z1: -5.8, use: 'out' },
    { side: 1, z0: -8.6, z1: -5.8, use: 'out' },
  ],
};

// The railing is a half circle against her wall; this is its center
export const FENCE = { x: 0, z: -ROOM.HALF_DEPTH + ROOM.BLOCK.depth, r: ROOM.FENCE_RADIUS };

export const STEP = 1 / 60;
