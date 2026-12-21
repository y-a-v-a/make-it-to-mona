import * as THREE from 'three';
import { INK_OUTPUT, LIGHT, ink, shared } from './ink.js';
import { createRandom } from '../sim/random.js';
import { ROOM } from '../config.js';

// Everybody in the room is one mesh, drawn in a single call. The geometry below is a person wearing
// every hat, haircut and backpack at once; per person, the vertex shader folds away what they don't
// have, picks their colors from the palette, and swings their arms and legs.

const LIMB = { BODY: 0, LEG_L: 1, LEG_R: 2, ARM_L: 3, ARM_R: 4, HEAD: 5, PHONE: 6 };
const SLOT = { SKIN: 0, HAIR: 1, TOP: 2, BOTTOM: 3, ACCENT: 4, INK: 5, SCREEN: 6, WHITE: 7, SHOE: 8 };
export const WEARS = {
  SHORT_HAIR: 1, BOB: 2, LONG_HAIR: 4, BUN: 8, CAP: 16, BERET: 32, SUN_HAT: 64,
  BACKPACK: 128, COAT: 256, FLAG: 512, BEARD: 1024, GLASSES: 2048, SCARF: 4096,
};

const GROUPS = {
  skin: ['#f8d9b0', '#eebd8e', '#cf9463', '#9a6440', '#694430'],
  hair: ['#2a1b1c', '#4a2f22', '#80542f', '#bd8843', '#e6c97f', '#94949a', '#dedad2', '#b85a30'],
  top: ['#e5ae3d', '#2f8d86', '#93c8df', '#35527d', '#f3ead4', '#83914a', '#7f4c74', '#e0a0a0', '#437350',
    '#a3a9ae', '#b9a8d6', '#ffffff', '#92633f', '#acdcc0', '#6189b3', '#f0c795'],
  bottom: ['#2b3a57', '#bfa371', '#757a82', '#322f39', '#55779f', '#70503a', '#ddd2b6'],
  tour: ['#c3e04f', '#f48fb4', '#6fd0e8', '#ffffff'],
  you: ['#ea3a1c', '#ffd23f'],
  guard: ['#23263a'],
};
const PALETTE = Object.values(GROUPS).flat();
const first = {};
Object.entries(GROUPS).reduce((n, [name, colors]) => { first[name] = n; return n + colors.length; }, 0);

const SHOULDER = [0.205, 1.34], HIP = [0.095, 0.82];
const FLOATS = 20;   // per person: five vec4s
const CAPACITY = 220;

// --- The body --------------------------------------------------------------

