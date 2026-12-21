import * as THREE from 'three';
import { ink, shared } from './ink.js';

const INK_COLOR = '#17141d';

const vertexShader = /* glsl */ `
  void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const fragmentShader = /* glsl */ `
  layout(location = 0) out vec4 outColor;
  uniform sampler2D uColorMap;
  uniform sampler2D uInkMap;
  uniform vec2 uSize;
  uniform float uLine;
  uniform vec3 uInk;

  // Is there an outline between these two pixels: another shape, or a sharp fold in the same one?
  float differs(vec4 a, vec4 b) {
    return step(0.01, abs(a.b - b.b)) + step(0.28, distance(a.rg, b.rg));
  }
  float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

  void main() {
    vec2 uv = gl_FragCoord.xy / uSize;
    vec4 here = texture(uInkMap, uv);
    vec4 printed = texture(uColorMap, uv);
    if (printed.a < 0.5) { outColor = vec4(0.0); return; }   // no picture here: leave it to the page behind
    vec3 color = printed.rgb;
    // Look around in two small circles. The closer the edge, the more samples land beyond it,
    // which gives smooth lines without any other antialiasing.
    float radius = uLine * here.a, hits = 0.0;
    if (radius > 0.0) {
      for (int i = 0; i < 12; i++) {
        float a = float(i) * 0.5236;
        float r = (i & 1) == 0 ? radius : radius * 0.62;
        hits += min(1.0, differs(here, texture(uInkMap, uv + vec2(cos(a), sin(a)) * r / uSize)));
      }
    }
    color = mix(color, uInk, smoothstep(0.0, 0.34, hits / 12.0));
    color *= 1.0 - 0.025 * grain(floor(gl_FragCoord.xy / 1.5));
    outColor = vec4(color, 1.0);
  }
`;

/** Draws the scene as one or more comic panels on a sheet that covers the window, transparent between the panels. */
export class Stage {
  #size = new THREE.Vector2();
  #quality = 1;
  #slowness = 0;

  constructor(canvas) {
    this.scene = new THREE.Scene();
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
    if (!this.renderer.capabilities.isWebGL2) throw new Error('This game needs WebGL 2');
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // colors are already final
    this.renderer.autoClear = false;

    this.target = new THREE.WebGLMultipleRenderTargets(1, 1, 2, { colorSpace: THREE.NoColorSpace });
    const [color, inkMap] = this.target.texture;
    color.minFilter = color.magFilter = THREE.LinearFilter;
    inkMap.minFilter = inkMap.magFilter = THREE.NearestFilter;

    this.print = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader, fragmentShader, depthTest: false, depthWrite: false,
      uniforms: {
        uColorMap: { value: color }, uInkMap: { value: inkMap }, uSize: { value: new THREE.Vector2() },
        uLine: { value: 1 }, uInk: { value: ink(INK_COLOR) },
      },
    });
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.print);
    this.sheet.frustumCulled = false;
    this.flat = new THREE.Camera();
    this.resize();
  }

  resize() {
    const { innerWidth: w, innerHeight: h, devicePixelRatio: dpr } = window;
    const ratio = Math.min(dpr, 2) * this.#quality;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.renderer.getDrawingBufferSize(this.#size);
    this.target.setSize(this.#size.x, this.#size.y);
    this.print.uniforms.uSize.value.copy(this.#size);
    // Line width and dot size follow the size of the window, like a page printed larger or smaller
    const unit = Math.min(1.25, Math.max(0.7, Math.min(w, h) / 800)) * ratio;
    this.print.uniforms.uLine.value = 2.3 * unit;
    shared.uDot.value = 5.5 * unit;
  }

  /** Phones that can't keep up get a slightly coarser print. A steady 30 frames per second (iOS in low power mode) is fine. */
  watchSpeed(frameTime) {
    this.#slowness += ((frameTime > 1 / 28 ? 1 : 0) - this.#slowness) * 0.02;
    if (this.#slowness < 0.7 || this.#quality <= 0.55) return;
    this.#slowness = 0;
    this.#quality *= 0.8;
    this.resize();
  }

  /** @param {{camera: THREE.PerspectiveCamera, rect: DOMRect}[]} panels */
  render(panels) {
    const { renderer, target } = this;
    const ratio = renderer.getPixelRatio();
    target.viewport.set(0, 0, this.#size.x, this.#size.y);
    target.scissorTest = false;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    target.scissorTest = true;
    for (const { camera, rect } of panels) {
      if (rect.width < 1 || rect.height < 1) continue;
      const x = Math.round(rect.left * ratio), y = Math.round(this.#size.y - rect.bottom * ratio);
      const w = Math.round(rect.width * ratio), h = Math.round(rect.height * ratio);
      target.viewport.set(x, y, w, h);
      target.scissor.set(x, y, w, h);
      renderer.setRenderTarget(target);
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.render(this.scene, camera);
    }
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(this.sheet, this.flat);
  }
}
