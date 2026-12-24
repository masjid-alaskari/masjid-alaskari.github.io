// The mosque's own ornament: twelve-petal rosettes joined by hexagons and butterfly shapes,
// modelled on the carved arch behind the minbar. Built on the 3.12.12 tiling; R is the inradius of one rosette.
const P = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
const f = (n) => +n.toFixed(2);
const line = (...p) => 'M' + p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L');

export const K = {r00: 0.26, r0: 0.385, r1: 0.535, alpha: (36 * Math.PI) / 180};

// geometry of one petal (index i) in a rosette of inradius R centred on 0,0
export const petal = (i, R) => {
  const t = (i * Math.PI) / 6, h = Math.PI / 12, {r0, r1, alpha} = K;
  const w = r1 * Math.sin(h), s2 = 1 - w * Math.tan(alpha);
  const rot = ([x, y]) => [R * (x * Math.cos(t) - y * Math.sin(t)), R * (x * Math.sin(t) + y * Math.cos(t))];
  return {
    tipOut: rot([1, 0]), tipIn: rot([r0, 0]),
    s1L: rot([r1 * Math.cos(h), w]), s1R: rot([r1 * Math.cos(h), -w]),
    s2L: rot([s2, w]), s2R: rot([s2, -w]),
  };
};

export const petalPath = (i, R) => {
  const p = petal(i, R);
  return line(p.tipIn, p.s1L, p.s2L, p.tipOut, p.s2R, p.s1R) + 'Z';
};

// central star with the ring of small kites around it
export const starPath = (R) => {
  const pts = [];
  for (let i = 0; i < 12; i++) pts.push(P(K.r0 * R, (i * Math.PI) / 6), P(K.r00 * R, (i * Math.PI) / 6 + Math.PI / 12));
  return line(...pts) + 'Z';
};

export const rosettePath = (R) => Array.from({length: 12}, (_, i) => petalPath(i, R)).join('') + starPath(R);

// hexagon-like cell inside each triangle of the tiling, centred on 0,0; dir = +1 / -1 for the two orientations
export const cellPath = (R, dir) => {
  const e = Math.tan(Math.PI / 12), inr = e / Math.sqrt(3); // half edge, inradius of the triangle
  const a = K.alpha, vx = (e * Math.sin(a)) / Math.sin(Math.PI - a - Math.PI / 6);
  const pts = [];
  for (let k = 0; k < 3; k++) {
    const m = (dir * Math.PI) / 2 + (k * 2 * Math.PI) / 3;
    pts.push(P(R * inr, m), P(R * (2 * inr - vx), m + Math.PI / 3));
  }
  return line(...pts) + 'Z';
};

// centres of rosettes and cells that fall in a box
export const layout = (R, [x0, y0, x1, y1], [ox, oy] = [0, 0]) => {
  const ros = [], cells = [], s3 = Math.sqrt(3), m = R * 1.3;
  const n = Math.ceil((Math.max(x1 - x0, y1 - y0) / R) + 6);
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const x = ox + R * (2 * i + j), y = oy + R * s3 * j;
    if (x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m) ros.push([f(x), f(y)]);
    const cx = x + R, cy = y + R / s3, dx = x + R, dy = y - R / s3;
    if (cx > x0 - m && cx < x1 + m && cy > y0 - m && cy < y1 + m) cells.push([f(cx), f(cy), -1]);
    if (dx > x0 - m && dx < x1 + m && dy > y0 - m && dy < y1 + m) cells.push([f(dx), f(dy), 1]);
  }
  return {ros, cells};
};

// everything as <use> references, so the markup stays small
export const lattice = (R, box, origin, id = 'l') => {
  const {ros, cells} = layout(R, box, origin);
  const defs = `<path id="${id}r" d="${rosettePath(R)}"/><path id="${id}a" d="${cellPath(R, 1)}"/><path id="${id}b" d="${cellPath(R, -1)}"/>`;
  const uses = ros.map(([x, y]) => `<use href="#${id}r" x="${x}" y="${y}"/>`).join('') + cells.map(([x, y, d]) => `<use href="#${id}${d > 0 ? 'a' : 'b'}" x="${x}" y="${y}"/>`).join('');
  return {defs, uses, ros, cells};
};
