import * as THREE from 'three';
import { FENCE, ROOM } from '../config.js';
import { MONA, SOUTH_LAYER } from './museum.js';

const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const ease = (t) => t * t * (3 - 2 * t);

/** The viewpoints: the cover, over your shoulder, face to face with her, and looking back out. */
export class Cameras {
  constructor() {
    const camera = (fov) => new THREE.PerspectiveCamera(fov, 1, 0.1, 60);
    this.scene = camera(46);
    this.closeUp = camera(30);
    this.reverse = camera(60);
    this.reverse.layers.enable(SOUTH_LAYER);
    this.travel = 0;                       // 0 on the cover, 1 while playing
    this.follow = { x: 0, z: ROOM.HALF_DEPTH };
    this.at = new THREE.Vector3();
  }

  /** Jump to the player instead of gliding there. */
  cut(player) {
    this.follow.x = player.x;
    this.follow.z = player.z;
  }

  update(player, blend, dt, playing, aspect) {
    const x = lerp(player.px, player.x, blend), z = lerp(player.pz, player.z, blend);
    const k = 1 - Math.exp(-dt * 7);
    this.follow.x += (x - this.follow.x) * k;
    this.follow.z += (z - this.follow.z) * k;
    this.travel = clamp(this.travel + (playing ? dt : -dt) / 1.1, 0, 1);
    const t = ease(this.travel);
    const { follow } = this;

    // Upright screens see less to the sides, so they stand a little further back
    const tall = clamp((1.2 - aspect) / 0.7, 0, 1);
    const from = [follow.x * 0.6 + 0.5, 2.75, follow.z + 4.6];
    // The denser the crowd gets, the more you need to look down on it to find yourself
    const near = ease(clamp((4 - follow.z) / 8, 0, 1));
    const to = [clamp(follow.x * 0.86, -6.6, 6.6), lerp(4.5, 5.7, near) + tall * 0.4, follow.z + lerp(5.7, 4.3, near) + tall * 1.6];
    this.scene.position.set(lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t));
    this.at.set(lerp(0.1, follow.x * 0.72, t), lerp(1.3, 1.35 - tall * 0.5, t), lerp(-ROOM.HALF_DEPTH, follow.z - lerp(4.2, 3, near), t));
    this.scene.lookAt(this.at);
    this.scene.fov = lerp(33, 46, t) + tall * 14 * t;
  }

  /** The two pictures on the last page. */
  updateEnding(player, closeUpAspect, time) {
    const sway = Math.sin(time * 0.4) * 0.05;
    // Fit her with her frame, whatever the shape of the panel
    const height = Math.max(MONA.height + 0.55, (MONA.height * 0.69 + 0.5) / closeUpAspect);
    const distance = height / 2 / Math.tan((this.closeUp.fov * Math.PI) / 360);
    this.closeUp.position.set(sway, MONA.y, MONA.z + 0.1 + distance);
    this.closeUp.lookAt(0, MONA.y, MONA.z);
    this.reverse.position.set(player.x * 0.4 - sway, 2.15, FENCE.z + 0.35);
    this.reverse.lookAt(player.x * 0.55, 1.62, FENCE.z + FENCE.r + 1);
  }
}

/** Where a point in the room ends up in a panel, in CSS pixels; null when it is behind the camera. */
export function project(camera, rect, x, y, z) {
  const v = new THREE.Vector3(x, y, z).project(camera);
  if (v.z > 1) return null;
  return { x: ((v.x + 1) / 2) * rect.width, y: ((1 - v.y) / 2) * rect.height };
}
