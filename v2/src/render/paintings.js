// The other paintings in the room, which nobody looks at. All drawn in the same ink.
import { createRandom } from '../sim/random.js';

const INK = '#1a1620';

function shape(g, fill, line, build) {
  g.beginPath();
  build();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (line) { g.lineWidth = line; g.strokeStyle = INK; g.stroke(); }
}

function begin(g, size, scale) {
  g.save();
  g.scale(size / scale, size / scale);
  g.lineJoin = g.lineCap = 'round';
}

/** A draped figure of about 100 units high, standing or (cut off by a table) seated. */
function figure(g, x, y, s, robe, hair, skin, lean = 0) {
  g.save();
  g.translate(x, y); g.scale(s, s); g.rotate(lean);
  shape(g, robe, 3, () => { g.moveTo(-22, 0); g.bezierCurveTo(-26, -40, -22, -66, 0, -68); g.bezierCurveTo(22, -66, 26, -40, 22, 0); g.closePath(); });
  shape(g, skin, 3, () => g.ellipse(0, -82, 12, 15, 0, 0, 7));
  shape(g, hair, 3, () => { g.ellipse(0, -87, 13, 12, 0, Math.PI, 0); g.closePath(); });
  g.restore();
}

/** After Veronese's Wedding at Cana: 67 square meters of banquet, right behind everyone's back. */
export function drawCana(g, width) {
  begin(g, width, 1500);
  const random = createRandom(1563);
  const robes = ['#c8452f', '#2f6f62', '#e0a63a', '#3f6fa8', '#efe6cf', '#7a4a78', '#d98a6a', '#5c7a3a'];
  const hairs = ['#3b2418', '#8a5a2c', '#d9c7a0', '#1f1a1c', '#a8432c'];
  const skins = ['#f0cc92', '#e2b27c', '#b97f52'];
  const guest = (x, y, s, lean) => figure(g, x, y, s, random.pick(robes), random.pick(hairs), random.pick(skins), lean);

  g.fillStyle = '#7fb6d6'; g.fillRect(0, 0, 1500, 1040);
  for (const [x, y, r] of [[560, 150, 60], [640, 110, 84], [750, 160, 66], [900, 90, 50], [970, 120, 70]]) {
    shape(g, '#f4efe0', 0, () => g.arc(x, y, r, 0, 7));
  }
  // The tower
  shape(g, '#d9b98a', 4, () => g.rect(800, 130, 70, 330));
  shape(g, '#b9704a', 4, () => { g.moveTo(790, 132); g.lineTo(835, 40); g.lineTo(880, 132); g.closePath(); });
  shape(g, INK, 0, () => { g.rect(824, 170, 22, 50); g.rect(824, 260, 22, 50); });

  // Palaces on both sides, columns shrinking towards the middle
  for (const m of [0, 1]) {
    g.save();
    if (m) { g.translate(1500, 0); g.scale(-1, 1); }
    shape(g, '#e3cfa6', 5, () => { g.moveTo(-10, 40); g.lineTo(520, 230); g.lineTo(520, 480); g.lineTo(-10, 480); g.closePath(); });
    shape(g, '#c7a877', 5, () => { g.moveTo(-10, 0); g.lineTo(540, 200); g.lineTo(540, 240); g.lineTo(-10, 70); g.closePath(); });
    for (let i = 0; i < 5; i++) {
      const x = 30 + i * 112 - i * i * 4, w = 54 - i * 7, top = 74 + x * 0.33;
      shape(g, '#8a7355', 0, () => g.rect(x + w, top + 14, w * 0.7, 480 - top));
      shape(g, '#f4ead0', 4, () => g.rect(x, top + 10, w, 480 - top));
      shape(g, '#e3cfa6', 4, () => g.rect(x - 7, top, w + 14, 16));
    }
    g.restore();
  }

  // Servants on the balcony
  for (let x = 40; x < 1500; x += random.range(44, 78)) guest(x, 480, random.range(0.8, 1), random.range(-0.15, 0.15));
  shape(g, '#efe2c2', 5, () => g.rect(-10, 440, 1520, 22));
  shape(g, '#efe2c2', 5, () => g.rect(-10, 520, 1520, 24));
  for (let x = 10; x < 1500; x += 30) shape(g, '#efe2c2', 3, () => g.ellipse(x, 491, 8, 27, 0, 0, 7));

  // The floor, and a table in a U
  g.fillStyle = '#c98d6a'; g.fillRect(0, 546, 1500, 500);
  for (let i = 0; i < 16; i++) shape(g, i % 2 ? '#e9d6b4' : '#b77654', 0, () => {
    const a = i / 16, b = (i + 1) / 16;
    g.moveTo(300 + a * 900, 546); g.lineTo(300 + b * 900, 546); g.lineTo(-900 + b * 3300, 1040); g.lineTo(-900 + a * 3300, 1040);
  });
  for (let x = 330; x < 1180; x += 56) if (Math.abs(x - 750) > 50) guest(x, 690, 1.15, random.range(-0.12, 0.12));
  shape(g, '#f6d873', 4, () => g.arc(750, 588, 42, 0, 7));
  figure(g, 750, 692, 1.3, '#c8452f', '#5a3a22', '#f0cc92');
  shape(g, '#f7f1e1', 5, () => { g.moveTo(300, 676); g.lineTo(1200, 676); g.lineTo(1240, 742); g.lineTo(260, 742); g.closePath(); });
  for (const m of [0, 1]) {
    g.save();
    if (m) { g.translate(1500, 0); g.scale(-1, 1); }
    for (let i = 0; i < 6; i++) guest(210 - i * 28, 760 + i * 38, 1.25 + i * 0.1, 0.1);
    shape(g, '#f7f1e1', 5, () => { g.moveTo(262, 736); g.lineTo(360, 736); g.lineTo(250, 960); g.lineTo(90, 960); g.closePath(); });
    for (let i = 0; i < 4; i++) guest(400 - i * 34, 800 + i * 56, 1.3 + i * 0.1, -0.12);
    g.restore();
  }
  for (let i = 0; i < 34; i++) {
    const x = random.range(320, 1180), y = random.range(690, 728);
    shape(g, random.pick(['#c8452f', '#e0a63a', '#5c7a3a', '#9ec3cf']), 2, () => g.ellipse(x, y, 10, 5, 0, 0, 7));
  }
  // The band: Veronese himself is said to be the one in white
  const band = ['#f7f1e1', '#c8452f', '#2f6f62', '#e0a63a', '#7a4a78'];
  band.forEach((robe, i) => figure(g, 610 + i * 70, 960, 1.65, robe, hairs[i], '#e2b27c', (i - 2) * 0.05));
  shape(g, '#a8642c', 4, () => { g.ellipse(676, 900, 26, 36, 0.4, 0, 7); });
  shape(g, '#a8642c', 4, () => { g.ellipse(846, 905, 22, 32, -0.4, 0, 7); });
  // Water that is about to be wine
  for (const x of [1130, 1210, 1290]) {
    shape(g, '#d9b98a', 5, () => { g.moveTo(x - 22, 900); g.bezierCurveTo(x - 58, 940, x - 40, 1010, x - 18, 1030); g.lineTo(x + 18, 1030); g.bezierCurveTo(x + 40, 1010, x + 58, 940, x + 22, 900); g.closePath(); });
  }
  g.restore();
}

