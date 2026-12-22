import { ROOM, FENCE } from '../config.js';

const { HALF_WIDTH: HW, HALF_DEPTH: HD, BLOCK, DOORS } = ROOM;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const fenceDistance = (x, z) => Math.hypot(x - FENCE.x, z - FENCE.z);

/** Angle around the railing: 0 is right in front of her, +/- PI/2 is along the wall. */
export const fenceAngle = (x, z) => Math.atan2(x - FENCE.x, z - FENCE.z);

export const fencePoint = (angle, distance) => ({
  x: FENCE.x + Math.sin(angle) * distance,
  z: FENCE.z + Math.cos(angle) * distance,
});

export const doorAt = (side, z) => DOORS.find((d) => d.side === side && z > d.z0 && z < d.z1);

/** Moves a body out of walls, door posts, her wall and the railing. */
export function keepInside(body) {
  const side = Math.sign(body.x) || 1;

  if (Math.abs(body.x) >= HW && !body.isPlayer) {
    // In a hallway: stay between its walls
    const door = DOORS.find((d) => d.side === side && body.z > d.z0 - 0.5 && body.z < d.z1 + 0.5);
    if (door) body.z = clamp(body.z, door.z0 + body.r, door.z1 - body.r);
    else body.x = side * (HW - body.r);
  } else {
    body.z = clamp(body.z, -HD + body.r, HD - body.r);
    if (Math.abs(body.x) > HW - body.r) {
      const door = body.isPlayer ? null : doorAt(side, body.z);
      if (!door) body.x = side * (HW - body.r);
      else for (const postZ of [door.z0, door.z1]) pushOutOfPoint(body, side * HW, postZ);
    }
  }

  pushOutOfBlock(body);

  const dx = body.x - FENCE.x, dz = body.z - FENCE.z, min = FENCE.r + body.r;
  const d = Math.hypot(dx, dz);
  if (d < min) {
    body.x = d ? FENCE.x + (dx / d) * min : FENCE.x;
    body.z = d ? FENCE.z + (dz / d) * min : FENCE.z + min;
  }
}

function pushOutOfPoint(body, x, z) {
  const dx = body.x - x, dz = body.z - z, d = Math.hypot(dx, dz);
  if (d >= body.r || d === 0) return;
  body.x = x + (dx / d) * body.r;
  body.z = z + (dz / d) * body.r;
}

function pushOutOfBlock(body) {
  const right = BLOCK.halfWidth + body.r, front = -HD + BLOCK.depth + body.r;
  if (Math.abs(body.x) >= right || body.z >= front) return;
  // Leave by whichever face is nearest
  if (right - Math.abs(body.x) < front - body.z) body.x = (Math.sign(body.x) || 1) * right;
  else body.z = front;
}
