/**
 * Board renderer. Everything is drawn in board units and scaled by `cell`,
 * so the same code draws a 9x10 kitten and a 13x11 lion board.
 *
 * Two grids live here:
 *   - the logical grid (one cell per puzzle square) — hit testing, pieces,
 *     magnet snaps and the tray all use it, unchanged;
 *   - the 4x4 sub-pixel grid inside every cell — pieces are painted as fine
 *     pixel tiles and the cat silhouette is shaped at that resolution, so the
 *     play grid stays as easy to use as before while the picture is a real
 *     dot-art cat.
 */
import { lighten, darken, mix, alpha, bboxOf } from './art.js';
import {
  drawPixelCat, drawFaceHint, makeSubFur, shapeOf, drawShapeFill,
  drawShapeOutline, SUB,
} from './pixelcat.js';
import { CAT_ART } from '../../data/stages.js';

export const BLOCK_COLORS = ['#FFC22E', '#FF8CA8', '#4FC3F7', '#9B7BF5', '#6FD86F', '#FF9E4A'];

const SOCKET_INSET = 0.020;

/* ---------------------------------------------------------------- layout */
/**
 * The board is meant to feel big and wide: a 9x10 stage no longer stops at a
 * 33px cell.  The cell is snapped so one sub-pixel is a whole number of
 * device pixels, which keeps the 4x4 dot texture crisp on Retina screens.
 */
export function stageLayout(stage, W, H, big, dpr = 1) {
  const pad = 0.34;
  const uw = stage.w + pad * 2;
  const uh = stage.h + pad * 2;
  const cap = big ? 40 : 44;
  const fit = Math.min(cap, (W - 4) / uw, (H - 4) / uh);
  const unit = Math.max(1, Math.floor((fit * dpr) / SUB));
  const cell = Math.max(9, (unit * SUB) / dpr);
  const originX = Math.round((W - stage.w * cell) / 2);
  const originY = Math.round((H - stage.h * cell) / 2);
  return { cell, originX, originY, uw, uh, W, H, pad };
}

export function cellToScreen(layout, x, y) {
  return {
    x: layout.originX + (x + 0.5) * layout.cell,
    y: layout.originY + (y + 0.5) * layout.cell,
  };
}

export function screenToCell(layout, px, py) {
  return {
    x: Math.floor((px - layout.originX) / layout.cell),
    y: Math.floor((py - layout.originY) / layout.cell),
  };
}

/* ---------------------------------------------------------- background */
const PAWS = [];
for (let i = 0; i < 9; i++) {
  PAWS.push({
    x: ((i * 0.618 + 0.13) % 1),
    y: ((i * 0.377 + 0.07) % 1),
    s: 0.6 + ((i * 7) % 4) * 0.18,
    r: (i % 2 ? 1 : -1) * (0.25 + (i % 3) * 0.2),
    a: 0.05 + (i % 3) * 0.015,
  });
}

