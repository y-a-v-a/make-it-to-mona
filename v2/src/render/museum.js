import * as THREE from 'three';
import { CONFIG, ROOM, FENCE } from '../config.js';
import { inkMaterial, inkTexture, makeCanvas, shapeId } from './ink.js';
import { MONA_ASPECT, drawMona, drawMonaExpression } from './monalisa.js';
import { drawCana, drawPastoral, drawPortrait } from './paintings.js';

const { HALF_WIDTH: HW, HALF_DEPTH: HD, HEIGHT, CORRIDOR, BLOCK, DOORS } = ROOM;
const DOOR_HEIGHT = 3;
const WALL = '#2f5f97', WALL_SHADE = '#1c3a66', BLOCK_COLOR = '#3f78b5';
const FLOOR = '#e6b368', FLOOR_LINE = '#c98f48', GOLD = '#e8b23a', WOOD = '#a8622f';

/** The south wall is cut away in the game, like in a dollhouse; only the last picture shows it. */
export const SOUTH_LAYER = 1;

// She is really 77 cm tall. This version is a bit more generous.
export const MONA = { x: 0, y: 2.4, z: -HD + BLOCK.depth + 0.09, height: 2 };

const PORTRAITS = [
  { wall: '#4a5a50', coat: '#262330', hair: '#3b2418', glove: true },                     // man with a glove
  { wall: '#6b3a30', coat: '#2f4f7a', hair: '#c98a3a', hat: '#7a2f3a' },
  { wall: '#39424f', coat: '#7a4a2a', hair: '#8d8a86', beard: true, hat: '#22202a' },     // a painter, by himself
  { wall: '#5a4a34', coat: '#3f5a46', hair: '#7d3f22', collar: '#e8b23a' },
];

export class Museum {
  constructor() {
    this.object = new THREE.Group();
    this.floorId = shapeId();
    this.#floor();
    this.#walls();
    this.#ceiling();
    this.#railing();
    this.#mona();
    this.#otherPaintings();
  }

