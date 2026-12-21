const KEYS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],     // by position, so also ZQSD on a French keyboard
};
const STICK_RADIUS = 58, STICK_DEADZONE = 0.14;

/**
 * Keyboard and touch. Put a finger down anywhere in the picture and that is where your joystick is.
 * read() gives the walking direction, commands come in through the callbacks.
 */
export class Input {
  constructor({ surface, stick, onMove, onPardon, onRestart, onConfirm }) {
    this.held = new Set();
    this.push = { x: 0, z: 0 };
    this.pardon = false;
    this.finger = null;
    this.stick = stick;
    this.onMove = onMove;

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
      if (KEYS[e.code]) { this.held.add(e.code); e.preventDefault(); if (!e.repeat) onMove(); return; }
      if (e.repeat) return;
      // Enter and Space keep working on a focused button
      const onButton = e.target instanceof HTMLButtonElement;
      if (e.code === 'Space' && !onButton) { e.preventDefault(); onPardon(); }
      if (e.code === 'Enter' && !onButton) onConfirm();
      if (e.key === 'r' || e.key === 'R') onRestart();
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.release());

    surface.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || this.finger || e.target.closest('button, input')) return;
      e.preventDefault();
      surface.setPointerCapture(e.pointerId);
      this.finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
      Object.assign(stick.style, { left: `${e.clientX}px`, top: `${e.clientY}px` });
      stick.style.setProperty('--x', '0px');
      stick.style.setProperty('--y', '0px');
      stick.hidden = false;
    });
    surface.addEventListener('pointermove', (e) => { if (e.pointerId === this.finger?.id) this.#drag(e); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      surface.addEventListener(type, (e) => { if (e.pointerId === this.finger?.id) this.#lift(); });
    }
  }

  #drag(e) {
    const dx = e.clientX - this.finger.x, dy = e.clientY - this.finger.y;
    const length = Math.hypot(dx, dy) || 1, pull = Math.min(1, length / STICK_RADIUS);
    const strength = Math.max(0, (pull - STICK_DEADZONE) / (1 - STICK_DEADZONE));
    this.push = { x: (dx / length) * strength, z: (dy / length) * strength };
    this.stick.style.setProperty('--x', `${(dx / length) * pull * STICK_RADIUS}px`);
    this.stick.style.setProperty('--y', `${(dy / length) * pull * STICK_RADIUS}px`);
    if (strength > 0) this.onMove();
  }

  #lift() {
    this.finger = null;
    this.push = { x: 0, z: 0 };
    this.stick.hidden = true;
  }

  release() {
    this.held.clear();
    this.pardon = false;
    this.#lift();
  }

  /** @returns {import('../sim/world.js').Input} */
  read() {
    let x = 0, z = 0;
    for (const code of this.held) { x += KEYS[code][0]; z += KEYS[code][1]; }
    x = Math.sign(x); z = Math.sign(z);
    const { pardon } = this;
    this.pardon = false;
    return x || z ? { x, z, pardon } : { ...this.push, pardon };
  }
}
