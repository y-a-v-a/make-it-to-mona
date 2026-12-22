// The Mona Lisa, inked. Drawn on a 620 x 900 grid, about the proportions of the real panel.
// Her pupils and smile are drawn separately, because she keeps an eye on you.

export const MONA_ASPECT = 620 / 900;

const INK = '#1a1620';
const SKIN = '#f0cc92', SKIN_SHADE = '#d9a868';
const HAIR = '#3b2418', DRESS = '#3f5140', DRESS_DARK = '#2c3a30', SLEEVE = '#b9812f', SLEEVE_DARK = '#8f5d22';

function shape(g, fill, build, line = 4) {
  g.beginPath();
  build(g);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (line) { g.lineWidth = line; g.strokeStyle = INK; g.stroke(); }
}

const stroke = (g, width, build, color = INK) => {
  g.beginPath();
  build(g);
  g.lineWidth = width; g.strokeStyle = color; g.stroke();
};

function landscape(g) {
  // Sky, in flat bands like a cheap print
  ['#8fb7a8', '#a9c5a6', '#c6d0a0', '#e0d39a'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 62, 620, 700); });

  // Far mountains, higher on the right than on the left
  shape(g, '#6f9c98', () => {
    g.moveTo(-10, 330); g.lineTo(-10, 170); g.lineTo(26, 128); g.lineTo(48, 160); g.lineTo(78, 92); g.lineTo(104, 150);
    g.lineTo(130, 118); g.lineTo(160, 190); g.lineTo(230, 230); g.lineTo(230, 330);
  }, 3);
  shape(g, '#6f9c98', () => {
    g.moveTo(390, 330); g.lineTo(390, 190); g.lineTo(436, 150); g.lineTo(458, 96); g.lineTo(486, 132); g.lineTo(516, 62);
    g.lineTo(548, 118); g.lineTo(572, 88); g.lineTo(630, 150); g.lineTo(630, 330);
  }, 3);
  // Water
  shape(g, '#a8cdbd', () => { g.rect(-10, 262, 240, 40); }, 3);
  shape(g, '#a8cdbd', () => { g.rect(390, 214, 240, 44); }, 3);
  // Rocks closer by
  shape(g, '#7d8f58', () => {
    g.moveTo(-10, 520); g.lineTo(-10, 286); g.quadraticCurveTo(40, 262, 78, 292); g.quadraticCurveTo(130, 280, 170, 318);
    g.lineTo(250, 330); g.lineTo(250, 520);
  }, 3);
  shape(g, '#7d8f58', () => {
    g.moveTo(370, 520); g.lineTo(370, 262); g.quadraticCurveTo(430, 236, 470, 262); g.quadraticCurveTo(540, 238, 630, 270);
    g.lineTo(630, 520);
  }, 3);
  shape(g, '#a07a41', () => {
    g.moveTo(-10, 520); g.lineTo(-10, 392); g.quadraticCurveTo(70, 350, 130, 384); g.quadraticCurveTo(190, 372, 250, 400);
    g.lineTo(250, 520);
  }, 3);
  shape(g, '#a07a41', () => {
    g.moveTo(370, 520); g.lineTo(370, 330); g.quadraticCurveTo(470, 316, 520, 352); g.quadraticCurveTo(570, 340, 630, 366);
    g.lineTo(630, 520);
  }, 3);
  // The winding road
  for (const [w, c] of [[21, INK], [15, '#e6c888']]) {
    stroke(g, w, () => {
      g.moveTo(26, 512); g.bezierCurveTo(-6, 462, 130, 470, 116, 428); g.bezierCurveTo(100, 396, 30, 420, 40, 380);
      g.bezierCurveTo(48, 350, 110, 360, 104, 330);
    }, c);
  }
  // The river and the bridge nobody notices
  for (const [w, c] of [[25, INK], [19, '#a8cdbd']]) {
    stroke(g, w, () => { g.moveTo(596, 520); g.bezierCurveTo(640, 440, 520, 430, 548, 372); g.bezierCurveTo(560, 340, 610, 330, 640, 318); }, c);
  }
  shape(g, '#c39a5c', () => {
    g.moveTo(490, 402); g.quadraticCurveTo(560, 372, 632, 396); g.lineTo(632, 432);
    for (const x of [606, 566, 526]) { g.lineTo(x + 14, 432); g.arc(x, 432, 13, 0, Math.PI, true); }
    g.lineTo(490, 432); g.closePath();
  }, 3);

  // The balcony she sits on, with the stumps of its columns
  shape(g, '#6b4a33', () => g.rect(-10, 508, 640, 60), 4);
  stroke(g, 3, () => { g.moveTo(-10, 524); g.lineTo(630, 524); });
  shape(g, '#8d6a48', () => { g.moveTo(-10, 508); g.lineTo(-10, 474); g.quadraticCurveTo(34, 472, 44, 508); g.closePath(); }, 4);
  shape(g, '#8d6a48', () => { g.moveTo(630, 508); g.lineTo(630, 474); g.quadraticCurveTo(586, 472, 576, 508); g.closePath(); }, 4);
  g.fillStyle = '#4b3630'; g.fillRect(-10, 566, 640, 340);
}

