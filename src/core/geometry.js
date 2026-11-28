/** Polyomino geometry — shared by the renderer, the game and the tests. */

export function key(x, y) {
  return x + ',' + y;
}

export function normCells(cells) {
  if (!cells.length) return [];
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells
    .map(([x, y]) => [x - mx, y - my])
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** flip first, then rotate 90° * rot (the generator uses the same order) */
export function xform(cells, rot = 0, flip = false) {
  let out = cells.map(([x, y]) => [flip ? -x : x, y]);
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) out = out.map(([x, y]) => [-y, x]);
  return normCells(out);
}

export function bbox(cells) {
  if (!cells.length) return { x0: 0, y0: 0, x1: 0, y1: 0, w: 0, h: 0 };
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const x1 = Math.max(...xs), y1 = Math.max(...ys);
  return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export function cellsKey(cells) {
  return cells.map(([x, y]) => key(x, y)).sort().join(';');
}

export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A path around a set of grid cells with rounded outer corners. */
export function cellsPath(path, cells, cell, maxRadius = 0.24) {
  const set = new Set(cells.map(([x, y]) => key(x, y)));
  const r = cell * maxRadius;
  for (const [x, y] of cells) {
    const L = set.has(key(x - 1, y)), R = set.has(key(x + 1, y));
    const U = set.has(key(x, y - 1)), D = set.has(key(x, y + 1));
    const px = x * cell, py = y * cell;
    const rtl = !L && !U ? r : 0, rtr = !R && !U ? r : 0;
    const rbr = !R && !D ? r : 0, rbl = !L && !D ? r : 0;
    path.moveTo(px + rtl, py);
    path.lineTo(px + cell - rtr, py);
    if (rtr) path.arcTo(px + cell, py, px + cell, py + rtr, rtr);
    path.lineTo(px + cell, py + cell - rbr);
    if (rbr) path.arcTo(px + cell, py + cell, px + cell - rbr, py + cell, rbr);
    path.lineTo(px + rbl, py + cell);
    if (rbl) path.arcTo(px, py + cell, px, py + cell - rbl, rbl);
    path.lineTo(px, py + rtl);
    if (rtl) path.arcTo(px, py, px + rtl, py, rtl);
    path.closePath();
  }
  return path;
}

/** Cells of a piece in its current orientation. */
export function pieceCells(piece, rot = piece.rot || 0, flip = piece.flip || false) {
  return xform(piece.cells, rot, flip);
}

/** Cells of a piece at a board offset. */
export function placedCells(piece, x, y, rot, flip) {
  return pieceCells(piece, rot, flip).map(([cx, cy]) => [cx + x, cy + y]);
}

export function canPlace(piece, x, y, rot, flip, targetSet, occupied) {
  const cells = placedCells(piece, x, y, rot, flip);
  return cells.every(([cx, cy]) => targetSet.has(key(cx, cy)) && !occupied.has(key(cx, cy)));
}

export function distToRect(px, py, rect) {
  const dx = Math.max(rect.x - px, 0, px - (rect.x + rect.w));
  const dy = Math.max(rect.y - py, 0, py - (rect.y + rect.h));
  return Math.hypot(dx, dy);
}
