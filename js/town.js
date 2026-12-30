// A drawn town: its streets, river and parks, and the shortest way between any two street corners.
export const COLS = 26, ROWS = 27, AREA = { c0: 8, c1: 17, r0: 10, r1: 17 }; // stops can be placed inside AREA, the rest is scenery
const SX = 96, SY = 90, RIVER = 56, KM = 1 / 160;
export const corner = (c, r) => r * COLS + c;
export const inArea = i => { const c = i % COLS, r = Math.floor(i / COLS); return c >= AREA.c0 && c <= AREA.c1 && r >= AREA.r0 && r <= AREA.r1; };

// The same seed always gives the same numbers, so a town or a run can be repeated.
export function random(seed) {
  let s = seed | 0;
  return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export function makeTown(seed) {
  const rand = random(seed), phase = rand() * 6.3, at = [];
  const riverX = y => 1392 + Math.sin(y / 190 + phase) * 80 - (y - 1215) * .1;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) at.push([c * SX + (rand() - .5) * 34, r * SY + (rand() - .5) * 30]);
  const west = at.map(([x, y]) => x < riverX(y));
  at.forEach((p, i) => { p[0] += (west[i] ? -1 : 1) * RIVER * Math.exp(-Math.abs(p[0] - riverX(p[1])) / 260); }); // make room for the river

  const streets = at.map(() => []), bridges = [], blocks = [], parks = [];
  const link = (a, b) => { const d = Math.hypot(at[a][0] - at[b][0], at[a][1] - at[b][1]) * KM; streets[a].push([b, d]); streets[b].push([a, d]); };
  const avenue = (c, r) => c === r - 2; // one diagonal street
  const park = new Set(Array.from({ length: 9 }, () => corner(Math.floor(rand() * (COLS - 1)), Math.floor(rand() * (ROWS - 1)))));
  for (let k = 0; k < 2; k++) { const i = corner(AREA.c0 + Math.floor(rand() * 4), AREA.r0 + Math.floor(rand() * 6)); park.add(i); if (k) park.add(i + 1); }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const a = corner(c, r);
    if (c + 1 < COLS) { if (west[a] === west[a + 1]) link(a, a + 1); else if (r % 3 === 2) { link(a, a + 1); bridges.push([a, a + 1]); } }
    if (r + 1 < ROWS && west[a] === west[a + COLS]) link(a, a + COLS);
    if (c + 1 === COLS || r + 1 === ROWS) continue;
    const q = [a, a + 1, a + COLS + 1, a + COLS];
    if (avenue(c, r)) { if (west[a] === west[a + COLS + 1]) link(a, a + COLS + 1); blocks.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); } else (park.has(a) ? parks : blocks).push(q);
  }
  const cache = new Map();
  // Dijkstra's algorithm: the shortest distance from one corner to every other corner.
  const from = start => {
    if (cache.has(start)) return cache.get(start);
    const dist = new Float64Array(at.length).fill(Infinity), prev = new Int32Array(at.length).fill(-1), done = new Uint8Array(at.length), open = new Set([start]); dist[start] = 0;
    while (open.size) { let u = -1; for (const i of open) if (u < 0 || dist[i] < dist[u]) u = i; open.delete(u); done[u] = 1; for (const [v, d] of streets[u]) if (!done[v] && dist[u] + d < dist[v]) { dist[v] = dist[u] + d; prev[v] = u; open.add(v); } }
    const out = { dist, prev }; cache.set(start, out); return out;
  };
  const walk = (a, b) => { const { prev } = from(a), out = [b]; while (out[0] !== a) out.unshift(prev[out[0]]); return out; };
  return { seed, at, streets, bridges, blocks, parks, riverX, distance: (a, b) => from(Math.min(a, b)).dist[Math.max(a, b)], walk };
}

// Picks street corners for the stops. It leaves space between them while there is room.
export function pickStops(town, depot, count, seed) {
  const rand = random(seed), out = [], all = []; for (let i = 0; i < town.at.length; i++) if (inArea(i) && i !== depot) all.push(i);
  for (const gap of [120, 60, 0]) for (let tries = 0; tries < 400 && out.length < count; tries++) {
    const i = all[Math.floor(rand() * all.length)], [x, y] = town.at[i];
    if (!out.includes(i) && [depot, ...out].every(j => Math.hypot(town.at[j][0] - x, town.at[j][1] - y) >= gap)) out.push(i);
  }
  return out;
}