function body(g) {
  // Hair falling behind the shoulders
  shape(g, HAIR, () => {
    g.moveTo(304, 78); g.bezierCurveTo(214, 72, 178, 146, 184, 232); g.bezierCurveTo(188, 312, 170, 360, 186, 452);
    g.lineTo(420, 452); g.bezierCurveTo(440, 372, 420, 316, 424, 236); g.bezierCurveTo(428, 150, 396, 84, 304, 78);
  }, 5);

  // The dress: one broad pyramid
  shape(g, DRESS, () => {
    g.moveTo(186, 396); g.bezierCurveTo(120, 424, 84, 500, 62, 620); g.bezierCurveTo(44, 740, 30, 830, 24, 910);
    g.lineTo(604, 910); g.bezierCurveTo(600, 800, 580, 690, 548, 600); g.bezierCurveTo(520, 494, 490, 424, 418, 396); g.closePath();
  }, 6);

  // Neck and chest
  shape(g, SKIN, () => {
    g.moveTo(252, 300); g.bezierCurveTo(254, 360, 236, 384, 196, 402); g.bezierCurveTo(196, 452, 226, 492, 304, 496);
    g.bezierCurveTo(380, 494, 412, 452, 412, 402); g.bezierCurveTo(370, 384, 354, 360, 354, 300); g.closePath();
  }, 4);
  shape(g, SKIN_SHADE, () => {
    g.moveTo(254, 318); g.quadraticCurveTo(300, 372, 354, 312); g.quadraticCurveTo(356, 372, 384, 390);
    g.quadraticCurveTo(322, 392, 254, 318); g.closePath();
  }, 0);
  stroke(g, 2.5, () => { g.moveTo(290, 470); g.quadraticCurveTo(300, 452, 302, 430); }, SKIN_SHADE);

  // Embroidered neckline and pleats
  for (const [w, c] of [[17, INK], [10, '#d9a740']]) {
    stroke(g, w, () => { g.moveTo(193, 402); g.bezierCurveTo(196, 458, 228, 500, 304, 502); g.bezierCurveTo(382, 500, 414, 456, 415, 402); }, c);
  }
  for (let i = 0; i < 9; i++) {
    const t = i / 8, x = 214 + t * 184, y = 474 + Math.sin(t * Math.PI) * 36;
    stroke(g, 3, () => { g.moveTo(x, y); g.quadraticCurveTo(x + (t - 0.5) * 40, y + 80, 300 + (t - 0.5) * 330, 690); }, DRESS_DARK);
  }
  // Mantle over her left shoulder
  shape(g, DRESS_DARK, () => {
    g.moveTo(418, 398); g.bezierCurveTo(496, 430, 528, 516, 552, 612); g.lineTo(500, 640); g.bezierCurveTo(486, 540, 462, 462, 418, 398);
  }, 4);

  // Hair in front, both sides of a center parting, with a few curls
  shape(g, HAIR, () => {
    g.moveTo(302, 92); g.bezierCurveTo(236, 96, 222, 150, 226, 214); g.bezierCurveTo(230, 282, 222, 330, 234, 380);
    g.bezierCurveTo(228, 420, 214, 432, 196, 446); g.bezierCurveTo(168, 380, 186, 330, 182, 250);
    g.bezierCurveTo(178, 150, 214, 80, 302, 78); g.closePath();
  }, 4);
  shape(g, HAIR, () => {
    g.moveTo(302, 92); g.bezierCurveTo(362, 98, 384, 150, 380, 214); g.bezierCurveTo(376, 280, 386, 330, 376, 384);
    g.bezierCurveTo(382, 420, 396, 436, 414, 446); g.bezierCurveTo(438, 380, 420, 330, 424, 250);
    g.bezierCurveTo(430, 150, 392, 82, 302, 78); g.closePath();
  }, 4);
  for (const [x, dir] of [[208, 1], [400, -1]]) {
    for (let k = 0; k < 3; k++) {
      stroke(g, 2.5, () => {
        g.moveTo(x + k * 7 * dir, 250); g.bezierCurveTo(x + (k * 7 - 12) * dir, 300, x + (k * 7 + 14) * dir, 340, x + (k * 7 - 6) * dir, 420);
      }, '#7a4c2a');
    }
  }
}