  #add(geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    this.object.add(mesh);
    return mesh;
  }

  #plane(width, height, material, x, y, z, turnY = 0) {
    const mesh = this.#add(new THREE.PlaneGeometry(width, height), material, x, y, z);
    mesh.rotation.y = turnY;
    return mesh;
  }

  #floor() {
    const [canvas, g] = makeCanvas(512, 512);
    herringbone(g, 512);
    const map = inkTexture(canvas, { repeat: true });
    const id = this.floorId;
    const floor = new THREE.PlaneGeometry(2 * HW, 2 * HD).rotateX(-Math.PI / 2);
    // Turned 45 degrees, so the pattern points towards her
    const { position, uv } = floor.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) / 3, z = position.getZ(i) / 3;
      uv.setXY(i, (x + z) * Math.SQRT1_2, (z - x) * Math.SQRT1_2);
    }
    this.#add(floor, inkMaterial({ map, id, shade: '#c48a45', lit: 0, glow: [0, -HD, 12, 46] }));

    // The spot to reach, and the off-limits floor behind the railing
    const angle = (CONFIG.WIN_ANGLE * Math.PI) / 180;
    const goal = new THREE.RingGeometry(FENCE.r, FENCE.r + 0.62, 32, 1, -Math.PI / 2 - angle, 2 * angle).rotateX(-Math.PI / 2);
    this.goal = this.#add(goal, inkMaterial({ color: '#ffd23f', shade: FLOOR, lit: 0, glow: [0, FENCE.z, 2.7, 4.2], id }), FENCE.x, 0.006, FENCE.z);
    const inside = new THREE.CircleGeometry(FENCE.r, 48, Math.PI, Math.PI).rotateX(-Math.PI / 2);
    this.#add(inside, inkMaterial({ color: '#c97a4a', shade: '#a85f38', lit: 0, glow: [0, FENCE.z, 1.2, 4.4], id }), FENCE.x, 0.004, FENCE.z);
  }

  #walls() {
    const wall = inkMaterial({ color: WALL, shade: WALL_SHADE, lit: 0, glow: [MONA.y, -HD, 5, 19] });
    const skirting = inkMaterial({ color: '#173056', lit: 0 });
    const doorFrame = inkMaterial({ color: '#d9c9a3', shade: '#a8956a' });
    const dark = inkMaterial({ color: '#13172a', lit: 0, side: THREE.BackSide });

    this.#plane(2 * HW, HEIGHT, wall, 0, HEIGHT / 2, -HD);
    this.#plane(2 * HW, 0.28, skirting, 0, 0.14, -HD + 0.01);
    this.#plane(2 * HW, HEIGHT, wall, 0, HEIGHT / 2, HD, Math.PI).layers.set(SOUTH_LAYER);

    for (const side of [-1, 1]) {
      const turn = (-side * Math.PI) / 2, x = side * HW;
      const doors = DOORS.filter((d) => d.side === side).sort((a, b) => a.z0 - b.z0);
      // Wall between the doors, and above them. It runs on past the south wall, which is cut away for you.
      const edges = [-HD, ...doors.flatMap((d) => [d.z0, d.z1]), HD + 3];
      for (let i = 0; i < edges.length; i += 2) {
        const width = edges[i + 1] - edges[i], z = (edges[i] + edges[i + 1]) / 2;
        this.#plane(width, HEIGHT, wall, x, HEIGHT / 2, z, turn);
        this.#plane(width, 0.28, skirting, x - side * 0.01, 0.14, z, turn);
      }
      for (const { z0, z1 } of doors) {
        const z = (z0 + z1) / 2, width = z1 - z0;
        this.#plane(width + 0.04, HEIGHT - DOOR_HEIGHT + 0.02, wall, x, (HEIGHT + DOOR_HEIGHT) / 2, z, turn);   // overlaps, so nothing shines through
        this.#add(new THREE.BoxGeometry(CORRIDOR, DOOR_HEIGHT, width), dark, side * (HW + CORRIDOR / 2), DOOR_HEIGHT / 2 - 0.005, z);
        for (const post of [z0, z1]) this.#add(new THREE.BoxGeometry(0.16, DOOR_HEIGHT + 0.12, 0.2), doorFrame, x, DOOR_HEIGHT / 2, post);
        this.#add(new THREE.BoxGeometry(0.16, 0.22, width + 0.2), doorFrame, x, DOOR_HEIGHT + 0.06, z);
      }
    }

    // Her own wall, standing free in front of the real one
    const block = inkMaterial({ color: BLOCK_COLOR, shade: WALL, glow: [MONA.y, -HD, 1.6, 6.2], lit: 0.4 });
    this.#add(new THREE.BoxGeometry(2 * BLOCK.halfWidth, BLOCK.height, BLOCK.depth), block, 0, BLOCK.height / 2, -HD + BLOCK.depth / 2);
    this.#add(new THREE.BoxGeometry(2 * BLOCK.halfWidth + 0.04, 0.2, BLOCK.depth + 0.04), skirting, 0, 0.1, -HD + BLOCK.depth / 2);
  }

  #ceiling() {
    // A glass roof between plaster edges
    const [canvas, g] = makeCanvas(512, 640);
    g.fillStyle = '#f2ead6'; g.fillRect(0, 0, 512, 640);
    g.fillStyle = '#cfe6ef'; g.fillRect(96, 60, 320, 520);
    g.fillStyle = '#e8f4f6';
    for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(96, 90 + i * 130); g.lineTo(416, -60 + i * 130); g.lineTo(416, -20 + i * 130); g.lineTo(96, 130 + i * 130); g.fill(); }
    g.fillStyle = '#f2ead6'; g.fillRect(0, 0, 512, 60); g.fillRect(0, 580, 512, 60);
    g.strokeStyle = '#5b6f85'; g.lineWidth = 3;
    g.strokeRect(96, 60, 320, 520);
    for (let x = 160; x < 416; x += 64) { g.beginPath(); g.moveTo(x, 60); g.lineTo(x, 580); g.stroke(); }
    for (let y = 112; y < 580; y += 52) { g.beginPath(); g.moveTo(96, y); g.lineTo(416, y); g.stroke(); }
    const ceiling = new THREE.PlaneGeometry(2 * HW, 2 * HD + 6).rotateX(Math.PI / 2);
    this.#add(ceiling, inkMaterial({ map: inkTexture(canvas), lit: 0 }), 0, HEIGHT, 3);
    const cornice = inkMaterial({ color: '#f2ead6', shade: '#c9bb98', lit: 0.5 });
    this.#add(new THREE.BoxGeometry(2 * HW, 0.26, 0.24), cornice, 0, HEIGHT - 0.13, -HD + 0.12);
    this.#add(new THREE.BoxGeometry(2 * HW, 0.26, 0.24), cornice, 0, HEIGHT - 0.13, HD - 0.12).layers.set(SOUTH_LAYER);
    for (const side of [-1, 1]) {
      this.#add(new THREE.BoxGeometry(0.24, 0.26, 2 * HD + 6), cornice, side * (HW - 0.12), HEIGHT - 0.13, 3);
    }
  }

  #railing() {
    const wood = inkMaterial({ color: WOOD, shade: '#7a4322' });
    const brass = inkMaterial({ color: GOLD, shade: '#a87a20' });
    for (const [y, thick] of [[0.98, 0.065], [0.5, 0.03]]) {
      const rail = this.#add(new THREE.TorusGeometry(FENCE.r, thick, 8, 64, Math.PI), y > 0.6 ? wood : brass, FENCE.x, y, FENCE.z);
      rail.rotation.x = Math.PI / 2;
    }
    const post = new THREE.CylinderGeometry(0.035, 0.045, 0.98, 8);
    for (let i = 0; i <= 14; i++) {
      const a = -Math.PI / 2 + (i / 14) * Math.PI;
      this.#add(post, brass, FENCE.x + Math.sin(a) * FENCE.r, 0.49, FENCE.z + Math.cos(a) * FENCE.r);
    }
  }

  #mona() {
    const width = 768;
    [this.portrait, this.portraitG] = makeCanvas(width, Math.round(width / MONA_ASPECT));
    [this.blank] = makeCanvas(this.portrait.width, this.portrait.height);
    drawMona(this.blank.getContext('2d'), width);
    this.monaTexture = inkTexture(this.portrait);
    this.expression = '';
    this.setExpression(0, 0, 0);

    const h = MONA.height, w = h * MONA_ASPECT;
    this.#frame(w, h, MONA.x, MONA.y, MONA.z - 0.07, 0, 0.15, this.monaTexture);
    // The shelf below her
    this.#add(new THREE.BoxGeometry(2.3, 0.12, 0.42), inkMaterial({ color: '#d9c9a3', shade: '#a8956a' }), 0, 0.92, MONA.z + 0.12);
    this.#add(new THREE.BoxGeometry(2.1, 0.86, 0.3), inkMaterial({ color: '#2f5f97', shade: WALL_SHADE }), 0, 0.43, MONA.z + 0.06);
  }

  /** gaze -1..1, smile 0..1, wink 0..1. Only repaints when there is something to see. */
  setExpression(gaze, smile, wink) {
    const g8 = Math.round(THREE.MathUtils.clamp(gaze, -1, 1) * 6) / 6, s8 = Math.round(smile * 8) / 8, w8 = Math.round(wink);
    const key = `${g8} ${s8} ${w8}`;
    if (key === this.expression) return;
    this.expression = key;
    this.portraitG.drawImage(this.blank, 0, 0);
    drawMonaExpression(this.portraitG, this.portrait.width, g8, s8, w8);
    this.monaTexture.needsUpdate = true;
  }

  #frame(w, h, x, y, z, turn, border, map) {
    const group = new THREE.Group();
    const gold = inkMaterial({ color: GOLD, shade: '#a87a20' });
    const inner = inkMaterial({ color: '#8a5c1e', lit: 0 });
    const add = (geometry, material, px, py, pz) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(px, py, pz);
      group.add(mesh);
    };
    add(new THREE.BoxGeometry(w + 2 * border, h + 2 * border, 0.1), gold, 0, 0, 0.05);
    add(new THREE.BoxGeometry(w + border * 0.7, h + border * 0.7, 0.04), inner, 0, 0, 0.1);
    add(new THREE.PlaneGeometry(w, h), inkMaterial({ map, lit: 0 }), 0, 0, 0.125);
    group.position.set(x, y, z);
    group.rotation.y = turn;
    this.object.add(group);
    return group;
  }

  #otherPaintings() {
    const paint = (w, h, pixels, draw) => {
      const [canvas, g] = makeCanvas(pixels, Math.round((pixels * h) / w));
      draw(g, pixels);
      return inkTexture(canvas);
    };
    const cana = this.#frame(9.4, 5.2, 0, 3.35, HD - 0.02, Math.PI, 0.24, paint(9.4, 5.2, 2048, (g, px) => {
      g.translate(0, -px * 0.075);     // the frame crops a bit of sky
      drawCana(g, px);
    }));
    cana.traverse((part) => part.layers.set(SOUTH_LAYER));
    const portrait = (n) => paint(1.28, 1.6, 320, (g, px) => drawPortrait(g, px, PORTRAITS[n]));
    const pastoral = (n) => paint(2.8, 2, 700, (g, px) => drawPastoral(g, px, n));
    for (const side of [-1, 1]) {
      const x = side * (HW - 0.02), turn = (-side * Math.PI) / 2, n = side < 0 ? 0 : 1;
      this.#frame(1.44, 1.8, side * 5.7, 2.5, -HD + 0.02, 0, 0.14, portrait(n));
      this.#frame(1.44, 1.8, x, 2.4, -3.9, turn, 0.14, portrait(n + 2));
      this.#frame(2.8, 2, x, 2.5, -0.9, turn, 0.16, pastoral(4 + n * 5));
      this.#frame(1.44, 1.8, x, 2.4, 2.4, turn, 0.14, portrait(1 - n));
    }
  }
}

/** Parquet: blocks of 4 x 1, laid in a pattern that repeats every 8 cells. */
function herringbone(g, size) {
  const cell = size / 8, tones = [FLOOR, '#e2ad60', '#ebbb74'];
  for (let row = -8; row < 16; row++) {
    for (let k = -2; k < 3; k++) {
      const x = row + k * 8;
      const pick = (((row * 7) % 3) + 3) % 3;
      for (const [px, py, w, h, t] of [[x, row, 4, 1, pick], [x + 4, row - 3, 1, 4, (pick + 1) % 3]]) {
        g.fillStyle = tones[t];
        g.fillRect(px * cell, py * cell, w * cell, h * cell);
        g.strokeStyle = FLOOR_LINE; g.lineWidth = 3;
        g.strokeRect(px * cell, py * cell, w * cell, h * cell);
      }
    }
  }
}
