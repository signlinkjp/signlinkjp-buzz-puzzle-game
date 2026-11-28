/**
 * Pixel-block cat renderer.
 *
 * The cat is a mosaic of chunky fur-coloured tiles on the puzzle cells — the
 * same grid the player just filled with blocks — with a thick dark outline and
 * a pixel face. Used for the board's fur-colour guide, the completion
 * transformation, and every thumbnail in the catalogue / home / win sheet.
 */
import { bboxOf, catHead, lighten, darken, mix, hexToRgb } from './art.js';

const OUTLINE = '#5A3A26';
const INK = '#33231C';
const PINK = '#FF9DB4';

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

  // seeded soft patches (calico / tortie / bicolor)
  const patches = [];
  if (pattern === 'calico') {
    patches.push({ x: box.x0 + box.w * 0.16, y: box.y0 + box.h * 0.30, r: box.w * 0.34, c: accent });
    patches.push({ x: box.x0 + box.w * 0.84, y: box.y0 + box.h * 0.40, r: box.w * 0.38, c: dark });
    patches.push({ x: box.x0 + box.w * 0.45, y: box.y1 + 0.3, r: box.w * 0.26, c: accent });
  } else if (pattern === 'tortie') {
    for (let i = 0; i < 5; i++) {
      patches.push({
        x: box.x0 + rand() * box.w, y: box.y0 + rand() * box.h,
        r: box.w * (0.16 + rand() * 0.18), c: accent,
      });
    }
  } else if (pattern === 'bicolor') {
    patches.push({ x: box.x0 + box.w * 0.5, y: box.y0 + box.h * 0.12, r: box.w * 0.52, c: base });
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
        if (h < 0.10) c = dark;
        break;
      case 'tabby':
        if ((x + (y % 2 ? 1 : 0) + phase) % 3 === 0 && h < 0.78) c = dark;
        else if (ny > 0.62 && Math.abs(nx - 0.5) < 0.30) c = light;
        else if (h < 0.06) c = light;
        break;
      case 'tiger':
        if ((x + phase) % 2 === 0 && h < 0.9) c = dark;
        else if (ny > 0.6 && Math.abs(nx - 0.5) < 0.3) c = light;
        break;
      case 'classic':
        if (Math.abs(Math.sin((nx * 4 + ny * 3 + phase) * Math.PI)) > 0.55) c = dark;
        else if (h < 0.05) c = light;
        break;
      case 'spotted':
        if (h < 0.22) c = dark;
        else if (h > 0.93) c = light;
        break;
      case 'rosette': {
        const gx = ((x - box.x0) % 3 + 3) % 3, gy = ((y - box.y0) % 3 + 3) % 3;
        if (gx === 1 && gy === 1) c = dark;
        else if ((gx === 0 || gx === 2) && gy === 1) c = mix(base, dark, 0.35);
        else if (h < 0.05) c = light;
        break;
      }
      case 'ticked':
        if ((x + y + phase) % 2 === 0) c = mix(base, dark, 0.45);
        if (h < 0.12) c = light;
        break;
      case 'tuxedo':
        if (ny > 0.52 && Math.abs(nx - 0.5) < 0.26) c = light;
        else if (ny > 0.78 && Math.abs(nx - 0.5) < 0.36) c = light;
        else if (ny < 0.5) c = dark;
        else c = base;
        break;
      case 'bicolor':
        c = ny < 0.46 ? base : light;
        if (ny > 0.42 && ny < 0.56 && h < 0.4) c = base;
        break;
      case 'point':
        if (ny < 0.30) c = mix(dark, base, 0.25);
        else if (ny > 0.86) c = mix(dark, base, 0.45);
        else c = light;
        break;
      case 'wolf':
        c = ny < 0.45 ? mix(base, dark, 0.45) : base;
        if (ny > 0.55 && Math.abs(nx - 0.5) < 0.26) c = light;
        if (h < 0.08) c = dark;
        break;
      default:
        c = base;
        if (h < 0.07) c = light;
        else if (h > 0.94) c = dark;
    }
    // ears and the very top of the head pick up a touch of the accent
    if (ny < 0.14) c = mix(c, dark, 0.18);
    return c;
  };
}

