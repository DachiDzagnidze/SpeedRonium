// Draws the flat map on the graphics card: every picture from the true shapes, so it is just as sharp while it moves.
// First each country is filled with its number, then a second look at those numbers makes coasts, borders and shallow water.
import { geoStream } from 'd3-geo';
import earcut from 'three/src/extras/lib/earcut.js';
import { FEATURES, IDS } from './atlas';
import { PAINTS, WATER, cylinder, paints } from './flatgrid';

const FINE = 32768; // corners sit on a grid this fine, the same for both sides of a border, so no gaps open up
const PAD = 6; // extra pixels all round, because the water at the edge depends on land just outside the picture
const REACH = 5; // how many pixels the shallow water goes out

const area = (ring) => ring.reduce((sum, [x, y], i) => {
  const [a, b] = ring[(i + 1) % ring.length];
  return sum + x * b - a * y;
}, 0) / 2;
const holds = (ring, [x, y]) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[ax, ay], [bx, by]] = [ring[i], ring[j]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
};

// All countries as triangles. The world is 1 wide.
function shapes() {
  const spots = []; // x, y, number of the country
  const corners = [];
  const size = new Map();
  let polygon;
  let ring;
  const { stream } = cylinder().precision(0);
  FEATURES.forEach((feature, n) => {
    let total = 0;
    geoStream(feature, stream({
      polygonStart() { polygon = []; },
      lineStart() { ring = []; },
      point(x, y) {
        const spot = [Math.round((x / (Math.PI * 2) + 0.5) * FINE) / FINE, Math.round((y / (Math.PI * 2)) * FINE) / FINE];
        const last = ring[ring.length - 1];
        if (!last || last[0] !== spot[0] || last[1] !== spot[1]) ring.push(spot);
      },
      lineEnd() { if (ring.length > 2) polygon.push(ring); },
      polygonEnd() {
        if (!polygon.length) return;
        // Cut at the edge of the map, one shape may have become several. Holes go round the other way.
        const sized = polygon.map((r) => ({ r, a: area(r) })).sort((p, q) => Math.abs(q.a) - Math.abs(p.a));
        const way = Math.sign(sized[0].a);
        const outer = sized.filter((s) => Math.sign(s.a) === way);
        const holes = sized.filter((s) => Math.sign(s.a) === -way);
        for (const { r } of outer) {
          const mine = outer.length === 1 ? holes : holes.filter((h) => holds(r, h.r[0]));
          const flat = r.flat();
          const starts = [];
          for (const h of mine) {
            starts.push(flat.length / 2);
            for (const spot of h.r) flat.push(spot[0], spot[1]);
          }
          const first = spots.length / 3;
          for (let i = 0; i < flat.length; i += 2) spots.push(flat[i], flat[i + 1], n + 1);
          for (const i of earcut(flat, starts)) corners.push(first + i);
        }
        total += sized.reduce((sum, s) => sum + s.a * way, 0);
      },
      sphere() {},
    }));
    size.set(IDS[n], total);
  });
  return { spots: new Float32Array(spots), corners: new Uint32Array(corners), size };
}

const HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n';
const FILL = `${HEAD}
layout(location = 0) in vec3 spot; uniform vec3 place; uniform vec2 size; uniform int first; flat out float n;
void main() {
  vec2 p = (spot.xy + vec2(float(first + gl_InstanceID), 0.0)) * place.x + place.yz + ${PAD}.0;
  gl_Position = vec4(p / size * 2.0 - 1.0, 0.0, 1.0); n = spot.z;
}`;
const FILLED = `${HEAD} flat in float n; out vec4 color; void main() { color = vec4(n / 255.0, 0.0, 0.0, 1.0); }`;
const WHOLE = `${HEAD} void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }`;
// How far to the left or to the right the nearest land is
const ASIDE = `${HEAD}
uniform sampler2D map; out vec4 color;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); int wide = textureSize(map, 0).x - 1; float n = texelFetch(map, p, 0).r; int far = 15;
  for (int d = ${REACH}; d >= 0; d--)
    if (texelFetch(map, ivec2(max(p.x - d, 0), p.y), 0).r + texelFetch(map, ivec2(min(p.x + d, wide), p.y), 0).r > 0.0) far = d;
  color = vec4(n, float(far) / 255.0, 0.0, 1.0);
}`;
const PAINT = `${HEAD}
uniform sampler2D map; uniform sampler2D paints; uniform int high; uniform int lit; uniform vec2 east; uniform vec4 rows; uniform vec3 water[6]; out vec4 color;
int at(ivec2 p) { return int(texelFetch(map, p, 0).r * 255.0 + 0.5); }
vec3 paint(int n, int row) { return texelFetch(paints, ivec2(n, row), 0).rgb; }
bool hot(int n) { return n > 0 && texelFetch(paints, ivec2(n, ${PAINTS.indexOf('hot')}), 0).r > 0.5; }
void main() {
  ivec2 s = ivec2(int(gl_FragCoord.x), high - 1 - int(gl_FragCoord.y)); ivec2 p = s + ${PAD};
  int n = at(p), up = at(p - ivec2(0, 1)), down = at(p + ivec2(0, 1)), left = at(p - ivec2(1, 0)), right = at(p + ivec2(1, 0));
  vec3 c;
  if (n == 0) {
    int over = at(p - ivec2(0, 2));
    if (hot(left) || hot(right) || hot(down)) c = water[5];
    else if (up > 0) c = paint(up, ${PAINTS.indexOf('cliff')});
    else if (over > 0) c = hot(over) ? water[5] : water[4];
    else {
      int far = 99;
      for (int d = -${REACH}; d <= ${REACH}; d++) {
        int a = int(texelFetch(map, p + ivec2(0, d), 0).g * 255.0 + 0.5);
        if (a < 15) far = min(far, 2 * max(a, abs(d)) + min(a, abs(d)));
      }
      float x = east.x + float(s.x) * east.y;
      bool line = floor(x) != floor(x + east.y) || any(equal(vec4(float(s.y)), rows));
      c = far <= 4 ? water[3] : far <= 11 ? water[2] : line ? water[1] : water[0];
    }
  } else if (right != n || down != n) {
    c = hot(n) || hot(right) || hot(down) ? water[5] : paint(n, right > 0 && down > 0 ? ${PAINTS.indexOf('edge')} : n == lit ? ${PAINTS.indexOf('lit')} : ${PAINTS.indexOf('plain')});
  } else c = paint(n, n == lit ? ${PAINTS.indexOf('lit')} : up != n ? ${PAINTS.indexOf('coast')} : ${PAINTS.indexOf('plain')});
  color = vec4(c, 1.0);
}`;

