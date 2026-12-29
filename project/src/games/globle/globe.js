// A 3D voxel globe drawn at low resolution, so it sits with the rest of the pixel art.
import {
  BackSide, BoxGeometry, CircleGeometry, DataTexture, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedInterleavedBuffer, InstancedMesh,
  InterleavedBufferAttribute, LinearFilter, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, RGBAFormat, RedFormat, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry,
  Vector3, WebGLRenderTarget, WebGLRenderer,
} from 'three';
import { STEPS, TILES, buildPlanet, hex, toDir, toLatLng } from './planet';
import { cultureOf } from './culture';
import { FLOATS, modelOf } from './models';
import { HEIGHTS, LAYERS, survey } from './scenery';
import { reducedMotion } from '../../effects/fx';

const RAD = Math.PI / 180;
const FILL = 0.8; // share of the camera's view the globe takes up
const HALF_FOV = 14 * RAD;
const DISTANCE = Math.sqrt(1 + (1 / (FILL * Math.tan(HALF_FOV))) ** 2);
const RISE = 0.085; // how far the closest guess rises out of the ground
const POOL = 1100;
const GROUND = 1.055; // where wheels touch down
const MAX_ZOOM = 16;
const GRIP = Math.sqrt((DISTANCE - 1) / (DISTANCE + 1)); // how far the ground in the middle turns, in radians, when it is dragged by one radius
const FINER = [1.9, 3.8, 7.6]; // zoom from which the land gets finer blocks
const DENSER = [1.7, 3.3, 6.4, 12]; // zoom from which each layer of the landscape shows
const CROWD = 500; // most things of one kind in the landscape
// The best known places get a spot first, then the biggest countries.
const FAMOUS = '818 840 250 268 076 356 156 036 392 643 404 124 604 484 380 792 300 710 578 826 554 682 398 360 764 528 276 724 352 504 566 032 152 180 450 496 598 170 364'.split(' ');
// Where the planet can be facing when it appears: always some land, and never a hint.
const FACES = [-100, -65, 15, 50, 85, 115, 140];
const COMPASS = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
const INK = hex('#14203c');
const BONE = hex('#fdf3dc');
const SUN = hex('#ffcf3f');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mix3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const ramp = (a, b, k) => {
  const v = clamp((k - a) / (b - a), 0, 1);
  return v * v * (3 - 2 * v);
};
const glide = (k) => k * k * k * (k * (6 * k - 15) + 10);
const smooth = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};
function slerp(a, b, k) {
  const w = Math.acos(clamp(dot(a, b), -1, 1));
  if (w < 0.0001) return b;
  if (w > 3.13) return unit(mix3(a, b, k).map((v, i) => v + (i === 1 ? Math.sin(k * Math.PI) : 0)));
  const s = Math.sin(w);
  return a.map((v, i) => (v * Math.sin((1 - k) * w) + b[i] * Math.sin(k * w)) / s);
}
// The spot you reach by leaving a point in a compass direction.
function heading(d, degrees, bearing) {
  const east = unit([d[2], 0, -d[0]]);
  const north = [d[1] * east[2] - d[2] * east[1], d[2] * east[0] - d[0] * east[2], d[0] * east[1] - d[1] * east[0]];
  const c = Math.cos(bearing * RAD);
  const s = Math.sin(bearing * RAD);
  const t = north.map((v, i) => v * c + east[i] * s);
  return d.map((v, i) => v * Math.cos(degrees * RAD) + t[i] * Math.sin(degrees * RAD));
}

// The way from one [lat, lng] to another, with whole turns thrown in for show.
function routeBetween(a, b, turns = 0) {
  const from = toDir(...a);
  const to = toDir(...b);
  // Straight over a pole would flip the view, so go around it instead.
  const polar = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].some((k) => Math.abs(slerp(from, to, k)[1]) > 0.9);
  if (!turns && !polar) return (k) => toLatLng(slerp(from, to, k));
  const dl = wrap(b[1] - a[1]);
  const total = dl + (dl < 0 ? -360 : 360) * turns;
  return (k) => [a[0] + (b[0] - a[0]) * k, wrap(a[1] + total * k)];
}
function lengthOf(route) {
  let sum = 0;
  let last = toDir(...route(0));
  for (let i = 1; i <= 32; i++) {
    const next = toDir(...route(i / 32));
    sum += Math.acos(clamp(dot(last, next), -1, 1));
    last = next;
  }
  return sum;
}

const COMMON = /* glsl */ `
  precision highp float;
  uniform float even;
  float bayer() {
    ivec2 p = ivec2(gl_FragCoord.xy) & 3;
    int x = p.x ^ p.y;
    return (float(((x & 1) << 3) | ((p.y & 1) << 2) | (x & 2) | ((p.y & 2) >> 1)) + 0.5) / 16.0;
  }
  // Four flat tones with a thin dithered seam between them. Close to the ground the light is even.
  vec3 shade(vec3 c, float light) {
    light = mix(light, 0.62, even);
    float s = floor(clamp(light, 0.0, 0.999) * 4.0 + (bayer() - 0.5) * 0.24);
    if (s < 1.0) return mix(c, vec3(0.08, 0.12, 0.32), 0.62);
    if (s < 2.0) return mix(c, vec3(0.09, 0.16, 0.40), 0.32);
    if (s < 3.0) return c;
    return mix(c, vec3(1.0, 0.97, 0.84), 0.2);
  }
`;
const LIGHT = 'const vec3 LAMP = vec3(-0.46, 0.60, 0.655);';
const RIPPLE = /* glsl */ `
  uniform vec4 ripple; uniform float shock;
  float wave(vec3 d) {
    float a = acos(clamp(dot(d, ripple.xyz), -1.0, 1.0)) - ripple.w * 1.7;
    return exp(-a * a * 130.0) * shock * max(0.0, 1.0 - ripple.w * 0.75);
  }
`;
const FRAME = /* glsl */ `
  vec3 east = normalize(vec3(dir.z, 0.0, -dir.x));
  vec3 south = -cross(dir, east);
`;

const VOXEL_V = /* glsl */ `
  ${RIPPLE}
  attribute vec3 dir; attribute vec2 span; attribute vec4 skin; attribute vec2 info; // owner and edges
  uniform sampler2D book; uniform float hush; uniform float trim;
  varying vec3 vC; varying vec3 vN; varying float vHot; varying vec3 vAt; varying float vEdge;
  void main() {
    ${FRAME}
    vAt = position * step(0.5, normal.y); vEdge = info.y;
    vec4 paint = texelFetch(book, ivec2(int(info.x + 0.5), 0), 0);
    vec4 state = texelFetch(book, ivec2(int(info.x + 0.5), 1), 0);
    float w = wave(dir);
    float top = 1.0 + (0.016 + state.g * ${RISE.toFixed(3)} + w * 0.09) * trim;
    // The sides stop just short of the top, or they would glint through the seams.
    float r = position.y > 0.0 ? top - (normal.y < 0.5 ? span.y * 0.05 : 0.0) : 1.0 - 0.04 * trim;
    vec3 p = dir * r + (east * position.x * span.x + south * position.z * span.y) * r;
    vN = normalize(normalMatrix * (east * normal.x + dir * normal.y + south * normal.z));
    vec3 c = mix(mix(skin.rgb, vec3(0.34, 0.43, 0.58), hush), paint.rgb, state.r);
    if (normal.y < 0.5) c *= 0.66;
    vC = mix(c, vec3(1.0, 0.98, 0.88), clamp(state.b + w * 0.6, 0.0, 1.0));
    vHot = state.r;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const VOXEL_F = /* glsl */ `
  ${COMMON} ${LIGHT}
  uniform float thin;
  varying vec3 vC; varying vec3 vN; varying float vHot; varying vec3 vAt; varying float vEdge;
  bool side(float bit, float at) { return at > 0.5 - thin && mod(floor(vEdge / bit + 0.01), 2.0) > 0.5; }
  void main() {
    float l = dot(normalize(vN), LAMP) * 0.62 + 0.36;
    vec3 c = vC;
    // Pale lines between countries, a dark one along the coast
    if (vAt.y > 0.1) {
      if (side(1.0, vAt.x) || side(2.0, -vAt.z)) c = mix(c, vec3(1.0, 0.99, 0.95), 0.72);
      if (side(4.0, vAt.x) || side(8.0, -vAt.z) || side(16.0, -vAt.x) || side(32.0, vAt.z)) c = mix(c, vec3(0.10, 0.20, 0.42), 0.5);
    }
    gl_FragColor = vec4(shade(c, mix(l, max(l, 0.55), vHot)), 1.0);
  }
