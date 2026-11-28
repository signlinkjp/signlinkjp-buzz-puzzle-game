/**
 * Pixel-block cat renderer.
 *
 * The cat is a mosaic of fur-coloured tiles on the puzzle cells — the same
 * grid the player just filled with blocks — with a thick outline and a real
 * pixel-art face.  The face is not placed by guesswork: every silhouette in
 * data/stages.js carries a `deco` layer that marks which cells are eyes, nose,
 * mouth, inner ear, chest fur or dark fur, so the cat looks the same on the
 * board, in the catalogue and in the win sheet.
 */
import { bboxOf, lighten, darken, mix, hexToRgb } from './art.js';

const OUTLINE = '#4A2E1E';
const INK = '#2E1E18';
const PINK = '#FF9DB4';
const PINK_DEEP = '#E86A8E';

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

function hash2(x, y, s) {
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

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/* ------------------------------------------------------------ fur mosaic */
/**
 * Per-cell fur colour. Deterministic for (cells, look, seed) so the board's
 * faint guide, the completion mosaic and the thumbnails all agree.
 * Patterns are tuned for a ~12x12 pixel cat: stripes every 2-3 cells, single
 * cell spots, 2x2 rosettes — small enough to read as fur, not as blobs.
 */
export function makeFurFn(cells, look, seed) {
  const box = bboxOf(cells);
  const pal = look.pal;
  const base = pal[0];
  const light = pal[1] || lighten(base, 0.3);
  const dark = pal[2] || darken(base, 0.3);
  const accent = pal[3] || PINK;
  const pattern = look.pattern || 'solid';
  const s = seedInt(seed);
  const rand = makeRng(s);

  const patches = [];
  if (pattern === 'calico') {
    // patches live on the body and one ear so the face stays readable
    patches.push({ x: box.x0 + box.w * 0.22, y: box.y0 + box.h * 0.60, r: box.w * 0.26, c: accent });
    patches.push({ x: box.x0 + box.w * 0.82, y: box.y0 + box.h * 0.76, r: box.w * 0.22, c: dark });
    patches.push({ x: box.x0 + box.w * 0.12, y: box.y0 + box.h * 0.10, r: box.w * 0.16, c: accent });
    patches.push({ x: box.x0 + box.w * 0.44, y: box.y1 + 0.2, r: box.w * 0.22, c: accent });
  } else if (pattern === 'tortie') {
    for (let i = 0; i < 6; i++) {
      patches.push({
        x: box.x0 + rand() * box.w, y: box.y0 + rand() * box.h,
        r: box.w * (0.13 + rand() * 0.15), c: accent,
      });
    }
  } else if (pattern === 'bicolor') {
    patches.push({ x: box.x0 + box.w * 0.5, y: box.y0 + box.h * 0.16, r: box.w * 0.56, c: base });
  }

  const phase = Math.floor(rand() * 3) + 1;

  return (x, y) => {
    const nx = (x - box.x0 + 0.5) / box.w;
    const ny = (y - box.y0 + 0.5) / box.h;
    const h = hash2(x, y, s);
    let c = base;
    switch (pattern) {
      case 'calico': {
        let best = null;
        for (const p of patches) {
          const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
          if (d <= p.r && (!best || d < best.d)) best = { d, c: p.c };
        }
        c = best ? best.c : base;
        break;
      }
      case 'tortie':
        c = base;
        for (const p of patches) {
          if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) <= p.r) { c = p.c; break; }
        }
        if (h < 0.08) c = dark;
        break;
      case 'tabby':            // soft bands across the body + forehead
        if ((y + phase) % 3 === 0 && h < 0.9) c = mix(base, dark, 0.85);
        else if (ny > 0.60 && Math.abs(nx - 0.5) < 0.30) c = light;
        else if (h < 0.06) c = mix(base, light, 0.7);
        break;
      case 'tiger':            // bold every-other-column stripes
        if ((x + phase) % 3 !== 1 && h < 0.92) c = mix(base, dark, 0.92);
        else if (ny > 0.58 && Math.abs(nx - 0.5) < 0.26) c = light;
        break;
      case 'classic':
        if (Math.abs(Math.sin((nx * 3.2 + ny * 2.4 + phase) * Math.PI)) > 0.42) c = mix(base, dark, 0.7);
        else if (h < 0.05) c = light;
        break;
      case 'spotted':          // single-cell spots
        if (h < 0.20) c = mix(base, dark, 0.92);
        else if (h > 0.94) c = light;
        break;
      case 'rosette': {        // 2x2 rosette clusters
        const gx = ((x - box.x0) % 2 + 2) % 2, gy = ((y - box.y0) % 2 + 2) % 2;
        if (gx === 0 && gy === 0 && h < 0.72) c = mix(base, dark, 0.9);
        else if (gx === 1 && gy === 0 && h < 0.35) c = mix(base, dark, 0.35);
        else if (h < 0.04) c = light;
        break;
      }
      case 'ticked':
        if ((x + 2 * y + phase) % 3 === 0) c = mix(base, dark, 0.32);
        if (h < 0.10) c = light;
        break;
      case 'tuxedo':
        if (ny > 0.50 && Math.abs(nx - 0.5) < 0.24) c = light;
        else if (ny > 0.76 && Math.abs(nx - 0.5) < 0.34) c = light;
        else if (ny < 0.46) c = mix(base, dark, 0.8);
        else c = base;
        break;
      case 'bicolor':
        c = ny < 0.44 ? base : light;
        if (ny > 0.40 && ny < 0.54 && h < 0.4) c = base;
        break;
      case 'point':
        if (ny < 0.26) c = mix(dark, base, 0.22);
        else if (ny > 0.84) c = mix(dark, base, 0.42);
        else c = light;
        break;
      case 'wolf':
        c = ny < 0.42 ? mix(base, dark, 0.42) : base;
        if (ny > 0.52 && Math.abs(nx - 0.5) < 0.24) c = light;
        if (h < 0.07) c = dark;
        break;
      default:
        c = base;
        if (h < 0.06) c = mix(base, light, 0.6);
        else if (h > 0.95) c = mix(base, dark, 0.5);
    }
    return c;
  };
}