function create() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = (vertex, fragment) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'The map shader does not link');
    const spots = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) {
      const name = gl.getActiveUniform(p, i).name.replace('[0]', '');
      spots[name] = gl.getUniformLocation(p, name);
    }
    return { p, ...spots };
  };
  const texture = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    return t;
  };

  const { spots, corners, size } = shapes();
  const [fill, aside, paint] = [program(FILL, FILLED), program(WHOLE, ASIDE), program(WHOLE, PAINT)];
  const world = gl.createVertexArray();
  gl.bindVertexArray(world);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, spots, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, corners, gl.STATIC_DRAW);
  const nothing = gl.createVertexArray();
  const layers = [0, 1].map(() => ({ image: texture(), frame: gl.createFramebuffer() }));
  const colours = texture();
  let shown = {};

  const art = {
    canvas,
    lost: false,
    /** How many pixels a country covers when the world is `wide` pixels wide */
    size: (id, wide) => (size.get(id) || 0) * wide * wide,

    draw({ w: wide, lines }, view, w, h, look, moving) {
      if (shown.view === view && shown.look === look && shown.wide === wide && shown.w === w && shown.h === h) return;
      const [W, H] = [w + PAD * 2, h + PAD * 2];
      if (shown.w !== w || shown.h !== h) {
        canvas.width = w;
        canvas.height = h;
        for (const { image, frame } of layers) {
          gl.bindTexture(gl.TEXTURE_2D, image);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
        }
      }
      if (shown.look !== look) {
        const all = paints(look.heat, look.dusk);
        const cells = new Uint32Array(256 * PAINTS.length);
        all.forEach((tone, i) => PAINTS.forEach((name, row) => { cells[row * 256 + i + 1] = tone[name]; }));
        gl.bindTexture(gl.TEXTURE_2D, colours);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, PAINTS.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(cells.buffer));
      }
      shown = { view, look, wide, w, h };

      const scale = wide * view.zoom;
      const middle = ((view.x % wide) + wide) % wide;
      let [x, y] = [w / 2 - middle * view.zoom, h / 2 - view.y * view.zoom];
      if (!moving) [x, y] = [Math.round(x), Math.round(y)]; // whole pixels, so that dragging does not make the coasts shiver
      const first = Math.floor((-PAD - x) / scale);
      const count = Math.floor((w + PAD - x) / scale) - first + 1;

      gl.viewport(0, 0, W, H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, layers[0].frame);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(fill.p);
      gl.uniform3f(fill.place, scale, x, y + lines.top * scale);
      gl.uniform2f(fill.size, W, H);
      gl.uniform1i(fill.first, first);
      gl.bindVertexArray(world);
      gl.drawElementsInstanced(gl.TRIANGLES, corners.length, gl.UNSIGNED_INT, 0, count);

      gl.bindVertexArray(nothing);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, layers[1].frame);
      gl.bindTexture(gl.TEXTURE_2D, layers[0].image);
      gl.useProgram(aside.p);
      gl.uniform1i(aside.map, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.bindTexture(gl.TEXTURE_2D, layers[1].image);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, colours);
      gl.activeTexture(gl.TEXTURE0);
      gl.useProgram(paint.p);
      gl.uniform1i(paint.map, 0);
      gl.uniform1i(paint.paints, 1);
      gl.uniform1i(paint.high, h);
      gl.uniform1i(paint.lit, look.lit ? IDS.indexOf(look.lit) + 1 : -1);
      gl.uniform2f(paint.east, (-x / scale + lines.left) * 12, 12 / scale);
      gl.uniform4fv(paint.rows, lines.rows.map((r) => Math.floor(y + r * scale)));
      gl.uniform3fv(paint.water, WATER.flatMap((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    /** The country at a pixel of the last picture */
    pick(x, y) {
      const dot = new Uint8Array(4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, layers[0].frame);
      gl.readPixels(Math.floor(x) + PAD, Math.floor(y) + PAD, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
      return dot[0] ? IDS[dot[0] - 1] : null;
    },
  };
  canvas.addEventListener('webglcontextlost', () => { art.lost = true; });
  return art;
}

let made;
/** The one renderer all flat maps share, or null when this browser cannot do it: flatgrid.js draws then. */
export function flatRenderer() {
  if (made === undefined) {
    try {
      made = create();
    } catch (err) {
      console.warn(err);
      made = null;
    }
  }
  return made?.lost ? null : made;
}
