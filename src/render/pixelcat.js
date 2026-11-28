/**
 * 4x4 sub-pixel cat renderer.
 *
 * The puzzle logic stays on the coarse polyomino grid (one "logical cell" per
 * piece square: rotation, flipping, magnet snaps, the perfect-tiling proof in
 * tests/stages.test.js are untouched).  The *picture* is drawn on a grid four
 * times finer: every logical cell is painted as a 4x4 block of crisp
 * sub-pixels, so an 11x12 board becomes a 44x48 dot sprite — the resolution
 * the face, the fur patterns and the silhouette need to read as a cat.
 *
 * Everything is derived from the same data the puzzle already carries:
 *   cells  polyomino silhouette (board coordinates)
 *   deco   [[x, y, role]] with role fur/light/dark/pink/eye/nose/mouth
 *   look   palette + pattern + eye/mouth/ear style
 * so the board, the completion card, the 130-card catalogue and the home hero
 * always show the same cat.
 *
 * Coordinates: 1 unit = 1 logical cell.  A sub-pixel is 1/4 unit and is
 * addressed by integer (sx, sy) inside the silhouette bounding box.
 */
import { bboxOf, lighten, darken, mix, hexToRgb } from './art.js';

export const SUB = 4;                    // sub-pixels per logical cell (4x4)

const INK = '#2C1A12';
const PINK = '#FF9DB4';
const PINK_DEEP = '#E2648C';
const OUTLINE = '#402718';
const HALO = 'rgba(255,250,243,0.80)';
const SHADE = '#2B1710';
const GLOW = '#FFFCF3';

