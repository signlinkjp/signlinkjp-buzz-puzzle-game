/**
 * Board renderer. Everything is drawn in board units and scaled by `cell`,
 * so the same code draws an 8x10 kitten and a 12x13 lion board.
 *
 * Play view: the puzzle grid is the star — every playable cell is a crisp,
 * slightly recessed socket with a thick outer contour, and the cat is only a
 * faint watermark inside the cells. On completion the sockets and blocks melt
 * away and the painted cat takes over.
 */
import { lighten, darken, mix, alpha, bboxOf } from './art.js';
import { drawPixelCat, drawFaceHint, makeFurFn } from './pixelcat.js';
import { CAT_ART } from '../../data/stages.js';

export const BLOCK_COLORS = ['#FFC22E', '#FF8CA8', '#4FC3F7', '#9B7BF5', '#6FD86F', '#FF9E4A'];

const SOCKET_INSET = 0.018;

/* ---------------------------------------------------------------- layout */
export function stageLayout(stage, W, H, big) {
  const pad = big ? 0.5 : 0.55;
  const uw = stage.w + pad * 2;
  const uh = stage.h + pad * 2;
  const cap = big ? 32 : 33;
  const cell = Math.max(11, Math.min(cap, (W - 12) / uw, (H - 12) / uh));
  const originX = (W - stage.w * cell) / 2;
  const originY = (H - stage.h * cell) / 2;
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

/** Only the outer contour of the polyomino (no inner cell seams). */
function boundaryPathOf(cells, radius = 0.22) {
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

/* --------------------------------------------------------------- board */
function drawPlate(ctx, stage, a) {
  if (a <= 0.01) return;
  const pad = 0.4;
  const x = -pad, y = -pad;
  const w = stage.w + pad * 2, h = stage.h + pad * 2;
  ctx.save();
  ctx.globalAlpha = a;
  // soft drop shadow (no blur: we are inside the cell transform)
  ctx.fillStyle = 'rgba(122,82,44,0.16)';
  ctx.beginPath();
  ctx.roundRect(x - 0.06, y + 0.12, w + 0.12, h + 0.12, 0.52);
  ctx.fill();
  // plate face
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(1, '#FFF3E0');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 0.48);
  ctx.fill();
  ctx.strokeStyle = 'rgba(214,175,124,0.75)';
  ctx.lineWidth = 0.05;
  ctx.stroke();
  // top highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  ctx.roundRect(x + 0.07, y + 0.07, w - 0.14, h - 0.14, 0.42);
  ctx.stroke();
  ctx.restore();
}

function drawSockets(ctx, cells, look, seed, a) {
  if (a <= 0.01) return;
  const fur = makeFurFn(cells, look, seed);
  ctx.save();
  ctx.globalAlpha = a;
  for (const [x, y] of cells) {
    const x0 = x + SOCKET_INSET, y0 = y + SOCKET_INSET, size = 1 - SOCKET_INSET * 2;
    // pastel fur colour so the finished cat is legible before it exists
    ctx.fillStyle = mix(fur(x, y), '#FFFFFF', 0.52);
    ctx.beginPath();
    ctx.roundRect(x0, y0, size, size, 0.14);
    ctx.fill();
    // recess: shaded top, lit bottom
    const g = ctx.createLinearGradient(0, y0, 0, y0 + size);
    g.addColorStop(0, 'rgba(110,70,40,0.20)');
    g.addColorStop(0.22, 'rgba(110,70,40,0.01)');
    g.addColorStop(1, 'rgba(255,255,255,0.22)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x0, y0, size, size, 0.14);
    ctx.fill();
    // crisp inner bevel
    ctx.strokeStyle = 'rgba(120,80,45,0.22)';
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.moveTo(x0 + 0.13, y0 + 0.02);
    ctx.lineTo(x0 + size - 0.13, y0 + 0.02);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(x0 + 0.13, y0 + size - 0.02);
    ctx.lineTo(x0 + size - 0.13, y0 + size - 0.02);
    ctx.stroke();
    // rim
    ctx.strokeStyle = 'rgba(160,115,65,0.26)';
    ctx.lineWidth = 0.018;
    ctx.beginPath();
    ctx.roundRect(x0, y0, size, size, 0.14);
    ctx.stroke();
  }
  ctx.restore();
}

/** Cell seams: only where two playable cells touch, so the grid reads fast. */
function drawSeams(ctx, cells, a) {
  if (a <= 0.01) return;
  const set = new Set(cells.map(([x, y]) => x + ',' + y));
  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = 'rgba(150,105,60,0.30)';
  ctx.lineWidth = 0.030;
  ctx.beginPath();
  for (const [x, y] of cells) {
    if (set.has(x + 1 + ',' + y)) { ctx.moveTo(x + 1, y + SOCKET_INSET); ctx.lineTo(x + 1, y + 1 - SOCKET_INSET); }
    if (set.has(x + ',' + (y + 1))) { ctx.moveTo(x + SOCKET_INSET, y + 1); ctx.lineTo(x + 1 - SOCKET_INSET, y + 1); }
  }
  ctx.stroke();
  ctx.restore();
}

/** Thick silhouette outline — this is what tells you where the board is. */
function drawOutline(ctx, cells, a) {
  if (a <= 0.01) return;
  const path = boundaryPathOf(cells, 0.22);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 0.13;
  ctx.stroke(path);
  ctx.strokeStyle = '#A96F35';
  ctx.lineWidth = 0.06;
  ctx.stroke(path);
  ctx.strokeStyle = 'rgba(255,236,196,0.55)';
  ctx.lineWidth = 0.03;
  ctx.stroke(path);
  ctx.restore();
}

/* --------------------------------------------------------------- pieces */
function drawBlock(ctx, x, y, color) {
  const inset = 0.03;
  const cx = x + inset, cy = y + inset, cw = 1 - inset * 2;
  const g = ctx.createLinearGradient(0, cy, 0, cy + cw);
  g.addColorStop(0, lighten(color, 0.27));
  g.addColorStop(0.46, color);
  g.addColorStop(1, darken(color, 0.22));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, cw, 0.14);
  ctx.fill();

  // glossy top edge
  ctx.fillStyle = 'rgba(255,255,255,0.46)';
  ctx.beginPath();
  ctx.roundRect(cx + 0.11, cy + 0.09, cw - 0.22, 0.15, 0.07);
  ctx.fill();
  // bottom shade that seats the tile
  const sg = ctx.createLinearGradient(0, cy + cw * 0.6, 0, cy + cw);
  sg.addColorStop(0, 'rgba(60,30,20,0)');
  sg.addColorStop(1, 'rgba(60,30,20,0.22)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.roundRect(cx, cy + cw * 0.56, cw, cw * 0.44, 0.1);
  ctx.fill();
  // seam between two blocks of the same piece
  ctx.strokeStyle = 'rgba(80,45,30,0.26)';
  ctx.lineWidth = 0.024;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, cw, 0.14);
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
  ctx.stroke(cellsPathOf(cells, 0.015, 0.14));
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 0.03;
  ctx.stroke(cellsPathOf(cells, 0.075, 0.11));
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

function drawStageFaceHint(ctx, stage, look, a) {
  if (a <= 0.01) return;
  drawFaceHint(ctx, stage.cells, stage.deco, look, a);
}

function drawGlow(ctx, head, t, color) {
  const g = ctx.createRadialGradient(head.cx, head.cy, head.r * 0.4, head.cx, head.cy, head.r * 2.6);
  g.addColorStop(0, alpha(color, 0.25));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(head.cx - head.r * 3, head.cy - head.r * 3, head.r * 6, head.r * 6);
}

/* ---------------------------------------------------------------- stage */
/**
 * state = {
 *   pieces: [{id, cells, color, rot, flip, at}],
 *   selectedId, hint:{cells,until}, hover:{cells,ok,x,y,magnet},
 *   hand:{cells,x,y}, reveal: 0..1, big, paused:boolean, art:{canvas,uw,uh,left,top}
 * }
 */
export function drawStage(ctx, W, H, stage, look, state, t) {
  const big = Boolean(state.big);
  drawBackground(ctx, W, H, t, big ? 'big' : 'stage');
  const layout = stageLayout(stage, W, H, big);
  const { cell, originX, originY } = layout;

  ctx.save();
  ctx.translate(originX, originY);
  ctx.scale(cell, cell);

  const reveal = Math.min(1, Math.max(0, state.reveal || 0));
  // the tray + blocks leave quickly, then the pixel cat pops in
  const play = 1 - Math.min(1, reveal / 0.30);
  const alive = 1 - Math.min(1, reveal / 0.34);
  const seed = stage.id + ':' + (stage.species || '') + ':' + (look.pattern || '');

  // ---- the puzzle tray itself -------------------------------------------
  drawPlate(ctx, stage, play);
  drawSockets(ctx, stage.cells, look, seed, play);
  // a whisper of the face on the tray: it tells you where the head goes
  if (play > 0.01) drawStageFaceHint(ctx, stage, look, 0.16 * play);
  drawSeams(ctx, stage.cells, play);
  drawOutline(ctx, stage.cells, play);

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
    drawPixelCat(ctx, {
      cells: stage.cells, deco: stage.deco, look, seed, big,
      progress, alpha: 1, face: true, outline: true,
    });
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
  ctx.translate((W - box.w * cell) / 2, (H - box.h * cell) / 2);
  ctx.scale(cell, cell);
  drawPiece(ctx, piece.cells, BLOCK_COLORS[colorIndex % BLOCK_COLORS.length]);
  ctx.restore();
}

export function drawCatThumb(canvas, look, big = false, dpr = 1, seed = 'thumb', alphaValue = 1, art = null) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width / dpr, H = canvas.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const source = art || (big ? CAT_ART.big : CAT_ART.house);
  const cells = source.cells;
  const box = bboxOf(cells);
  const uw = box.w + (big ? 0.9 : 0.6);
  const uh = box.h + (big ? 0.8 : 0.6);
  const cell = Math.min(W / uw, H / uh);
  ctx.save();
  ctx.translate((W - box.w * cell) / 2 - box.x0 * cell, (H - box.h * cell) / 2 - box.y0 * cell);
  ctx.scale(cell, cell);
  drawPixelCat(ctx, {
    cells, deco: source.deco, look, big, seed,
    progress: 1, alpha: alphaValue, face: true, outline: true, stagger: false,
  });
  ctx.restore();
}