/* ---------------------------------------------------------------- deco */
/** Map "x,y" -> role for one silhouette. */
export function roleMap(deco) {
  const map = new Map();
  for (const [x, y, role] of deco || []) map.set(x + ',' + y, role);
  return map;
}

/** Head box derived from the deco layer (eyes + nose), so the glow, the pop
 *  scale and the faint pre-completion hint always agree with the face. */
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
    return { cx: box.x0 + box.w / 2, cy: box.y0 + box.h * 0.28, r: Math.min(box.w, box.h) * 0.22, box };
  }
  const cx = (eyes[0][0] + eyes[eyes.length - 1][0] + 1) / 2;
  const ey = eyes[0][1] + 0.5;
  const span = Math.abs(eyes[eyes.length - 1][0] - eyes[0][0]) + 1;
  const r = Math.max(1.6, span * 1.35);
  const cy = nose ? (ey + nose[1] + 0.5) / 2 - 0.15 : ey;
  return { cx, cy, r, box, eyes, nose };
}

/* ---------------------------------------------------------------- tiles */
/** One pixel of the finished cat: a full square of flat fur colour, so the
 *  silhouette stays continuous and reads as pixel art (the play-time blocks
 *  keep their own chunky tile look). */
function pixel(ctx, x, y, color, a) {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1.001, 1.001);
  ctx.restore();
}

function cellsPathOf(cells) {
  const set = new Set(cells.map(([x, y]) => x + ',' + y));
  const p = new Path2D();
  for (const [x, y] of cells) {
    if (!set.has(x + ',' + (y - 1))) { p.moveTo(x, y); p.lineTo(x + 1, y); }
    if (!set.has(x + ',' + (y + 1))) { p.moveTo(x, y + 1); p.lineTo(x + 1, y + 1); }
    if (!set.has(x - 1 + ',' + y)) { p.moveTo(x, y); p.lineTo(x, y + 1); }
    if (!set.has(x + 1 + ',' + y)) { p.moveTo(x + 1, y); p.lineTo(x + 1, y + 1); }
  }
  return p;
}