function buildBody() {
  const parts = [];
  /** Adds a primitive: move, stretch and turn it, then say what it is part of. */
  const add = (geometry, slot, limb, { at = [0, 0, 0], size = [1, 1, 1], turn = [0, 0, 0], wears = 0 } = {}) => {
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size));
    parts.push({ geometry: geometry.toNonIndexed().applyMatrix4(matrix), slot, limb, wears });
  };
  const ball = (w = 10, h = 7) => new THREE.SphereGeometry(1, w, h);
  const dome = (cut = 0.5) => new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI * cut);
  const tube = (top, bottom, height, sides = 8) => new THREE.CylinderGeometry(top, bottom, height, sides);
  const lathe = (points, sides = 12) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides);

  // Torso and coat
  add(lathe([[0.001, 0.78], [0.165, 0.79], [0.17, 0.92], [0.155, 1.08], [0.185, 1.28], [0.165, 1.37], [0.07, 1.43], [0.001, 1.44]]),
    SLOT.TOP, LIMB.BODY, { size: [1.12, 1, 0.78] });
  add(lathe([[0.001, 0.44], [0.25, 0.42], [0.2, 0.7], [0.16, 0.98]]), SLOT.TOP, LIMB.BODY, { size: [1.08, 1, 0.98], wears: WEARS.COAT });
  add(tube(0.055, 0.06, 0.12), SLOT.SKIN, LIMB.BODY, { at: [0, 1.45, 0] });
  add(new THREE.TorusGeometry(0.085, 0.038, 6, 12), SLOT.ACCENT, LIMB.BODY, { at: [0, 1.435, 0.005], turn: [Math.PI / 2 - 0.12, 0, 0], wears: WEARS.SCARF });
  add(new THREE.BoxGeometry(0.075, 0.34, 0.03), SLOT.ACCENT, LIMB.BODY, { at: [-0.07, 1.27, -0.155], turn: [0.1, 0, 0.12], wears: WEARS.SCARF });
  add(ball(8, 6), SLOT.ACCENT, LIMB.BODY, { at: [0, 1.15, -0.23], size: [0.17, 0.24, 0.12], wears: WEARS.BACKPACK });
  add(ball(8, 5), SLOT.ACCENT, LIMB.BODY, { at: [0, 1.06, -0.33], size: [0.11, 0.09, 0.06], wears: WEARS.BACKPACK });

  // Legs and arms hang straight down; the shader swings them
  for (const [side, leg, arm] of [[1, LIMB.LEG_L, LIMB.ARM_L], [-1, LIMB.LEG_R, LIMB.ARM_R]]) {
    add(tube(0.085, 0.055, 0.76), SLOT.BOTTOM, leg, { at: [side * HIP[0], 0.44, 0] });
    add(ball(8, 5), SLOT.SHOE, leg, { at: [side * HIP[0], 0.045, 0.045], size: [0.06, 0.05, 0.12] });
    add(tube(0.058, 0.042, 0.46), SLOT.TOP, arm, { at: [side * SHOULDER[0], 1.12, 0] });
    add(ball(8, 5), SLOT.TOP, arm, { at: [side * SHOULDER[0], SHOULDER[1], 0], size: [0.066, 0.06, 0.066] });
    add(ball(7, 5), SLOT.SKIN, arm, { at: [side * SHOULDER[0], 0.86, 0], size: [0.042, 0.055, 0.045] });
  }
  add(tube(0.01, 0.01, 0.62, 5), SLOT.INK, LIMB.ARM_R, { at: [-SHOULDER[0], 0.56, 0], wears: WEARS.FLAG });
  const flag = new THREE.BufferGeometry();
  const f = [-0.2, 0.52, 0, -0.2, 0.26, 0, 0.16, 0.39, 0];
  flag.setAttribute('position', new THREE.Float32BufferAttribute(f, 3));
  flag.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(6).fill(0), 2));
  flag.setIndex([0, 1, 2, 2, 1, 0]);
  flag.computeVertexNormals();
  add(flag, SLOT.ACCENT, LIMB.ARM_R, { at: [0, 0, 0], wears: WEARS.FLAG });

  // Head
  const head = (geometry, slot, options) => add(geometry, slot, LIMB.HEAD, options);
  head(ball(14, 10), SLOT.SKIN, { at: [0, 1.6, 0.005], size: [0.128, 0.15, 0.135] });
  head(ball(6, 5), SLOT.SKIN, { at: [0, 1.585, 0.145], size: [0.022, 0.03, 0.035] });
  for (const side of [-1, 1]) {
    head(ball(6, 4), SLOT.SKIN, { at: [side * 0.128, 1.59, 0], size: [0.02, 0.035, 0.028] });
    head(ball(6, 4), SLOT.INK, { at: [side * 0.047, 1.622, 0.125], size: [0.013, 0.02, 0.014] });
    head(new THREE.TorusGeometry(0.041, 0.006, 4, 12), SLOT.INK, { at: [side * 0.047, 1.62, 0.142], wears: WEARS.GLASSES });
  }
  head(new THREE.TorusGeometry(0.045, 0.007, 4, 8, Math.PI * 0.7), SLOT.INK, { at: [0, 1.565, 0.122], turn: [0.3, 0, Math.PI * 1.15] });
  head(dome(0.6), SLOT.HAIR, { at: [0, 1.62, -0.012], size: [0.143, 0.15, 0.15], turn: [-0.62, 0, 0], wears: WEARS.SHORT_HAIR });
  head(ball(12, 8), SLOT.HAIR, { at: [0, 1.6, -0.045], size: [0.168, 0.185, 0.14], wears: WEARS.BOB });
  head(dome(0.42), SLOT.HAIR, { at: [0, 1.625, 0], size: [0.146, 0.148, 0.15], turn: [-0.15, 0, 0], wears: WEARS.BOB | WEARS.LONG_HAIR });
  head(ball(10, 8), SLOT.HAIR, { at: [0, 1.49, -0.075], size: [0.15, 0.29, 0.1], wears: WEARS.LONG_HAIR });
  head(ball(8, 6), SLOT.HAIR, { at: [0, 1.775, -0.06], size: [0.07, 0.065, 0.07], wears: WEARS.BUN });
  head(dome(0.5), SLOT.HAIR, { at: [0, 1.522, 0.022], size: [0.112, 0.1, 0.12], turn: [Math.PI, 0, 0], wears: WEARS.BEARD });
  head(dome(0.5), SLOT.ACCENT, { at: [0, 1.645, -0.005], size: [0.172, 0.158, 0.176], wears: WEARS.CAP });
  head(tube(1, 1, 0.018, 10), SLOT.ACCENT, { at: [0, 1.655, 0.165], size: [0.11, 1, 0.11], wears: WEARS.CAP });
  head(ball(12, 6), SLOT.ACCENT, { at: [0.03, 1.735, -0.02], size: [0.19, 0.06, 0.185], turn: [-0.12, 0, -0.16], wears: WEARS.BERET });
  head(tube(0.008, 0.012, 0.05, 5), SLOT.ACCENT, { at: [0.035, 1.805, -0.025], wears: WEARS.BERET });
  head(dome(0.5), SLOT.ACCENT, { at: [0, 1.655, -0.005], size: [0.172, 0.158, 0.176], wears: WEARS.SUN_HAT });
  head(tube(1, 1, 0.02, 16), SLOT.ACCENT, { at: [0, 1.668, -0.005], size: [0.29, 1, 0.29], wears: WEARS.SUN_HAT });

  // A phone held up with both hands: the screen faces the owner, and everyone behind them
  add(new THREE.BoxGeometry(0.25, 0.15, 0.014), SLOT.INK, LIMB.PHONE, { at: [0, 1.56, 0.545] });
  add(new THREE.PlaneGeometry(0.225, 0.125), SLOT.SCREEN, LIMB.PHONE, { at: [0, 1.56, 0.535], turn: [0, Math.PI, 0] });
  const star = new THREE.CircleGeometry(1, 16);
  const p = star.attributes.position;
  for (let i = 1; i < p.count; i++) if (i % 2 === 0) p.setXY(i, p.getX(i) * 0.36, p.getY(i) * 0.36);
  add(star, SLOT.WHITE, LIMB.PHONE, { at: [0, 0, 0] });
  add(star, SLOT.WHITE, LIMB.PHONE, { at: [0, 0, 0], turn: [0, Math.PI, 0] });

  // Join everything
  const count = parts.reduce((n, { geometry }) => n + geometry.attributes.position.count, 0);
  const body = new THREE.InstancedBufferGeometry();
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2), part = new Float32Array(count * 3);
  let i = 0;
  for (const { geometry: { attributes: a }, slot, limb, wears } of parts) {
    position.set(a.position.array, i * 3);
    normal.set(a.normal.array, i * 3);
    uv.set(a.uv.array, i * 2);
    for (let k = 0; k < a.position.count; k++) part.set([slot, limb, wears], (i + k) * 3);
    i += a.position.count;
  }
  body.setAttribute('position', new THREE.BufferAttribute(position, 3));
  body.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  body.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  body.setAttribute('aPart', new THREE.BufferAttribute(part, 3));
  return body;
}

