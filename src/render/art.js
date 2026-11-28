/**
 * Cat artwork, painted on canvas in *board units* (1 unit = one puzzle cell).
 * The caller scales the context, so the same painter serves the big board,
 * the catalogue cards and the completion card at any size.
 *
 * The point of this file is the brief's top priority: a finished lion,
 * jaguar, cheetah, tiger and every house cat must actually *look* like one.
 * Ears, tail, mane, cheek ruff, fur pattern, paws and face are painted around
 * and over the polyomino silhouette instead of leaving bare squares.
 */

const TAU = Math.PI * 2;

/* ------------------------------------------------------------- colours */
export function hexToRgb(h) {
  const text = String(h || '#ffffff');
  if (text.startsWith('rgb')) {
    const nums = text.match(/[\d.]+/g) || [0, 0, 0];
    return [Number(nums[0]) || 0, Number(nums[1]) || 0, Number(nums[2]) || 0];
  }
  h = text.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
}
export function rgb(r, g, b, a) {
  return a === undefined ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`;
}
export function mix(c1, c2, t) {
  const a = hexToRgb(c1), b = hexToRgb(c2);
  return rgb(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
}
export function lighten(c, t) { return mix(c, '#ffffff', t); }
export function darken(c, t) { return mix(c, '#2a1810', t); }
export function alpha(c, a) { const [r, g, b] = hexToRgb(c); return rgb(r, g, b, a); }

/* --------------------------------------------------------------- random */
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------- geometry */
export function bboxOf(cells) {
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const x1 = Math.max(...xs), y1 = Math.max(...ys);
  return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

function cellPath(cells, radius = 0.30) {
  const set = new Set(cells.map(([x, y]) => x + ',' + y));
  const p = new Path2D();
  const r = radius;
  for (const [x, y] of cells) {
    const L = set.has(x - 1 + ',' + y), R = set.has(x + 1 + ',' + y);
    const U = set.has(x + ',' + (y - 1)), D = set.has(x + ',' + (y + 1));
    const rtl = !L && !U ? r : 0, rtr = !R && !U ? r : 0;
    const rbr = !R && !D ? r : 0, rbl = !L && !D ? r : 0;
    p.moveTo(x + rtl, y);
    p.lineTo(x + 1 - rtr, y);
    if (rtr) p.arcTo(x + 1, y, x + 1, y + rtr, rtr);
    p.lineTo(x + 1, y + 1 - rbr);
    if (rbr) p.arcTo(x + 1, y + 1, x + 1 - rbr, y + 1, rbr);
    p.lineTo(x + rbl, y + 1);
    if (rbl) p.arcTo(x, y + 1, x, y + 1 - rbl, rbl);
    p.lineTo(x, y + rtl);
    if (rtl) p.arcTo(x, y, x + rtl, y, rtl);
    p.closePath();
  }
  return p;
}

/** Only the outer contour: stroking this never draws the inner cell seams. */
function outlinePath(cells) {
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

/** A soft sitting body that hides the polyomino's staircase edges. */
function bodyShape(ctx, box, big) {
  const cx = box.x0 + box.w * 0.5;
  const top = box.y0 + box.h * (big ? 0.26 : 0.30);
  const bottom = box.y1 + (big ? 0.26 : 0.20);
  const shoulder = box.w * (big ? 0.34 : 0.34);
  const hip = box.w * (big ? 0.55 : 0.54);
  ctx.beginPath();
  ctx.moveTo(cx - shoulder, top);
  ctx.bezierCurveTo(cx - shoulder * 1.45, top + box.h * 0.12, cx - hip, bottom - box.h * 0.22, cx - hip * 0.86, bottom);
  ctx.quadraticCurveTo(cx, bottom + 0.26, cx + hip * 0.86, bottom);
  ctx.bezierCurveTo(cx + hip, bottom - box.h * 0.22, cx + shoulder * 1.45, top + box.h * 0.12, cx + shoulder, top);
  ctx.quadraticCurveTo(cx, top - 0.24, cx - shoulder, top);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry), rot, 0, TAU);
}

/* -------------------------------------------------------------- helpers */
function bodyGradient(ctx, box, look) {
  const g = ctx.createLinearGradient(0, box.y0, 0, box.y1 + 1.4);
  const warm = look.tint ? mix(look.pal[0], look.tint, 0.22) : look.pal[0];
  g.addColorStop(0, lighten(warm, look.big ? 0.08 : 0.16));
  g.addColorStop(0.45, warm);
  g.addColorStop(1, darken(warm, 0.08));
  return g;
}

function boundaryEdges(cells) {
  const set = new Set(cells.map(([x, y]) => x + ',' + y));
  const out = [];
  for (const [x, y] of cells) {
    if (!set.has(x + ',' + (y - 1))) out.push([x, y, x + 1, y, 0, -1]);
    if (!set.has(x + ',' + (y + 1))) out.push([x, y + 1, x + 1, y + 1, 0, 1]);
    if (!set.has(x - 1 + ',' + y)) out.push([x, y, x, y + 1, -1, 0]);
    if (!set.has(x + 1 + ',' + y)) out.push([x + 1, y, x + 1, y + 1, 1, 0]);
  }
  return out;
}

function furFringe(ctx, cells, look, rand, strength = 1) {
  const edges = boundaryEdges(cells);
  const main = look.pal[0];
  for (const [ax, ay, bx, by, nx, ny] of edges) {
    const count = 2;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count + (rand() - 0.5) * 0.35;
      const sx = ax + (bx - ax) * t;
      const sy = ay + (by - ay) * t;
      const len = (0.12 + rand() * 0.22) * strength;
      const bulge = (rand() - 0.5) * 0.25;
      const ex = sx + nx * len + (bx - ax) * bulge * 0.35;
      const ey = sy + ny * len + (by - ay) * bulge * 0.35;
      ctx.strokeStyle = alpha(rand() > 0.45 ? lighten(main, 0.30) : darken(main, 0.14), 0.55);
      ctx.lineWidth = 0.055 + rand() * 0.035;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + nx * len * 0.5 + (bx - ax) * 0.05, sy + ny * len * 0.5, ex, ey);
      ctx.stroke();
    }
  }
}

/* ------------------------------------------------------------- patterns */
function patternTabby(ctx, box, look, rand, tiger = false) {
  const dark = look.pal[2];
  ctx.save();
  ctx.lineCap = 'round';
  const rows = Math.ceil(box.h / 0.62) + 2;
  for (let i = 0; i < rows; i++) {
    const y = box.y0 - 0.2 + i * 0.62;
    ctx.strokeStyle = alpha(dark, tiger ? 0.82 : 0.50);
    ctx.lineWidth = tiger ? 0.20 : 0.12;
    ctx.beginPath();
    const x0 = box.x0 - 0.5 + rand() * 0.2;
    const x1 = box.x1 + 0.5;
    ctx.moveTo(x0, y + (rand() - 0.5) * 0.1);
    for (let x = x0; x <= x1; x += 0.6) {
      const yy = y + Math.sin((x - box.x0) * 1.35 + i * 0.7) * 0.16 + (rand() - 0.5) * 0.06;
      ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // forehead M
  ctx.strokeStyle = alpha(dark, 0.55);
  ctx.lineWidth = 0.09;
  for (const dx of [-0.35, 0, 0.35]) {
    ctx.beginPath();
    ctx.moveTo(box.x0 + box.w * 0.5 + dx, box.y0 + 0.12);
    ctx.lineTo(box.x0 + box.w * 0.5 + dx * 1.35, box.y0 + 0.62);
    ctx.stroke();
  }
  ctx.restore();
}

function patternClassic(ctx, box, look, rand) {
  const dark = look.pal[2];
  ctx.save();
  ctx.strokeStyle = alpha(dark, 0.45);
  ctx.lineWidth = 0.16;
  const cx = box.x0 + box.w * 0.52, cy = box.y0 + box.h * 0.62;
  for (let i = 0; i < 3; i++) {
    ellipse(ctx, cx, cy, box.w * (0.18 + i * 0.14), box.h * (0.13 + i * 0.10));
    ctx.stroke();
  }
  ctx.strokeStyle = alpha(dark, 0.4);
  ctx.lineWidth = 0.09;
  for (let i = 0; i < 4; i++) {
    const y = box.y0 + 0.4 + i * 0.7;
    ctx.beginPath();
    ctx.moveTo(box.x0 + 0.2, y);
    ctx.quadraticCurveTo(cx, y + 0.3, box.x1 + 0.2, y);
    ctx.stroke();
  }
  ctx.restore();
}

function patternSpots(ctx, box, look, rand, rosette = false, density = 1) {
  const dark = look.pal[2];
  const light = look.pal[1];
  const count = Math.round(box.w * box.h * (look.big ? 0.52 : 0.42) * density);
  for (let i = 0; i < count; i++) {
    const x = box.x0 + rand() * box.w;
    const y = box.y0 + rand() * box.h;
    const r = (look.big ? 0.22 : 0.10) + rand() * (look.big ? 0.16 : 0.10);
    if (rosette) {
      const rr = r * 1.7;
      ctx.fillStyle = alpha(dark, 0.92);
      ellipse(ctx, x, y, rr, rr * 0.82, rand());
      ctx.fill();
      ctx.fillStyle = alpha(look.pal[0], 0.98);
      ellipse(ctx, x, y, rr * 0.60, rr * 0.46, 0);
      ctx.fill();
      ctx.fillStyle = alpha(dark, 0.85);
      ellipse(ctx, x + rr * 0.1, y + rr * 0.05, rr * 0.20, rr * 0.16, 0);
      ctx.fill();
    } else {
      ctx.fillStyle = alpha(dark, 0.8);
      ellipse(ctx, x, y, r, r * 0.82, rand() * 0.8);
      ctx.fill();
    }
  }
}

function patternTicked(ctx, box, look, rand) {
  const dark = look.pal[2];
  const count = Math.round(box.w * box.h * 1.6);
  for (let i = 0; i < count; i++) {
    const x = box.x0 + rand() * box.w;
    const y = box.y0 + rand() * box.h;
    ctx.strokeStyle = alpha(dark, 0.30);
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 0.12, y + 0.08 + rand() * 0.1);
    ctx.stroke();
  }
}

function blob(ctx, cx, cy, rx, ry, rand, wobble = 0.28) {
  ctx.beginPath();
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const r = 1 + (rand() - 0.5) * wobble;
    const x = cx + Math.cos(a) * rx * r;
    const y = cy + Math.sin(a) * ry * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function patternCalico(ctx, box, look, rand) {
  const orange = look.pal[3] || '#FF9D3D';
  const black = look.pal[2];
  ctx.save();
  ctx.fillStyle = alpha(orange, 0.92);
  blob(ctx, box.x0 + box.w * 0.20, box.y0 + box.h * 0.56, box.w * 0.26, box.h * 0.22, rand);
  ctx.fill();
  ctx.fillStyle = alpha(black, 0.82);
  blob(ctx, box.x0 + box.w * 0.80, box.y0 + box.h * 0.50, box.w * 0.20, box.h * 0.19, rand);
  ctx.fill();
  ctx.fillStyle = alpha(orange, 0.62);
  blob(ctx, box.x0 + box.w * 0.52, box.y0 + box.h * 0.80, box.w * 0.22, box.h * 0.12, rand);
  ctx.fill();
  ctx.restore();
}

function patternTortie(ctx, box, look, rand) {
  const orange = look.pal[1];
  const dark = look.pal[2];
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = alpha(i % 2 ? orange : dark, 0.55);
    blob(ctx, box.x0 + rand() * box.w, box.y0 + rand() * box.h, box.w * (0.12 + rand() * 0.12), box.h * (0.10 + rand() * 0.1), rand, 0.5);
    ctx.fill();
  }
}

function patternTuxedo(ctx, box, look, rand) {
  const white = look.pal[1];
  ctx.save();
  ctx.fillStyle = alpha(white, 0.96);
  // chest + belly
  ellipse(ctx, box.x0 + box.w * 0.5, box.y0 + box.h * 0.74, box.w * 0.30, box.h * 0.30, 0);
  ctx.fill();
  // blaze
  ctx.beginPath();
  ctx.moveTo(box.x0 + box.w * 0.5, box.y0 + 0.08);
  ctx.quadraticCurveTo(box.x0 + box.w * 0.38, box.y0 + box.h * 0.3, box.x0 + box.w * 0.5, box.y0 + box.h * 0.42);
  ctx.quadraticCurveTo(box.x0 + box.w * 0.62, box.y0 + box.h * 0.3, box.x0 + box.w * 0.5, box.y0 + 0.08);
  ctx.fill();
  // paws
  for (const dx of [-0.32, 0.32]) {
    ellipse(ctx, box.x0 + box.w * (0.5 + dx), box.y1 + 0.18, 0.34, 0.22, 0);
    ctx.fill();
  }
  ctx.restore();
}

function patternBicolor(ctx, box, look, rand) {
  ctx.save();
  ctx.fillStyle = alpha(look.pal[1], 0.92);
  ctx.beginPath();
  ctx.moveTo(box.x0 - 0.2, box.y0 + box.h * 0.62);
  ctx.quadraticCurveTo(box.x0 + box.w * 0.5, box.y0 + box.h * 0.42, box.x1 + 0.2, box.y0 + box.h * 0.62);
  ctx.lineTo(box.x1 + 0.2, box.y1 + 0.4);
  ctx.lineTo(box.x0 - 0.2, box.y1 + 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function patternPoint(ctx, box, look) {
  const dark = look.pal[2];
  const cx = box.x0 + box.w * 0.5, cy = box.y0 + box.h * 0.26;
  const g = ctx.createRadialGradient(cx, cy, box.w * 0.10, cx, cy, box.w * 0.72);
  g.addColorStop(0, alpha(dark, 0.80));
  g.addColorStop(0.55, alpha(dark, 0.55));
  g.addColorStop(1, alpha(dark, 0));
  ctx.fillStyle = g;
  ctx.fillRect(box.x0 - 1, box.y0 - 1, box.w + 2, box.h + 2);
  // paws
  ctx.fillStyle = alpha(dark, 0.55);
  for (const dx of [-0.28, 0.28]) {
    ellipse(ctx, box.x0 + box.w * (0.5 + dx), box.y1 + 0.2, 0.3, 0.18, 0);
    ctx.fill();
  }
}

function patternWolf(ctx, box, look, rand) {
  ctx.save();
  ctx.fillStyle = alpha(look.pal[1], 0.65);
  ctx.beginPath();
  ctx.moveTo(box.x0, box.y0 + box.h * 0.42);
  ctx.quadraticCurveTo(box.x0 + box.w * 0.5, box.y0 + box.h * 0.20, box.x1, box.y0 + box.h * 0.42);
  ctx.lineTo(box.x1, box.y0);
  ctx.lineTo(box.x0, box.y0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintPattern(ctx, look, box, rand, head = false) {
  const p = look.pattern;
  if (head && (p === 'spotted' || p === 'rosette')) {
    // keep the face clean; only a few small marks near the ears
    for (const [fx, fy] of [[0.16, 0.2], [0.84, 0.2], [0.3, 0.1], [0.7, 0.1]]) {
      ctx.fillStyle = alpha(look.pal[2], 0.65);
      ellipse(ctx, box.x0 + box.w * fx, box.y0 + box.h * fy, 0.12, 0.09, 0.5);
      ctx.fill();
    }
    return;
  }
  if (p === 'tabby') patternTabby(ctx, box, look, rand);
  else if (p === 'tiger') patternTabby(ctx, box, look, rand, true);
  else if (p === 'classic') patternClassic(ctx, box, look, rand);
  else if (p === 'spotted') patternSpots(ctx, box, look, rand, false, look.big ? 1.35 : 1.15);
  else if (p === 'rosette') patternSpots(ctx, box, look, rand, true, look.big ? 0.95 : 0.75);
  else if (p === 'ticked') patternTicked(ctx, box, look, rand);
  else if (p === 'calico') patternCalico(ctx, box, look, rand);
  else if (p === 'tortie') patternTortie(ctx, box, look, rand);
  else if (p === 'tuxedo') patternTuxedo(ctx, box, look, rand);
  else if (p === 'bicolor') patternBicolor(ctx, box, look, rand);
  else if (p === 'point') patternPoint(ctx, box, look);
  else if (p === 'wolf') patternWolf(ctx, box, look, rand);
  else {
    // solid: a few soft strands so it never looks like flat plastic
    for (let i = 0; i < 60; i++) {
      const x = box.x0 + rand() * box.w;
      const y = box.y0 + rand() * box.h;
      ctx.strokeStyle = alpha(rand() > 0.5 ? lighten(look.pal[0], 0.3) : darken(look.pal[0], 0.15), 0.20);
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.05, y + 0.16);
      ctx.stroke();
    }
  }
}

/* ----------------------------------------------------------------- parts */
function drawTail(ctx, box, look, side, rand, big) {
  const dir = side === 'left' ? -1 : 1;
  const x0 = dir > 0 ? box.x1 + 0.05 : box.x0 - 0.05;
  const y0 = box.y0 + box.h * (big ? 0.62 : 0.60);
  const len = big ? 2.4 : 1.9;
  const thick = big ? 0.52 : 0.46;
  const tipX = x0 + dir * len * 0.9;
  const tipY = y0 - (big ? 1.5 : 1.2);
  ctx.save();
  ctx.lineCap = 'round';
  const grad = ctx.createLinearGradient(x0, y0, tipX, tipY);
  grad.addColorStop(0, look.pal[0]);
  grad.addColorStop(1, lighten(look.pal[0], 0.10));
  ctx.strokeStyle = grad;
  ctx.lineWidth = thick;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.bezierCurveTo(x0 + dir * len * 0.7, y0 + 0.3, tipX, tipY + 0.8, tipX, tipY);
  ctx.stroke();
  // rounded tip in the fur colour, with a soft dark tip like a real cat
  ctx.fillStyle = lighten(look.pal[0], 0.12);
  ellipse(ctx, tipX, tipY, thick * 0.62, thick * 0.60, 0);
  ctx.fill();
  ctx.fillStyle = alpha(look.pal[2], 0.55);
  ellipse(ctx, tipX, tipY - thick * 0.12, thick * 0.42, thick * 0.36, 0);
  ctx.fill();
  if (look.tail === 'bushy') {
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      const sx = x0 + (tipX - x0) * t;
      const sy = y0 + (tipY - y0) * t + Math.sin(t * 3) * 0.25;
      ctx.strokeStyle = alpha(lighten(look.pal[0], 0.25), 0.5);
      ctx.lineWidth = 0.09;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rand() - 0.5) * 0.35, sy - 0.2 - rand() * 0.2);
      ctx.stroke();
    }
  }
  if (look.tail === 'tuft') {
    ctx.fillStyle = darken(look.pal[2], 0.1);
    blob(ctx, tipX, tipY - 0.1, 0.34, 0.42, rand, 0.5);
    ctx.fill();
  }
  ctx.restore();
}

function drawEars(ctx, box, look, head) {
  const { cx, cy, r } = head;
  const style = look.ear || 'upright';
  const spread = style === 'big' ? 1.12 : 0.82;
  const outer = look.pal[0];
  const inner = look.pal[3] || '#FFB3C7';
  for (const dir of [-1, 1]) {
    const bx = cx + dir * r * spread;
    const by = cy - r * 0.58;
    let hx = bx + dir * r * 0.26;
    let hy = cy - r * 1.34;
    if (style === 'fold') { hx = bx + dir * r * 0.52; hy = cy - r * 0.86; }
    if (style === 'curl') { hx = bx + dir * r * 0.12; hy = cy - r * 1.28; }
    if (style === 'round') { hx = bx + dir * r * 0.22; hy = cy - r * 1.05; }
    const bw = r * (style === 'big' ? 0.70 : 0.58);
    ctx.save();
    ctx.fillStyle = outer;
    ctx.strokeStyle = alpha(darken(outer, 0.35), 0.55);
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.moveTo(bx - bw, by + r * 0.18);
    ctx.quadraticCurveTo(bx - bw * 0.8, hy + r * 0.1, hx, hy);
    ctx.quadraticCurveTo(bx + bw * 0.85, hy + r * 0.15, bx + bw, by + r * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // inner ear
    ctx.fillStyle = alpha(inner, 0.85);
    ctx.beginPath();
    ctx.moveTo(bx - bw * 0.48, by + r * 0.08);
    ctx.quadraticCurveTo(bx - bw * 0.25, hy + r * 0.30, hx * 0.97 + bx * 0.03, hy + r * 0.22);
    ctx.quadraticCurveTo(bx + bw * 0.4, hy + r * 0.3, bx + bw * 0.46, by + r * 0.08);
    ctx.closePath();
    ctx.fill();
    if (style === 'tuft' || style === 'big') {
      ctx.strokeStyle = alpha(darken(outer, 0.3), 0.8);
      ctx.lineWidth = 0.06;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(hx, hy + 0.1);
        ctx.lineTo(hx + i * r * 0.12, hy - r * 0.38);
        ctx.stroke();
      }
    }
    if (style === 'fold') {
      ctx.strokeStyle = alpha(darken(outer, 0.35), 0.5);
      ctx.lineWidth = 0.08;
      ctx.beginPath();
      ctx.moveTo(hx - dir * bw * 0.5, hy + r * 0.18);
      ctx.quadraticCurveTo(hx, hy - r * 0.05, hx + dir * bw * 0.4, hy + r * 0.1);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawMane(ctx, box, look, head, rand) {
  if (!look.mane) return;
  const { cx, cy, r } = head;
  ctx.save();
  // a solid base so no skin shows between the tufts
  const base = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 2.3);
  base.addColorStop(0, '#E2A24E');
  base.addColorStop(0.65, '#C98432');
  base.addColorStop(1, '#8A5522');
  ctx.fillStyle = base;
  ellipse(ctx, cx, cy, r * 1.62, r * 1.58, 0);
  ctx.fill();

  for (let layer = 0; layer < 2; layer++) {
    const inner = layer === 0;
    const count = inner ? 20 : 24;
    const rr = r * (inner ? 1.24 : 1.58);
    const off = inner ? 0.12 : 0;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + off;
      const len = rr * (inner ? 1.10 : 1.0) * (0.92 + rand() * 0.12);
      const w = rr * 0.30;
      const x1 = cx + Math.cos(a) * rr * 0.62;
      const y1 = cy + Math.sin(a) * rr * 0.62;
      const x2 = cx + Math.cos(a - 0.16) * len;
      const y2 = cy + Math.sin(a - 0.16) * len;
      const x3 = cx + Math.cos(a + 0.16) * len;
      const y3 = cy + Math.sin(a + 0.16) * len;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + x2) / 2 - Math.sin(a) * w, (y1 + y2) / 2 + Math.cos(a) * w, x2, y2);
      ctx.quadraticCurveTo(cx + Math.cos(a) * len * 0.82, cy + Math.sin(a) * len * 0.82, x3, y3);
      ctx.quadraticCurveTo((x1 + x3) / 2 + Math.sin(a) * w, (y1 + y3) / 2 - Math.cos(a) * w, x1, y1);
      ctx.fillStyle = inner ? (i % 2 ? '#E8B060' : '#D89A44') : (i % 2 ? '#B9762C' : '#A76A24');
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,55,20,0.38)';
      ctx.lineWidth = 0.05;
      ctx.stroke();
    }
  }
  // face frame
  ctx.fillStyle = alpha(lighten(look.pal[0], 0.16), 0.98);
  ellipse(ctx, cx, cy + r * 0.06, r * 1.06, r * 1.02, 0);
  ctx.fill();
  ctx.restore();
}

function drawPaws(ctx, box, look, rand, big) {
  const white = look.pal[1];
  ctx.save();
  for (const dir of [-1, 1]) {
    const x = box.x0 + box.w * (0.5 + dir * 0.30);
    const y = box.y0 + box.h * (big ? 0.62 : 0.58) + box.h * (big ? 0.54 : 0.58) - 0.16;
    ctx.fillStyle = white;
    ctx.strokeStyle = alpha(look.pal[2], 0.35);
    ctx.lineWidth = 0.05;
    ellipse(ctx, x, y, big ? 0.42 : 0.34, big ? 0.26 : 0.20, 0);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = alpha(look.pal[2], 0.45);
    ctx.lineWidth = 0.035;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 0.10, y + 0.02);
      ctx.lineTo(x + i * 0.10, y + 0.16);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawFace(ctx, look, head, opts = {}) {
  const { cx, cy, r } = head;
  const ink = darken(look.pal[2], 0.15);
  const white = '#FFFDF8';
  const eye = look.eye || 'round';
  const eyeR = r * 0.215;
  const dx = r * 0.44;
  const ey = cy - r * 0.08;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // a soft light mask keeps fur patches from swallowing the face
  const faceMask = ctx.createRadialGradient(cx, cy + r * 0.02, r * 0.12, cx, cy + r * 0.02, r * 1.06);
  faceMask.addColorStop(0, alpha(lighten(look.pal[0], 0.04), 0.95));
  faceMask.addColorStop(0.62, alpha(lighten(look.pal[0], 0.04), 0.86));
  faceMask.addColorStop(0.88, alpha(lighten(look.pal[0], 0.04), 0.45));
  faceMask.addColorStop(1, alpha(lighten(look.pal[0], 0.04), 0));
  ctx.fillStyle = faceMask;
  ellipse(ctx, cx, cy + r * 0.02, r * 1.02, r * 0.98, 0);
  ctx.fill();

  // muzzle
  ctx.fillStyle = alpha(lighten(look.pal[1], 0.15), 0.92);
  ellipse(ctx, cx, cy + r * 0.34, r * 0.52, r * 0.34, 0);
  ctx.fill();

  // eyes
  for (const dir of [-1, 1]) {
    const x = cx + dir * dx;
    if (eye === 'happy') {
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.05, r * 0.075);
      ctx.beginPath();
      ctx.arc(x, ey + r * 0.05, eyeR * 0.9, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else if (eye === 'sleepy') {
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.05, r * 0.07);
      ctx.beginPath();
      ctx.moveTo(x - eyeR * 0.75, ey);
      ctx.quadraticCurveTo(x, ey + r * 0.10, x + eyeR * 0.75, ey);
      ctx.stroke();
    } else {
      // round / star / wink
      if (eye === 'wink' && dir > 0) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = Math.max(0.05, r * 0.07);
        ctx.beginPath();
        ctx.arc(x, ey + r * 0.02, eyeR * 0.8, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      } else {
        ctx.fillStyle = ink;
        ellipse(ctx, x, ey, eyeR, eyeR * 1.12, 0);
        ctx.fill();
        // iris
        ctx.fillStyle = look.pal[3] ? alpha(look.pal[3], 0.85) : alpha('#8FD9FF', 0.9);
        ellipse(ctx, x, ey + eyeR * 0.12, eyeR * 0.62, eyeR * 0.72, 0);
        ctx.fill();
        ctx.fillStyle = ink;
        ellipse(ctx, x, ey + eyeR * 0.1, eyeR * 0.30, eyeR * 0.48, 0);
        ctx.fill();
        ctx.fillStyle = white;
        ellipse(ctx, x - eyeR * 0.30, ey - eyeR * 0.34, eyeR * 0.26, eyeR * 0.28, 0);
        ctx.fill();
        if (eye === 'star') {
          ctx.fillStyle = alpha('#FFFFFF', 0.95);
          ctx.beginPath();
          const sx = x + eyeR * 0.28, sy = ey - eyeR * 0.05, sz = eyeR * 0.22;
          ctx.moveTo(sx, sy - sz);
          ctx.quadraticCurveTo(sx + sz * 0.2, sy - sz * 0.2, sx + sz, sy);
          ctx.quadraticCurveTo(sx + sz * 0.2, sy + sz * 0.2, sx, sy + sz);
          ctx.quadraticCurveTo(sx - sz * 0.2, sy + sz * 0.2, sx - sz, sy);
          ctx.quadraticCurveTo(sx - sz * 0.2, sy - sz * 0.2, sx, sy - sz);
          ctx.fill();
        }
      }
    }
  }

  // nose
  const ny = cy + r * 0.26;
  ctx.fillStyle = '#E8788F';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.10, ny);
  ctx.quadraticCurveTo(cx, ny + r * 0.11, cx + r * 0.10, ny);
  ctx.quadraticCurveTo(cx, ny - r * 0.05, cx - r * 0.10, ny);
  ctx.fill();

  // mouth
  const my = cy + r * 0.40;
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(0.035, r * 0.045);
  ctx.beginPath();
  if (look.mouth === 'open') {
    ctx.fillStyle = alpha('#7A3A44', 0.9);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.16, my);
    ctx.quadraticCurveTo(cx, my + r * 0.28, cx + r * 0.16, my);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FF97A8';
    ellipse(ctx, cx, my + r * 0.13, r * 0.09, r * 0.07, 0);
    ctx.fill();
  } else {
    ctx.moveTo(cx - r * 0.14, my);
    ctx.quadraticCurveTo(cx - r * 0.07, my + r * 0.13, cx, my + r * 0.02);
    ctx.quadraticCurveTo(cx + r * 0.07, my + r * 0.13, cx + r * 0.14, my);
    ctx.stroke();
  }

  // blush
  ctx.fillStyle = alpha('#FF8FA8', 0.35);
  for (const dir of [-1, 1]) {
    ellipse(ctx, cx + dir * r * 0.62, cy + r * 0.24, r * 0.16, r * 0.09, 0);
    ctx.fill();
  }

  // whiskers
  ctx.strokeStyle = alpha('#4A2A22', 0.42);
  ctx.lineWidth = Math.max(0.025, r * 0.032);
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const y = cy + r * (0.10 + i * 0.11);
      ctx.beginPath();
      ctx.moveTo(cx + dir * r * 0.50, y);
      ctx.quadraticCurveTo(cx + dir * r * 0.82, y - r * 0.02, cx + dir * r * 1.15, y - r * (0.06 + i * 0.03));
      ctx.stroke();
    }
  }

  // cheetah tear marks
  if (look.tear) {
    ctx.strokeStyle = alpha('#241B12', 0.95);
    ctx.lineWidth = r * 0.10;
    ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * r * 0.30, cy + r * 0.06);
      ctx.quadraticCurveTo(cx + dir * r * 0.45, cy + r * 0.40, cx + dir * r * 0.34, cy + r * 0.66);
      ctx.stroke();
    }
  }

  // forehead tabby marks for striped cats
  if (look.pattern === 'tabby' || look.pattern === 'tiger') {
    ctx.strokeStyle = alpha(darken(look.pal[2], 0.1), 0.55);
    ctx.lineWidth = r * 0.055;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * r * 0.20, cy - r * 0.52);
      ctx.lineTo(cx + i * r * 0.26, cy - r * 0.25);
      ctx.stroke();
    }
  }

  // big cats: a stronger chin
  if (look.big) {
    ctx.strokeStyle = alpha(ink, 0.5);
    ctx.lineWidth = r * 0.04;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.22, cy + r * 0.60);
    ctx.quadraticCurveTo(cx, cy + r * 0.72, cx + r * 0.22, cy + r * 0.60);
    ctx.stroke();
  }
  ctx.restore();
}

/* --------------------------------------------------------------- main */
export function catHead(cells, look) {
  const big = Boolean(look.big);
  const box = bboxOf(cells);
  const head = {
    cx: box.x0 + box.w * 0.5,
    cy: 0,
    r: Math.min(box.w * (big ? 0.31 : 0.42), box.h * (big ? 0.28 : 0.38), big ? 4.2 : 2.35),
  };
  head.cy = box.y0 + head.r * (big ? 0.9 : 0.95) + (big ? 0.3 : 0);
  return { box, head };
}

/** Face on its own, so the board can draw it above the puzzle blocks. */
export function paintFace(ctx, look, head, alphaValue = 1) {
  ctx.save();
  ctx.globalAlpha = alphaValue;
  drawFace(ctx, look, head, {});
  ctx.restore();
}

/**
 * Paint one cat.
 * opts: { cells, look, big, tailSide, seed, bodyAlpha, faceAlpha, showFace }
 * The context must already be scaled so 1 unit = 1 cell.
 */
export function paintCat(ctx, opts) {
  const { cells, look } = opts;
  if (!cells || !cells.length) return null;
  const big = Boolean(opts.big || look.big);
  const box = bboxOf(cells);
  const rand = rng(hash(opts.seed || look.pattern || 'cat'));
  const path = cellPath(cells, 0.30);
  const bodyAlpha = opts.bodyAlpha == null ? 1 : opts.bodyAlpha;

  const head = {
    cx: box.x0 + box.w * 0.5,
    cy: box.y0 + Math.min(box.h * 0.30, big ? 3.6 : 2.35),
    r: Math.min(box.w * (big ? 0.31 : 0.42), box.h * (big ? 0.28 : 0.38), big ? 4.2 : 2.35),
  };
  head.cy = box.y0 + head.r * (big ? 0.9 : 0.95) + (big ? 0.3 : 0);
  ctx.save();
  ctx.globalAlpha = bodyAlpha;

  // shadow
  ctx.fillStyle = 'rgba(60,40,50,0.16)';
  ellipse(ctx, box.x0 + box.w * 0.5, box.y1 + 0.55, box.w * 0.52, 0.34, 0);
  ctx.fill();

  // tail behind everything
  if (look.tail !== 'bob') drawTail(ctx, box, look, opts.tailSide || 'right', rand, big);

  // mane behind the head
  if (look.mane) drawMane(ctx, box, look, head, rand);

  // ---- a proper cartoon cat: an oval body with a round head on top ----
  const bodyCx = box.x0 + box.w * 0.5;
  const bodyCy = box.y0 + box.h * (big ? 0.64 : 0.58);
  const bodyRx = box.w * (big ? 0.43 : 0.58);
  const bodyRy = box.h * (big ? 0.42 : 0.58);

  const drawBody = () => {
    ctx.beginPath();
    ctx.ellipse(bodyCx, bodyCy, bodyRx, bodyRy, 0, 0, TAU);
  };

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  drawBody();
  ctx.fillStyle = bodyGradient(ctx, box, look);
  ctx.fill();
  const bodyBox = {
    x0: bodyCx - bodyRx, y0: bodyCy - bodyRy,
    x1: bodyCx + bodyRx, y1: bodyCy + bodyRy,
    w: bodyRx * 2, h: bodyRy * 2,
  };
  ctx.save();
  drawBody();
  ctx.clip();
  paintPattern(ctx, look, bodyBox, rand);
  const bg = ctx.createRadialGradient(bodyCx - bodyRx * 0.35, bodyCy - bodyRy * 0.55, 0.2, bodyCx, bodyCy, bodyRx * 1.15);
  bg.addColorStop(0, 'rgba(255,255,255,0.34)');
  bg.addColorStop(0.55, 'rgba(255,255,255,0.04)');
  bg.addColorStop(1, 'rgba(40,20,30,0.16)');
  ctx.fillStyle = bg;
  ctx.fillRect(box.x0 - 2, box.y0 - 2, box.w + 4, box.h + 4);
  // soft chest
  ctx.fillStyle = alpha(look.pal[1], big ? 0.16 : 0.30);
  ellipse(ctx, bodyCx, bodyCy + bodyRy * 0.30, bodyRx * 0.44, bodyRy * 0.42, 0);
  ctx.fill();
  ctx.restore();
  drawBody();
  ctx.strokeStyle = alpha(darken(look.pal[2], 0.05), 0.70);
  ctx.lineWidth = 0.11;
  ctx.stroke();

  // fur fringe along the body and head handles the soft edge
  if (!opts.simple) {
    const ring = [];
    const steps = 64;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * TAU;
      ring.push([bodyCx + Math.cos(a) * bodyRx, bodyCy + Math.sin(a) * bodyRy]);
    }
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * TAU;
      const x = bodyCx + Math.cos(a) * bodyRx;
      const y = bodyCy + Math.sin(a) * bodyRy;
      const len = 0.10 + rand() * 0.16;
      ctx.strokeStyle = alpha(rand() > 0.5 ? lighten(look.pal[0], 0.30) : darken(look.pal[0], 0.12), 0.40);
      ctx.lineWidth = 0.045 + rand() * 0.03;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
  }

  if (big) {
    // a big cat needs front legs and haunches under the body
    for (const dir of [-1, 1]) {
      const lx = bodyCx + dir * bodyRx * 0.46;
      const ly = bodyCy + bodyRy * 0.28;
      const lw = bodyRx * 0.30;
      const lh = bodyRy * 0.78;
      ctx.fillStyle = bodyGradient(ctx, box, look);
      ctx.strokeStyle = alpha(darken(look.pal[2], 0.05), 0.55);
      ctx.lineWidth = 0.09;
      ctx.beginPath();
      ctx.roundRect(lx - lw / 2, ly, lw, lh, lw * 0.45);
      ctx.fill();
      ctx.stroke();
      // paw
      ctx.fillStyle = lighten(look.pal[1], 0.05);
      ellipse(ctx, lx, ly + lh - lw * 0.18, lw * 0.62, lw * 0.42, 0);
      ctx.fill();
      ctx.strokeStyle = alpha(look.pal[2], 0.4);
      ctx.lineWidth = 0.05;
      ctx.stroke();
      ctx.strokeStyle = alpha(look.pal[2], 0.45);
      ctx.lineWidth = 0.035;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(lx + i * lw * 0.16, ly + lh - lw * 0.28);
        ctx.lineTo(lx + i * lw * 0.16, ly + lh - lw * 0.02);
        ctx.stroke();
      }
    }
    // haunches at the sides of the body
    for (const dir of [-1, 1]) {
      ctx.fillStyle = alpha(darken(look.pal[0], 0.06), 0.55);
      ellipse(ctx, bodyCx + dir * bodyRx * 0.72, bodyCy + bodyRy * 0.30, bodyRx * 0.24, bodyRy * 0.27, 0);
      ctx.fill();
    }
  }

  // paws peeking under the body
  if (!big) drawPaws(ctx, box, look, rand, big);

  // ears (behind the head fill but above the body edge)
  drawEars(ctx, box, look, head);

  // head base to unify pattern + face (big cats get a broader skull)
  const headRx = head.r * (big ? 1.14 : 1.02);
  const headRy = head.r * (big ? 0.96 : 0.98);
  ctx.fillStyle = look.pal[0];
  ellipse(ctx, head.cx, head.cy, headRx, headRy, 0);
  ctx.fill();
  // head pattern
  ctx.save();
  ellipse(ctx, head.cx, head.cy, headRx, headRy, 0);
  ctx.clip();
  paintPattern(ctx, look, { ...box, y0: head.cy - head.r, y1: head.cy + head.r, h: head.r * 2, w: head.r * 2, x0: head.cx - head.r, x1: head.cx + head.r }, rand, true);
  const hg = ctx.createRadialGradient(head.cx - head.r * 0.3, head.cy - head.r * 0.4, 0.1, head.cx, head.cy, head.r * 1.2);
  hg.addColorStop(0, 'rgba(255,255,255,0.30)');
  hg.addColorStop(1, 'rgba(30,15,20,0.06)');
  ctx.fillStyle = hg;
  ctx.fillRect(head.cx - head.r, head.cy - head.r, head.r * 2, head.r * 2);
  ctx.restore();

  // cheek fur gives the big cats a wider, less round face
  if (big) {
    ctx.strokeStyle = alpha(darken(look.pal[2], 0.02), 0.45);
    ctx.lineWidth = 0.05;
    for (const dir of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(head.cx + dir * headRx * 0.92, head.cy + head.r * (0.06 + i * 0.16));
        ctx.lineTo(head.cx + dir * headRx * (1.16 + Math.abs(i) * 0.03), head.cy + head.r * (0.02 + i * 0.20));
        ctx.stroke();
      }
    }
  }

  // head outline: the top arc only, so the chin stays open
  ctx.strokeStyle = alpha(darken(look.pal[2], 0.05), 0.68);
  ctx.lineWidth = 0.10;
  ctx.beginPath();
  ctx.ellipse(head.cx, head.cy, headRx, headRy, 0, Math.PI * 0.95, Math.PI * 2.05);
  ctx.stroke();
  if (look.mane) {
    ctx.strokeStyle = alpha('#7A4A1E', 0.50);
    ctx.lineWidth = 0.07;
    ellipse(ctx, head.cx, head.cy, head.r * 1.05, head.r * 1.02, 0);
    ctx.stroke();
  }

  // face last (also above the puzzle blocks when the caller draws it again)
  if (opts.showFace !== false) {
    ctx.globalAlpha = opts.faceAlpha == null ? bodyAlpha : opts.faceAlpha;
    drawFace(ctx, look, head, opts);
    // face outline so it survives on top of blocks
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  return { box, head };
}

/** Silhouette used for catalogue cards (the baby/sitting pose or a big-cat blob). */
export function thumbCells(big = false) {
  return big
    ? [[0, 1], [1, 0], [1, 1], [2, 1], [3, 0], [3, 1], [4, 1], [4, 2], [5, 1], [5, 2], [5, 3], [0, 2], [1, 2], [2, 2], [3, 2], [4, 3], [5, 4], [4, 4], [3, 4], [2, 3], [1, 3], [0, 3], [0, 4], [1, 4]]
    : [[0, 1], [1, 0], [1, 1], [2, 1], [3, 1], [4, 0], [4, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [1, 4], [2, 4], [3, 4]];
}
