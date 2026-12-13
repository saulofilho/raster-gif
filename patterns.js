// Texture patterns for RASTER GIF.
// Each pattern renders one frame as indices into its own small palette.
// Loop rule: everything moving depends on t = frame / N through whole periods,
// and every random pick is a hash of (position, seed, frame or step), so frame N
// would equal frame 0 and the GIF wraps with no jump.

export function hash(a, b = 0, c = 0, d = 0) {
  let x = 0x9e3779b1 ^ Math.imul(a | 0, 0x85ebca6b) ^ Math.imul(b | 0, 0xc2b2ae35)
        ^ Math.imul(c | 0, 0x27d4eb2f) ^ Math.imul(d | 0, 0x165667b1);
  x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d); x ^= x >>> 12;
  x = Math.imul(x ^ x >>> 15, 0x297a2d39); x ^= x >>> 15;
  return x >>> 0;
}
const r01 = (a, b, c, d) => hash(a, b, c, d) / 4294967296;
const mod = (a, n) => ((a % n) + n) % n;
const TAU = Math.PI * 2;

// value noise on a lattice that repeats every k cells in both directions
function vnoise(u, v, k, seed) {
  const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const g = (i, j) => r01(mod(i, k), mod(j, k), seed, 77);
  const a = g(x0, y0), b = g(x0 + 1, y0), c = g(x0, y0 + 1), d = g(x0 + 1, y0 + 1);
  return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
}

// weights: array of [index, weight]; r in [0,1)
function wpick(weights, r) {
  let total = 0;
  for (const [, w] of weights) total += w;
  let acc = 0;
  for (const [i, w] of weights) { acc += w / total; if (r < acc) return i; }
  return weights[weights.length - 1][0];
}