function outerPath(cells, radius = 0.20) {
  const set = new Set(cells.map(([x, y]) => x + ',' + y));
  const p = new Path2D();
  const r = radius;
  for (const [x, y] of cells) {
    const L = set.has(x - 1 + ',' + y), R = set.has(x + 1 + ',' + y);
    const U = set.has(x + ',' + (y - 1)), D = set.has(x + ',' + (y + 1));
    const rtl = !L && !U ? r : 0, rtr = !R && !U ? r : 0;
    const rbr = !R && !D ? r : 0, rbl = !L && !D ? r : 0;
    if (!U) { p.moveTo(x + rtl, y); p.lineTo(x + 1 - rtr, y); if (rtr) p.arcTo(x + 1, y, x + 1, y + rtr, rtr); }
    if (!R) { p.moveTo(x + 1, y + rtr); p.lineTo(x + 1, y + 1 - rbr); if (rbr) p.arcTo(x + 1, y + 1, x + 1 - rbr, y + 1, rbr); }
    if (!D) { p.moveTo(x + 1 - rbr, y + 1); p.lineTo(x + rbl, y + 1); if (rbl) p.arcTo(x, y + 1, x, y + 1 - rbl, rbl); }
    if (!L) { p.moveTo(x, y + 1 - rbl); p.lineTo(x, y + rtl); if (rtl) p.arcTo(x, y, x + rtl, y, rtl); }
  }
  return p;
}

/* ----------------------------------------------------------------- face */
function px(ctx, x, y, w, h, color, a = 1, r = 0.04) {
  if (a <= 0.01 || w <= 0 || h <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, Math.min(w, h) * 0.5));
  ctx.fill();
  ctx.restore();
}

/** One pixel eye, drawn inside its own cell. */
function drawEye(ctx, look, x, y, a, side) {
  const style = side === 'left' && look.eye === 'wink' ? 'happy' : (look.eye || 'round');
  const cx = x + 0.5, cy = y + 0.5;
  if (style === 'happy') {
    // ^ closed happy eye: three chunky pixels
    const p = 0.22;
    px(ctx, cx - p * 1.5, cy + p * 0.35, p, p, INK, a, 0.06);
    px(ctx, cx - p * 0.5, cy - p * 0.75, p, p, INK, a, 0.06);
    px(ctx, cx + p * 0.5, cy + p * 0.35, p, p, INK, a, 0.06);
  } else if (style === 'sleepy') {
    px(ctx, cx - 0.30, cy - 0.06, 0.60, 0.14, INK, a, 0.07);
    px(ctx, cx - 0.10, cy + 0.18, 0.20, 0.07, INK, a * 0.7, 0.035);
  } else if (style === 'star') {
    const p = 0.20;
    px(ctx, cx - p / 2, cy - p * 1.5, p, p, INK, a, 0.05);
    px(ctx, cx - p * 1.5, cy - p / 2, p, p, INK, a, 0.05);
    px(ctx, cx + p * 0.5, cy - p / 2, p, p, INK, a, 0.05);
    px(ctx, cx - p / 2, cy + p * 0.5, p, p, INK, a, 0.05);
    px(ctx, cx - p / 2, cy - p / 2, p, p, '#FFFFFF', a, 0.04);
  } else {
    // round eye: a tall rounded square with a big glint
    px(ctx, cx - 0.26, cy - 0.32, 0.52, 0.64, INK, a, 0.22);
    px(ctx, cx - 0.15, cy - 0.20, 0.20, 0.20, '#FFFFFF', a * 0.95, 0.09);
    px(ctx, cx + 0.02, cy + 0.12, 0.09, 0.09, 'rgba(255,255,255,0.6)', a, 0.04);
  }
}

/**
 * Paint the pixel face from the deco layer: eyes, nose, mouth, blush and a
 * hint of whiskers. Everything sits inside its cell so it stays crisp.
 */