function face(g) {
  shape(g, SKIN, () => {
    g.moveTo(302, 104); g.bezierCurveTo(252, 106, 230, 150, 231, 214); g.bezierCurveTo(232, 268, 250, 314, 280, 336);
    g.bezierCurveTo(294, 345, 312, 345, 326, 336); g.bezierCurveTo(358, 312, 376, 268, 377, 214);
    g.bezierCurveTo(378, 150, 352, 106, 302, 104); g.closePath();
  }, 4);
  // Light comes from the upper left
  shape(g, SKIN_SHADE, () => {
    g.moveTo(374, 168); g.bezierCurveTo(380, 262, 360, 310, 326, 336); g.bezierCurveTo(314, 344, 300, 344, 290, 340);
    g.bezierCurveTo(330, 320, 354, 280, 358, 236); g.bezierCurveTo(360, 212, 368, 190, 374, 168);
  }, 0);
  // The veil, as thin as a line
  stroke(g, 2.5, () => { g.moveTo(236, 156); g.quadraticCurveTo(302, 92, 370, 156); }, '#8c6236');

  // Nose
  stroke(g, 3.5, () => { g.moveTo(292, 214); g.quadraticCurveTo(286, 244, 281, 260); g.quadraticCurveTo(282, 270, 294, 268); });
  stroke(g, 3, () => { g.moveTo(308, 266); g.quadraticCurveTo(316, 264, 313, 254); });
  // No eyebrows: just the edge of the socket
  stroke(g, 2, () => { g.moveTo(244, 188); g.quadraticCurveTo(264, 176, 284, 190); }, SKIN_SHADE);
  stroke(g, 2, () => { g.moveTo(316, 190); g.quadraticCurveTo(338, 176, 358, 188); }, SKIN_SHADE);
  // Chin
  stroke(g, 2.5, () => { g.moveTo(292, 326); g.quadraticCurveTo(302, 330, 312, 326); }, SKIN_SHADE);
}

function hands(g) {
  // Sleeves, in heavy folds
  shape(g, SLEEVE, () => {
    g.moveTo(62, 640); g.bezierCurveTo(96, 600, 140, 640, 170, 690); g.bezierCurveTo(210, 740, 260, 748, 286, 766);
    g.lineTo(272, 848); g.bezierCurveTo(190, 868, 90, 856, 34, 826); g.closePath();
  }, 5);
  shape(g, SLEEVE, () => {
    g.moveTo(548, 624); g.bezierCurveTo(500, 600, 470, 654, 446, 706); g.bezierCurveTo(420, 742, 392, 752, 366, 766);
    g.lineTo(380, 846); g.bezierCurveTo(460, 868, 550, 850, 592, 812); g.closePath();
  }, 5);
  for (const [a, b, c, d] of [[76, 668, 150, 760], [60, 720, 160, 806], [116, 646, 214, 760], [52, 776, 190, 834]]) {
    stroke(g, 4, () => { g.moveTo(a, b); g.quadraticCurveTo((a + c) / 2 + 24, (b + d) / 2 - 16, c, d); }, SLEEVE_DARK);
  }
  for (const [a, b, c, d] of [[536, 654, 470, 756], [560, 708, 452, 800], [500, 640, 430, 762], [574, 768, 440, 832]]) {
    stroke(g, 4, () => { g.moveTo(a, b); g.quadraticCurveTo((a + c) / 2 - 24, (b + d) / 2 - 16, c, d); }, SLEEVE_DARK);
  }
  // Arm of the chair
  shape(g, '#7a5232', () => { g.moveTo(-10, 852); g.quadraticCurveTo(300, 836, 470, 862); g.lineTo(470, 910); g.lineTo(-10, 910); g.closePath(); }, 5);

  // Her left hand, resting on the chair
  shape(g, SKIN, () => {
    g.moveTo(388, 764); g.bezierCurveTo(340, 772, 290, 792, 236, 812); g.bezierCurveTo(204, 822, 176, 836, 182, 850);
    g.bezierCurveTo(196, 862, 236, 850, 262, 848); g.bezierCurveTo(300, 866, 356, 862, 390, 838); g.closePath();
  }, 4);
  stroke(g, 3, () => { g.moveTo(262, 848); g.quadraticCurveTo(242, 838, 226, 834); });

  // Her right hand on top of it: a wrist and four fingers
  shape(g, SKIN, () => {
    g.moveTo(272, 754); g.bezierCurveTo(300, 738, 344, 744, 374, 764); g.bezierCurveTo(410, 776, 448, 794, 458, 808);
    g.bezierCurveTo(460, 820, 446, 820, 432, 814); g.bezierCurveTo(446, 826, 446, 836, 430, 834);
    g.bezierCurveTo(438, 846, 426, 852, 410, 844); g.bezierCurveTo(412, 856, 396, 858, 382, 848);
    g.bezierCurveTo(350, 840, 306, 838, 278, 820); g.closePath();
  }, 4);
  for (const [a, b, c, d] of [[432, 814, 376, 790], [430, 834, 368, 806], [410, 844, 358, 820]]) {
    stroke(g, 3, () => { g.moveTo(a, b); g.quadraticCurveTo((a + c) / 2, (b + d) / 2 - 7, c, d); });
  }
}