function paw(ctx, x, y, s, rot, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(0, 0.28 * s, 0.42 * s, 0.36 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const toes = [[-0.42, -0.18], [-0.14, -0.38], [0.16, -0.38], [0.44, -0.16]];
  for (const [tx, ty] of toes) {
    ctx.beginPath();
    ctx.ellipse(tx * s, ty * s, 0.15 * s, 0.19 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBackground(ctx, W, H, t, theme) {
  const g = ctx.createLinearGradient(0, 0, W * 0.2, H);
  g.addColorStop(0, theme === 'big' ? '#FFE9C8' : '#FFF3D9');
  g.addColorStop(0.45, theme === 'big' ? '#FFD9B8' : '#D9F3FF');
  g.addColorStop(1, '#F7FDFF');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // soft bokeh
  const blobs = [
    [0.12, 0.14, 0.16, '255,255,255'], [0.86, 0.10, 0.12, '255,255,255'],
    [0.05, 0.55, 0.10, '255,236,200'], [0.92, 0.62, 0.13, '200,240,255'],
    [0.5, 0.96, 0.20, '255,255,255'],
  ];
  for (const [bx, by, br, col] of blobs) {
    const rg = ctx.createRadialGradient(bx * W, by * H, 1, bx * W, by * H, br * Math.max(W, H));
    rg.addColorStop(0, `rgba(${col},0.45)`);
    rg.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  }
  for (const p of PAWS) {
    const sway = Math.sin(t * 0.0002 + p.x * 12) * 6;
    paw(ctx, p.x * W + sway, p.y * H, Math.max(W, H) * 0.035 * p.s, p.r, `rgba(120,95,80,${p.a})`);
  }
  // sparkles
  for (let i = 0; i < 12; i++) {
    const x = ((i * 0.587 + t * 0.000008) % 1) * W;
    const y = ((i * 0.331 + 0.07) % 1) * H;
    const a = 0.18 + 0.22 * Math.abs(Math.sin(t * 0.0012 + i));
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ----------------------------------------------------------- grid paths */
/** Union path of rounded cells (used for ghost previews and piece shadows). */
function cellsPathOf(cells, inset = 0, radius = 0.16) {
  const set = new Set(cells.map(([x, y]) => x + ',' + y));
  const p = new Path2D();
  const r = radius;
  const [i0, i1] = [inset, 1 - inset];
  for (const [x, y] of cells) {
    const L = set.has(x - 1 + ',' + y), R = set.has(x + 1 + ',' + y);
    const U = set.has(x + ',' + (y - 1)), D = set.has(x + ',' + (y + 1));
    const rtl = !L && !U ? r : 0, rtr = !R && !U ? r : 0;
    const rbr = !R && !D ? r : 0, rbl = !L && !D ? r : 0;
    const x0 = x + i0, y0 = y + i0, x1 = x + i1, y1 = y + i1;
    p.moveTo(x0 + rtl, y0);
    p.lineTo(x1 - rtr, y0);
    if (rtr) p.arcTo(x1, y0, x1, y0 + rtr, rtr);
    p.lineTo(x1, y1 - rbr);
    if (rbr) p.arcTo(x1, y1, x1 - rbr, y1, rbr);
    p.lineTo(x0 + rbl, y1);
    if (rbl) p.arcTo(x0, y1, x0, y1 - rbl, rbl);
    p.lineTo(x0, y0 + rtl);
    if (rtl) p.arcTo(x0, y0, x0 + rtl, y0, rtl);
    p.closePath();
  }
  return p;
}

/* --------------------------------------------------------------- board */
function drawPlate(ctx, stage, a) {
  if (a <= 0.01) return;
  const pad = 0.30;
  const x = -pad, y = -pad;
  const w = stage.w + pad * 2, h = stage.h + pad * 2;
  ctx.save();
  ctx.globalAlpha = a;
  // soft drop shadow (no blur: we are inside the cell transform)
  ctx.fillStyle = 'rgba(122,82,44,0.15)';
  ctx.beginPath();
  ctx.roundRect(x - 0.05, y + 0.10, w + 0.10, h + 0.10, 0.46);
  ctx.fill();
  // plate face
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#FFFBF2');
  g.addColorStop(1, '#FFE9CC');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 0.44);
  ctx.fill();
  ctx.strokeStyle = 'rgba(206,163,112,0.80)';
  ctx.lineWidth = 0.05;
  ctx.stroke();
  // top highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  ctx.roundRect(x + 0.06, y + 0.06, w - 0.12, h - 0.12, 0.40);
  ctx.stroke();
  ctx.restore();
}

/**
 * Recessed sockets + the faint 4x4 grid inside each one, then the pastel cat
 * silhouette (shaped at sub-pixel resolution) that tells you what you build.
 */
function drawSockets(ctx, stage, look, seed, a) {
  if (a <= 0.01) return;
  const shape = shapeOf(stage.cells);
  const { pal, code } = makeSubFur(stage.cells, look, seed, stage.deco);
  const pastel = pal.map((c) => mix(c, '#FFF4E4', 0.38));
  const cells = stage.cells;

  ctx.save();
  ctx.globalAlpha = a;
  // the slot itself is cut to the cat's sub-pixel silhouette, so the board
  // reads as one cat instead of a pile of squares
  const clip = new Path2D();
  for (let sy = 0; sy < shape.H; sy++) {
    for (let sx = 0; sx < shape.W; sx++) {
      if (!shape.at(sx, sy)) continue;
      clip.rect((sx / SUB) + (shape.box.x0), (sy / SUB) + (shape.box.y0), (1 / SUB) + 0.002, (1 / SUB) + 0.002);
    }
  }
  ctx.clip(clip);
  for (const [x, y] of cells) {
    const x0 = x + SOCKET_INSET, y0 = y + SOCKET_INSET, size = 1 - SOCKET_INSET * 2;
    // a pale recessed slot; the cat's own colour goes on top of it
    ctx.fillStyle = 'rgba(255,253,248,0.9)';
    ctx.beginPath();
    ctx.roundRect(x0, y0, size, size, 0.12);
    ctx.fill();
    const g = ctx.createLinearGradient(0, y0, 0, y0 + size);
    g.addColorStop(0, 'rgba(110,70,40,0.13)');
    g.addColorStop(0.22, 'rgba(110,70,40,0.0)');
    g.addColorStop(1, 'rgba(255,255,255,0.20)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x0, y0, size, size, 0.12);
    ctx.fill();
  }
  // the cat itself, in pale fur, shaped at 4x sub-pixel resolution; a one-dot
  // bevel (light on top, shade at the bottom) keeps it feeling recessed
  drawShapeFill(ctx, shape, (u, v, sx, sy) => {
    const ci = code(u, v) >> 3;
    let d = 0;
    if (!shape.at(sx, sy - 1)) d += 1;
    if (!shape.at(sx, sy + 1)) d -= 1;
    return pastel[ci * 8 + Math.max(0, Math.min(4, 2 + d))];
  }, 1);

  // faint 4x4 dot grid inside every socket: the "1 cell = 4x4 pixels" cue
  ctx.strokeStyle = 'rgba(150,110,65,0.17)';
  ctx.lineWidth = 0.012;
  ctx.beginPath();
  for (const [x, y] of cells) {
    for (let i = 1; i < SUB; i++) {
      const t = i / SUB;
      ctx.moveTo(x + t, y + 0.04);
      ctx.lineTo(x + t, y + 0.96);
      ctx.moveTo(x + 0.04, y + t);
      ctx.lineTo(x + 0.96, y + t);
    }
  }
  ctx.stroke();
  ctx.restore();
}

/** Cell seams: only where two playable cells touch, so the grid reads fast. */
function drawSeams(ctx, cells, a) {
  if (a <= 0.01) return;
  const set = new Set(cells.map(([x, y]) => x + ',' + y));
  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = 'rgba(140,94,52,0.46)';
  ctx.lineWidth = 0.042;
  ctx.beginPath();
  for (const [x, y] of cells) {
    if (set.has(x + 1 + ',' + y)) { ctx.moveTo(x + 1, y + SOCKET_INSET); ctx.lineTo(x + 1, y + 1 - SOCKET_INSET); }
    if (set.has(x + ',' + (y + 1))) { ctx.moveTo(x + SOCKET_INSET, y + 1); ctx.lineTo(x + 1 - SOCKET_INSET, y + 1); }
  }
  ctx.stroke();
  ctx.restore();
}

/** Thick pixel silhouette outline — this is what tells you where the cat is. */
function drawBoardOutline(ctx, stage, a) {
  if (a <= 0.01) return;
  const shape = shapeOf(stage.cells);
  drawShapeOutline(ctx, shape, { alpha: a, rim: 1, haloAlpha: 0.40 });
}

/* --------------------------------------------------------------- pieces */
/**
 * One logical cell rendered as 4x4 fine dots: a soft top-to-bottom gradient,
 * a highlight row, a lifted left edge and a hairline joint between the dots.
 * Cached per colour so a frame only blits.
 */
const tileCache = new Map();
function blockTexture(color) {
  const hit = tileCache.get(color);
  if (hit) return hit;
  const N = 64;
  const u = N / SUB;
  const cv = document.createElement('canvas');
  cv.width = N; cv.height = N;
  const g = cv.getContext('2d');
  // base + joint colour
  g.fillStyle = mix(color, '#4A2A18', 0.30);
  g.fillRect(0, 0, N, N);
  for (let sy = 0; sy < SUB; sy++) {
    for (let sx = 0; sx < SUB; sx++) {
      const edge = (sx + sy) / (SUB * 2 - 2);         // 0 top-left .. 1 bottom-right
      let t = 0.20 - edge * 0.52;
      if (sy === 0) t += 0.20;
      if (sx === 0) t += 0.10;
      if (sy === SUB - 1) t -= 0.10;
      t += (((sx * 7 + sy * 13) % 5) - 2) * 0.012;
      g.fillStyle = t >= 0 ? mix(color, '#FFFDF6', t) : mix(color, '#3A2010', -t);
      const gap = 1.3;
      g.fillRect(Math.round(sx * u + gap), Math.round(sy * u + gap), Math.round(u - gap * 2), Math.round(u - gap * 2));
    }
  }
  if (tileCache.size > 40) tileCache.delete(tileCache.keys().next().value);
  tileCache.set(color, cv);
  return cv;
}

function drawBlock(ctx, x, y, color) {
  const inset = 0.028;
  const tex = blockTexture(color);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tex, x + inset, y + inset, 1 - inset * 2, 1 - inset * 2);
  ctx.imageSmoothingEnabled = true;
  // thin rim keeps each logical cell readable while the dots stay fine
  ctx.strokeStyle = 'rgba(80,45,30,0.18)';
  ctx.lineWidth = 0.016;
  ctx.beginPath();
  ctx.roundRect(x + inset, y + inset, 1 - inset * 2, 1 - inset * 2, 0.05);
  ctx.stroke();
}

function drawPiece(ctx, cells, color, opts = {}) {
  if (!cells.length) return;
  const a = opts.alpha == null ? 1 : opts.alpha;
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = a;
  if (opts.lift) ctx.translate(0, -0.16);
  if (opts.scale && opts.scale !== 1) {
    const b = bboxOf(cells);
    const cx = b.x0 + b.w / 2, cy = b.y0 + b.h / 2;
    ctx.translate(cx, cy);
    ctx.scale(opts.scale, opts.scale);
    ctx.translate(-cx, -cy);
  }
  // soft shadow
  ctx.save();
  ctx.globalAlpha = 0.18 * a;
  ctx.fillStyle = '#3A2020';
  ctx.translate(0, opts.shadow === false ? 0.1 : 0.17);
  ctx.fill(cellsPathOf(cells, 0.02, 0.14));
  ctx.restore();

  for (const [x, y] of cells) drawBlock(ctx, x, y, color);
  // piece rim: dark seam outside, white bevel just inside
  ctx.strokeStyle = alpha(darken(color, 0.5), 0.5);
  ctx.lineWidth = 0.055;
  ctx.stroke(cellsPathOf(cells, 0.012, 0.10));
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 0.026;
  ctx.stroke(cellsPathOf(cells, 0.062, 0.08));
  ctx.restore();
}

function drawGhost(ctx, cells, ok, t, magnet) {
  if (!cells || !cells.length) return;
  const path = cellsPathOf(cells, 0.02, 0.15);
  ctx.save();
  if (ok) {
    const pulse = 0.55 + 0.2 * Math.sin(t * 0.008);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#A9F0BC';
    ctx.fill(path);
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = '#1E8A46';
    ctx.lineWidth = 0.075;
    ctx.stroke(path);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 0.16;
    ctx.globalAlpha = 0.5;
    ctx.stroke(path);
    if (magnet) {
      // little magnet ticks at the corners of the snapped landing zone
      const b = bboxOf(cells);
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#1E8A46';
      ctx.lineWidth = 0.08;
      const L = 0.26;
      const corners = [
        [b.x0, b.y0, 1, 1], [b.x1 + 1, b.y0, -1, 1],
        [b.x0, b.y1 + 1, 1, -1], [b.x1 + 1, b.y1 + 1, -1, -1],
      ];
      for (const [x, y, sx, sy] of corners) {
        ctx.beginPath();
        ctx.moveTo(x - sx * 0.1, y + sy * L);
        ctx.lineTo(x - sx * 0.1, y - sy * 0.1);
        ctx.lineTo(x + sx * L, y - sy * 0.1);
        ctx.stroke();
      }
    }
  } else {
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = 'rgba(255,120,120,0.35)';
    ctx.fill(path);
    ctx.strokeStyle = '#C0392B';
    ctx.lineWidth = 0.06;
    ctx.setLineDash([0.22, 0.16]);
    ctx.stroke(path);
  }
  ctx.restore();
}

function drawGlow(ctx, head, t, color) {
  const g = ctx.createRadialGradient(head.cx, head.cy, head.r * 0.4, head.cx, head.cy, head.r * 2.6);
  g.addColorStop(0, alpha(color, 0.25));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(head.cx - head.r * 3, head.cy - head.r * 3, head.r * 6, head.r * 6);
}

/* ---------------------------------------------------------- art layers */
/**
 * The plate, sockets and silhouette never change during a stage, so they are
 * painted once into an offscreen canvas at exactly device resolution and
 * blitted every frame.  Keeps 60fps even with 1400 sub-pixels on screen.
 */
const boardLayerCache = new Map();
function boardLayer(stage, look, seed, cellPx, big) {
  const key = `${stage.id}|${stage.species}|${look.pattern}|${look.pal?.[0]}|${cellPx}`;
  const hit = boardLayerCache.get(key);
  if (hit) return hit;
  const pad = 0.46;
  const w = Math.ceil((stage.w + pad * 2) * cellPx);
  const h = Math.ceil((stage.h + pad * 2) * cellPx);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.setTransform(cellPx, 0, 0, cellPx, pad * cellPx, pad * cellPx);
  drawPlate(g, stage, 1);
  drawSockets(g, stage, look, seed, 1);
  drawFaceHint(g, stage.cells, stage.deco, look, 0.15);
  drawSeams(g, stage.cells, 1);
  drawBoardOutline(g, stage, 1);
  const layer = { canvas: cv, pad };
  if (boardLayerCache.size > 6) boardLayerCache.delete(boardLayerCache.keys().next().value);
  boardLayerCache.set(key, layer);
  return layer;
}

/** The finished cat, cached at device resolution for the settled state. */
const catLayerCache = new Map();
function catLayer(stage, look, seed, cellPx, big) {
  const key = `${stage.id}|${stage.species}|${look.pattern}|${look.pal?.[0]}|${cellPx}|${big ? 1 : 0}`;
  const hit = catLayerCache.get(key);
  if (hit) return hit;
  const pad = 0.5;
  const w = Math.ceil((stage.w + pad * 2) * cellPx);
  const h = Math.ceil((stage.h + pad * 2) * cellPx);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.setTransform(cellPx, 0, 0, cellPx, pad * cellPx, pad * cellPx);
  drawPixelCat(g, {
    cells: stage.cells, deco: stage.deco, look, seed, big,
    progress: 1, alpha: 1, face: true, outline: true,
  });
  const layer = { canvas: cv, pad };
  if (catLayerCache.size > 8) catLayerCache.delete(catLayerCache.keys().next().value);
  catLayerCache.set(key, layer);
  return layer;
}

/* ---------------------------------------------------------------- stage */
/**
 * state = {
 *   pieces: [{id, cells, color, rot, flip, at}],
 *   selectedId, hint:{cells,until}, hover:{cells,ok,x,y,magnet},
 *   hand:{cells,x,y}, reveal: 0..1, big, paused, dpr
 * }
 */
export function drawStage(ctx, W, H, stage, look, state, t) {
  const big = Boolean(state.big);
  const dpr = state.dpr || 1;
  drawBackground(ctx, W, H, t, big ? 'big' : 'stage');
  const layout = stageLayout(stage, W, H, big, dpr);
  const { cell, originX, originY } = layout;
  const cellPx = Math.round(cell * dpr);

  ctx.save();
  ctx.translate(originX, originY);
  ctx.scale(cell, cell);

  const reveal = Math.min(1, Math.max(0, state.reveal || 0));
  // the tray + blocks leave quickly, then the pixel cat pops in
  const play = 1 - Math.min(1, reveal / 0.30);
  const alive = 1 - Math.min(1, reveal / 0.34);
  const seed = stage.id + ':' + (stage.species || '') + ':' + (look.pattern || '');

  // ---- the puzzle tray itself -------------------------------------------
  if (play > 0.01) {
    const layer = boardLayer(stage, look, seed, cellPx, big);
    ctx.save();
    ctx.globalAlpha = play;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(layer.canvas, -layer.pad, -layer.pad, layer.canvas.width / cellPx, layer.canvas.height / cellPx);
    ctx.restore();
  }

  // hint ghost
  if (state.hint && state.hint.cells && (state.hint.until == null || state.hint.until > t)) {
    const a = 0.32 + 0.22 * Math.sin(t * 0.008);
    ctx.save();
    ctx.globalAlpha = a * play;
    ctx.fillStyle = '#FFFFFF';
    ctx.fill(cellsPathOf(state.hint.cells, 0.02, 0.15));
    ctx.strokeStyle = '#FFB300';
    ctx.lineWidth = 0.11;
    ctx.stroke(cellsPathOf(state.hint.cells, 0.02, 0.15));
    ctx.restore();
  }

  // placed pieces dissolve the instant the cat is complete
  if (alive > 0.01) {
    const placed = state.pieces.filter((p) => p.at);
    placed.forEach((piece, i) => {
      const delay = (i / Math.max(1, placed.length)) * 0.05;
      const a = Math.min(1, Math.max(0, (alive - delay) / 0.95));
      if (a <= 0.01) return;
      drawPiece(ctx, piece.placedCells, BLOCK_COLORS[piece.color % BLOCK_COLORS.length], { alpha: a });
    });
  }

  // landing ghost first: the snapped slot stays readable under the held piece
  if (state.hover && state.hover.cells && play > 0.01) {
    drawGhost(ctx, state.hover.cells, state.hover.ok, t, state.hover.magnet);
  }

  // the piece following the finger (lifted above the thumb)
  if (state.hand && state.hand.cells && state.hand.cells.length) {
    const bob = state.hand.held ? -0.20 + 0.05 * Math.sin(t * 0.005) : 0;
    const handCells = state.hand.cells.map(([x, y]) => [x + state.hand.x, y + state.hand.y + bob]);
    // extra shadow so the held piece clearly floats above the board
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#3A2020';
    ctx.translate(0.14, 0.36);
    ctx.fill(cellsPathOf(handCells, 0.03, 0.14));
    ctx.restore();
    drawPiece(ctx, handCells, BLOCK_COLORS[state.hand.color % BLOCK_COLORS.length], {
      alpha: 0.98,
      scale: 1.02,
    });
  }

  // ---- completion: the blocks themselves become the pixel cat -----------
  if (reveal > 0.001) {
    const b = bboxOf(stage.cells);
    const cx = b.x0 + b.w / 2, cy = b.y0 + b.h / 2;
    const progress = Math.max(0, (reveal - 0.04) / 0.86);
    const popScale = 1 + 0.05 * Math.sin(Math.PI * Math.min(1, reveal * 1.02)) - 0.04 * (1 - reveal);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(popScale, popScale);
    ctx.translate(-cx, -cy);
    if (reveal >= 1) {
      // settled: blit the cat painted once at device resolution
      const layer = catLayer(stage, look, seed, cellPx, big);
      ctx.drawImage(layer.canvas, -layer.pad, -layer.pad, layer.canvas.width / cellPx, layer.canvas.height / cellPx);
    } else {
      drawPixelCat(ctx, {
        cells: stage.cells, deco: stage.deco, look, seed, big,
        progress, alpha: 1, face: true, outline: true,
      });
    }
    ctx.restore();
  }

  // completion sparkles
  for (const s of state.sparkles || []) {
    const a = Math.max(0, 1 - s.life / s.max);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = s.color;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    const r = s.r * (0.4 + 0.6 * (1 - a));
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.22, -r * 0.22, r, 0);
    ctx.quadraticCurveTo(r * 0.22, r * 0.22, 0, r);
    ctx.quadraticCurveTo(-r * 0.22, r * 0.22, -r, 0);
    ctx.quadraticCurveTo(-r * 0.22, -r * 0.22, 0, -r);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
  return layout;
}

/* -------------------------------------------------------------- thumbs */
export function drawPieceThumb(canvas, piece, colorIndex, dpr = 1) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width / dpr, H = canvas.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const box = bboxOf(piece.cells);
  const pad = 6;
  const cell = Math.min((W - pad * 2) / box.w, (H - pad * 2) / box.h);
  ctx.save();
  ctx.translate((W - box.w * cell) / 2 - box.x0 * cell, (H - box.h * cell) / 2 - box.y0 * cell);
  ctx.scale(cell, cell);
  drawPiece(ctx, piece.cells, BLOCK_COLORS[colorIndex % BLOCK_COLORS.length]);
  ctx.restore();
}

/** Scale a cat to a small canvas, snapped to whole device pixels per dot. */
export function drawCatThumb(canvas, look, big = false, dpr = 1, seed = 'thumb', alphaValue = 1, art = null) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width / dpr, H = canvas.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const source = art || (big ? CAT_ART.big : CAT_ART.house);
  const cells = source.cells;
  const box = bboxOf(cells);
  const uw = box.w + (big ? 0.9 : 0.7);
  const uh = box.h + (big ? 0.8 : 0.7);
  const fit = Math.min(W / uw, H / uh);
  const unit = Math.max(1, Math.floor((fit * dpr) / SUB));
  const cell = (unit * SUB) / dpr;
  ctx.save();
  ctx.globalAlpha = alphaValue;
  ctx.translate((W - box.w * cell) / 2 - box.x0 * cell, (H - box.h * cell) / 2 - box.y0 * cell);
  ctx.scale(cell, cell);
  drawPixelCat(ctx, {
    cells, deco: source.deco, look, big, seed,
    progress: 1, alpha: 1, face: true, outline: true, stagger: false,
  });
  ctx.restore();
}