/** A Venetian portrait: someone important in front of something dark. */
export function drawPortrait(g, width, { wall, coat, hair, collar = '#f4ead0', hat = null, beard = false, glove = false }) {
  begin(g, width, 400);
  g.fillStyle = wall; g.fillRect(0, 0, 400, 500);
  shape(g, hair, 5, () => g.ellipse(200, 160, 72, 84, 0, 0, 7));
  shape(g, coat, 6, () => {
    g.moveTo(20, 510); g.bezierCurveTo(30, 360, 80, 290, 160, 272); g.lineTo(240, 272); g.bezierCurveTo(320, 290, 372, 360, 382, 510); g.closePath();
  });
  shape(g, collar, 5, () => { g.moveTo(158, 262); g.lineTo(200, 340); g.lineTo(244, 262); g.closePath(); });
  shape(g, '#eac28a', 5, () => { g.moveTo(144, 150); g.bezierCurveTo(140, 230, 170, 262, 200, 264); g.bezierCurveTo(232, 262, 260, 230, 256, 150); g.quadraticCurveTo(200, 104, 144, 150); });
  if (beard) shape(g, hair, 4, () => { g.moveTo(148, 200); g.bezierCurveTo(150, 300, 250, 300, 252, 200); g.quadraticCurveTo(200, 236, 148, 200); });
  shape(g, null, 4, () => { g.moveTo(196, 170); g.lineTo(188, 206); g.lineTo(204, 208); });
  shape(g, INK, 0, () => { g.ellipse(172, 170, 8, 5, 0, 0, 7); g.ellipse(226, 170, 8, 5, 0, 0, 7); });
  shape(g, null, 4, () => { g.moveTo(182, 230); g.quadraticCurveTo(200, 234, 218, 228); });
  if (hat) shape(g, hat, 5, () => { g.moveTo(116, 132); g.bezierCurveTo(130, 40, 280, 40, 292, 132); g.quadraticCurveTo(200, 96, 116, 132); });
  shape(g, glove ? '#8d8a80' : '#eac28a', 5, () => { g.moveTo(230, 510); g.bezierCurveTo(226, 450, 260, 424, 300, 440); g.bezierCurveTo(330, 456, 322, 490, 310, 510); g.closePath(); });
  shape(g, null, 3, () => { g.moveTo(266, 440); g.lineTo(262, 480); g.moveTo(288, 440); g.lineTo(286, 484); });
  g.restore();
}

