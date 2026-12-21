import * as THREE from 'three';

// Colors are treated as printing inks: hex values go to the screen as they are, without lighting
// or color management in between. So every material here is a small shader of our own. Each one
// writes two images: the flat color, and an "ink" image that says which shape a pixel belongs to
// (normal x, normal y, shape id, line weight). stage.js draws the outlines from that second one.

export const LIGHT = new THREE.Vector3(-0.42, 0.85, 0.2).normalize();

/** Shared by all materials; stage.js keeps it up to date. */
export const shared = { uDot: { value: 6 } };

export const INK_OUTPUT = /* glsl */ `
  layout(location = 0) out vec4 outColor;
  layout(location = 1) out vec4 outInk;
  uniform float uDot;

  // Halftone: 1 inside a dot, 0 outside. The dots grow with the tone (0..1) until they merge.
  float halftone(float tone) {
    vec2 p = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / uDot;
    float d = length(fract(p) - 0.5), r = sqrt(clamp(tone, 0.0, 1.0)) * 0.72;
    float soft = 0.9 / uDot;
    return tone <= 0.01 ? 0.0 : 1.0 - smoothstep(r - soft, r + soft, d);
  }
  // Lines get thinner further away, like a pen held more lightly
  float lineWeight(float depth) { return clamp(9.0 / depth, 0.42, 1.0); }
`;

let nextShape = 1;
/** Neighboring shapes get ids that are far apart, so there is always a line between them. */
export const shapeId = () => (nextShape++ * 0.381966) % 1;

const vertexShader = /* glsl */ `
  out vec3 vNormal;
  out vec3 vWorld;
  out vec2 vUv;
  out float vDepth;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec4 view = viewMatrix * world;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vWorld = world.xyz;
    vUv = uv;
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`;

const fragmentShader = /* glsl */ `
  ${INK_OUTPUT}
  in vec3 vNormal;
  in vec3 vWorld;
  in vec2 vUv;
  in float vDepth;
  uniform vec3 uColor;
  uniform vec3 uShade;
  uniform vec3 uLight;
  uniform float uId;
  uniform float uLit;
  uniform vec4 uGlow;      // center height, z, where the light starts to fall off, where it is gone
  uniform sampler2D uMap;
  void main() {
    vec3 color = uColor;
    #ifdef USE_MAP
      color *= texture(uMap, vUv).rgb;
    #endif
    float tone = (1.0 - smoothstep(-0.15, 0.55, dot(normalize(vNormal), uLight))) * uLit;
    #ifdef USE_GLOW
      float far = distance(vWorld, vec3(0.0, uGlow.x, uGlow.y));
      tone = max(tone, smoothstep(uGlow.z, uGlow.w, far) * 0.95);
    #endif
    outColor = vec4(mix(color, uShade, halftone(tone)), 1.0);
    vec3 n = normalize(vNormal);
    outInk = vec4(n.xy * 0.5 + 0.5, uId, lineWeight(vDepth));
  }
`;

/**
 * A flat ink color, with halftone shading on the side away from the light.
 * @param {object} o
 * @param {THREE.ColorRepresentation} [o.color]
 * @param {THREE.ColorRepresentation} [o.shade]  the color of the dots
 * @param {THREE.Texture} [o.map]
 * @param {number} [o.lit]      0 keeps the surface free of shading
 * @param {number[]} [o.glow]   [y, z, near, far]: dots grow with the distance to this point
 * @param {number} [o.id]
 */
export function inkMaterial({ color = '#ffffff', shade = '#15131c', map = null, lit = 1, glow = null, id = shapeId(), side } = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader,
    fragmentShader,
    side: side ?? THREE.FrontSide,
    defines: { ...(map && { USE_MAP: 1 }), ...(glow && { USE_GLOW: 1 }) },
    uniforms: {
      uDot: shared.uDot,
      uColor: { value: ink(color) },
      uShade: { value: ink(shade) },
      uLight: { value: LIGHT },
      uId: { value: id },
      uLit: { value: lit },
      uGlow: { value: new THREE.Vector4(...(glow ?? [0, 0, 0, 0])) },
      uMap: { value: map },
    },
  });
}

/** A hex color without conversion to linear light. */
export function ink(color) {
  return new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace);
}

export function inkTexture(canvas, { repeat = false } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 8;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d')];
}
