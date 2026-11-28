/**
 * Board renderer. Everything is drawn in board units and scaled by `cell`,
 * so the same code draws a 5x5 kitten and a 13x14 lion board.
 */
import { paintCat, paintFace, catHead, lighten, darken, alpha, thumbCells, bboxOf } from './art.js';

export const BLOCK_COLORS = ['#FFC93C', '#FF8FB1', '#8FD9FF', '#A78BFA', '#7EE07E', '#FFA45C'];

export function stageLayout(stage, W, H, big) {
  const left = big ? 2.3 : 1.5;
  const right = big ? 2.6 : 2.1;
  const top = big ? 2.1 : 1.6;
  const bottom = big ? 1.0 : 0.7;
  const uw = stage.w + left + right;
  const uh = stage.h + top + bottom;
  const cell = Math.min((W - 12) / uw, (H - 12) / uh);
  const originX = (W - uw * cell) / 2 + left * cell;
  const originY = (H - uh * cell) / 2 + top * cell;
  return { cell, originX, originY, uw, uh, W, H, left, right, top, bottom };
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

/* --------------------------------------------------------------- pieces */
function drawBlock(ctx, x, y, color, t) {
  const inset = 0.035;
  const cx = x + inset, cy = y + inset, cw = 1 - inset * 2;
  const g = ctx.createLinearGradient(0, cy, 0, cy + cw);
  g.addColorStop(0, lighten(color, 0.34));
  g.addColorStop(0.42, color);
  g.addColorStop(1, darken(color, 0.16));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, cw, 0.16);
  ctx.fill();

  // top gloss
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.beginPath();
  ctx.roundRect(cx + 0.13, cy + 0.10, cw - 0.26, 0.16, 0.08);
  ctx.fill();
  // corner sparkle
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(cx + 0.22, cy + 0.28, 0.05, 0.035, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // bottom shade
  const sg = ctx.createLinearGradient(0, cy + cw * 0.62, 0, cy + cw);
  sg.addColorStop(0, 'rgba(70,40,30,0)');
  sg.addColorStop(1, 'rgba(70,40,30,0.12)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.roundRect(cx, cy + cw * 0.58, cw, cw * 0.42, 0.1);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,55,40,0.22)';
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, cw, 0.16);
  ctx.stroke();
}

function cellsPathOf(cells) {
  const set = new Set(cells.map(([x, y]) => x + ',' + y));
  const p = new Path2D();
  const r = 0.18;
  for (const [x, y] of cells) {
    const L = set.has(x - 1 + ',' + y), R = set.has(x + 1 + ',' + y);
    const U = set.has(x + ',' + (y - 1)), D = set.has(x + ',' + (y + 1));
    const rtl = !L && !U ? r : 0, rtr = !R && !U ? r : 0;
    const rbr = !R && !D ? r : 0, rbl = !L && !D ? r : 0;
    p.moveTo(x + 0.03 + rtl, y + 0.03);
    p.lineTo(x + 0.97 - rtr, y + 0.03);
    if (rtr) p.arcTo(x + 0.97, y + 0.03, x + 0.97, y + 0.03 + rtr, rtr);
    p.lineTo(x + 0.97, y + 0.97 - rbr);
    if (rbr) p.arcTo(x + 0.97, y + 0.97, x + 0.97 - rbr, y + 0.97, rbr);
    p.lineTo(x + 0.03 + rbl, y + 0.97);
    if (rbl) p.arcTo(x + 0.03, y + 0.97, x + 0.03, y + 0.97 - rbl, rbl);
    p.lineTo(x + 0.03, y + 0.03 + rtl);
    if (rtl) p.arcTo(x + 0.03, y + 0.03, x + 0.03 + rtl, y + 0.03, rtl);
    p.closePath();
  }
  return p;
}

function drawPiece(ctx, cells, color, opts = {}) {
  if (!cells.length) return;
  const a = opts.alpha == null ? 1 : opts.alpha;
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = a;
  if (opts.lift) {
    ctx.translate(0, -0.16);
  }
  // soft shadow
  ctx.save();
  ctx.globalAlpha = 0.16 * a;
  ctx.fillStyle = '#3A2020';
  ctx.translate(0, 0.16);
  ctx.fill(cellsPathOf(cells));
  ctx.restore();

  for (const [x, y] of cells) drawBlock(ctx, x, y, color);
  ctx.strokeStyle = alpha(darken(color, 0.4), 0.55);
  ctx.lineWidth = 0.07;
  ctx.stroke(cellsPathOf(cells));
  // crisp top rim
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 0.035;
  ctx.stroke(cellsPathOf(cells));
  ctx.restore();
}

function drawSlots(ctx, cells, t) {
  // Four faint inner ticks per cell: enough to read the grid while solving,
  // invisible once the candy blocks cover the board.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 0.018;
  for (const [x, y] of cells) {
    const g = 0.14;
    ctx.beginPath();
    ctx.moveTo(x + g, y + g); ctx.lineTo(x + 1 - g, y + g);
    ctx.moveTo(x + g, y + 1 - g); ctx.lineTo(x + 1 - g, y + 1 - g);
    ctx.moveTo(x + g, y + g); ctx.lineTo(x + g, y + 1 - g);
    ctx.moveTo(x + 1 - g, y + g); ctx.lineTo(x + 1 - g, y + 1 - g);
    ctx.stroke();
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

/* ---------------------------------------------------------------- stage */
/**
 * state = {
 *   pieces: [{id, cells, color, rot, flip, at}],
 *   occupied:Set, selectedId, hint:{cells,until}, hover:{cells,ok},
 *   reveal: 0..1, big, paused:boolean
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

  const reveal = state.reveal || 0;
  const bodyAlpha = 0.86 + 0.14 * reveal;
  const faceAlpha = Math.max(0, state.faceAlpha == null ? 0.95 : state.faceAlpha) * (0.9 + 0.1 * reveal);

  // full painted cat behind the puzzle (cached bitmap when the caller has one)
  if (state.art && state.art.canvas) {
    ctx.save();
    ctx.globalAlpha = bodyAlpha;
    ctx.drawImage(state.art.canvas, -layout.left, -layout.top, state.art.uw, state.art.uh);
    ctx.restore();
  } else {
    paintCat(ctx, {
      cells: stage.cells,
      look,
      big,
      tailSide: stage.tail,
      seed: stage.id + look.pattern,
      bodyAlpha,
      showFace: false,
    });
  }
  const { head } = catHead(stage.cells, look);
  if (big) drawGlow(ctx, head, t, '#FFD27A');

  // The cat itself is the area guide: no grid is drawn over the fur.

  // hint ghost
  if (state.hint && state.hint.cells && (state.hint.until == null || state.hint.until > t)) {
    const a = 0.35 + 0.25 * Math.sin(t * 0.008);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = '#FFFFFF';
    ctx.fill(cellsPathOf(state.hint.cells));
    ctx.strokeStyle = '#FFB300';
    ctx.lineWidth = 0.12;
    ctx.stroke(cellsPathOf(state.hint.cells));
    ctx.restore();
  }

  // placed pieces
  const blockAlpha = 1 - reveal;
  if (blockAlpha > 0.01) {
    for (const piece of state.pieces) {
      if (!piece.at) continue;
      const cells = piece.placedCells;
      drawPiece(ctx, cells, BLOCK_COLORS[piece.color % BLOCK_COLORS.length], { alpha: blockAlpha });
    }
  }

  // hover preview
  if (state.hover && state.hover.cells) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = state.hover.ok ? '#8CEB9B' : '#FF8A8A';
    ctx.fill(cellsPathOf(state.hover.cells));
    ctx.strokeStyle = state.hover.ok ? '#2E9E4F' : '#C33A3A';
    ctx.lineWidth = 0.09;
    ctx.stroke(cellsPathOf(state.hover.cells));
    ctx.restore();
  }

  // face above the blocks so every cat keeps its expression
  paintFace(ctx, look, head, faceAlpha);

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

export function drawCatThumb(canvas, look, big = false, dpr = 1, seed = 'thumb', alphaValue = 1) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width / dpr, H = canvas.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const cells = thumbCells(big);
  const box = bboxOf(cells);
  const uw = box.w + (big ? 4.4 : 3.2);
  const uh = box.h + (big ? 3.4 : 2.6);
  const cell = Math.min(W / uw, H / uh);
  ctx.save();
  ctx.translate((W - box.w * cell) / 2 + (big ? 0.8 : 0.4) * cell, (H - box.h * cell) / 2 + (big ? 1.8 : 1.2) * cell);
  ctx.scale(cell, cell);
  paintCat(ctx, { cells, look, big, tailSide: 'right', seed, bodyAlpha: alphaValue, simple: true });
  ctx.restore();
}

/** Cache the painted cat (no face) so the 60fps redraw stays cheap. */
export function makeArtCache(stage, look, big, layout, density = 64) {
  const uw = stage.w + layout.left + layout.right;
  const uh = stage.h + layout.top + layout.bottom;
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.ceil(uw * density));
  cv.height = Math.max(2, Math.ceil(uh * density));
  const c = cv.getContext('2d');
  c.scale(density, density);
  c.translate(layout.left, layout.top);
  paintCat(c, {
    cells: stage.cells,
    look,
    big,
    tailSide: stage.tail,
    seed: stage.id + look.pattern,
    bodyAlpha: 1,
    showFace: false,
  });
  return { canvas: cv, uw, uh };
}