// a cell grid drawn in "content space" so it can scroll and wrap
function drawGrid(out, W, H, c, cols, ox, grid, edge) {
  for (let y = 0; y < H; y++) {
    const cy = Math.floor(y / c), py = y % c;
    for (let x = 0; x < W; x++) {
      const gx = mod(Math.floor(x / c) + ox, cols), px = x % c;
      const v = grid[cy * cols + gx];
      out[y * W + x] = edge ? edge(v, gx, cy, px, py) : v;
    }
  }
}

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export const PATTERNS = {
  dither: {
    name: 'dither blocks',
    note: '1-bit teletext screen: boxes of checker, Bayer, lines, bars and snow.',
    colors: ['#000000', '#ffffff'],
    defaults: { size: 128, scale: 4, cell: 2, density: 0.25, drift: 0.4, scan: 0 },
    gen({ W, H, f, N, seed, cell, density, drift }) {
      const out = new Uint8Array(W * H);
      const t = f / N, c = Math.max(1, cell), k = Math.round(drift * 3);
      const m = Math.max(1, Math.round(W * 0.03));
      const leaves = [];
      const minS = Math.max(4, W / 10);
      (function split(x, y, w, h, d) {
        const r = r01(x, y, seed, d * 7 + w);
        if (d < 5 && (w > minS * 1.6 || h > minS * 1.6) && (d < 2 || r < 0.75)) {
          const q = 0.3 + 0.4 * r01(y, x, seed, d + 11);
          if (w >= h) { const s = Math.round(w * q); split(x, y, s, h, d + 1); split(x + s, y, w - s, h, d + 1); }
          else { const s = Math.round(h * q); split(x, y, w, s, d + 1); split(x, y + s, w, h - s, d + 1); }
        } else leaves.push({ x, y, w, h, id: leaves.length });
      })(m, m, W - 2 * m, H - 2 * m, 0);

      const step = Math.floor(f * 4 / N);
      for (const L of leaves) {
        const flip = r01(L.id, seed, step, 2) < density;
        const key = flip ? step + 100 : 0;
        const type = Math.floor(r01(L.id, seed, key, 3) * 7);
        const lvl = 1 + Math.floor(r01(L.id, seed, key, 4) * 15);
        const bw = c * 4, bh = c * 2;
        const dashH = c + 1;
        for (let y = L.y; y < L.y + L.h; y++) for (let x = L.x; x < L.x + L.w; x++) {
          let v = 0;
          switch (type) {
            case 0: v = B4[(y & 3) * 4 + (x & 3)] < lvl; break;
            case 1: v = (Math.floor((x + Math.round(t * 2 * c * k)) / c) + Math.floor(y / c)) & 1; break;
            case 2: v = Math.floor((y + Math.round(t * 2 * c * k)) / c) & 1; break;
            case 3: v = Math.floor((x + Math.round(t * 2 * c * k)) / c) & 1; break;
            case 4: v = (Math.floor((x + Math.round(t * 2 * bw * k)) / bw) + Math.floor(y / bh)) & 1; break;
            case 5: v = r01(x, y, f, seed) < 0.5; break;
            case 6: {
              const row = Math.floor((y - L.y) / dashH);
              const len = 2 + Math.floor(r01(row, L.id, seed, 5) * 6);
              v = (y - L.y) % dashH !== c && r01(Math.floor((x - L.x) / len), row, L.id, seed + step) < 0.6;
              break;
            }
          }
          out[y * W + x] = v ? 1 : 0;
        }
      }
      return out;
    },
  },

  tape: {
    name: 'tape snow',
    note: 'Dead VHS channel: black with gray streaks dragged sideways, rows fading in and out.',
    colors: ['#000000', '#2e2e2e', '#5c5c5c', '#8f8f8f', '#c4c4c4', '#f2f2f2'],
    defaults: { size: 160, scale: 4, cell: 2, density: 0.5, drift: 0.5, scan: 0 },
    gen({ W, H, f, N, seed, cell, density, drift }) {
      const out = new Uint8Array(W * H);
      const t = f / N, k = Math.round(drift * 2);
      for (let y = 0; y < H; y++) {
        const base = vnoise((y / H + t * k) * 6, 0.5, 6, seed);
        let gain = 0.15 + 0.85 * Math.pow(base, 1.5) + r01(y, f, seed) * 0.3;
        if (r01(y, seed, f, 9) < 0.12) gain *= 0.3;
        gain *= 0.4 + density * 1.2;
        let x = 0;
        while (x < W) {
          const r = r01(x, y, f, seed);
          const len = 1 + Math.floor(r * r * (2 + cell * 3));
          const v = r01(y, x, f, seed + 1) * gain;
          const lvl = v < 0.35 ? 0 : Math.min(5, Math.floor((v - 0.35) * 9) + 1);
          for (let i = 0; i < len && x < W; i++, x++) out[y * W + x] = lvl;
        }
      }
      return out;
    },
  },

  rgb: {
    name: 'rgb static',
    note: 'Dark analog static in red, green and blue, smeared a pixel or two sideways.',
    colors: ['#000000', '#0c0c48', '#16168f', '#b11e1c', '#7a1414', '#3cbc46', '#27803a'],
    defaults: { size: 128, scale: 4, cell: 1, density: 0.5, drift: 0, scan: 0 },
    gen({ W, H, f, seed, cell, density }) {
      const out = new Uint8Array(W * H);
      const weights = [[0, 0.35 * (1 - density) + 0.05], [1, 0.17], [2, 0.25], [3, 0.2], [4, 0.07], [5, 0.13], [6, 0.06]];
      for (let y = 0; y < H; y++) {
        let x = 0;
        while (x < W) {
          const len = 1 + Math.floor(r01(x, y, f, seed + 3) * (1 + cell));
          const c = wpick(weights, r01(x, y, f, seed));
          for (let i = 0; i < len && x < W; i++, x++) out[y * W + x] = c;
        }
      }
      return out;
    },
  },

  mosaic: {
    name: 'tile mosaic',
    note: 'One small tile of pastel cells repeated, rows sliding past each other.',
    colors: ['#3fd04a', '#7be36d', '#a8ef6a', '#2bb6a0', '#5fd0d8', '#3a5cf0', '#7a3ff0',
             '#c84fe0', '#e84f9a', '#f0c040', '#f5e6b0', '#0a3a20', '#101010', '#8a2a40'],
    defaults: { size: 96, scale: 6, cell: 2, density: 0.4, drift: 0.3, scan: 0 },
    gen({ W, H, f, N, seed, cell, density, drift }) {
      const out = new Uint8Array(W * H);
      const t = f / N, cb = Math.max(1, cell), T = 7, k = Math.max(1, Math.round(drift * 3));
      const weights = [[0, 3], [1, 3], [2, 2], [3, 1.2], [4, 1], [5, 0.8], [6, 0.7],
                       [7, 0.7], [8, 0.5], [9, 0.5], [10, 0.6], [11, 0.5], [12, 0.3], [13, 0.3]];
      // two tiles of T x T cells; tile rows alternate between them and slide opposite ways
      for (let y = 0; y < H; y++) {
        const cy = Math.floor(y / cb), ry = Math.floor(cy / T), v = cy % T;
        const off = Math.round(t * T * k) * (ry & 1 ? 1 : -1);
        for (let x = 0; x < W; x++) {
          const cx = Math.floor(x / cb), u = mod(cx + off, T);
          let c = wpick(weights, r01(u, v, seed + (ry & 1), 4));
          if (r01(cx, cy, f, seed) < density * 0.08) c = [7, 8, 9, 6][hash(cx, cy, f) & 3];
          out[y * W + x] = c;
        }
      }
      return out;
    },
  },

  smear: {
    name: 'phosphor smear',
    note: 'A CRT up close: RGB phosphor columns wobbling sideways in horizontal bands.',
    colors: ['#0b1310', '#14202c', '#2b3b2a', '#38ff3a', '#1c9a28', '#2c46ff', '#1a2399', '#ff2a6a', '#9a1a3a', '#7a8a80'],
    defaults: { size: 128, scale: 4, cell: 2, density: 0.55, drift: 0.4, scan: 0.2 },
    gen({ W, H, f, N, seed, cell, density, drift }) {
      const out = new Uint8Array(W * H);
      const t = f / N, cw = 1 + cell, bh = 8 + cell * 3, k = Math.max(1, Math.round(drift * 2));
      const amp = 1 + drift * 3, cols = Math.ceil(W / cw);
      for (let y = 0; y < H; y++) {
        const b = Math.floor(y / bh);
        // each band wobbles sideways and leans a little: the zigzag of a losing horizontal hold
        const lean = 2 * Math.sin(b * 1.7 + seed);
        const s = Math.round(amp * Math.sin(TAU * (b * 0.23 + t * k)) + lean * (y % bh) / bh);
        for (let x = 0; x < W; x++) {
          if (y % bh === 0) { out[y * W + x] = x & 1 ? 9 : 0; continue; }
          const xx = x + s, col = mod(Math.floor(xx / cw), cols), px = mod(xx, cw);
          if (px === cw - 1) { out[y * W + x] = 0; continue; }
          const seg = 3 + (hash(col, seed, 1) % 4);
          const yy = y + (hash(col, seed, 2) % seg), si = Math.floor(yy / seg);
          if (yy % seg === seg - 1) { out[y * W + x] = 1; continue; }
          const ch = wpick([[0, 0.42], [1, 0.33], [2, 0.25]], r01(col, si, seed, 3));
          const n = vnoise(col / cols * 4, y / H * 4 + t * k * 4, 4, seed);
          const bright = n + (r01(col, si, seed, 4) - 0.5) * 0.5 > 1 - density;
          let c = bright ? [3, 5, 7][ch] : [4, 6, 8][ch];
          if (r01(x, y, f, seed) < 0.03) c = 2;
          out[y * W + x] = c;
        }
      }
      return out;
    },
  },

  mosh: {
    name: 'datamosh',
    note: 'Broken video blocks: nested rectangles, each with its own swirl of pink and green.',
    colors: ['#ff3fb0', '#ff74d6', '#d43cff', '#8c2cff', '#5a1ad0', '#3cff9a', '#9dff4f', '#f2f23c', '#22c4a4', '#ff4766', '#2a0a50'],
    defaults: { size: 128, scale: 4, cell: 3, density: 0.6, drift: 0.5, scan: 0 },
    gen({ W, H, f, N, seed, cell, density, drift }) {
      const out = new Uint8Array(W * H);
      const t = f / N, depth = 4 + Math.round(density * 4), minS = Math.max(3, cell + 1);
      const weights = [[0, 4], [1, 2.5], [2, 2.5], [3, 1.6], [4, 0.9], [5, 1.3], [6, 0.8], [7, 0.5], [8, 0.5], [9, 0.9], [10, 0.3]];
      const rects = [];
      (function split(x, y, w, h, d) {
        const r = r01(x, y, w * 31 + h, seed);
        if (d < depth && (w > minS * 2 || h > minS * 2) && (d < 3 || r < 0.8)) {
          const q = 0.25 + 0.5 * r01(y, x, d, seed + 1);
          if (w > h ? r < 0.85 : r < 0.15) { const s = Math.max(minS, Math.round(w * q)); if (s < w) { split(x, y, s, h, d + 1); split(x + s, y, w - s, h, d + 1); return; } }
          else { const s = Math.max(minS, Math.round(h * q)); if (s < h) { split(x, y, w, s, d + 1); split(x, y + s, w, h - s, d + 1); return; } }
        }
        rects.push({ x, y, w, h, id: rects.length });
      })(0, 0, W, H, 0);
      const speeds = [-2, -1, 1, 2];
      for (const R of rects) {
        const rl = 3 + Math.floor(r01(R.id, seed, 1) * 3);
        const ramp = Array.from({ length: rl }, (_, i) => wpick(weights, r01(R.id, i, seed, 2)));
        const type = Math.floor(r01(R.id, seed, 3) * 4);
        const a = r01(R.id, seed, 4) * TAU, kf = 0.6 + r01(R.id, seed, 5) * 1.8;
        const sp = speeds[hash(R.id, seed, 6) & 3] * (drift > 0 ? 1 : 0);
        const m = 1 + (hash(R.id, seed, 7) % 3);
        const cx = R.x + R.w * r01(R.id, seed, 8), cy = R.y + R.h * r01(R.id, seed, 9);
        for (let y = R.y; y < R.y + R.h; y++) for (let x = R.x; x < R.x + R.w; x++) {
          const dx = x - cx, dy = y - cy;
          let s;
          if (type === 0) s = Math.sin(kf * (dx * Math.cos(a) + dy * Math.sin(a)) + TAU * t * sp);
          else if (type === 1) s = Math.sin(kf * 0.7 * Math.hypot(dx, dy) + m * Math.atan2(dy, dx) + TAU * t * sp);
          else if (type === 2) s = Math.sin(kf * Math.hypot(dx, dy) + TAU * t * sp);
          else s = Math.sin(kf * 0.5 * dx + TAU * t * sp) * Math.cos(kf * 0.5 * dy);
          out[y * W + x] = ramp[Math.min(rl - 1, Math.floor((s + 1) / 2 * rl))];
        }
      }
      return out;
    },
  },

  chunky: {
    name: 'chunky pixels',
    note: 'Big square pixels in black, pink, yellow and white, clumping into shapes.',
    colors: ['#1c1c1c', '#e98af0', '#ffe600', '#f2f0ea'],
    defaults: { size: 96, scale: 6, cell: 3, density: 0.4, drift: 0.3, scan: 0 },
    gen({ W, H, f, N, seed, cell, density, drift }) {
      const out = new Uint8Array(W * H);
      const c = Math.max(1, cell), cols = Math.ceil(W / c), rows = Math.ceil(H / c);
      const ox = Math.round(f / N * cols * Math.round(drift * 2));
      const step = Math.floor(f * 6 / N);
      const grid = new Uint8Array(cols * rows);
      for (let cy = 0; cy < rows; cy++) for (let gx = 0; gx < cols; gx++) {
        const n = vnoise(gx / cols * 4, cy / rows * 4, 4, seed);
        const key = r01(gx, cy, seed, 9) < density * 0.5 ? step + 1 : 0;
        const r = r01(gx, cy, seed, key);
        let v;
        if (r < 0.32 + (0.5 - n) * 0.6) v = 0;
        else if (gx > 0 && grid[cy * cols + gx - 1] && r01(gx, cy, seed, key + 40) < 0.45) v = grid[cy * cols + gx - 1];
        else v = wpick([[1, 0.5], [2, 0.25], [3, 0.25]], r01(cy, gx, seed, key + 20));
        grid[cy * cols + gx] = v;
      }
      drawGrid(out, W, H, c, cols, ox, grid);
      return out;
    },
  },

  blobs: {
    name: 'cell blobs',
    note: 'Neon cells over big color zones, with cyan fringes on the left edges like a bad cable.',
    colors: ['#0a0a0a', '#2df02d', '#1b24e0', '#f0f02a', '#ff2bd6', '#ff2222', '#8a3cf0', '#7affff', '#ffffff'],
    defaults: { size: 96, scale: 6, cell: 4, density: 0.4, drift: 0.4, scan: 0.35 },
    gen({ W, H, f, N, seed, cell, density, drift }) {
      const out = new Uint8Array(W * H);
      const t = f / N, c = Math.max(2, cell), cols = Math.ceil(W / c), rows = Math.ceil(H / c);
      const k = Math.round(drift * 2);
      const step = Math.floor(f * 6 / N);
      const grid = new Uint8Array(cols * rows);
      for (let cy = 0; cy < rows; cy++) for (let gx = 0; gx < cols; gx++) {
        const n = vnoise(gx / cols * 3 + t * k * 3, cy / rows * 3 + t * k * 3, 3, seed);
        const zone = n < 0.3 ? 3 : n < 0.45 ? 4 : n < 0.68 ? 1 : 2;
        const key = r01(gx, cy, seed, 9) < density * 0.6 ? step + 1 : 0;
        const r = r01(gx, cy, seed, key);
        grid[cy * cols + gx] = r < 0.5 ? zone
          : wpick([[1, 0.45], [2, 0.2], [5, 0.15], [0, 0.1], [4, 0.1], [6, 0.05]], r01(cy, gx, seed, key + 20));
      }
      drawGrid(out, W, H, c, cols, 0, grid, (v, gx, cy, px, py) => {
        if (v === 0) return 0;
        if (px === 0 && c >= 3 && grid[cy * cols + mod(gx - 1, cols)] !== v && hash(gx, cy, 11) & 1) return 7;
        if (py === 0 && c >= 4 && cy > 0 && grid[(cy - 1) * cols + gx] !== v && (gx + cy) % 3 === 0) return 8;
        return v;
      });
      return out;
    },
  },

  eight: {
    name: '8-color static',
    note: 'The eight digital primaries in random clumps, flickering like a lost signal.',
    colors: ['#000000', '#ffffff', '#ff1a1a', '#00dd00', '#1a1aff', '#00e0e0', '#ff22e0', '#ffee00'],
    defaults: { size: 96, scale: 6, cell: 3, density: 0.3, drift: 0.3, scan: 0.35 },
    gen({ W, H, f, N, seed, cell, density, drift }) {
      const out = new Uint8Array(W * H);
      const c = Math.max(1, cell), cols = Math.ceil(W / c), rows = Math.ceil(H / c);
      const ox = Math.round(f / N * cols * Math.round(drift * 2));
      const step = Math.floor(f * 12 / N);
      const weights = [[0, 2.2], [1, 1], [2, 1.2], [3, 1.4], [4, 1], [5, 1], [6, 0.8], [7, 1.2]];
      const grid = new Uint8Array(cols * rows);
      for (let cy = 0; cy < rows; cy++) for (let gx = 0; gx < cols; gx++) {
        const key = r01(gx, cy, seed, step + 50) < density ? step + 1 : 0;
        const r = r01(gx, cy, seed, key);
        let v;
        if (gx > 0 && r < 0.3) v = grid[cy * cols + gx - 1];
        else if (cy > 0 && r < 0.5) v = grid[(cy - 1) * cols + gx];
        else v = wpick(weights, r01(cy, gx, seed, key + 20));
        grid[cy * cols + gx] = v;
      }
      drawGrid(out, W, H, c, cols, ox, grid);
      return out;
    },
  },

  snow: {
    name: 'color snow',
    note: 'Fine colored TV snow, one fresh field per frame.',
    colors: ['#6b5a8e', '#8a7ab0', '#4c3f6e', '#9b6fb8', '#5f7fa8', '#7f9fc0', '#4f8f7a', '#6fb09a',
             '#a85f8a', '#c07fa8', '#8f8f5a', '#b0b07a', '#3a3550', '#c8c0d8', '#5a5a9a', '#9a5a5a'],
    defaults: { size: 192, scale: 3, cell: 1, density: 0.2, drift: 0, scan: 0 },
    gen({ W, H, f, seed, cell, density }) {
      const out = new Uint8Array(W * H);
      const c = Math.max(1, cell);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const bx = Math.floor(x / c), by = Math.floor(y / c);
        out[y * W + x] = r01(bx, by, f, seed + 1) < density * 0.3 ? 12 : Math.floor(r01(bx, by, f, seed) * 16);
      }
      return out;
    },
  },

  prism: {
    name: 'prism tear',
    note: 'Blue scanline field torn at a horizon, rainbow streaks smeared sideways into the black.',
    colors: ['#05070b', '#0c1830', '#1d3f6e', '#2f6aa0', '#5a92c0', '#8ab0c8',
             '#ff2a1a', '#ff8a1a', '#ffe23a', '#5aff4a', '#2ee0e0', '#2a6bff', '#8a3cff',
             '#f4f4f4', '#3a2a1a', '#14302a'],
    defaults: { size: 160, scale: 4, cell: 2, density: 0.5, drift: 0.4, scan: 0 },
    gen({ W, H, f, N, seed, cell, density, drift }) {
      const out = new Uint8Array(W * H);
      const t = f / N, k = Math.max(1, Math.round(drift * 2));
      const gap = 1 + Math.max(0, cell - 1);                // dark rows between lit rows
      const horizon = x => H * 0.58 + H * 0.06 * Math.sin(TAU * (x / W * 2 + t * k)) + H * 0.05 * (vnoise(x / W * 5, 0.5, 5, seed) - 0.5) * 2;
      // the blue field: runs of solid or dashed blue on every lit row
      for (let y = 0; y < H; y++) {
        if (y % (gap + 1) !== 0) continue;
        let x = 0;
        while (x < W) {
          const r = r01(x, y, seed, Math.floor(f * 8 / N));
          const len = 4 + Math.floor(r * 30);
          const shade = 1 + Math.floor(r01(y, x, seed, 1) * 4);
          const dashed = r01(x, y, seed, 2) < 0.3;
          for (let i = 0; i < len && x < W; i++, x++) {
            if (y > horizon(x)) continue;
            out[y * W + x] = dashed && (x & 1) ? 0 : shade + (r01(x, y, f, seed) < 0.06 ? 1 : 0);
          }
        }
      }
      // rainbow streaks, densest just above the horizon, sliding sideways and wrapping
      const SPEC = [12, 11, 10, 9, 8, 7, 6];
      const count = 6 + Math.round(density * 34);
      for (let i = 0; i < count; i++) {
        const len = Math.round(W * (0.08 + 0.4 * r01(i, seed, 3)));
        const x0 = Math.round(r01(i, seed, 4) * W + t * W * k * (hash(i, seed, 5) & 1 ? 1 : -1));
        let y = Math.round(H * (0.38 + 0.26 * r01(i, seed, 6)));
        y -= y % (gap + 1);
        const rev = hash(i, seed, 7) & 1, hot = r01(i, seed, 8) < 0.3;
        for (let j = 0; j < len; j++) {
          const u = j / len, x = mod(x0 + j, W);
          if (r01(x, y, i, 9) < 0.15) continue;
          let c = SPEC[Math.min(6, Math.floor((rev ? 1 - u : u) * 7))];
          if (hot && u > 0.45 && u < 0.6) c = 13;
          out[y * W + x] = c;
        }
      }
      // faint smears in the black below
      for (let i = 0; i < count; i++) {
        let y = Math.round(H * (0.66 + 0.32 * r01(i, seed, 10)));
        y -= y % (gap + 1);
        const len = Math.round(W * (0.04 + 0.14 * r01(i, seed, 11)));
        const x0 = Math.round(r01(i, seed, 12) * W + t * W * k);
        for (let j = 0; j < len; j++) {
          const x = mod(x0 + j, W);
          if ((x & 1) || y >= H || y <= horizon(x)) continue;
          out[y * W + x] = [14, 15, 1, 11][hash(i, j >> 2, seed) & 3];
        }
      }
      return out;
    },
  },

  ghost: {
    name: 'ghost signal',
    note: 'A channel almost lost: dotted scanlines over dim navy, purple and pink glows drifting by.',
    colors: ['#000000', '#0e1240', '#1e2a8a', '#3a5ad0', '#2a1450', '#5a2a9a', '#9a5ad8',
             '#4a1438', '#a02a6a', '#ff6aa8', '#1a3a1a', '#4a8a2a', '#c8e04a', '#dfe8ff'],
    defaults: { size: 160, scale: 4, cell: 1, density: 0.5, drift: 0.3, scan: 0 },
    gen({ W, H, f, N, seed, cell, density, drift }) {
      const out = new Uint8Array(W * H);
      const t = f / N, k = Math.max(1, Math.round(drift * 2));
      const FAM = [[1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12]];
      const pitch = 1 + cell;                                // one lit row every `pitch` rows
      for (let y = 0; y < H; y++) {
        if (y % pitch !== 0) continue;
        const band = Math.pow(vnoise(0.5, y / H * 6, 6, seed + 3), 2);   // bright horizontal bands
        for (let x = 0; x < W; x++) {
          if (x & 1) continue;                               // dotted rows
          const u = x / W, v = y / H;
          const hue = vnoise(u * 3 + t * k * 3, v * 3, 3, seed);
          const glow = vnoise(u * 2 + t * k * 2, v * 8, 2, seed + 1) * 0.6 + band * 0.7;
          const fam = FAM[hue < 0.35 ? 0 : hue < 0.5 ? 1 : hue < 0.68 ? 2 : u < 0.25 ? 3 : 0];
          const e = glow * (0.5 + density) + (r01(x, y, f, seed) - 0.5) * 0.5;
          let c = e < 0.3 ? 0 : fam[Math.min(2, Math.floor((e - 0.3) * 4))];
          if (r01(x, y, f, seed + 2) < 0.004) c = 13;
          out[y * W + x] = c;
        }
      }
      return out;
    },
  },

  warp: {
    name: 'warp moiré',
    note: 'Two warped line screens beating against each other: psychedelic contours with an eye in the middle.',
    colors: ['#120a14', '#2a4a10', '#6acc1a', '#d8ff3a', '#4a103a', '#c0207a', '#ff5ad0',
             '#1a1460', '#3a2ad0', '#8a7aff', '#4a2a10', '#d0701a', '#ffd040', '#ff2a2a', '#20e0ff'],
    defaults: { size: 160, scale: 4, cell: 2, density: 0.5, drift: 0.4, scan: 0 },
    gen({ W, H, f, N, seed, cell, density, drift }) {
      const out = new Uint8Array(W * H);
      const t = f / N, k = Math.max(1, Math.round(drift * 2));
      const FAM = [[7, 8, 9], [1, 2, 3], [4, 5, 6], [10, 11, 12]];   // middle zones (green, magenta) come up most
      const fr = 2.4 / (0.7 + cell * 0.3);                  // line frequency
      const a1 = r01(seed, 1) * Math.PI, a2 = a1 + 0.12 + r01(seed, 2) * 0.2;
      const eyes = [0, 1].map(i => ({ x: W * (0.2 + 0.6 * r01(seed, i, 3)), y: H * (0.2 + 0.6 * r01(seed, i, 4)),
                                      R: W * (0.08 + 0.07 * r01(seed, i, 5)) }));
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const u = x / W, v = y / H;
        const warp = (vnoise(u * 3 + t * k * 3, v * 3, 3, seed) - 0.5) * W * 0.5 * (0.4 + density);
        let ring = 0;
        for (const e of eyes) {
          const d = Math.hypot(x - e.x, (y - e.y) * 1.4);
          ring += Math.exp(-(d * d) / (2 * e.R * e.R)) * d * 1.2;
        }
        const p1 = fr * (x * Math.cos(a1) + y * Math.sin(a1) + warp + ring) + TAU * t;
        const p2 = fr * (x * Math.cos(a2) + y * Math.sin(a2) + warp * 0.8 + ring) - TAU * t;
        const val = (Math.sin(p1) + Math.sin(p2)) / 2;
        // color zones blend through a dithered edge instead of a hard border
        const zn = vnoise(u * 2, v * 2 + t * k * 2, 2, seed + 5) * 4 + (r01(x, y, seed, 6) - 0.5) * 0.9;
        const fam = FAM[Math.max(0, Math.min(3, Math.floor(zn)))];
        let c;
        if (val > 0.4) c = fam[2];
        else if (val > -0.1) c = [13, fam[1], 2, 8, fam[1], 14][(x + (y & 1) * 3) % 6];   // phosphor triads
        else if (val > -0.6) c = fam[0];
        else c = 0;
        out[y * W + x] = c;
      }
      return out;
    },
  },
};