/* ---------------------------------------------------------------- tiles */
function tile(ctx, x, y, color, a, scale = 1) {
  if (a <= 0.01) return;
  const inset = 0.02 + (1 - scale) * 0.5;
  const cx = x + inset, cy = y + inset, cw = 1 - inset * 2;
  ctx.save();
  ctx.globalAlpha = a;
  const g = ctx.createLinearGradient(0, cy, 0, cy + cw);
  g.addColorStop(0, lighten(color, 0.24));
  g.addColorStop(0.5, color);
  g.addColorStop(1, darken(color, 0.20));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, cw, 0.12);
  ctx.fill();
  // gloss
  ctx.fillStyle = 'rgba(255,255,255,0.26)';
  ctx.beginPath();
  ctx.roundRect(cx + 0.10, cy + 0.09, cw * 0.62, 0.12, 0.055);
  ctx.fill();
  // pixel seam
  ctx.strokeStyle = 'rgba(70,40,25,0.24)';
  ctx.lineWidth = 0.030;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, cw, 0.12);
  ctx.stroke();
  ctx.restore();
}

function boundaryPath(cells, radius = 0.2) {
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

/** Protruding top cells are ears: give them a little inner-ear patch. */
function earCells(cells) {
  const box = bboxOf(cells);
  const set = new Set(cells.map(([x, y]) => x + ',' + y));
  const out = [];
  for (const [x, y] of cells) {
    if (y > box.y0 + Math.max(1, Math.round(box.h * 0.18))) continue;
    const L = set.has(x - 1 + ',' + y), R = set.has(x + 1 + ',' + y), U = set.has(x + ',' + (y - 1));
    if (!U && (!L || !R)) out.push([x, y, !L && !R]);
  }
  return out;
}

/* ----------------------------------------------------------------- face */
function px(ctx, x, y, w, h, color, a = 1, r = 0.03) {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, Math.min(w, h) * 0.5));
  ctx.fill();
  ctx.restore();
}

const snap = (v) => Math.round(v * 4) / 4;

/**
 * Chunky pixel face drawn straight onto the block mosaic: a soft light face
 * mask, square eyes with glints, a heart nose, a w mouth, blush and whiskers.
 */
