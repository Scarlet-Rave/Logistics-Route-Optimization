// The saved plan. It stays in this browser only.
import { corner, inArea, makeTown, pickStops } from './town.js';
import { DEFAULTS, LIMITS } from './genetic.js';
const KEY = 'route-optimization-v1', DEPOT = corner(12, 14);
export const MAX_STOPS = 30, MAX_GENS = 3000;
export function sample(seed = 7, count = 18, set = DEFAULTS) { const town = makeTown(seed); return { v: 1, seed, depot: DEPOT, stops: pickStops(town, DEPOT, count, seed), set: { ...set }, log: null }; }

const whole = (v, [a, b]) => Number.isInteger(v) && v >= a && v <= b;
// Checks everything that was saved, so a damaged save can never break the app.
export function read(text) {
  try {
    const s = JSON.parse(text), ok = s.v === 1 && whole(s.seed, [1, 1e9]) && inArea(s.depot) && Number.isInteger(s.depot) && Array.isArray(s.stops) && s.stops.length <= MAX_STOPS && s.stops.every(i => Number.isInteger(i) && inArea(i) && i !== s.depot) && new Set(s.stops).size === s.stops.length && Object.keys(LIMITS).every(k => whole(s.set?.[k], LIMITS[k]));
    if (!ok) return null;
    const n = s.stops.length, good = o => Array.isArray(o) && o.length === n && new Set(o).size === n && o.every(x => whole(x, [1, n])); let route, log = null;
    if (Array.isArray(s.log) && s.log.length && s.log.length <= MAX_GENS + 501) { log = s.log.map(([km, average, r]) => { if (r) { if (!good(r)) throw 0; route = r; } if (!route || !(km >= 0) || !(average >= 0)) throw 0; return { km, average, route }; }); }
    return { v: 1, seed: s.seed, depot: s.depot, stops: s.stops, set: { size: s.set.size, gens: s.set.gens, rate: s.set.rate }, log };
  } catch { return null; }
}
export const pack = s => JSON.stringify({ ...s, log: s.log && s.log.map((g, i) => { const same = i && String(s.log[i - 1].route) === String(g.route); return same ? [g.km, +g.average.toFixed(3)] : [g.km, +g.average.toFixed(3), g.route]; }) });
export function load() { try { return read(localStorage.getItem(KEY)); } catch { return null; } }
export function save(s) { try { localStorage.setItem(KEY, pack(s)); return true; } catch { return false; } }
