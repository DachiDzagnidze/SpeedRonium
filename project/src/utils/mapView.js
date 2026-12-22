// Pure math for zooming and panning the Globle map.
// The map is an SVG with a fixed 960 x 500 drawing area. The "view" is
//   { k, x, y }  ->  k = zoom level (1 = whole world), x/y = how far the map is shifted
// and is applied as:  transform="translate(x y) scale(k)"
// None of this touches React or the DOM, so it can be tested on its own.

export const MAP_W = 960;
export const MAP_H = 500;
export const MIN_K = 1;
export const MAX_K = 12;

export const INITIAL_VIEW = { k: 1, x: 0, y: 0 };

const clampK = (k) => Math.min(MAX_K, Math.max(MIN_K, k));

// Keeps the map covering the whole frame: you can never drag it off into empty space.
export function clampView(k, x, y) {
  const kk = clampK(k);
  return {
    k: kk,
    x: Math.min(0, Math.max(MAP_W * (1 - kk), x)),
    y: Math.min(0, Math.max(MAP_H * (1 - kk), y)),
  };
}

// Converts a mouse/finger position on the screen into map (SVG) coordinates.
export function clientToSvg(rect, clientX, clientY) {
  return {
    x: (clientX - rect.left) * (MAP_W / rect.width),
    y: (clientY - rect.top) * (MAP_H / rect.height),
  };
}

// Zoom in or out while keeping the point (px, py) exactly under the cursor.
export function zoomAround(view, px, py, factor) {
  const k = clampK(view.k * factor);
  const ratio = k / view.k;
  return clampView(k, px - (px - view.x) * ratio, py - (py - view.y) * ratio);
}

// Drag: shift the map by (dx, dy) from where the drag started.
export function panView(start, dx, dy) {
  return clampView(start.k, start.x + dx, start.y + dy);
}

// Two-finger pinch: `scale` is (current finger distance / starting finger distance).
// The map point that was between your fingers at the start stays between them.
export function pinchView(start, startCenter, center, scale) {
  const k = clampK(start.k * scale);
  const worldX = (startCenter.x - start.x) / start.k;
  const worldY = (startCenter.y - start.y) / start.k;
  return clampView(k, center.x - worldX * k, center.y - worldY * k);
}