/** Everything that never changes. */
export function drawMona(g, width) {
  g.save();
  g.scale(width / 620, width / 620);
  g.lineJoin = g.lineCap = 'round';
  landscape(g);
  body(g);
  face(g);
  hands(g);
  g.restore();
}

/**
 * Her eyes and mouth.
 * @param {number} gaze   -1 (looking left) to 1 (looking right)
 * @param {number} smile  0 is the famous one, 1 is the one she keeps for you
 * @param {number} wink   0 open, 1 closed
 */
export function drawMonaExpression(g, width, gaze, smile, wink) {
  g.save();
  g.scale(width / 620, width / 620);
  g.lineJoin = g.lineCap = 'round';

  for (const [x, closed] of [[264, 0], [336, wink]]) {
    if (closed > 0.5) {
      stroke(g, 5, () => { g.moveTo(x - 20, 210); g.quadraticCurveTo(x, 224, x + 20, 210); });
      continue;
    }
    const lids = () => { g.moveTo(x - 20, 213); g.quadraticCurveTo(x, 194, x + 20, 212); g.quadraticCurveTo(x + 2, 226, x - 20, 213); };
    shape(g, '#fbf3de', lids, 0);
    g.save();
    g.beginPath(); lids(); g.clip();
    shape(g, '#4a2f1c', () => g.arc(x + gaze * 9, 209, 9, 0, 7), 0);
    shape(g, INK, () => g.arc(x + gaze * 9, 209, 4.5, 0, 7), 0);
    g.restore();
    stroke(g, 5, () => { g.moveTo(x - 21, 213); g.quadraticCurveTo(x, 193, x + 21, 212); });
    stroke(g, 2, () => { g.moveTo(x - 18, 215); g.quadraticCurveTo(x + 2, 228, x + 19, 213); });
    stroke(g, 2, () => { g.moveTo(x - 14, 232); g.quadraticCurveTo(x, 237, x + 14, 231); }, SKIN_SHADE);
  }

  const w = 30 + smile * 9, up = 4 + smile * 9;
  shape(g, '#c9705a', () => {
    g.moveTo(302 - w, 296 - up); g.quadraticCurveTo(290, 290, 302, 294); g.quadraticCurveTo(314, 290, 302 + w, 294 - up);
    g.quadraticCurveTo(304, 314 + smile * 6, 302 - w, 296 - up);
  }, 0);
  stroke(g, 4, () => { g.moveTo(302 - w - 3, 294 - up); g.quadraticCurveTo(302, 306 + smile * 5, 302 + w + 3, 292 - up); });
  stroke(g, 2.5, () => { g.moveTo(302 - w - 8, 288 - up); g.quadraticCurveTo(302 - w - 8, 296 - up, 302 - w - 2, 298 - up); }, SKIN_SHADE);
  g.restore();
}