export function drawDecoFace(ctx, cells, deco, look, a = 1, opts = {}) {
  if (a <= 0.01) return;
  const roles = roleMap(deco);
  const eyes = [];
  let nose = null;
  let mouth = null;
  for (const [x, y] of cells) {
    const role = roles.get(x + ',' + y);
    if (role === 'eye') eyes.push([x, y]);
    else if (role === 'nose') nose = [x, y];
    else if (role === 'mouth') mouth = [x, y];
  }
  if (!eyes.length) return;
  ctx.save();
  ctx.globalAlpha = 1;

  // pale muzzle so the face reads on dark fur too
  const box = faceBox(cells, deco);
  if (opts.dark) {
    // on black / dark fur the muzzle needs a pale patch, but a small one:
    // a big wash turns the whole head into a ghost
    const g = ctx.createRadialGradient(box.cx, box.cy + box.r * 0.12, box.r * 0.12,
      box.cx, box.cy + box.r * 0.12, box.r * 0.78);
    g.addColorStop(0, 'rgba(255,250,240,' + 0.34 * a + ')');
    g.addColorStop(0.7, 'rgba(255,250,240,' + 0.16 * a + ')');
    g.addColorStop(1, 'rgba(255,250,240,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(box.cx, box.cy + box.r * 0.14, box.r * 0.86, box.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const sorted = eyes.slice().sort((p, q) => p[0] - q[0]);
  sorted.forEach(([x, y], i) => {
    const side = sorted.length > 1 && i === 0 ? 'left' : 'right';
    drawEye(ctx, look, x, y, a, side);
  });

  if (nose) {
    const cx = nose[0] + 0.5, cy = nose[1] + 0.42;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = PINK;
    ctx.beginPath();
    ctx.moveTo(cx - 0.20, cy - 0.06);
    ctx.lineTo(cx + 0.20, cy - 0.06);
    ctx.lineTo(cx, cy + 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,70,80,0.45)';
    ctx.lineWidth = 0.03;
    ctx.stroke();
    ctx.restore();
  }

  if (mouth) {
    const cx = mouth[0] + 0.5, cy = mouth[1] + 0.22;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = opts.dark ? '#FFF3E4' : INK;
    ctx.lineWidth = 0.055;
    ctx.lineCap = 'round';
    if (look.mouth === 'open') {
      ctx.fillStyle = 'rgba(96,42,50,0.92)';
      ctx.beginPath();
      ctx.moveTo(cx - 0.22, cy);
      ctx.quadraticCurveTo(cx, cy + 0.30, cx + 0.22, cy);
      ctx.quadraticCurveTo(cx, cy - 0.04, cx - 0.22, cy);
      ctx.fill();
      ctx.fillStyle = PINK_DEEP;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 0.15, 0.09, 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - 0.26, cy);
      ctx.quadraticCurveTo(cx - 0.13, cy + 0.22, cx, cy);
      ctx.quadraticCurveTo(cx + 0.13, cy + 0.22, cx + 0.26, cy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // blush on the cheek cells beside the eyes
  if (eyes.length > 1) {
    const xs = eyes.map((e) => e[0]);
    const ey = eyes[0][1];
    for (const dir of [-1, 1]) {
      const cheekX = dir < 0 ? Math.min(...xs) - 0.55 : Math.max(...xs) + 1.55;
      const key = Math.floor(cheekX) + ',' + (ey + 1);
      if (!roles.has(key) && !cells.some(([x, y]) => x + ',' + y === key)) continue;
      ctx.save();
      ctx.globalAlpha = a * 0.42;
      ctx.fillStyle = PINK;
      ctx.beginPath();
      ctx.ellipse(cheekX + 0.5, ey + 1.55, 0.30, 0.17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

/* ------------------------------------------------------------ main draw */
/**
 * opts: { cells, deco, look, seed, progress=1, alpha=1, outline=true,
 *         face=1, big, stagger=true, faceOnly }
 * The context must already be scaled so 1 unit = 1 cell.
 */
export function drawPixelCat(ctx, opts) {
  const { cells, deco, look } = opts;
  if (!cells || !cells.length) return;
  const seed = opts.seed || look.pattern || 'cat';
  const progress = opts.progress == null ? 1 : opts.progress;
  const alpha = opts.alpha == null ? 1 : opts.alpha;
  if (alpha <= 0.01 || progress <= 0.001) return;
  const big = Boolean(opts.big || look.big);
  const fur = makeFurFn(cells, look, seed);
  const roles = roleMap(deco);
  const pal = look.pal;
  const light = pal[1] || lighten(pal[0], 0.3);
  const dark = pal[2] || darken(pal[0], 0.3);
  const box = bboxOf(cells);
  const cx = box.x0 + box.w / 2, cy = box.y0 + box.h / 2;
  const maxD = Math.hypot(box.w / 2, box.h / 2) || 1;

  ctx.save();
  ctx.globalAlpha = 1;

  for (const [x, y] of cells) {
    let t = 1;
    if (opts.stagger !== false) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / maxD;
      t = clamp((progress - d * 0.32) / 0.68, 0, 1);
    } else {
      t = progress;
    }
    if (t <= 0.01) continue;
    const role = roles.get(x + ',' + y);
    let color;
    if (role === 'light') color = light;
    else if (role === 'dark') color = mix(pal[0], dark, 0.72);
    else if (role === 'pink') color = mix(PINK, light, 0.25);
    else color = fur(x, y);
    pixel(ctx, x, y, color, alpha * Math.min(1, t * 3));
  }

  // one soft light over the whole fur so the flat pixels get depth without
  // breaking the silhouette into separate tiles
  const lg = ctx.createLinearGradient(0, box.y0, 0, box.y1 + 1);
  lg.addColorStop(0, 'rgba(255,255,255,0.22)');
  lg.addColorStop(0.45, 'rgba(255,255,255,0.03)');
  lg.addColorStop(1, 'rgba(70,35,20,0.14)');
  ctx.save();
  ctx.globalAlpha = alpha * clamp(progress * 1.4, 0, 1);
  ctx.fillStyle = lg;
  ctx.fill(cellsPathOf(cells));
  ctx.restore();

  // inner-ear patch on the pink cells
  for (const [x, y] of cells) {
    if (roles.get(x + ',' + y) !== 'pink') continue;
    const t = clamp((progress - 0.1) / 0.5, 0, 1);
    if (t <= 0) continue;
    ctx.save();
    ctx.globalAlpha = alpha * t * 0.95;
    ctx.fillStyle = mix(PINK, PINK_DEEP, 0.25);
    ctx.beginPath();
    ctx.moveTo(x + 0.22, y + 0.22);
    ctx.lineTo(x + 0.78, y + 0.22);
    ctx.lineTo(x + 0.5, y + 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // thick silhouette outline
  if (opts.outline !== false) {
    const oa = clamp((progress - 0.28) / 0.5, 0, 1);
    if (oa > 0.01) {
      ctx.save();
      ctx.globalAlpha = alpha * oa;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      const path = outerPath(cells, 0.20);
      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.lineWidth = 0.15;
      ctx.stroke(path);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.075;
      ctx.stroke(path);
      ctx.restore();
    }
  }

  // face pops last
  if (opts.face !== false) {
    const fa = clamp((progress - 0.42) / 0.5, 0, 1);
    if (fa > 0.01) {
      const box2 = faceBox(cells, deco);
      const hx = clamp(Math.round(box2.cx), box.x0, box.x1);
      const hy = clamp(Math.round(box2.cy), box.y0, box.y1);
      drawDecoFace(ctx, cells, deco, look, alpha * fa, { dark: luminance(fur(hx, hy)) < 0.44, big });
    }
  }

  ctx.restore();
}

/** A whisper of the face on the empty board: tells you where the head goes. */
export function drawFaceHint(ctx, cells, deco, look, a = 0.18) {
  if (a <= 0.01) return;
  const roles = roleMap(deco);
  ctx.save();
  ctx.globalAlpha = 1;
  for (const [x, y] of cells) {
    const role = roles.get(x + ',' + y);
    if (role === 'eye') {
      px(ctx, x + 0.30, y + 0.26, 0.40, 0.48, 'rgba(90,58,40,' + a + ')', 1, 0.16);
    } else if (role === 'nose') {
      ctx.globalAlpha = a * 1.3;
      ctx.fillStyle = 'rgba(214,110,120,1)';
      ctx.beginPath();
      ctx.moveTo(x + 0.34, y + 0.38);
      ctx.lineTo(x + 0.66, y + 0.38);
      ctx.lineTo(x + 0.5, y + 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (role === 'pink') {
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = 'rgba(232,120,150,1)';
      ctx.beginPath();
      ctx.moveTo(x + 0.28, y + 0.26);
      ctx.lineTo(x + 0.72, y + 0.26);
      ctx.lineTo(x + 0.5, y + 0.76);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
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