`;

const SEA_V = /* glsl */ `
  varying vec3 vD; varying vec3 vN;
  void main() {
    vD = position; vN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SEA_F = /* glsl */ `
  ${COMMON} ${LIGHT} ${RIPPLE}
  uniform sampler2D depth; uniform float time; uniform float zoom;
  varying vec3 vD; varying vec3 vN;
  // Smoother than the texture itself: four soft samples around the spot
  float soft(vec2 uv) {
    vec2 size = vec2(360.0, 180.0);
    vec2 p = uv * size - 0.5;
    vec2 f = fract(p); p -= f;
    vec2 f2 = f * f; vec2 f3 = f2 * f;
    vec2 a = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
    vec2 b = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
    vec2 d = f3 / 6.0;
    vec2 c = 1.0 - a - b - d;
    vec2 g0 = a + b; vec2 g1 = c + d;
    vec2 h0 = (p - 0.5 + b / g0) / size; vec2 h1 = (p + 1.5 + d / g1) / size;
    return g0.y * (g0.x * texture2D(depth, h0).r + g1.x * texture2D(depth, vec2(h1.x, h0.y)).r)
      + g1.y * (g0.x * texture2D(depth, vec2(h0.x, h1.y)).r + g1.x * texture2D(depth, h1).r);
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec3 d = normalize(vD);
    float lat = asin(clamp(d.y, -1.0, 1.0)) * 57.29578;
    float lng = atan(d.x, d.z) * 57.29578;
    float s = soft(vec2(lng / 360.0 + 0.5, lat / 180.0 + 0.5)) + (bayer() - 0.5) * 0.05 / zoom;
    vec3 c = s > 0.62 ? vec3(0.42, 0.83, 0.90) : s > 0.3 ? vec3(0.25, 0.65, 0.87) : s > 0.08 ? vec3(0.19, 0.52, 0.82) : vec3(0.16, 0.43, 0.76);
    float round_ = cos(lat / 57.29578);
    // Faint grid lines make the roll easy to follow across open water.
    float line = min(abs(fract(lat / 30.0 + 0.5) - 0.5) * 30.0, abs(fract(lng / 30.0 + 0.5) - 0.5) * 30.0 * round_);
    if (line < 0.3 * pow(zoom, -0.8)) c = mix(c, vec3(0.75, 0.90, 1.0), 0.13);
    // Little crests that blink on and off.
    float size = exp2(-floor(log2(zoom) + 0.4));
    vec2 cell = vec2(floor(lng * round_ / 2.6 / size), floor(lat / 1.3 / size));
    float h = hash(cell);
    if (h > 0.985 && fract(h * 71.0 + time * 0.22) < 0.35) c = mix(c, vec3(0.92, 0.98, 1.0), 0.55);
    c = mix(c, vec3(1.0), clamp(wave(d) * 0.7, 0.0, 0.8));
    gl_FragColor = vec4(shade(c, dot(normalize(vN), LAMP) * 0.62 + 0.36), 1.0);
  }
`;

const FLAT_V = 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const AIR_F = /* glsl */ `
  ${COMMON}
  uniform vec3 glow; uniform float reach; varying vec2 vP;
  void main() {
    float d = (length(vP) - 1.0) / reach;
    if (d > 1.0 || (1.0 - d) * 0.8 < bayer()) discard;
    gl_FragColor = vec4(glow, 1.0);
  }
`;
const INK_F = `${COMMON} void main() { gl_FragColor = vec4(0.078, 0.125, 0.235, 1.0); }`;
const CUBE_V = /* glsl */ `
  attribute vec3 dir; attribute vec4 place; attribute vec4 tint;
  varying vec3 vC; varying vec3 vN; varying float vGhost;
  void main() {
    ${FRAME}
    float r = 1.0 + place.w + position.y * place.y;
    vec3 p = dir * r + east * position.x * place.x + south * position.z * place.z;
    vN = normalize(normalMatrix * (east * normal.x + dir * normal.y + south * normal.z));
    vC = tint.rgb;
    // Clouds thin out in the middle of the view, where the player is reading the map.
    vGhost = tint.a * smoothstep(0.55, 0.8, normalize(normalMatrix * dir).z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const CUBE_F = /* glsl */ `
  ${COMMON} ${LIGHT}
  varying vec3 vC; varying vec3 vN; varying float vGhost;
  void main() {
    if (vGhost > bayer()) discard;
    gl_FragColor = vec4(shade(vC, max(0.3, dot(normalize(vN), LAMP) * 0.5 + 0.48)), 1.0);
  }
`;
const PART_V = 'varying vec3 vN; void main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const PART_F = `${COMMON} ${LIGHT} uniform vec3 color; varying vec3 vN; void main() { gl_FragColor = vec4(shade(color, max(0.3, dot(normalize(vN), LAMP) * 0.5 + 0.48)), 1.0); }`;

const INK_PART_F = `${COMMON} void main() { gl_FragColor = vec4(0.078, 0.125, 0.235, 1.0); }`;
const SHADOW_F = `${COMMON} void main() { if (bayer() > 0.6) discard; gl_FragColor = vec4(0.05, 0.09, 0.22, 1.0); }`;

// Models are lit in three flat tones. Their ink shell only shows its far side, which draws an outline.
const MODEL_V = /* glsl */ `
  attribute vec3 tone; attribute float ink;
  varying vec3 vC; varying vec3 vN; varying float vInk;
  void main() {
    vec4 at = vec4(position, 1.0); vec3 n = normal;
    #ifdef USE_INSTANCING
      at = instanceMatrix * at; n = mat3(instanceMatrix) * n;
    #endif
    vC = tone; vInk = ink; vN = normalize(normalMatrix * n);
    gl_Position = projectionMatrix * modelViewMatrix * at;
  }
`;
const MODEL_F = /* glsl */ `
  ${COMMON}
  varying vec3 vC; varying vec3 vN; varying float vInk;
  void main() {
    if ((vInk > 0.5) == gl_FrontFacing) discard;
    float l = dot(normalize(vN), vec3(-0.45, 0.70, 0.55));
    vec3 c = vC;
    if (vInk < 0.5) c = l > 0.6 ? mix(c, vec3(1.0, 0.98, 0.88), 0.2) : l > 0.18 ? c : mix(c, vec3(0.10, 0.14, 0.36), 0.32);
    gl_FragColor = vec4(c, 1.0);
  }
`;
const BLOB_F = `${COMMON} varying vec2 vP; void main() { gl_FragColor = vec4(0.06, 0.12, 0.30, 0.3); }`;

export const prepare = () => buildPlanet();

export class Globe {
  get calm() {
    return reducedMotion(); // may change in the settings at any time
  }

  constructor(canvas, { pixel = 2, onFrame, onLand } = {}) {
    this.planet = buildPlanet();
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false });
    this.renderer.setPixelRatio(1);
    this.renderer.setClearColor(0x000000, 0);
    this.pixel = pixel;
    this.onFrame = onFrame;
    this.onLand = onLand;

    this.lat = 0;
    this.lng = FACES[Math.floor(Math.random() * FACES.length)];
    this.k = 1;
    this.raise = 0.156; // how far above the middle of the globe the player is looking, as a share of its radius
    this.zoom = 1;
    this.zoomTo = 1;
    this.spin = [0, 0]; // leftover speed after a drag, in degrees a second
    this.held = null; // where the player has hold of it: { x, y, trail }
    this.touched = false; // once the player has turned it, it no longer turns by itself
    this.idle = 9; // seconds since the player last touched it
    this.t = 0;
    this.bump = 0;
    this.speed = 0;
    this.hover = null; // id of the country under the pointer
    this.flight = null;
    this.latest = null;
    this.path = null;
    this.orbit = null;
    this.parting = 0; // seconds left of the plane shrinking away after a landing
    this.wake = []; // smoke behind the plane
    this.puffs = [];
    this.places = []; // every country with its model
    this.placeZoom = 0;
    this.anchor = null; // the spot that stays under the pointer while zooming
    this.tiles = new Set(); // pieces of land made so far
    this.level = 0; // size of the blocks that show now
    this.beam = 0;
    this.marks = new Map();
    this.pins = [];
    this.glow = hex('#58c7f3');
    this.glowTo = this.glow;

    this.shared = { time: { value: 0 }, ripple: { value: [0, 0, 1, 9] }, shock: { value: 0 }, hush: { value: 0 }, zoom: { value: 1 }, trim: { value: 1 }, even: { value: 0 } };
    this.trash = [];
    this.build();
    this.frame = this.frame.bind(this);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  keep(x) {
    this.trash.push(x);
    return x;
  }

  material(vertexShader, fragmentShader, uniforms = {}, extra = {}) {
    return this.keep(new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...this.shared, ...uniforms }, ...extra }));
  }

  build() {
    const { planet } = this;
    this.scene = new Scene();
    this.camera = new PerspectiveCamera((HALF_FOV * 2) / RAD, 1, 0.5, 20);
    this.camera.position.z = DISTANCE;
    this.ball = new Group();
    this.scene.add(this.ball);

    this.bookData = new Uint8Array(256 * 2 * 4);
    this.book = this.keep(new DataTexture(this.bookData, 256, 2, RGBAFormat));
    this.book.needsUpdate = true;

    const box = this.keep(new BoxGeometry(1, 1, 1));
    // Nobody ever sees the underside of the land.
    this.slab = { position: box.getAttribute('position'), normal: box.getAttribute('normal'), index: [...box.index.array].filter((_, i) => i < 18 || i >= 24) };
    this.landMaterials = STEPS.map(() => this.material(VOXEL_V, VOXEL_F, { book: { value: this.book }, thin: { value: 0.3 } }));
    this.maps = TILES.map((size, level) => {
      if (!size) return [{ level, tx: 0, ty: 0, dir: null }];
      const all = [];
      for (let ty = 0; ty < 180 / size; ty++) {
        for (let tx = 0; tx < 360 / size; tx++) {
          const [lat, lng] = [-90 + (ty + 0.5) * size, -180 + (tx + 0.5) * size];
          const dir = toDir(lat, lng);
          const reach = Math.max(...[-0.5, 0.5].flatMap((a) => [-0.5, 0.5].map((b) => Math.acos(clamp(dot(dir, toDir(lat + a * size, lng + b * size)), -1, 1)))));
          all.push({ level, tx, ty, dir, reach });
        }
      }
      return all;
    });

    const depth = this.keep(new DataTexture(planet.sea.data, planet.sea.w, planet.sea.h, RedFormat));
    depth.unpackAlignment = 1;
    depth.wrapS = RepeatWrapping;
    depth.magFilter = depth.minFilter = LinearFilter;
    depth.needsUpdate = true;
    const seaMesh = new Mesh(this.keep(new SphereGeometry(1, 192, 128)), this.material(SEA_V, SEA_F, { depth: { value: depth } }));

    const cubes = this.keep(new InstancedBufferGeometry());
    cubes.index = box.index;
    cubes.setAttribute('position', box.getAttribute('position'));
    cubes.setAttribute('normal', box.getAttribute('normal'));
    this.cube = { dir: new Float32Array(POOL * 3), place: new Float32Array(POOL * 4), tint: new Float32Array(POOL * 4), n: 0 };
    for (const [name, size] of [['dir', 3], ['place', 4], ['tint', 4]]) cubes.setAttribute(name, new InstancedBufferAttribute(this.cube[name], size));
    this.cubeGeo = cubes;
    const cubeMesh = new Mesh(cubes, this.material(CUBE_V, CUBE_F));

    this.ball.add(seaMesh, cubeMesh);
    cubeMesh.renderOrder = 3;
    this.plane = this.buildPlane(box);
    this.shadow = this.buildShadow(box);
    this.ball.add(this.plane, this.shadow);
    this.modelMaterial = this.material(MODEL_V, MODEL_F, {}, { side: DoubleSide });
    this.blobMaterial = this.material(FLAT_V, BLOB_F, {}, { transparent: true, depthWrite: false });
    this.blobShape = this.keep(new CircleGeometry(1, 20));

    const ink = new Mesh(this.keep(new SphereGeometry(1, 128, 96)), this.material(FLAT_V, INK_F, {}, { side: BackSide }));
    this.airUniforms = { glow: { value: this.glow }, reach: { value: 0.16 } };
    const air = new Mesh(this.keep(new PlaneGeometry(3.4, 3.4)), this.material(FLAT_V, AIR_F, this.airUniforms));
    air.position.z = -1.15;
    this.air = air;
    this.ink = ink;
    this.scene.add(ink, air);
    for (const m of [seaMesh, cubeMesh, ink, air]) m.frustumCulled = false;

    this.crowd = {};
    for (const kind of Object.keys(HEIGHTS)) {
      const model = modelOf(kind);
      const mesh = new InstancedMesh(model.geo, this.modelMaterial, CROWD);
      mesh.count = 0;
      mesh.renderOrder = 2;
      mesh.frustumCulled = false;
      this.ball.add(mesh);
      this.crowd[kind] = { mesh, size: HEIGHTS[kind] / Math.max(model.tall, model.wide), n: 0 };
    }

    // Small clouds, mostly over open sea.
    this.clouds = [[34, -40], [-8, -20], [-32, -112], [16, -150], [44, 168], [-22, 78], [-46, 28], [4, 66], [52, -28], [-52, -150]].map(([lat, lng], i) => ({
      lat, lng, v: 1.1 + (i % 3) * 0.5,
      bits: [[0, 0, 0.085], [0, 4.6, 0.065], [0, -4.6, 0.06], [2.4, 1.6, 0.06], [-2.2, -1.4, 0.05]].slice(0, 3 + (i % 3)),
    }));
  }

  buildPlane(box) {
    const group = new Group();
    const ink = this.material(PART_V, INK_PART_F, {}, { side: BackSide });
    const part = (color, size, at, outline = 0.012) => {
      const m = new Mesh(box, this.material(PART_V, PART_F, { color: { value: hex(color) } }));
      m.scale.set(...size);
      m.position.set(...at);
      m.renderOrder = 4;
      group.add(m);
      if (outline) {
        const rim = new Mesh(box, ink);
        rim.scale.set(...size.map((v) => v + outline));
        rim.position.set(...at);
        rim.renderOrder = 4;
        group.add(rim);
      }
      return m;
    };
    // The nose points along +Z, the top along +Y.
    part('#ff5a52', [0.054, 0.054, 0.13], [0, 0, 0.01]);
    part('#ff5a52', [0.042, 0.042, 0.06], [0, 0.004, -0.075]);
    part('#ff5a52', [0.028, 0.03, 0.04], [0, 0.01, -0.115]);
    part('#fdf3dc', [0.056, 0.016, 0.13], [0, -0.014, 0.01], 0);
    part('#ffcf3f', [0.058, 0.058, 0.02], [0, 0, 0.082]);
    part('#8391b5', [0.036, 0.036, 0.014], [0, 0, 0.099]);
    part('#6fd0f7', [0.036, 0.026, 0.044], [0, 0.036, 0.022]);
    part('#fdf3dc', [0.038, 0.028, 0.008], [0, 0.036, 0.022], 0);
    // Wings with yellow tips, a red stripe and an engine pod under each
    part('#fdf3dc', [0.31, 0.014, 0.064], [0, 0.008, 0.026]);
    for (const side of [1, -1]) {
      part('#ffcf3f', [0.03, 0.017, 0.066], [0.142 * side, 0.009, 0.026], 0);
      part('#ff5a52', [0.018, 0.017, 0.066], [0.106 * side, 0.009, 0.026], 0);
      part('#6fd0f7', [0.026, 0.017, 0.026], [0.066 * side, 0.01, 0.026], 0);
    }
    // Tail
    part('#fdf3dc', [0.12, 0.012, 0.036], [0, 0.016, -0.115]);
    part('#ffcf3f', [0.02, 0.014, 0.038], [0.052, 0.017, -0.115], 0);
    part('#ffcf3f', [0.02, 0.014, 0.038], [-0.052, 0.017, -0.115], 0);
    part('#b93345', [0.014, 0.058, 0.036], [0, 0.046, -0.12]);
    part('#ffcf3f', [0.016, 0.016, 0.037], [0, 0.07, -0.12], 0);
    this.gear = [0.036, -0.036].map((x) => part('#8391b5', [0.012, 0.03, 0.022], [x, -0.04, 0.034]));
    this.lamps = [part('#4fd17a', [0.014, 0.02, 0.014], [0.158, 0.012, 0.052], 0), part('#ff3030', [0.014, 0.02, 0.014], [-0.158, 0.012, 0.052], 0)];
    this.blades = [0, 1].map(() => part('#fdf3dc', [0.13, 0.014, 0.006], [0, 0, 0.11], 0));
    group.visible = false;
    group.matrixAutoUpdate = false;
    return group;
  }

  buildShadow(box) {
    const group = new Group();
    const dark = this.material(PART_V, SHADOW_F, {}, { depthTest: false, depthWrite: false });
    for (const [size, at] of [[[0.05, 0.002, 0.23], [0, 0, -0.015]], [[0.3, 0.002, 0.06], [0, 0, 0.026]], [[0.12, 0.002, 0.036], [0, 0, -0.115]]]) {
      const m = new Mesh(box, dark);
      m.scale.set(...size);
      m.position.set(...at);
      m.renderOrder = 1;
      group.add(m);
    }
    group.visible = false;
    group.matrixAutoUpdate = false;
    return group;
  }

  // The model of one country with its shadow, made when it is first needed.
  raise3D(place) {
    const model = modelOf(place.art);
    const mesh = new Mesh(model.geo, this.modelMaterial);
    const blob = new Mesh(this.blobShape, this.blobMaterial);
    blob.renderOrder = 1;
    mesh.renderOrder = 2;
    for (const m of [mesh, blob]) {
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      this.ball.add(m);
    }
    if (model.spin) {
      const part = new Mesh(model.spin.geo, this.modelMaterial);
      part.position.set(0, model.spin.y, model.spin.z);
      part.renderOrder = 2;
      part.frustumCulled = false;
      mesh.add(part);
      place.turning = part;
    }
    Object.assign(place, { model, mesh, blob });
  }

  /** A picture of a country's model, for the list of guesses. */
  portrait(id, size = 40) {
    const place = this.places.find((p) => p.id === id);
    if (!place) return null;
    const { geo, spin, wide, tall } = modelOf(place.art);
    const scene = new Scene();
    const mesh = new Mesh(geo, this.modelMaterial);
    if (spin) {
      const part = new Mesh(spin.geo, this.modelMaterial);
      part.position.set(0, spin.y, spin.z);
      mesh.add(part);
    }
    const s = (size * 0.86) / Math.max(wide * 1.2, tall * 0.85 + wide * 0.5);
    mesh.scale.setScalar(s);
    mesh.rotation.set(0.55, -0.5, 0);
    mesh.position.y = (-tall * s * Math.cos(0.55)) / 2;
    scene.add(mesh);
    const half = size / 2;
    const target = new WebGLRenderTarget(size, size);
    this.renderer.setRenderTarget(target);
    this.renderer.clear();
    this.renderer.render(scene, new OrthographicCamera(-half, half, half, -half, -200, 200));
    const data = new Uint8Array(size * size * 4);
    this.renderer.readRenderTargetPixels(target, 0, 0, size, size, data);
    this.renderer.setRenderTarget(null);
    target.dispose();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const g = canvas.getContext('2d');
    const image = g.createImageData(size, size);
    for (let y = 0; y < size; y++) image.data.set(data.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    g.putImageData(image, 0, 0);
    return canvas.toDataURL();
  }

  /** The canvas covers the page. The globe has its middle at cx, cy and is this big when not zoomed; the game covers it from `floor` down. All in CSS pixels. */
  resize({ w, h, cx, cy, radius, floor }) {
    if (!w || !h || !radius) return;
    const spot = this.w ? this.focus() : [22, this.lng];
    const pw = Math.max(1, Math.round(w / this.pixel));
    const ph = Math.max(1, Math.round(h / this.pixel));
    if (w !== this.w || h !== this.h) this.renderer.setSize(pw, ph, false);
    Object.assign(this, { w, h, cx, cy, radius });
    const k = pw / w;
    const full = (2 * radius * k) / FILL;
    this.camera.aspect = 1;
    this.camera.setViewOffset(full, full, full / 2 - cx * k, full / 2 - cy * k, pw, ph);
    // Look at the middle of the part that shows.
    this.raise = clamp((cy - (cy - radius + Math.min(floor, cy + radius)) / 2) / radius, 0.156, 0.5);
    this.placeZoom = 0;
    if (!this.flight) [this.lat, this.lng] = [this.aim(spot[0]), spot[1]];
    this.pose();
    this.render(); // a resized canvas is blank until it is drawn again
  }

  // The view turns around the middle of the globe, but the player looks at a point above it.
  tilt(zoom = this.zoom) {
    return Math.asin(this.raise / zoom) / RAD;
  }

  aim(lat) {
    return this.bound(lat - this.tilt());
  }

  // From nearby the player may go closer to the poles.
  bound(lat) {
    const more = 1 - 1 / this.zoom;
    return clamp(lat, -74 - more * 8, 66 + more * 16);
  }

  focus() {
    return [clamp(this.lat + this.tilt(), -88, 88), this.lng];
  }

  // ---------- What the game tells it ----------

  /** Gives every country in the game its place on the globe. */
  setCountries(list) {
    for (const p of this.places) if (p.mesh) this.ball.remove(p.mesh, p.blob);
    const rank = (p) => (FAMOUS.includes(p.id) ? FAMOUS.indexOf(p.id) - 1e4 : -p.area);
    this.places = list.filter((c) => cultureOf(c.id)).map((c) => {
      const area = this.planet.areaOf(c.id);
      return {
        id: c.id, dir: toDir(...this.planet.homeOf(c.id, c.lat, c.lng)), art: cultureOf(c.id).art, area, room: Math.sqrt(area) * RAD * 0.52,
        stands: false, grow: 0, turn: 0, beat: (c.lat * 7 + c.lng * 3) % 6.28,
      };
    }).sort((a, b) => rank(a) - rank(b));
    this.placeZoom = 0;
  }

  // How big a model stands, as a share of the globe's radius: in step with its country, but never too
  // small to make out and never towering over its neighbours. On screen everything grows as the player zooms in.
  sizeOf(place, zoom = this.zoom) {
    return clamp(place.room * zoom, 0.088 * zoom ** 0.16, 0.15 * zoom ** 0.22) / zoom;
  }

  // Decides who gets to stand at this zoom, so the models never crowd each other.
  spread() {
    const zoom = this.zoomTo;
    if (this.placeZoom === zoom || !this.w) return;
    this.placeZoom = zoom;
    const air = 1.05 - 0.35 * ramp(1, 5, zoom);
    const up = [];
    for (const place of this.places) {
      const size = this.sizeOf(place, zoom);
      // From afar only the famous and the big ones; the rest appear when the player zooms in.
      const small = !FAMOUS.includes(place.id) && place.room < size * 0.62 * (1 - ramp(2.4, 6, zoom));
      place.stands = !small && up.every((o) => Math.hypot(...o.place.dir.map((v, i) => v - place.dir[i])) > (o.size + size) * air);
      if (place.stands) up.push({ place, size });
    }
  }

  /** Paints every guess that is not still waiting for the plane to arrive. */
  setGuesses(list, colorOf) {
    const waiting = this.flight?.guess.country.id;
    const seen = new Set();
    this.pins = [];
    for (const g of list) {
      const index = this.planet.indexOf.get(g.country.id) || 0;
      const color = hex(colorOf(g.closeness, g.won));
      seen.add(index);
      if (index) {
        const m = this.marks.get(index) || { mix: 0, rise: 0, flash: 0 };
        Object.assign(m, { color, toRise: g.won ? 1 : 0.22 + g.closeness * 0.5, wait: g.country.id === waiting });
        this.marks.set(index, m);
      }
      const area = this.planet.areaOf(g.country.id);
      if (area < 5) this.pins.push({ dir: toDir(g.country.lat, g.country.lng), color, id: g.country.id, wide: Math.sqrt(area) });
    }
    for (const index of this.marks.keys()) if (!seen.has(index)) this.marks.delete(index);
  }

  /** Flies a little plane to a guess, with the globe rolling along underneath. */
  flyTo(guess, color) {
    if (this.flight) this.land();
    const from = this.latest ? toLatLng(this.latest.dir) : this.focus();
    const end = [guess.country.lat, guess.country.lng];
    const route = routeBetween(from, end, guess.won ? 1 : 0);
    const arc = lengthOf(route);
    this.held = null;
    this.spin = [0, 0];
    this.pan = null;
    this.path = null;
    this.orbit = null;
    this.beam = 0;
    this.wake = [];
    this.flight = {
      guess, color: hex(color), to: toDir(...end), route, arc, t: 0,
      time: guess.won ? 3 : clamp(1.45 + arc * 0.4, 1.5, 2.3),
      // The player may have turned the globe away: swing back to the plane during take-off.
      off: [this.lat - this.aim(from[0]), wrap(this.lng - from[1])],
    };
    this.puff(toDir(...from), BONE);
    if (this.calm) this.land();
  }

  /** The player is in a rush: finish the flight quickly. */
  hurry() {
    if (this.flight) this.flight.rush = true;
  }

  /** Rolls to a place without a plane, e.g. from the list of guesses. */
  look(lat, lng) {
    if (this.flight) return;
    this.spin = [0, 0];
    this.idle = 0;
    this.pan = { route: routeBetween(this.focus(), [lat, lng]), t: 0, time: 0.7 };
    if (this.calm) {
      this.face(this.pan.route(1));
      this.pan = null;
    }
  }

  face([lat, lng], [dLat, dLng] = [0, 0], k = 0) {
    this.lat = this.bound(this.aim(lat) + dLat * k);
    this.lng = wrap(lng + dLng * k);
  }

  puff(dir, color, n = 9) {
    if (!this.calm) this.puffs.push({ dir, color, n, age: 0 });
  }

  land() {
    const { guess, color, to, route, arc } = this.flight;
    this.face(route(1));
    this.parting = this.calm ? 0 : 0.3;
    this.flight = null;
    this.latest = { guess, dir: to, age: 0 };
    this.path = { route, arc };
    this.orbit = guess.won && !this.calm ? { dir: to, angle: 200, age: 0 } : null;
    this.puff(to, color, 12);
    const m = this.marks.get(this.planet.indexOf.get(guess.country.id));
    if (m) Object.assign(m, { wait: false, flash: 1, rise: 1.35 });
    this.shared.ripple.value = [...to, 0];
    this.shared.shock.value = this.calm ? 0 : guess.won ? 1.5 : 0.4 + guess.closeness * 0.6;
    this.bump = this.calm ? 0 : 1;
    this.beam = guess.won ? 0.001 : 0;
    this.glowTo = guess.won ? hex('#ffcf3f') : guess.closeness > 0.55 ? mix3(color, SUN, 0.25) : guess.closeness > 0.3 ? hex('#ffe09a') : hex('#58c7f3');
    this.onLand?.(guess);
  }

  // ---------- What the player does to it ----------

  /** Takes hold of the globe at a point of the canvas, at the time t in ms. False while a plane is in the air. */
  grab(x, y, t) {
    if (this.flight) return false;
    this.pan = null;
    this.anchor = null;
    this.held = { x, y, trail: [{ t, lat: this.lat, lng: this.lng }] };
    this.touched = true;
    this.idle = 0;
    this.spin = [0, 0];
    return true;
  }

  /** Turns the globe so that the ground stays under the finger. */
  drag(x, y, t) {
    const { held } = this;
    if (!held) return;
    const k = GRIP / this.radius / this.zoom / RAD;
    let [dLat, dLng] = [(y - held.y) * k, (held.x - x) * k];
    const [from, to] = [this.under(held.x, held.y), this.under(x, y)];
    if (from && to) {
      // The globe can only tip and turn, so there is just one way to bring a place from one point to the other.
      const [sin, cos] = [Math.sin(this.lat * RAD), Math.cos(this.lat * RAD)];
      const high = from.y * cos + from.z * sin;
      const deep = from.z * cos - from.y * sin;
      const next = Math.sqrt(Math.max(0, 1 - high * high - to.x * to.x)) * (deep < 0 ? -1 : 1);
      const turn = [wrap((Math.atan2(high, next) - Math.atan2(to.y, to.z)) / RAD - this.lat), wrap((Math.atan2(from.x, deep) - Math.atan2(to.x, next)) / RAD)];
      // Along the rim and around the poles that would be a wild turn for a small step.
      const calmer = Math.min(1, (2.2 * Math.hypot(dLat, dLng)) / (Math.hypot(...turn) || 1));
      [dLat, dLng] = turn.map((v) => v * calmer);
    }
    this.lat = this.bound(this.lat + dLat);
    this.lng = wrap(this.lng + dLng);
    this.idle = 0;
    this.speed = dLng * 60;
    Object.assign(held, { x, y, trail: [...held.trail.filter((p) => t - p.t < 90), { t, lat: this.lat, lng: this.lng }] });
  }

  /** Lets go. With the time of it, the globe goes on turning the way it was thrown. */
  release(t) {
    const { held } = this;
    if (!held) return;
    this.held = null;
    const [first, last] = [held.trail[0], held.trail.at(-1)];
    if (this.calm || t === undefined || t - last.t > 90) return;
    const dt = Math.max(16, last.t - first.t) / 1000;
    this.spin = [clamp((last.lat - first.lat) / dt, -260, 260), clamp(wrap(last.lng - first.lng) / dt, -420, 420)];
  }

  nudge(dLat, dLng) {
    if (this.flight) return;
    this.touched = true;
    const [lat, lng] = this.focus();
    this.look(clamp(lat + dLat / this.zoom, -72, 82), lng + dLng / this.zoom);
  }

  /** Zooms in on what is under x, y, or on the middle of the view without them. */
  setZoom(z, x, y) {
    this.zoomTo = clamp(z, 1, MAX_ZOOM);
    this.idle = 0;
    this.pose(); // a drag may have turned it since the last frame
    this.anchor = x === undefined || this.flight ? null : { x, y, spot: this.spotAt(x, y) };
    if (this.anchor) this.pan = null;
  }

  get maxZoom() {
    return MAX_ZOOM;
  }

  // Moves the zoom one step on, and turns the globe so that the anchor stays where it is on screen.
  rezoom(dt) {
    const was = this.zoom;
    if (was === this.zoomTo) return;
    this.zoom *= (this.zoomTo / was) ** (this.calm ? 1 : Math.min(1, dt * (this.held ? 30 : 10)));
    if (Math.abs(this.zoomTo / this.zoom - 1) < 0.002) this.zoom = this.zoomTo;
    const { anchor } = this;
    if (!anchor) {
      this.lat = this.bound(this.lat + this.tilt(was) - this.tilt());
      return;
    }
    this.camera.zoom = this.zoom;
    this.camera.updateProjectionMatrix();
    this.lat = this.bound(this.lat);
    for (let i = 0; i < 2; i++) {
      this.pose();
      const now = this.spotAt(anchor.x, anchor.y);
      // Along the rim a pixel is many miles wide: hold on to the spot only once it has come round.
      if (!now || !anchor.spot || Math.hypot(anchor.x - this.cx, anchor.y - this.cy) > this.radius * this.zoom * 0.85) {
        anchor.spot = now;
        return;
      }
      this.lat = this.bound(this.lat + anchor.spot[0] - now[0]);
      this.lng = wrap(this.lng + wrap(anchor.spot[1] - now[1]));
    }
  }

  /** The id of the country under a point given in CSS pixels from the corner of the canvas. Landmarks count too. */
  pick(x, y) {
    let best = null;
    for (const p of this.places) {
      if (!p.at) continue;
      const d = Math.hypot(x - p.at.x, y - p.at.y) / p.at.size;
      if (d < 1 && (!best || d < best.d)) best = { d, id: p.id };
    }
    if (best) return best.id;
    const spot = this.spotAt(x, y);
    const n = spot ? this.planet.at(...spot, 0.5 * this.zoom ** -0.8) : 0;
    return n ? this.planet.ids[n - 1] : null;
  }

  /** Whether a point is on the globe. With more room around it, it may be a little beside it. */
  near(x, y, room = 1.02) {
    return Boolean(this.w) && Math.hypot(x - this.cx, y - this.cy) <= this.radius * this.zoom * room;
  }

  // The direction from the middle of the globe to the ground that shows at a point, however the globe is turned
  under(x, y) {
    if (!this.near(x, y)) return null;
    const o = this.camera.position.clone();
    const d = new Vector3((x / this.w) * 2 - 1, 1 - (y / this.h) * 2, 0.5).unproject(this.camera).sub(o).normalize();
    const b = o.dot(d);
    const disc = b * b - (o.lengthSq() - 1.03 * 1.03);
    if (disc < 0) return null;
    return o.addScaledVector(d, -b - Math.sqrt(disc)).normalize();
  }

  spotAt(x, y) {
    const p = this.under(x, y);
    if (!p) return null;
    p.applyQuaternion(this.ball.quaternion.clone().invert());
    return toLatLng([p.x, p.y, p.z]);
  }

  /** Where a spot on the globe is on screen, in CSS pixels from the corner of the canvas. */
  project(d, height = 0) {
    const p = new Vector3(...d).multiplyScalar(1 + height).applyMatrix4(this.ball.matrixWorld);
    const facing = new Vector3(...d).transformDirection(this.ball.matrixWorld).z;
    p.project(this.camera);
    const x = ((p.x + 1) / 2) * this.w;
    const y = ((1 - p.y) / 2) * this.h;
    return { x, y, front: facing > 0.24 && x > 0 && x < this.w && y > 0 && y < this.h };
  }

  // ---------- Every frame ----------

  put(d, alt, sx, sy, sz, color, ghost = 0) {
    const { cube } = this;
    if (cube.n >= POOL) return;
    const i = cube.n++;
    cube.dir.set(d, i * 3);
    cube.place.set([sx, sy, sz, alt], i * 4);
    cube.tint.set(color, i * 4);
    cube.tint[i * 4 + 3] = ghost;
  }

  update(dt) {
    this.t += dt;
    const before = this.lng;

    this.rezoom(dt);
    this.k = this.zoom ** -0.8; // how much smaller things on the ground are than from afar
    this.shared.zoom.value = this.zoom;
    this.shared.trim.value = this.k;
    this.shared.even.value = ramp(1.3, 3.4, this.zoom);

    if (this.flight) {
      const f = this.flight;
      const was = f.t;
      f.t = Math.min(1, f.t + (dt / f.time) * (f.rush ? 5 : 1));
      if (was < 0.9 && f.t >= 0.9) this.puff(f.to, BONE);
      // The plane pulls ahead, the view catches up.
      this.face(f.route(glide(clamp((f.t - 0.05) / 0.95, 0, 1))), f.off, 1 - ramp(0, 0.4, f.t));
      if (f.t >= 1) this.land();
    } else if (this.pan) {
      const p = this.pan;
      p.t = Math.min(1, p.t + dt / p.time);
      this.face(p.route(smooth(p.t)));
      if (p.t >= 1) this.pan = null;
    } else if (!this.held) {
      this.idle += dt;
      const slow = Math.exp(-dt * 2.4);
      this.spin = this.spin.map((v) => (Math.abs(v) < 0.6 ? 0 : v * slow));
      this.lat = this.bound(this.lat + this.spin[0] * dt);
      this.lng = wrap(this.lng + this.spin[1] * dt);
      if (!this.latest && !this.touched && !this.calm && this.zoom < 1.2 && this.idle > 1.4) this.lng = wrap(this.lng + 9 * dt * Math.min(1, this.idle - 1.4));
    }
    // How fast the ground is moving under the runner on top.
    const now = this.held ? this.speed * Math.exp(-dt * 6) : wrap(this.lng - before) / Math.max(dt, 0.001);
    this.speed = this.held ? now : this.speed + (now - this.speed) * Math.min(1, dt * 14);

    const hush = this.marks.size ? 0.14 : 0;
    this.shared.hush.value += (hush - this.shared.hush.value) * Math.min(1, dt * 2.5);
    this.bump = Math.max(0, this.bump - dt * 2.2);
    this.shared.ripple.value[3] += dt;
    this.shared.time.value = this.calm ? 0 : this.t;
    this.glow = mix3(this.glow, this.glowTo, Math.min(1, dt * 3));
    this.airUniforms.glow.value = this.glow;
    this.landMaterials.forEach((m, i) => { m.uniforms.thin.value = clamp((1.15 * this.pixel) / (this.radius * this.zoom * RAD * STEPS[i]), 0.04, 0.42); });
    // The dark rim and the glow around it stay as thin as they are from afar.
    this.ink.scale.setScalar(1 + 0.022 / this.zoom);
    this.airUniforms.reach.value = (0.11 + (this.calm ? 0 : Math.round(Math.sin(this.t * 2.2) * 2) * 0.008)) / this.zoom;
    // Seen from the camera, the glow has to start exactly at the edge of the globe.
    this.air.scale.setScalar(((DISTANCE + 1.15) / DISTANCE) * (DISTANCE / Math.sqrt(DISTANCE ** 2 - 1)) * (1 + 0.018 / this.zoom));

    this.bookData.fill(0);
    const write = (index, color, mix, rise, flash) => {
      const a = index * 4;
      const b = (256 + index) * 4;
      for (let i = 0; i < 3; i++) this.bookData[a + i] = color[i] * 255;
      this.bookData[b] = mix * 255;
      this.bookData[b + 1] = clamp(rise, 0, 1) * 255;
      this.bookData[b + 2] = flash * 255;
    };
    const hovered = this.planet.indexOf.get(this.hover);
    if (hovered && !this.marks.has(hovered)) write(hovered, BONE, 0, 0.16, 0.28);
    for (const [index, m] of this.marks) {
      if (m.wait) continue;
      const k = this.calm ? 1 : Math.min(1, dt * 7);
      m.mix += (1 - m.mix) * Math.min(1, k * 1.6);
      m.rise += (m.toRise - m.rise) * k;
      m.flash = Math.max(0, m.flash - dt * 1.8);
      write(index, m.color, m.mix, m.rise + (index === hovered ? 0.1 : 0), m.flash);
    }
    this.book.needsUpdate = true;
    this.pose();
    this.showLand();
    this.steer(dt);
    this.decorate(dt);
    this.standModels(dt);
    this.standScenery();
  }

  // How far there is to see from the middle of the view, as an angle
  sight() {
    const far = Math.hypot(Math.max(this.cx, this.w - this.cx), Math.max(this.cy, this.h - this.cy)) / (this.radius * this.zoom);
    return far > 0.97 ? 1.4 : Math.asin(far);
  }

  // Shows the land in blocks that fit the zoom. Finer land is made piece by piece while the coarser stays up.
  showLand() {
    const want = FINER.filter((z) => this.zoom >= z).length;
    const view = toDir(this.lat, this.lng);
    const sight = this.sight();
    const seen = (map, more) => map.filter((t) => !t.dir || dot(t.dir, view) > Math.cos(Math.min(Math.PI, sight * more + t.reach)));
    const until = performance.now() + 5;
    let whole = true;
    if (want !== this.level) {
      for (const t of seen(this.maps[want], 1)) {
        if (t.made) continue;
        if (performance.now() > until) {
          whole = false;
          break;
        }
        this.makeLand(t);
      }
    }
    if (whole) this.level = want;
    const now = (this.tick = (this.tick || 0) + 1);
    for (const t of seen(this.maps[this.level], 1)) {
      if (!t.made) this.makeLand(t);
      t.used = now;
    }
    // Get the land just outside the view ready too.
    if (whole && this.level) for (const t of seen(this.maps[this.level], 1.3)) if (!t.made && performance.now() < until) this.makeLand(t);
    for (const t of this.tiles) t.mesh.visible = t.used === now;
    if (this.tiles.size > 420) {
      const old = [...this.tiles].filter((t) => t.level && t.used !== now).sort((a, b) => a.used - b.used).slice(0, 120);
      for (const t of old) this.dropLand(t);
    }
  }

  makeLand(t) {
    t.made = true;
    t.used = 0;
    const land = this.planet.tile(t.level, t.tx, t.ty);
    if (!land) return;
    const geo = new InstancedBufferGeometry();
    geo.setIndex(this.slab.index);
    geo.setAttribute('position', this.slab.position);
    geo.setAttribute('normal', this.slab.normal);
    geo.setAttribute('dir', new InstancedBufferAttribute(land.dir, 3));
    geo.setAttribute('span', new InstancedBufferAttribute(land.span, 2));
    const skin = new InstancedInterleavedBuffer(land.skin, 8);
    geo.setAttribute('skin', new InterleavedBufferAttribute(skin, 4, 0, true));
    geo.setAttribute('info', new InterleavedBufferAttribute(skin, 2, 4, false));
    geo.instanceCount = land.count;
    t.mesh = new Mesh(geo, this.landMaterials[t.level]);
    t.mesh.frustumCulled = false;
    this.ball.add(t.mesh);
    this.tiles.add(t);
  }

  dropLand(t) {
    this.ball.remove(t.mesh);
    t.mesh.geometry.dispose();
    t.mesh = null;
    t.made = false;
    this.tiles.delete(t);
  }

  // Turns the globe itself. Everything on it is placed after this.
  pose() {
    this.ball.rotation.set(this.lat * RAD, -this.lng * RAD, 0, 'XYZ');
    this.ball.position.y = -Math.abs(Math.sin(this.bump * Math.PI * 2)) * this.bump * 0.035;
    this.ball.updateMatrixWorld();
  }

  // Where the plane is: on its way, on a lap of honour, or gone.
  steer(dt) {
    const f = this.flight;
    this.plane.visible = this.shadow.visible = false;
    if (f) {
      const go = (t) => {
        const k = glide(clamp((t - 0.03) / 0.93, 0, 1));
        const up = ramp(0.1, 0.42, t) * (1 - ramp(0.56, 0.92, t));
        const hop = t > 0.92 ? Math.abs(Math.sin(((t - 0.92) / 0.08) * Math.PI)) * 0.014 : 0;
        return { d: toDir(...f.route(k)), alt: GROUND + up * (0.17 + Math.min(f.arc, 2) * 0.04) + hop };
      };
      const now = go(f.t);
      const a = go(Math.max(0, f.t - 0.012));
      const b = go(Math.min(1, f.t + 0.012));
      let ahead = b.d.map((v, i) => v - a.d[i]);
      const run = Math.hypot(...ahead);
      if (run < 1e-5) ahead = f.ahead || f.to.map((v, i) => v - now.d[i]);
      else f.ahead = ahead;
      const pitch = run < 1e-5 ? 0 : clamp(Math.atan2(b.alt - a.alt, run) * 1.5, -0.42, 0.55);
      const airborne = ramp(0.16, 0.36, f.t) * (1 - ramp(0.66, 0.86, f.t));
      let roll = Math.sin(f.t * f.time * 3.4) * 0.42 * airborne;
      if (f.guess.won) roll += ramp(0.36, 0.6, f.t) * Math.PI * 2;
      this.place(now.d, ahead, now.alt, pitch, roll, ramp(0, 0.07, f.t), airborne);
      this.smoke(now.d, ahead, now.alt, f.t > 0.08 && f.t < 0.9, f.guess.won);
    } else if (this.orbit) {
      // A lap of honour around the country that was found.
      const o = this.orbit;
      o.age += dt;
      o.angle += dt * 95;
      const d = heading(o.dir, 15 * this.k, o.angle);
      const next = heading(o.dir, 15 * this.k, o.angle + 3);
      this.place(d, next.map((v, i) => v - d[i]), GROUND + 0.16 * ramp(0, 0.8, o.age), 0, -0.5, 0.86, 1);
      this.smoke(d, next.map((v, i) => v - d[i]), GROUND + 0.16 * ramp(0, 0.8, o.age), true, true);
    } else if (this.parting > 0) {
      this.parting = Math.max(0, this.parting - dt);
      if (this.lastPlace) this.place(...this.lastPlace, this.parting / 0.3, 0);
    }
  }

  place(d, ahead, alt, pitch, roll, size, airborne) {
    const up = new Vector3(...d);
    const forward = new Vector3(...ahead).addScaledVector(up, -up.dot(new Vector3(...ahead)));
    if (forward.lengthSq() < 1e-14 || size <= 0) return;
    this.lastPlace = [d, ahead, alt, pitch, roll];
    const { k } = this;
    size *= k;
    forward.normalize();
    const side = new Vector3().crossVectors(up, forward).normalize();
    const flat = [side.clone(), up.clone(), forward.clone()];
    forward.applyAxisAngle(side, -pitch);
    side.applyAxisAngle(forward, roll);
    const top = new Vector3().crossVectors(forward, side);

    this.plane.visible = true;
    this.plane.matrix.makeBasis(side.multiplyScalar(size), top.multiplyScalar(size), forward.multiplyScalar(size)).setPosition(up.clone().multiplyScalar(1 + (alt - 0.97) * k));
    this.plane.matrixWorldNeedsUpdate = true;
    for (const g of this.gear) g.scale.y = 0.03 * (1 - airborne * 0.98);
    const blink = Math.floor(this.t * 5) % 2;
    this.lamps.forEach((m, i) => { m.visible = blink === i; });
    this.blades.forEach((m, i) => { m.rotation.z = this.t * 31 + (i * Math.PI) / 2; });

    // The light comes from the upper left, so the shadow slides down to the right as the plane climbs.
    const high = alt - GROUND;
    const slide = new Vector3(0.62, -0.8, 0).applyQuaternion(this.ball.quaternion.clone().invert()).multiplyScalar((high + 0.012) * k);
    const spot = up.clone().add(slide).normalize();
    const small = size * (1 - high * 0.9);
    this.shadow.visible = true;
    this.shadow.matrix.makeBasis(flat[0].multiplyScalar(small), flat[1], flat[2].multiplyScalar(small)).setPosition(spot.multiplyScalar(1 + (GROUND - 1) * k));
    this.shadow.matrixWorldNeedsUpdate = true;
  }

  // Leaves a puff every little while behind the tail, or a ribbon of gold for a winner.
  smoke(d, ahead, alt, on, gold) {
    const last = this.wake[this.wake.length - 1];
    if (!on || (last && Math.acos(clamp(dot(last.at, d), -1, 1)) < 0.032 * this.k)) return;
    const l = Math.hypot(...ahead) || 1;
    const n = (this.puffCount = (this.puffCount || 0) + 1);
    const tail = unit(d.map((v, i) => v - (ahead[i] / l) * 0.14 * this.k));
    this.wake.push({ at: d, dir: tail, alt: alt - 0.99, age: 0, color: gold ? [SUN, BONE, hex('#ff9d3c'), hex('#ffe894')][n % 4] : n % 3 ? BONE : hex('#d3dcec') });
  }

  decorate(dt) {
    this.cube.n = 0;
    this.signs = []; // where the arrows are
    const { flight, k: near } = this;
    // The same, but in step with the zoom
    const mark = (d, alt, sx, sy, sz, color) => this.put(d, alt * near, sx * near, sy * near, sz * near, color);

    // The route: dots on the ground as far as the plane has got, and all of it once it has landed.
    const path = flight || this.path;
    if (path && path.arc > 0.08) {
      const until = flight ? glide(clamp((flight.t - 0.03) / 0.93, 0, 1)) : 1;
      const n = Math.floor(path.arc / 0.05);
      for (let i = Math.max(1, n - 60); i < n; i++) {
        const k = i / n;
        if (k > until - 0.1 / path.arc) break;
        mark(toDir(...path.route(k)), 0.06, 0.017, 0.012, 0.017, i % 2 ? BONE : SUN);
      }
    }
    // Landing lights around the place it is heading for
    if (flight && flight.t < 0.95) {
      const wide = 4.6 + Math.sin(this.t * 9) * 0.6;
      for (let i = 0; i < 10; i++) mark(heading(flight.to, wide * near, i * 36 + this.t * 40), 0.075, 0.022, 0.02, 0.022, i % 2 ? SUN : BONE);
    }
    this.wake = this.wake.filter((w) => (w.age += dt) < 1.15);
    for (const w of this.wake) {
      const size = 0.018 + Math.min(1, w.age * 5) * 0.026 * (1 - w.age / 1.15);
      mark(w.dir, w.alt - 0.01 + w.age * 0.012, size, size * 0.8, size, w.color);
    }
    this.puffs = this.puffs.filter((p) => (p.age += dt) < 0.55);
    for (const p of this.puffs) {
      const k = p.age / 0.55;
      for (let i = 0; i < p.n; i++) {
        const size = 0.052 * (1 - k);
        mark(heading(p.dir, (1 + Math.sqrt(k) * 7.5) * near, (i * 360) / p.n + 11), 0.07 + k * 0.05, size, size, size, i % 2 ? p.color : BONE);
      }
    }

    for (const p of this.pins) {
      // Once the country itself is big enough to see, it needs no pin.
      if ((flight && flight.guess.country.id === p.id) || p.wide * this.zoom > 4) continue;
      mark(p.dir, 0.05, 0.046, 0.12, 0.046, INK);
      mark(p.dir, 0.075, 0.034, 0.13, 0.034, p.color);
    }

    const { latest } = this;
    if (latest && !flight) {
      latest.age += dt;
      const { guess, dir } = latest;
      if (!guess.won) {
        // Chevrons marching the way the hidden country lies.
        const bearing = COMPASS[guess.bearing];
        if (bearing !== undefined && latest.age > 0.25) {
          const beat = this.calm ? -1 : Math.floor(this.t * 7) % 7;
          for (let i = 0; i < 4; i++) {
            if (!this.calm && latest.age < 0.25 + i * 0.09) break;
            const tip = heading(dir, (9 + i * 6.4) * near, bearing);
            this.signs.push(tip);
            const lit = beat === i;
            for (const [back, turn] of [[0, 0], [1.7, 40], [1.7, -40], [3.4, 40], [3.4, -40]]) {
              const from = back ? heading(tip, back * near, this.bearingAt(dir, tip) + 180 + turn) : tip;
              mark(from, 0.135, 0.042, 0.03, 0.042, INK);
              mark(from, lit ? 0.17 : 0.155, 0.03, 0.03, 0.03, lit ? SUN : BONE);
            }
          }
        }
      } else if (this.beam) {
        // Sparks of light turning around the winner
        this.beam = Math.min(1, this.beam + dt * 1.6);
        for (let i = 0; i < 16; i++) {
          const size = 0.026 * this.beam;
          mark(heading(dir, 10.5 * near, i * 22.5 - (this.calm ? 0 : this.t * 50)), 0.05 + Math.sin(this.t * 4 + i * 1.57) * 0.018, size, size, size, i % 2 ? SUN : BONE);
        }
      }
    }

    for (const c of this.zoom < 2.6 ? this.clouds : []) {
      const lng = c.lng + (this.calm ? 0 : this.t * c.v);
      for (const [a, b, size] of c.bits) this.put(toDir(c.lat + a, lng + b / Math.cos(c.lat * RAD)), 0.1, size, size * 0.5, size, [0.96, 0.98, 1], 1);
    }

    const g = this.cubeGeo;
    g.instanceCount = this.cube.n;
    for (const name of ['dir', 'place', 'tint']) g.attributes[name].needsUpdate = true;
  }

  // Stands every model on the globe. In the middle of the view they lean back, so the player sees them
  // from the front and not from above; towards the rim they stand straight up from the ground.
  standModels(dt) {
    this.spread();
    const back = this.ball.quaternion.clone().invert();
    const [X, Y, Z] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => new Vector3(...v).applyQuaternion(back));
    const { latest, flight } = this;
    const newest = latest && !flight ? latest.guess.country.id : null;
    const winner = 1.7 - 0.5 * ramp(2, 8, this.zoom);
    const first = newest && this.places.find((p) => p.id === newest);
    const clear = first ? this.sizeOf(first) * (latest.guess.won ? winner : 1.3) : 0;
    this.crowns = this.signs.map((at) => [at, 0.11 * this.k]); // where the landscape has to make room
    const speed = this.calm ? 1 : Math.min(1, dt * 9);
    this.badge = null;
    for (const p of this.places) {
      p.at = null;
      const d = new Vector3(...p.dir);
      const facing = d.dot(Z);
      const chosen = p.id === newest;
      const hovered = p.id === this.hover;
      const size = this.sizeOf(p);
      let want = p.stands ? 1 : 0;
      if (chosen) want = latest.guess.won ? winner : 1.3;
      else if (hovered) want = 1.25;
      else if (newest && Math.hypot(...p.dir.map((v, i) => v - latest.dir[i])) < (clear + size) * 0.62) want = 0;
      // The arrows come first.
      if (!chosen && this.signs.some((at) => Math.hypot(...at.map((v, i) => v - p.dir[i])) < size * 0.5 + 0.075 * this.k)) want = 0;
      if (facing < -0.12) want = 0;
      if (chosen && latest.age < 0.5 && !this.calm) want *= 1 + Math.sin((latest.age / 0.5) * Math.PI) * 0.35;
      p.grow += (want - p.grow) * (want < 0.01 && facing < -0.12 ? 1 : speed);
      const show = p.grow > 0.04;
      if (!show) {
        if (p.mesh) p.mesh.visible = p.blob.visible = false;
        continue;
      }
      if (!p.mesh) this.raise3D(p);
      p.mesh.visible = p.blob.visible = true;

      const mark = this.marks.get(this.planet.indexOf.get(p.id));
      const ground = 1 + (0.018 + (mark && !mark.wait ? mark.rise * RISE : 0)) * this.k;
      const lean = 1.3 * ramp(0.05, 0.5, facing) * (1 + Math.max(0, -d.dot(Y)) * 1.6);
      const up = d.clone().addScaledVector(Y, lean).normalize();
      p.turn += ((chosen && latest.guess.won) || hovered) && !this.calm ? dt * 1.9 : 0;
      const face = Z.clone().addScaledVector(up, -Z.dot(up)).normalize().applyAxisAngle(up, -0.45 + d.dot(X) * 0.5 + p.turn);
      const side = new Vector3().crossVectors(up, face);
      const { wide, tall } = p.model;
      const s = (size * p.grow) / Math.max(wide * 1.05, tall);
      this.crowns.push([p.dir, size * p.grow]);
      let lift = 0;
      if (FLOATS.has(p.art)) lift = size * (0.3 + (this.calm ? 0 : Math.sin(this.t * 1.6 + p.beat) * 0.1));
      lift += (wide * s * Math.sqrt(1 - Math.min(1, up.dot(d) ** 2))) / 2;
      const foot = d.clone().multiplyScalar(ground + lift);
      p.mesh.matrix.makeBasis(side.clone().multiplyScalar(s), up.clone().multiplyScalar(s), face.clone().multiplyScalar(s)).setPosition(foot);
      p.mesh.matrixWorldNeedsUpdate = true;
      if (p.turning) p.turning.rotation.z = this.calm ? 0.3 : -this.t * 1.5;

      // A round shadow on the ground
      const east = new Vector3(p.dir[2], 0, -p.dir[0]).normalize();
      const r = wide * s * 0.56;
      p.blob.matrix.makeBasis(east.clone().multiplyScalar(r), new Vector3().crossVectors(d, east).multiplyScalar(r), d).setPosition(d.clone().multiplyScalar(ground + 0.004 * this.k));
      p.blob.matrixWorldNeedsUpdate = true;

      if (facing > 0.05) {
        const middle = this.onScreen(foot.clone().addScaledVector(up, (tall * s) / 2));
        p.at = { x: middle.x, y: middle.y, size: Math.max(14, Math.max(wide, tall) * s * this.radius * this.zoom * 0.52) };
        if (chosen) {
          this.badge = { top: this.onScreen(foot.clone().addScaledVector(up, tall * s)), foot: this.onScreen(foot.clone().addScaledVector(face, (wide * s) / 2)), front: this.project(p.dir, 0.05).front };
        }
      }
    }
    if (newest && !this.badge) {
      const at = this.project(latest.dir, 0.08);
      this.badge = { top: at, foot: at, front: at.front };
    }
  }

  // Fills the land in view with mountains, trees and dunes. They lean back like the models do.
  standScenery() {
    const { crowd, zoom } = this;
    for (const c of Object.values(crowd)) c.n = 0;
    if (zoom > DENSER[0]) {
      const m = this.ball.matrixWorld.elements;
      const Y = [m[1], m[5], m[9]];
      const Z = [m[2], m[6], m[10]];
      const middle = toDir(this.lat, this.lng);
      const sight = Math.min(1.15, this.sight());
      const base = 0.062 * zoom ** -0.72;
      const edge = Math.cos(sight);
      LAYERS.forEach((_, layer) => {
        const show = ramp(DENSER[layer], DENSER[layer] * 1.12, zoom);
        if (!show) return;
        survey(this.planet, layer, this.lat, this.lng, sight / RAD, (cell) => {
          const { dir: d } = cell;
          if (dot(d, middle) < edge) return;
          const c = crowd[cell.kind];
          if (c.n >= CROWD) return;
          let size = base * cell.big * show;
          for (const [at, wide] of this.crowns) {
            const gap = Math.hypot(d[0] - at[0], d[1] - at[1], d[2] - at[2]);
            if (gap < wide) size *= ramp(wide * 0.62, wide * 0.8, gap);
          }
          if (size < base * 0.15) return;
          const s = size * c.size;
          const facing = dot(d, Z);
          const lean = 1.6 * ramp(0.05, 0.5, facing);
          const up = unit([d[0] + Y[0] * lean, d[1] + Y[1] * lean, d[2] + Y[2] * lean]);
          const f = dot(Z, up);
          const front = unit([Z[0] - up[0] * f, Z[1] - up[1] * f, Z[2] - up[2] * f]);
          const side = [up[1] * front[2] - up[2] * front[1], up[2] * front[0] - up[0] * front[2], up[0] * front[1] - up[1] * front[0]];
          const [cos, sin] = [Math.cos(cell.turn), Math.sin(cell.turn)];
          const mark = this.marks.get(cell.who);
          const ground = 1 + (0.016 + (mark && !mark.wait ? mark.rise * RISE : 0)) * this.k;
          const e = c.mesh.instanceMatrix.array;
          const o = c.n++ * 16;
          for (let i = 0; i < 3; i++) {
            e[o + i] = (side[i] * cos - front[i] * sin) * s;
            e[o + 4 + i] = up[i] * s;
            e[o + 8 + i] = (front[i] * cos + side[i] * sin) * s;
            e[o + 12 + i] = d[i] * ground;
          }
          e[o + 15] = 1;
        });
      });
    }
    for (const c of Object.values(crowd)) {
      c.mesh.visible = c.n > 0;
      c.mesh.count = c.n;
      if (c.n) c.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // A point of the globe's own space on screen, in CSS pixels from the corner of the canvas
  onScreen(v) {
    const p = v.clone().applyMatrix4(this.ball.matrixWorld).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.w, y: ((1 - p.y) / 2) * this.h };
  }

  // The compass direction you are travelling in once you have got from a to b.
  bearingAt(a, b) {
    const east = unit([b[2], 0, -b[0]]);
    const north = [b[1] * east[2] - b[2] * east[1], b[2] * east[0] - b[0] * east[2], b[0] * east[1] - b[1] * east[0]];
    const k = dot(a, b);
    const on = b.map((v, i) => v * k - a[i]);
    return Math.atan2(dot(on, east), dot(on, north)) / RAD;
  }

  render() {
    this.camera.zoom = this.zoom;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }

  frame(now) {
    this.raf = requestAnimationFrame(this.frame);
    if (!this.w) return;
    // Full speed while something moves, half speed at rest.
    const busy = this.flight || this.pan || this.held || this.spin[0] || this.spin[1] || this.zoom !== this.zoomTo || this.bump || this.orbit || this.parting || this.puffs.length || this.wake.length;
    if (now - this.last < (busy ? 12 : 30)) return;
    const dt = Math.min(0.06, (now - this.last) / 1000);
    this.last = now;
    this.update(dt);
    this.render();
    this.onFrame?.(this);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    for (const x of this.trash) x.dispose();
    for (const t of this.tiles) t.mesh.geometry.dispose();
    for (const { mesh } of Object.values(this.crowd)) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    for (const p of this.places) {
      p.model?.geo.dispose();
      p.model?.spin?.geo.dispose();
    }
    this.renderer.dispose();
  }
}