/** A pastoral concert, more or less: hills, trees, people doing nothing useful. */
export function drawPastoral(g, width, seed) {
  begin(g, width, 700);
  const random = createRandom(seed);
  ['#5f8fae', '#8fb3b4', '#d8c792'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 90, 700, 420); });
  shape(g, '#5d8a82', 4, () => { g.moveTo(-10, 290); for (let x = 0; x <= 700; x += 100) g.lineTo(x, random.range(170, 270)); g.lineTo(710, 430); g.lineTo(-10, 430); });
  shape(g, '#8a8f43', 4, () => { g.moveTo(-10, 330); g.bezierCurveTo(200, 250, 420, 380, 710, 290); g.lineTo(710, 510); g.lineTo(-10, 510); });
  shape(g, '#d9b98a', 4, () => g.rect(420, 252, 50, 60));
  shape(g, '#b9552f', 4, () => { g.moveTo(410, 254); g.lineTo(445, 222); g.lineTo(480, 254); g.closePath(); });
  shape(g, '#6a7434', 4, () => { g.moveTo(-10, 420); g.bezierCurveTo(200, 360, 500, 440, 710, 390); g.lineTo(710, 510); g.lineTo(-10, 510); });
  for (const x of [random.range(60, 120), random.range(560, 640)]) {
    shape(g, '#5b3b26', 4, () => g.rect(x - 10, 200, 20, 210));
    for (let i = 0; i < 5; i++) shape(g, i % 2 ? '#3f5a34' : '#4e6d3c', 4, () => g.arc(x + random.range(-52, 52), random.range(90, 220), random.range(44, 66), 0, 7));
  }
  ['#c8452f', '#efe6cf', '#2f5f8a', '#e0a63a'].forEach((robe, i) =>
    figure(g, 230 + i * 78, 470 + random.range(-14, 10), random.range(1.2, 1.5), robe, random.pick(['#3b2418', '#a8632c', '#1f1a1c']), '#eac28a', random.range(-0.2, 0.2)));
  g.restore();
}