export function drawPixelFace(ctx, look, head, a = 1, scale = 1, opts = {}) {
  if (a <= 0.01) return;
  const r = head.r;
  const style = look.eye || 'round';
  const mouth = look.mouth || 'smile';
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.translate(head.cx, head.cy);
  ctx.scale(scale, scale);
  ctx.translate(-head.cx, -head.cy);

  // on dark fur the face needs a pale patch to read at all
  if (opts.dark) {
    const g = ctx.createRadialGradient(head.cx, head.cy + r * 0.1, r * 0.05, head.cx, head.cy + r * 0.1, r * 0.92);
    g.addColorStop(0, hexA('#FFFDF6', 0.62 * a));
    g.addColorStop(0.72, hexA('#FFFDF6', 0.34 * a));
    g.addColorStop(1, hexA('#FFFDF6', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(head.cx, head.cy + r * 0.12, r * 0.95, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const eyeSize = Math.max(0.28, Math.min(0.72, Math.round(r * 0.28 * 8) / 8));
  const ex = Math.max(eyeSize * 1.2, r * 0.37);
  const ey = head.cy - r * 0.02;
  const lw = Math.max(0.045, r * 0.042);

  // --- eyes
  for (const side of [-1, 1]) {
    const cx = snap(head.cx + side * ex);
    const cy = snap(ey);
    const isWink = style === 'wink' && side < 0;
    if (style === 'happy' || isWink) {
      // ^ closed happy eye (chunky pixels)
      const p = eyeSize * 0.55;
      px(ctx, cx - p * 1.55, cy + p * 0.45, p, p, INK, a, 0.07);
      px(ctx, cx - p * 0.55, cy - p * 0.55, p, p, INK, a, 0.07);
      px(ctx, cx + p * 0.55, cy + p * 0.45, p, p, INK, a, 0.07);
    } else if (style === 'sleepy') {
      px(ctx, cx - eyeSize * 0.75, cy - eyeSize * 0.12, eyeSize * 1.5, eyeSize * 0.28, INK, a, 0.08);
      px(ctx, cx - eyeSize * 0.28, cy + eyeSize * 0.26, eyeSize * 0.5, eyeSize * 0.14, INK, a * 0.8, 0.05);
    } else if (style === 'star') {
      const p = eyeSize * 0.42;
      px(ctx, cx - p * 0.5, cy - p * 1.5, p, p, INK, a, 0.05);
      px(ctx, cx - p * 1.5, cy - p * 0.5, p, p, INK, a, 0.05);
      px(ctx, cx + p * 0.5, cy - p * 0.5, p, p, INK, a, 0.05);
      px(ctx, cx - p * 0.5, cy + p * 0.5, p, p, INK, a, 0.05);
      px(ctx, cx - p * 0.5, cy - p * 0.5, p, p, '#FFFFFF', a, 0.04);
    } else {
      // round eye: a chunky rounded square with a glint
      px(ctx, cx - eyeSize * 0.46, cy - eyeSize * 0.62, eyeSize * 0.92, eyeSize * 1.24, INK, a, eyeSize * 0.5);
      px(ctx, cx - eyeSize * 0.26, cy - eyeSize * 0.34, eyeSize * 0.34, eyeSize * 0.34, '#FFFFFF', a * 0.95, eyeSize * 0.16);
      px(ctx, cx + eyeSize * 0.06, cy + eyeSize * 0.22, eyeSize * 0.14, eyeSize * 0.14, 'rgba(255,255,255,0.55)', a, eyeSize * 0.07);
    }
  }

  // --- nose (little heart)
  const ny = snap(head.cy + r * 0.16);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = PINK;
  ctx.beginPath();
  ctx.moveTo(head.cx - r * 0.12, ny);
  ctx.quadraticCurveTo(head.cx - r * 0.12, ny - r * 0.09, head.cx - r * 0.05, ny - r * 0.05);
  ctx.quadraticCurveTo(head.cx, ny - r * 0.015, head.cx + r * 0.05, ny - r * 0.05);
  ctx.quadraticCurveTo(head.cx + r * 0.12, ny - r * 0.09, head.cx + r * 0.12, ny);
  ctx.quadraticCurveTo(head.cx + r * 0.07, ny + r * 0.10, head.cx, ny + r * 0.13);
  ctx.quadraticCurveTo(head.cx - r * 0.07, ny + r * 0.10, head.cx - r * 0.12, ny);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,50,55,0.55)';
  ctx.lineWidth = lw * 0.5;
  ctx.stroke();
  ctx.restore();

  // --- mouth
  const my = ny + r * 0.26;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (mouth === 'open') {
    // small open mouth with a tongue peeking out
    ctx.beginPath();
    ctx.moveTo(head.cx - r * 0.11, my - r * 0.02);
    ctx.quadraticCurveTo(head.cx, my + r * 0.14, head.cx + r * 0.11, my - r * 0.02);
    ctx.quadraticCurveTo(head.cx, my - r * 0.06, head.cx - r * 0.11, my - r * 0.02);
    ctx.closePath();
    ctx.fillStyle = 'rgba(86,32,40,0.95)';
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = PINK;
    ctx.ellipse(head.cx, my + r * 0.055, r * 0.055, r * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(head.cx - r * 0.15, my - r * 0.04);
    ctx.quadraticCurveTo(head.cx - r * 0.075, my + r * 0.07, head.cx, my - r * 0.01);
    ctx.quadraticCurveTo(head.cx + r * 0.075, my + r * 0.07, head.cx + r * 0.15, my - r * 0.04);
    ctx.stroke();
  }

  // --- blush
  for (const side of [-1, 1]) {
    ctx.globalAlpha = a * 0.5;
    ctx.fillStyle = PINK;
    ctx.beginPath();
    ctx.roundRect(snap(head.cx + side * r * 0.74) - r * 0.15, snap(head.cy + r * 0.30), r * 0.30, r * 0.16, r * 0.07);
    ctx.fill();
  }

  // --- whiskers
  const wl = Math.max(0.028, r * 0.02);
  for (const pass of [0, 1]) {
    ctx.globalAlpha = a * (pass ? 0.30 : 0.16);
    ctx.strokeStyle = pass ? 'rgba(255,255,255,0.9)' : INK;
    ctx.lineWidth = wl;
    for (const side of [-1, 1]) {
      for (let i = -1; i <= 1; i += 2) {
        const sx = head.cx + side * r * 0.88;
        const sy = head.cy + r * (0.36 + i * 0.13) + (pass ? wl * 0.55 : 0);
        const exx = head.cx + side * r * (1.20 + Math.abs(i) * 0.02);
        const eyy = head.cy + r * (0.32 + i * 0.20) + (pass ? wl * 0.55 : 0);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(exx, eyy);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  ctx.restore();
}

function hexA(hex, a) {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const r = parseInt(v.slice(0, 2), 16), g = parseInt(v.slice(2, 4), 16), b = parseInt(v.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`;
}

/* ------------------------------------------------------------ main draw */
/**
 * opts: { cells, look, seed, progress=1, alpha=1, outline=true, face=1,
 *         gloss=true, big, stagger=true }
 * The context must already be scaled so 1 unit = 1 cell.
 */
export function drawPixelCat(ctx, opts) {
  const { cells, look } = opts;
  if (!cells || !cells.length) return;
  const seed = opts.seed || look.pattern || 'cat';
  const progress = opts.progress == null ? 1 : opts.progress;
  const alpha = opts.alpha == null ? 1 : opts.alpha;
  if (alpha <= 0.01 || progress <= 0.001) return;
  const big = Boolean(opts.big || look.big);
  const fur = makeFurFn(cells, look, seed);
  const box = bboxOf(cells);
  const { head } = catHead(cells, look);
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
    const ease = t * t * (3 - 2 * t);
    tile(ctx, x, y, fur(x, y), alpha * Math.min(1, t * 1.6), 0.72 + 0.28 * ease);
  }

  // soft inner-ear patch on the protruding ear cells (above the tiles)
  for (const [x, y, both] of earCells(cells)) {
    const t = clamp((progress - 0.1) / 0.5, 0, 1);
    if (t <= 0) continue;
    ctx.save();
    ctx.globalAlpha = alpha * t * 0.9;
    ctx.fillStyle = mix(PINK, look.pal[1] || '#fff', 0.35);
    ctx.beginPath();
    const w = both ? 0.46 : 0.34;
    ctx.moveTo(x + 0.5 - w / 2, y + 0.30);
    ctx.lineTo(x + 0.5 + w / 2, y + 0.30);
    ctx.lineTo(x + 0.5, y + 0.78);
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
      const path = boundaryPath(cells, 0.22);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 0.20;
      ctx.stroke(path);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.10;
      ctx.stroke(path);
      ctx.restore();
    }
  }

  // face pops last
  if (opts.face !== false) {
    const fa = clamp((progress - 0.45) / 0.45, 0, 1);
    if (fa > 0.01) {
      const pop = 1 + 0.10 * Math.sin(Math.PI * Math.min(1, fa * 1.2)) - 0.04 * (1 - fa);
      const hx = clamp(Math.round(head.cx), box.x0, box.x1);
      const hy = clamp(Math.round(head.cy), box.y0, box.y1);
      drawPixelFace(ctx, look, head, alpha * fa, pop, { dark: luminance(fur(hx, hy)) < 0.44 });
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