/* --------------------------------------------------------------- random */
function seedInt(seed) {
  const s = String(seed);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function hash2(x, y, s) {
  let h = (s ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (x * 374761393 + 0x85ebca6b), 0x27d4eb2d) >>> 0;
  h = Math.imul(h ^ (y * 668265263 + 0xc2b2ae35), 0x165667b1) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x2545f491) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

function makeRng(seed) {
  let a = seedInt(seed) || 1;
  return () => {
    a ^= a << 13; a >>>= 0;
    a ^= a >>> 17;
    a ^= a << 5; a >>>= 0;
    return (a >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const frac = (x) => x - Math.floor(x);

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/* ---------------------------------------------------------------- shape */
/**
 * Sub-pixel silhouette of a polyomino: every logical cell becomes a 4x4 tile
 * whose outer corners are chamfered at lattice vertices where the shape turns
 * (exactly one filled cell around the vertex).  That single rule rounds the
 * head, the cheeks, the paw tips and the tail curve, and turns the 2-cell ear
 * caps into soft points — without ever moving the playable grid.
 */
export const ROUND = 2.30;     // sub-pixels cut at a convex corner
const ROUND_TIP = 2.65;        // ... at the end of a one-cell-wide strip
const shapeCache = new Map();

export function shapeOf(cells) {
  let key = '';
  for (const [x, y] of cells) key += x + ',' + y + ';';
  const hit = shapeCache.get(key);
  if (hit) return hit;
  const shape = buildShape(cells);
  if (shapeCache.size > 90) shapeCache.delete(shapeCache.keys().next().value);
  shapeCache.set(key, shape);
  return shape;
}

function buildShape(cells) {
  const set = new Set(cells.map(([x, y]) => x + ',' + y));
  const box = bboxOf(cells);
  const W = box.w * SUB, H = box.h * SUB;
  const inside = new Uint8Array(W * H);
  const has = (x, y) => set.has(x + ',' + y);
  for (const [cx, cy] of cells) {
    const ox = (cx - box.x0) * SUB, oy = (cy - box.y0) * SUB;
    const N = !has(cx, cy - 1), S = !has(cx, cy + 1);
    const Wn = !has(cx - 1, cy), E = !has(cx + 1, cy);
    const exposed = (N ? 1 : 0) + (S ? 1 : 0) + (Wn ? 1 : 0) + (E ? 1 : 0);
    const rr = exposed === 3 ? ROUND_TIP : ROUND;
    const cuts = [];
    if (N && Wn) cuts.push(0, 0);
    if (N && E) cuts.push(SUB, 0);
    if (S && Wn) cuts.push(0, SUB);
    if (S && E) cuts.push(SUB, SUB);
    for (let sy = 0; sy < SUB; sy++) {
      const py = sy + 0.5;
      for (let sx = 0; sx < SUB; sx++) {
        const px = sx + 0.5;
        let on = 1;
        for (let i = 0; i < cuts.length; i += 2) {
          const dx = px - cuts[i], dy = py - cuts[i + 1];
          if (dx * dx + dy * dy < rr * rr) { on = 0; break; }
        }
        inside[(oy + sy) * W + (ox + sx)] = on;
      }
    }
  }
  const at = (sx, sy) => sx >= 0 && sy >= 0 && sx < W && sy < H && inside[sy * W + sx] === 1;
  return { cells, set, box, W, H, inside, at };
}

/* ------------------------------------------------------------- palettes */
/** 4 colours x 5 tones, indexed as ci * 8 + ti — no string building per dot. */
function makePal(pal) {
  const cols = [
    pal[0] || '#D8B48C',
    pal[1] || lighten(pal[0] || '#D8B48C', 0.32),
    pal[2] || darken(pal[0] || '#D8B48C', 0.34),
    pal[3] || PINK,
  ];
  const out = new Array(32);
  for (let ci = 0; ci < 4; ci++) {
    for (let ti = 0; ti < 5; ti++) {
      const k = ti - 2;
      out[ci * 8 + ti] = k < 0 ? mix(cols[ci], SHADE, -k * 0.145)
        : k > 0 ? mix(cols[ci], GLOW, k * 0.115) : cols[ci];
    }
  }
  return out;
}

/* ---------------------------------------------------------------- deco */
export function roleMap(deco) {
  const map = new Map();
  for (const [x, y, role] of deco || []) map.set(x + ',' + y, role);
  return map;
}

export function faceBox(cells, deco) {
  const roles = roleMap(deco);
  const eyes = [];
  let nose = null;
  for (const [x, y] of cells) {
    const r = roles.get(x + ',' + y);
    if (r === 'eye') eyes.push([x, y]);
    if (r === 'nose') nose = [x, y];
  }
  const box = bboxOf(cells);
  if (!eyes.length) {
    return { cx: box.x0 + box.w / 2, cy: box.y0 + box.h * 0.28, r: Math.min(box.w, box.h) * 0.22, box, eyes, nose, span: box.w * 0.4 };
  }
  const sorted = eyes.slice().sort((a, b) => a[0] - b[0]);
  const cx = (sorted[0][0] + sorted[sorted.length - 1][0] + 1) / 2;
  const ey = sorted[0][1] + 0.5;
  const span = Math.abs(sorted[sorted.length - 1][0] - sorted[0][0]) + 1;
  const r = Math.max(1.6, span * 1.35);
  const cy = nose ? (ey + nose[1] + 0.5) / 2 - 0.15 : ey;
  return { cx, cy, r, box, eyes: sorted, nose, span, ey, noseCell: nose };
}

/* ------------------------------------------------------------ fur field */
/**
 * Per sub-pixel fur colour, in *continuous cell units* (u, v relative to the
 * silhouette bounding box).  Returns an index into the 32-entry tone palette.
 *
 * Patterns are continuous, so a one-cell stripe really is 4 sub-pixels wide,
 * a rosette is a ring of dark dots and a tabby's forehead M is drawn over the
 * eyes instead of smearing the whole head dark.
 */
export function makeSubFur(cells, look, seed, deco = null) {
  const box = bboxOf(cells);
  const pal = makePal(look.pal || []);
  const pattern = look.pattern || 'solid';
  const s = seedInt(seed);
  const rand = makeRng(s);
  const W = box.w, H = box.h;
  const head = deco ? faceBox(cells, deco) : null;
  const hx = head ? head.cx - box.x0 : W / 2;
  const hy = head ? head.cy - box.y0 : H * 0.32;
  const hR = head ? Math.max(1.8, head.span * 0.85) : W * 0.40;   // head radius (cells)
  const phase = Math.floor(rand() * 5) + 0.5;

  // calico / tortie patches, placed like a real coat: one over an ear and one
  // across the back, so the face stays readable
  const patches = [];
  if (pattern === 'calico') {
    patches.push({ x: hx - 1.5, y: hy - 1.6, r: 1.9, ci: 3 });
    patches.push({ x: hx + 2.4, y: hy + 2.6, r: 2.6, ci: 2 });
    patches.push({ x: hx - 2.6, y: hy + 3.4, r: 2.2, ci: 3 });
    patches.push({ x: hx + 3.0, y: hy - 1.0, r: 1.4, ci: 3 });
  } else if (pattern === 'tortie') {
    for (let i = 0; i < 10; i++) {
      patches.push({
        x: rand() * W, y: rand() * H,
        r: 0.8 + rand() * 1.1,
        ci: rand() < 0.5 ? 3 : 2,
      });
    }
  }

  const code = (u, v) => {
    const px = Math.floor(u * SUB), py = Math.floor(v * SUB);
    const h = hash2(px, py, s);              // per sub-pixel grain
    const hs = hash2(px, py >> 1, s + 11);   // 1x2 fur streaks
    const nx = u / W, ny = v / H;
    const dx = u - hx, dy = v - hy;
    const dh = Math.hypot(dx, dy);
    // the face is protected: patterns live on the body, ears and cheeks so the
    // eyes / nose / mouth always read, exactly how illustrated cats are drawn
    const faceZone = dh < hR * 1.02 && dy < hR * 0.9;
    const chest = Math.abs(dx) < hR * 0.62 && dy > hR * 1.28;
    let ci = 0, ti = 2;

    switch (pattern) {
      case 'calico': {
        if (!faceZone) {
          let best = -1, bestD = 1e9;
          for (const p of patches) {
            const d = Math.hypot(u - p.x, v - p.y) + (hs - 0.5) * 0.9;
            if (d < p.r && d < bestD) { bestD = d; best = p.ci; }
          }
          if (best >= 0) ci = best;
        }
        if (chest && ci !== 2) ci = 1;
        break;
      }
      case 'tortie': {
        if (!faceZone) {
          for (const p of patches) {
            if (Math.hypot(u - p.x, v - p.y) + (hs - 0.5) * 0.7 < p.r) { ci = p.ci; break; }
          }
        }
        if (chest && ci === 0) ci = 1;
        break;
      }
      case 'tabby': {
        if (!faceZone) {
          const band = frac((v + phase * 0.8) / 2.5);
          if (band < 0.30 + (hs - 0.5) * 0.14 && !chest) { ci = 2; ti = 2; }
          else if (band < 0.38 && !chest) { ci = 2; ti = 1; }
        } else {
          // forehead M: two short bars above the eyes
          if (dy < -hR * 0.42 && dy > -hR * 0.92 && frac((dx + hR * 0.62) / 1.15) < 0.38) { ci = 2; ti = 1; }
          // cheek stripes at the very edge of the face
          if (Math.abs(dx) > hR * 0.74 && frac(dy * 0.62 + 0.5) < 0.42) { ci = 2; ti = 1; }
        }
        if (chest) ci = 1;
        break;
      }
      case 'tiger': {
        if (!faceZone) {
          const bar = frac((u * 0.62 + 0.18 * Math.sin(v * 0.7 + phase) + phase) / 1.45);
          if (bar < 0.34 + (hs - 0.5) * 0.08 && !chest) { ci = 2; ti = 1; }
          else if (bar < 0.42 && !chest) { ci = 2; ti = 2; }
        } else if (dy < -hR * 0.48 && Math.abs(dx) < hR * 0.6 && hs < 0.6) {
          ci = 2; ti = 1;
        }
        if (chest) ci = 1;
        break;
      }
      case 'classic': {
        if (!faceZone) {
          const w = Math.sin(u * 0.60 + v * 0.30 + phase * 0.6) + 0.6 * Math.sin(v * 0.85 - u * 0.18);
          if (Math.abs(w) > 0.66 && !chest) { ci = 2; ti = w > 0 ? 2 : 1; }
        } else if (dy < -hR * 0.5 && Math.abs(dx) < hR * 0.55) {
          ci = 2; ti = 1;
        }
        if (chest) ci = 1;
        break;
      }
      case 'spotted': {
        if (!faceZone) {
          const gu = Math.floor(u / 1.15), gv = Math.floor(v / 1.15);
          const cx = (gu + 0.5 + (hash2(gu, gv, s + 3) - 0.5) * 0.6) * 1.15;
          const cy = (gv + 0.5 + (hash2(gu, gv, s + 5) - 0.5) * 0.6) * 1.15;
          const d = Math.hypot(u - cx, v - cy);
          if (d < 0.19 && !chest) { ci = 2; ti = 2; }
          else if (d < 0.26 && !chest) { ci = 2; ti = 1; }
        }
        if (chest) ci = 1;
        break;
      }
      case 'rosette': {
        if (!faceZone) {
          const gu = Math.floor(u / 1.35 + 0.1), gv = Math.floor(v / 1.35 + 0.2);
          for (let gy = -1; gy <= 1; gy++) {
            for (let gx = -1; gx <= 1; gx++) {
              const jx = gu + gx, jy = gv + gy;
              const cx = (jx + 0.5 + (hash2(jx, jy, s + 3) - 0.5) * 0.5) * 1.35;
              const cy = (jy + 0.5 + (hash2(jx, jy, s + 5) - 0.5) * 0.5) * 1.35;
              const d = Math.hypot(u - cx, v - cy) + (hs - 0.5) * 0.08;
              if (d > 0.22 && d < 0.40 && !chest) { ci = 2; ti = 2; }
            }
          }
        }
        if (chest) ci = 1;
        break;
      }
      case 'ticked': {
        if (!faceZone && hs > 0.52) { ci = 2; ti = 1; }
        if (!faceZone && frac((v + phase) / 2.0) < 0.24) ci = ci === 0 ? 2 : ci;
        if (chest) ci = 1;
        break;
      }
      case 'tuxedo': {
        ci = 2; ti = 2;
        const bib = 0.14 + 0.05 * Math.sin(v * 1.6 + phase);
        if (dy > hR * 1.15 && Math.abs(dx) < hR * (0.50 + 0.14 * Math.sin(v * 1.7))) ci = 1;
        if (Math.abs(dx) < bib && dy > hR * 1.5) ci = 1;
        if (v > H - hR * 0.55) ci = 1;
        if (dx > hR * 1.45 && dy > hR * 1.7) ci = 1;
        break;
      }
      case 'bicolor': {
        const edge = hy + hR * 1.45 + 0.4 * Math.sin(u * 1.1 + phase);
        ci = v < edge ? 0 : 1;
        if (Math.abs(v - edge) < 0.22 && hs < 0.55) ci = 0;
        break;
      }
      case 'point': {
        // pale body, dark mask / ears / paws / tail
        const mask = dh < hR * 1.05;
        const ears = dy < -hR * 1.15;
        const paws = v > H - 1.1;
        const tail = u > W - 1.2 && dy > 0;
        ci = mask || ears || paws || tail ? 2 : 1;
        break;
      }
      case 'wolf': {
        ci = dy < -hR * 0.3 ? 2 : 0;
        if (chest) ci = 1;
        break;
      }
      default: {
        ci = 0;
        if (chest) ci = 1;
      }
    }

    // soft top light + bottom shade, dithered so it reads as a gradient
    const dith = 0.52 - ny;
    if (dith > 0 && hs < dith * 0.80) ti += 1;
    else if (dith < 0 && hs > 1 + dith * 0.70) ti -= 1;
    if (ci !== 1 && h > 0.96) ti -= 1;
    else if (ci !== 1 && h < 0.03) ti += 1;
    return ci * 8 + clamp(ti, 0, 4);
  };

  return { code, pal, box, pattern, head: { hx, hy, hR } };
}

/** Cell-level fur colour (the board's faint pre-completion fill). */
export function makeFurFn(cells, look, seed, deco = null) {
  const { code, pal } = makeSubFur(cells, look, seed, deco);
  return (x, y) => pal[code(x + 0.5, y + 0.5)];
}

/* ------------------------------------------------------------ painting */
const EPS = 0.001;

/** Fill the sub-pixel silhouette. colourOf(u, v, sx, sy) -> css colour. */
export function drawShapeFill(ctx, shape, colourOf, a = 1) {
  if (a <= 0.01) return;
  const { box, W, H, at } = shape;
  ctx.save();
  ctx.globalAlpha = a;
  let last = '';
  for (let sy = 0; sy < H; sy++) {
    for (let sx = 0; sx < W; sx++) {
      if (!at(sx, sy)) continue;
      const c = colourOf(box.x0 + (sx + 0.5) / SUB, box.y0 + (sy + 0.5) / SUB, sx, sy);
      if (c !== last) { ctx.fillStyle = c; last = c; }
      ctx.fillRect(sx / SUB, sy / SUB, (1 / SUB) + EPS, (1 / SUB) + EPS);
    }
  }
  ctx.restore();
}

/**
 * Pixel-art outline: the rim sub-pixels inside the silhouette are inked, and a
 * one sub-pixel halo sits just outside so the cat separates from any paper.
 */
export function drawShapeOutline(ctx, shape, opts = {}) {
  const a = opts.alpha == null ? 1 : opts.alpha;
  if (a <= 0.01) return;
  const { W, H, at, inside } = shape;
  const color = opts.color || OUTLINE;
  const halo = opts.halo === false ? null : (opts.haloColor || HALO);
  const haloA = opts.haloAlpha == null ? 0.8 : opts.haloAlpha;
  const rim = opts.rim || 1;
  ctx.save();
  ctx.globalAlpha = a;
  if (halo) {
    ctx.fillStyle = halo;
    ctx.globalAlpha = a * haloA;
    for (let sy = 0; sy < H; sy++) {
      for (let sx = 0; sx < W; sx++) {
        if (at(sx, sy)) continue;
        if (at(sx - 1, sy) || at(sx + 1, sy) || at(sx, sy - 1) || at(sx, sy + 1)) {
          ctx.fillRect(sx / SUB, sy / SUB, (1 / SUB) + EPS, (1 / SUB) + EPS);
        }
      }
    }
    ctx.globalAlpha = a;
  }
  ctx.fillStyle = color;
  for (let sy = 0; sy < H; sy++) {
    for (let sx = 0; sx < W; sx++) {
      if (!inside[sy * W + sx]) continue;
      let edge = 0;
      for (let k = 1; k <= rim; k++) {
        if (!at(sx - k, sy) || !at(sx + k, sy) || !at(sx, sy - k) || !at(sx, sy + k)) { edge = 1; break; }
      }
      if (edge) ctx.fillRect(sx / SUB, sy / SUB, (1 / SUB) + EPS, (1 / SUB) + EPS);
    }
  }
  ctx.restore();
}

/** Bevel pass: light on the top rim, shade on the bottom rim. */
function bevelCode(code, shape, sx, sy) {
  const ti = code & 7, ci = code >> 3;
  let d = 0;
  if (!shape.at(sx, sy - 1)) d += 1;
  if (!shape.at(sx, sy + 1)) d -= 1;
  if (d === 0) return code;
  return ci * 8 + clamp(ti + d, 0, 4);
}

/* ----------------------------------------------------------------- face */
function dot(ctx, x, y, color, w = 1, h = 1, a = 1) {
  ctx.globalAlpha = a;
  ctx.fillStyle = color;
  ctx.fillRect(x / SUB, y / SUB, (w / SUB) + EPS, (h / SUB) + EPS);
}

/**
 * The face, painted dot by dot at sub-pixel resolution: glossy eyes with a
 * white catch-light, a pink inverted-triangle nose, an ω mouth, blush, three
 * whiskers a side, inner-ear triangles, cheek tufts, the cheetah's tear line
 * and the lion's mane.
 */
export function drawFace(ctx, shape, deco, look, a = 1, opts = {}) {
  if (a <= 0.01) return;
  const roles = roleMap(deco);
  const eyes = [];
  let nose = null, mouth = null;
  const pinks = [];
  for (const [x, y] of shape.cells) {
    const r = roles.get(x + ',' + y);
    if (r === 'eye') eyes.push([x, y]);
    else if (r === 'nose') nose = [x, y];
    else if (r === 'mouth') mouth = [x, y];
    else if (r === 'pink') pinks.push([x, y]);
  }
  if (!eyes.length) return;
  eyes.sort((p, q) => p[0] - q[0]);
  const box = shape.box;
  const ox = (c) => (c[0] - box.x0) * SUB;
  const oy = (c) => (c[1] - box.y0) * SUB;
  const darkFur = Boolean(opts.dark);
  const style = look.eye || 'round';
  const mouthStyle = look.mouth || 'smile';
  const big = Boolean(opts.big || look.big);
  const seed = seedInt(opts.seed || look.pattern || 'cat');
  const box2 = faceBox(shape.cells, deco);
  const hpx = (box2.cx - box.x0) * SUB, hpy = (box2.cy - box.y0) * SUB;

  ctx.save();
  ctx.globalAlpha = 1;

  // ---- lion mane first, so the face sits on top of it
  if (look.mane) {
    // a fluffy dark band hugging the head, like a chibi lion's mane
    const rx = box2.span * SUB * 1.38, ry = box2.span * SUB * 0.86;
    const hair = [
      mix(look.pal?.[0] || '#E8B96F', '#FFE8B4', 0.30),
      mix(look.pal?.[2] || '#6A431F', '#8A5A22', 0.60),
      mix(look.pal?.[0] || '#E8B96F', '#C98A34', 0.35),
    ];
    for (let sy = 0; sy < shape.H; sy++) {
      for (let sx = 0; sx < shape.W; sx++) {
        if (!shape.at(sx, sy)) continue;
        const dx = sx + 0.5 - hpx, dy = sy + 0.5 - hpy;
        const de = Math.hypot(dx / rx, dy / ry);
        if (de < 0.66 || de > 1.0) continue;
        for (let k = 0; k < 2; k++) {
          const X = sx, Y = sy + k;
          if (!shape.at(X, Y)) continue;
          const strand = Math.sin(Math.atan2(dy, dx) * 26) + (hash2(X, Y, seed + 5) - 0.5) * 0.9;
          ctx.fillStyle = strand > 0.35 ? hair[1] : strand > -0.3 ? hair[2] : hair[0];
          ctx.fillRect(X / SUB, Y / SUB, (1 / SUB) + EPS, (1 / SUB) + EPS);
        }
      }
    }
  }

  // ---- pale muzzle: a crisp pixel oval around the nose and mouth
  if (nose) {
    const cx = ox(nose) + 2, cy = oy(nose) + 1;
    const rows = [[0, 4], [1, 6], [2, 6], [3, 4]];
    ctx.globalAlpha = a * (darkFur ? 0.50 : 0.32);
    ctx.fillStyle = '#FFFBF0';
    for (const [dy, w] of rows) {
      ctx.fillRect((cx - Math.round(w / 2)) / SUB, (cy + dy) / SUB, (w / SUB) + EPS, (1 / SUB) + EPS);
    }
    ctx.globalAlpha = 1;
  }

  // ---- inner ear triangles (narrow at the tip, wide at the base)
  for (const [px, py] of pinks) {
    const x0 = ox([px, py]), y0 = oy([px, py]);
    for (let r = 0; r < 4; r++) {
      const w = Math.min(4, 1 + r);
      const left = x0 + Math.round((SUB - w) / 2);
      dot(ctx, left, y0 + r, mix(PINK, PINK_DEEP, 0.12 + r * 0.05), w, 1, a);
    }
  }

  // ---- ear tufts (lynx / caracal / maine coon): dark dots on the ear tips
  if (look.ear === 'tuft' || look.ear === 'big') {
    const tuft = mix(look.pal?.[2] || INK, INK, 0.25);
    for (const [px, py] of pinks) {
      const tx = ox([px, py]) + 1, ty = oy([px, py]) - SUB + 1;
      dot(ctx, tx, ty + 2, tuft, 1, 1, a);
      dot(ctx, tx + 1, ty + 1, tuft, 1, 1, a);
      if (look.ear === 'big') { dot(ctx, tx - 1, ty + 3, tuft, 1, 1, a); dot(ctx, tx + 2, ty + 2, tuft, 1, 1, a); }
    }
  }

  // ---- eyes (5 dots wide on the outer side: big, glossy, unmistakable)
  const lastEye = eyes[eyes.length - 1];
  eyes.forEach(([ex, ey], i) => {
    const wide = eyes.length > 1 && eyes[0][0] !== lastEye[0];
    const outerEdge = i === 0 ? -1 : 0;
    const x0 = ox([ex, ey]) + (wide ? outerEdge : 0), y0 = oy([ex, ey]);
    const closed = style === 'happy' || (style === 'wink' && i === 0);
    if (style === 'star') {
      dot(ctx, x0 + 1, y0 + 0, INK, 2, 1, a);
      dot(ctx, x0 + 0, y0 + 1, INK, 4, 2, a);
      dot(ctx, x0 + 1, y0 + 3, INK, 2, 1, a);
      dot(ctx, x0 + 1, y0 + 1, '#FFFFFF', 1, 1, a);
      dot(ctx, x0 + 2, y0 + 2, 'rgba(255,255,255,0.7)', 1, 1, a);
    } else if (style === 'sleepy') {
      dot(ctx, x0 + 0, y0 + 1, INK, 4, 1, a);
      dot(ctx, x0 + 0, y0 + 2, INK, 2, 1, a);
      dot(ctx, x0 + 1, y0 + 1, 'rgba(255,255,255,0.45)', 1, 1, a);
    } else if (closed) {
      // ^ curve, sitting low in the eye cell
      dot(ctx, x0 + 0, y0 + 3, INK, 1, 1, a);
      dot(ctx, x0 + 1, y0 + 2, INK, 2, 1, a);
      dot(ctx, x0 + 3, y0 + 3, INK, 1, 1, a);
    } else if (wide) {
      // glossy 5x4 eye: a soft pale rim on dark fur, then the dark iris
      if (darkFur) {
        dot(ctx, x0 + 0, y0 + 0, 'rgba(255,248,238,0.55)', 5, 1, a);
        dot(ctx, x0 - 1, y0 + 1, 'rgba(255,248,238,0.55)', 7, 2, a);
        dot(ctx, x0 + 0, y0 + 3, 'rgba(255,248,238,0.55)', 5, 1, a);
      }
      dot(ctx, x0 + 1, y0 + 0, INK, 3, 1, a);
      dot(ctx, x0 + 0, y0 + 1, INK, 5, 2, a);
      dot(ctx, x0 + 1, y0 + 3, INK, 3, 1, a);
      dot(ctx, x0 + 1, y0 + 1, '#FFFFFF', 1, 1, a);
    } else {
      if (darkFur) {
        dot(ctx, x0 + 0, y0 + 0, 'rgba(255,248,238,0.55)', 4, 1, a);
        dot(ctx, x0 - 1, y0 + 1, 'rgba(255,248,238,0.55)', 6, 2, a);
        dot(ctx, x0 + 0, y0 + 3, 'rgba(255,248,238,0.55)', 4, 1, a);
      }
      dot(ctx, x0 + 1, y0 + 0, INK, 2, 1, a);
      dot(ctx, x0 + 0, y0 + 1, INK, 4, 2, a);
      dot(ctx, x0 + 1, y0 + 3, INK, 2, 1, a);
      dot(ctx, x0 + 1, y0 + 1, '#FFFFFF', 1, 1, a);
      if (big) dot(ctx, x0 + 2, y0 + 2, 'rgba(255,255,255,0.45)', 1, 1, a);
    }
  });

  // ---- nose + mouth
  const mouthInk = darkFur ? 'rgba(255,246,236,0.92)' : INK;
  if (nose) {
    const x0 = ox(nose), y0 = oy(nose);
    // inverted pink triangle: 3 wide at the top, then one dot
    dot(ctx, x0 + 0, y0 + 1, mix(PINK, PINK_DEEP, 0.10), 1, 1, a);
    dot(ctx, x0 + 1, y0 + 1, mix(PINK, PINK_DEEP, 0.25), 1, 1, a);
    dot(ctx, x0 + 2, y0 + 1, mix(PINK, PINK_DEEP, 0.10), 1, 1, a);
    dot(ctx, x0 + 1, y0 + 2, PINK_DEEP, 1, 1, a);
    dot(ctx, x0 + 2, y0 + 3, mouthInk, 1, 1, a);
  }
  if (mouth) {
    const x0 = ox(mouth), y0 = oy(mouth);
    if (mouthStyle === 'open') {
      dot(ctx, x0 + 1, y0 + 0, 'rgba(96,38,46,0.95)', 2, 1, a);
      dot(ctx, x0 + 1, y0 + 1, 'rgba(96,38,46,0.95)', 2, 1, a);
      dot(ctx, x0 + 2, y0 + 1, PINK_DEEP, 1, 1, a);
    } else {
      dot(ctx, x0 + 0, y0 + 0, mouthInk, 1, 1, a);
      dot(ctx, x0 + 1, y0 + 1, mouthInk, 1, 1, a);
      dot(ctx, x0 + 2, y0 + 1, mouthInk, 1, 1, a);
      dot(ctx, x0 + 3, y0 + 0, mouthInk, 1, 1, a);
    }
  }

  // ---- blush + whiskers
  if (eyes.length > 1) {
    const leftX = ox(eyes[0]), rightX = ox(eyes[eyes.length - 1]);
    const eyY = oy(eyes[0]);
    dot(ctx, leftX - 3, eyY + 4, PINK, 2, 2, a * 0.55);
    dot(ctx, rightX + 5, eyY + 4, PINK, 2, 2, a * 0.55);
    const whisker = darkFur ? 'rgba(255,248,238,0.55)' : 'rgba(70,42,28,0.42)';
    const wy = oy(nose || eyes[0]) + 2;
    const inner = nose ? ox(nose) - 4 : leftX - 5;
    const innerR = nose ? ox(nose) + 8 : rightX + 9;
    for (let k = 0; k < 3; k++) {
      const y = wy + (k - 1) * 2;
      const len = k === 1 ? 4 : 3;
      for (let i = 0; i < len; i++) {
        const x = inner - i;
        if (!shape.at(x, y)) break;
        dot(ctx, x, y, whisker, 1, 1, a);
      }
      for (let i = 0; i < len; i++) {
        const x = innerR + i;
        if (!shape.at(x, y)) break;
        dot(ctx, x, y, whisker, 1, 1, a);
      }
    }
  }

  // ---- cheetah tear lines
  if (look.tear) {
    for (const [ex, ey] of [eyes[0], eyes[eyes.length - 1]]) {
      const x0 = ox([ex, ey]) + (ex === eyes[0][0] ? 1 : 2), y0 = oy([ex, ey]);
      dot(ctx, x0, y0 + 3, 'rgba(40,24,16,0.7)', 1, 3, a * 0.85);
    }
  }

  ctx.restore();
}

/* ------------------------------------------------------------ main draw */
/**
 * opts: { cells, deco, look, seed, progress=1, alpha=1, outline=true,
 *         face=true, big, stagger=true, dark }
 * The context must be scaled so 1 unit = 1 logical cell.
 */
export function drawPixelCat(ctx, opts) {
  const { cells, deco, look } = opts;
  if (!cells || !cells.length) return;
  const seed = opts.seed || look.pattern || 'cat';
  const progress = opts.progress == null ? 1 : opts.progress;
  const alpha = opts.alpha == null ? 1 : opts.alpha;
  if (alpha <= 0.01 || progress <= 0.001) return;
  const big = Boolean(opts.big || look.big);
  const shape = shapeOf(cells);
  const roles = roleMap(deco);
  const { code, pal } = makeSubFur(cells, look, seed, deco);
  const box = shape.box;
  const cx = box.x0 + box.w / 2, cy = box.y0 + box.h / 2;
  const maxD = Math.hypot(box.w / 2, box.h / 2) || 1;
  const roleCi = { light: 1, dark: 2 };

  ctx.save();
  ctx.globalAlpha = 1;

  // ---- fur
  let last = '';
  for (const [gx, gy] of shape.cells) {
    let t = 1;
    if (opts.stagger !== false) {
      const d = Math.hypot(gx + 0.5 - cx, gy + 0.5 - cy) / maxD;
      t = clamp((progress - d * 0.30) / 0.70, 0, 1);
    } else {
      t = progress;
    }
    if (t <= 0.01) continue;
    const ox = (gx - box.x0) * SUB, oy = (gy - box.y0) * SUB;
    const oc = roles.get(gx + ',' + gy);
    for (let sy = 0; sy < SUB; sy++) {
      for (let sx = 0; sx < SUB; sx++) {
        const X = ox + sx, Y = oy + sy;
        if (!shape.at(X, Y)) continue;
        let c = code(gx + (sx + 0.5) / SUB, gy + (sy + 0.5) / SUB);
        if (oc && roleCi[oc] != null) c = roleCi[oc] * 8 + (c & 7);
        c = bevelCode(c, shape, X, Y);
        const col = pal[c];
        if (col !== last) { ctx.fillStyle = col; last = col; }
        ctx.fillRect((X / SUB), (Y / SUB), (1 / SUB) + EPS, (1 / SUB) + EPS);
      }
    }
  }

  // ---- pixel-art outline (with a soft halo outside)
  if (opts.outline !== false) {
    const oa = clamp((progress - 0.30) / 0.55, 0, 1);
    if (oa > 0.01) {
      drawShapeOutline(ctx, shape, { alpha: alpha * oa, rim: 1, haloAlpha: 0.75 });
    }
  }

  // ---- face
  if (opts.face !== false) {
    const fa = clamp((progress - 0.42) / 0.5, 0, 1);
    if (fa > 0.01) {
      const head = faceBox(cells, deco);
      const hx = clamp(Math.round(head.cx), box.x0, box.x1);
      const hy = clamp(Math.round(head.cy), box.y0, box.y1);
      const dark = opts.dark != null ? opts.dark : luminance(makeFurFn(cells, look, seed, deco)(hx, hy)) < 0.46;
      drawFace(ctx, shape, deco, look, alpha * fa, { dark, big, seed });
    }
  }

  ctx.restore();
}

/** A whisper of the face on the empty board: tells you where the head goes. */
export function drawFaceHint(ctx, cells, deco, look, a = 0.2) {
  if (a <= 0.01) return;
  const shape = shapeOf(cells);
  const roles = roleMap(deco);
  const box = shape.box;
  ctx.save();
  ctx.globalAlpha = 1;
  for (const [x, y] of cells) {
    const role = roles.get(x + ',' + y);
    const ox = (x - box.x0) * SUB, oy = (y - box.y0) * SUB;
    if (role === 'eye') {
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(90,58,40,1)';
      ctx.fillRect((ox + 1) / SUB, (oy + 1) / SUB, 2 / SUB, 2 / SUB);
    } else if (role === 'nose') {
      ctx.globalAlpha = a * 1.25;
      ctx.fillStyle = 'rgba(214,110,120,1)';
      ctx.fillRect((ox + 1) / SUB, (oy + 1) / SUB, 2 / SUB, 1 / SUB);
      ctx.fillRect((ox + 2) / SUB, (oy + 2) / SUB, 1 / SUB, 1 / SUB);
    } else if (role === 'pink') {
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = 'rgba(232,120,150,1)';
      ctx.fillRect((ox + 1) / SUB, (oy + 1) / SUB, 2 / SUB, 2 / SUB);
    }
  }
  ctx.restore();
}

/** Faint fur-colour guide under the play grid (flat, no gloss). */
export function drawFurGuide(ctx, cells, look, seed, a = 0.16) {
  if (a <= 0.01) return;
  const fur = makeFurFn(cells, look, seed);
  ctx.save();
  ctx.globalAlpha = a;
  for (const [x, y] of cells) {
    ctx.fillStyle = fur(x, y);
    ctx.beginPath();
    ctx.roundRect(x + 0.08, y + 0.08, 0.84, 0.84, 0.13);
    ctx.fill();
  }
  ctx.restore();
}
