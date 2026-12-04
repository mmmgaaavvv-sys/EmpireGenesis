export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => t * t * (3 - 2 * t);
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function hash(seed, x, y) {
  let value = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  value = Math.imul(value ^ value >>> 13, 1274126177);
  return ((value ^ value >>> 16) >>> 0) / 4294967296;
}
export function noise(seed, x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const u = smooth(x - ix);
  const v = smooth(y - iy);
  return lerp(lerp(hash(seed, ix, iy), hash(seed, ix + 1, iy), u),
    lerp(hash(seed, ix, iy + 1), hash(seed, ix + 1, iy + 1), u), v);
}