const instanceInputs = /* glsl */ `
  in vec4 iPlace;    // x, z, heading, height
  in vec4 iMove;     // step phase, stride, phone up, head turn
  in vec4 iLook;     // id, wears, darkness, girth
  in vec4 iColors;   // skin, hair, top, bottom (palette indices)
  in vec4 iExtra;    // accent (palette index), shoulders turned sideways, arm up, flash
`;

const vertexShader = /* glsl */ `
  ${instanceInputs}
  in vec3 aPart;
  uniform vec3 uPalette[${PALETTE.length}];
  out vec3 vNormal;
  out vec2 vUv;
  out float vDepth;
  flat out vec3 vColor;
  flat out float vId;
  flat out int vSlot;

  mat2 spin(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  // Turns a point (and its normal) around the x axis, at height y
  void pitch(inout vec3 p, inout vec3 n, float y, float a) {
    p.y -= y; p.yz = spin(a) * p.yz; p.y += y; n.yz = spin(a) * n.yz;
  }

  void main() {
    vec3 p = position, n = normal;
    int slot = int(aPart.x + 0.5), limb = int(aPart.y + 0.5), needs = int(aPart.z + 0.5);
    int wears = int(iLook.y + 0.5);
    float swing = sin(iMove.x) * iMove.y, raise = iMove.z;

    if (limb == ${LIMB.LEG_L} || limb == ${LIMB.LEG_R}) {
      pitch(p, n, ${HIP[1]}, (limb == ${LIMB.LEG_L} ? -swing : swing) * ((wears & ${WEARS.COAT}) != 0 ? 0.4 : 0.62));
    } else if (limb == ${LIMB.ARM_L} || limb == ${LIMB.ARM_R}) {
      float side = limb == ${LIMB.ARM_L} ? 1.0 : -1.0;
      float lift = mix(side * swing * 0.6, -1.95, raise);
      if (side < 0.0) lift = mix(lift, -2.75, iExtra.z);
      vec3 joint = vec3(side * ${SHOULDER[0]}, ${SHOULDER[1]}, 0.0);
      float in_ = -side * 0.3 * raise;                 // both hands meet at the phone
      p -= joint;
      p.yz = spin(lift) * p.yz; n.yz = spin(lift) * n.yz;
      p.zx = spin(in_) * p.zx; n.zx = spin(in_) * n.zx;
      p += joint;
    } else if (limb == ${LIMB.HEAD}) {
      p.zx = spin(iMove.w) * p.zx; n.zx = spin(iMove.w) * n.zx;
    } else if (limb == ${LIMB.PHONE}) {
      if (slot == ${SLOT.WHITE}) p = p * 0.3 * iExtra.w + vec3(0.0, 1.62, 0.56);
      if (raise < 0.8 || (slot == ${SLOT.WHITE} && iExtra.w < 0.05)) p = vec3(0.0);
    }
    if (needs != 0 && (wears & needs) == 0) p = vec3(0.0);

    // Shoulders turn sideways to squeeze through, while the head keeps looking ahead
    if (limb == ${LIMB.HEAD}) { p.zx = spin(-iExtra.y) * p.zx; n.zx = spin(-iExtra.y) * n.zx; }
    p.xz *= iLook.w;
    p.y += abs(cos(iMove.x)) * 0.035 * iMove.y;
    p *= iPlace.w;
    float yaw = iPlace.z + iExtra.y;
    p.zx = spin(yaw) * p.zx; n.zx = spin(yaw) * n.zx;
    p.xz += iPlace.xy;

    float index = slot == ${SLOT.SKIN} ? iColors.x : slot == ${SLOT.HAIR} ? iColors.y : slot == ${SLOT.TOP} ? iColors.z
      : slot == ${SLOT.BOTTOM} ? iColors.w : iExtra.x;
    vec3 color = uPalette[int(index + 0.5)];
    if (slot == ${SLOT.INK}) color = vec3(0.09, 0.08, 0.115);
    if (slot == ${SLOT.SHOE}) color = vec3(0.27, 0.2, 0.19);
    if (slot == ${SLOT.WHITE}) color = vec3(1.0);
    vColor = mix(color, vec3(0.075, 0.09, 0.16), iLook.z);

    // One line around every limb and every color; eyes are drawn without one
    float shape = slot == ${SLOT.INK} ? 0.0 : float(slot);
    vId = fract(iLook.x * 0.618034 + float(limb) * 0.137 + shape * 0.311);
    vSlot = slot;
    vNormal = n;
    vUv = uv;
    vec4 view = viewMatrix * vec4(p, 1.0);
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`;

const fragmentShader = /* glsl */ `
  ${INK_OUTPUT}
  in vec3 vNormal;
  in vec2 vUv;
  in float vDepth;
  flat in vec3 vColor;
  flat in float vId;
  flat in int vSlot;
  uniform vec3 uLight;
  uniform sampler2D uScreen;
  void main() {
    vec3 color = vColor;
    if (vSlot == ${SLOT.SCREEN}) {
      // What the phone sees: her, and a lot of wall
      vec2 at = vec2((vUv.x - 0.5) * 2.4 + 0.5, (vUv.y - 0.5) * 1.05 + 0.5);
      bool inside = all(greaterThan(at, vec2(0.0))) && all(lessThan(at, vec2(1.0)));
      color = inside ? texture(uScreen, at).rgb : vec3(0.36, 0.52, 0.72);
    } else if (vSlot != ${SLOT.WHITE}) {
      float tone = 1.0 - smoothstep(-0.7, 0.3, dot(normalize(vNormal), uLight));
      color = mix(color, color * vec3(0.62, 0.56, 0.68), halftone(tone));
    }
    outColor = vec4(color, 1.0);
    outInk = vec4(0.5, 0.5, vId, lineWeight(vDepth));
  }
`;

const shadowVertexShader = /* glsl */ `
  ${instanceInputs}
  out vec2 vAt;
  void main() {
    vAt = position.xz;
    vec3 p = vec3(position.x * 0.36 + 0.09, 0.012, position.z * 0.3 - 0.05) * vec3(iPlace.w * iLook.w, 1.0, iPlace.w);
    p.xz += iPlace.xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

const shadowFragmentShader = /* glsl */ `
  ${INK_OUTPUT}
  in vec2 vAt;
  uniform vec3 uColor;
  uniform float uId;
  void main() {
    if (halftone((1.15 - length(vAt)) * 1.6) < 0.5) discard;
    outColor = vec4(uColor, 1.0);
    outInk = vec4(0.5, 1.0, uId, 0.0);   // the same as the floor, so there is no line in between
  }
`;

// --- Dressing up --------------------------------------------------------------

function dress(person) {
  const random = createRandom(Math.floor(person.look * 1e9));
  const color = (group) => first[group] + Math.floor(random.next() * GROUPS[group].length);
  let wears = random.pick([WEARS.SHORT_HAIR, WEARS.SHORT_HAIR, WEARS.BOB, WEARS.LONG_HAIR, WEARS.SHORT_HAIR | WEARS.BUN, 0]);
  if (wears === WEARS.SHORT_HAIR && random.chance(0.3)) wears |= WEARS.BEARD;
  if (random.chance(0.25)) wears |= WEARS.GLASSES;
  if (random.chance(0.24)) wears |= WEARS.COAT;
  if (random.chance(0.26)) wears |= WEARS.BACKPACK;
  const hat = random.next();
  if (!(wears & WEARS.BUN)) wears |= hat < 0.1 ? WEARS.CAP : hat < 0.17 ? WEARS.SUN_HAT : 0;
  const child = !person.tour && random.chance(0.09);
  const look = {
    wears, skin: color('skin'), hair: color('hair'), top: color('top'), bottom: color('bottom'), accent: color('top'),
    height: child ? random.range(0.62, 0.78) : random.range(0.92, 1.1), girth: random.range(0.93, 1.16), armUp: 0,
  };
  if (person.tour) {
    look.accent = first.tour + (person.tour.id % GROUPS.tour.length);
    look.wears = (wears & ~(WEARS.SUN_HAT | WEARS.BUN | WEARS.BACKPACK)) | WEARS.CAP;
    if (person.guide) Object.assign(look, { wears: look.wears | WEARS.FLAG, height: 1.05, armUp: 1 });
  }
  return look;
}

export const PLAYER_LOOK = {
  wears: WEARS.SHORT_HAIR | WEARS.COAT | WEARS.SCARF | WEARS.BERET,
  skin: first.skin + 1, hair: first.hair, top: first.you, bottom: first.bottom, accent: first.you + 1,
  height: 1.04, girth: 1, armUp: 0,
};
const GUARD_LOOK = {
  wears: WEARS.SHORT_HAIR, skin: first.skin + 2, hair: first.hair, top: first.guard, bottom: first.guard,
  accent: first.guard, height: 1.1, girth: 1.1, armUp: 0,
};

// --- The mesh -------------------------------------------------------------------

export class People {
  /** @param {THREE.Texture} monaTexture  what everybody has on their screen */
  constructor(monaTexture, floorId) {
    this.object = new THREE.Group();
    this.buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(CAPACITY * FLOATS), FLOATS);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    this.states = new WeakMap();   // person -> how they look and move right now

    const attach = (geometry) => {
      ['iPlace', 'iMove', 'iLook', 'iColors', 'iExtra'].forEach((name, i) =>
        geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4)));
      return geometry;
    };
    const disc = new THREE.InstancedBufferGeometry();
    const circle = new THREE.CircleGeometry(1.15, 18).rotateX(-Math.PI / 2);
    disc.setIndex(circle.index);
    disc.setAttribute('position', circle.attributes.position);

    this.geometries = [attach(buildBody()), attach(disc)];
    const body = new THREE.Mesh(this.geometries[0], new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader, fragmentShader,
      uniforms: {
        uDot: shared.uDot, uLight: { value: LIGHT }, uScreen: { value: monaTexture },
        uPalette: { value: PALETTE.map(ink) },
      },
    }));
    const shadow = new THREE.Mesh(this.geometries[1], new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: shadowVertexShader, fragmentShader: shadowFragmentShader,
      uniforms: { uDot: shared.uDot, uColor: { value: ink('#a8733a') }, uId: { value: floorId } },
    }));
    body.frustumCulled = shadow.frustumCulled = false;
    this.object.add(shadow, body);

    this.guard = { x: 2.15, z: -ROOM.HALF_DEPTH + 1.5, px: 2.15, pz: -ROOM.HALF_DEPTH + 1.5, heading: -0.4, speed: 0, id: 7 };
  }

  /**
   * @param {import('../sim/world.js').World} world
   * @param {number} blend  how far we are between the last two simulation steps (0..1)
   * @param {boolean} calm  no flashing lights
   */
  update(world, blend, dt, time, calm = false) {
    const { player } = world;
    let n = 0;
    this.#write(n++, player, PLAYER_LOOK, 0.5, blend, dt, { sideways: player.pressed * 0.85 });
    const { guard } = this;
    const toPlayer = Math.atan2(player.x - guard.x, player.z - guard.z);
    this.#write(n++, guard, GUARD_LOOK, 3.7, blend, dt, { lookAt: toPlayer });

    for (const p of world.people) {
      if (n >= CAPACITY) break;
      const state = this.#state(p);
      state.look ??= dress(p);
      // Phones go up and down, and now and then there is a flash (which is not allowed)
      const beat = (time * 0.11 + p.look * 7) % 1;
      const filming = p.state === 'watch' && p.photographs && beat < 0.72 && p.yieldTime <= 0;
      const flash = !calm && filming && p.look < 0.35 ? Math.max(0, 1 - Math.abs(beat - 0.5) * 160) : 0;
      const annoyed = p.grumble > 3.4;
      this.#write(n++, p, state.look, p.id, blend, dt, {
        phone: filming, flash,
        lookAt: annoyed ? Math.atan2(player.x - p.x, player.z - p.z) : null,
        dark: Math.min(1, Math.max(0, (Math.abs(p.x) - ROOM.HALF_WIDTH + 0.1) / 1.7)),
      });
    }
    for (const g of this.geometries) g.instanceCount = n;
    this.buffer.needsUpdate = true;
  }

  #state(p) {
    let state = this.states.get(p);
    if (!state) this.states.set(p, (state = { phase: (p.id ?? 0) * 1.7, raise: 0, yaw: 0, look: null }));
    return state;
  }

  #write(n, p, look, id, blend, dt, { phone = false, flash = 0, lookAt = null, dark = 0, sideways = 0 }) {
    const state = this.#state(p);
    const stride = Math.min(1, p.speed / 1.1);
    state.phase += dt * (3 + p.speed * 5.2) * (stride > 0.08 ? 1 : 0);
    state.raise += ((phone ? 1 : 0) - state.raise) * Math.min(1, dt * 7);
    let yaw = lookAt === null ? 0 : Math.atan2(Math.sin(lookAt - p.heading), Math.cos(lookAt - p.heading));
    yaw = Math.max(-1.3, Math.min(1.3, yaw));
    state.yaw += (yaw - state.yaw) * Math.min(1, dt * 8);
    this.buffer.array.set([
      p.px + (p.x - p.px) * blend, p.pz + (p.z - p.pz) * blend, p.heading, look.height,
      state.phase, stride, state.raise, state.yaw,
      id, look.wears, dark, look.girth,
      look.skin, look.hair, look.top, look.bottom,
      look.accent, sideways, look.armUp, flash,
    ], n * FLOATS);
  }
}
