// Two ways to plan a round trip. A route is a list of stop numbers (1, 2, 3 …). Number 0 is the depot, where every route starts and ends.
import { random } from './town.js';

export const LIMITS = { size: [10, 200], gens: [10, 500], rate: [0, 100] };
export const DEFAULTS = { size: 100, gens: 150, rate: 50 };
export const ORIGINAL = { size: 20, gens: 50, rate: 10 };
// The five combinations tested in the original project's report, each with 50 generations.
export const REPORT = [[10, 1], [10, 5], [20, 10], [50, 5], [100, 20]].map(([size, rate]) => ({ size, gens: 50, rate }));

export const matrix = (town, depot, stops) => { const all = [depot, ...stops]; return all.map(a => all.map(b => a === b ? 0 : town.distance(a, b))); };
export function length(D, route) {
  if (!route.length) return 0;
  let km = D[0][route[0]] + D[route[route.length - 1]][0];
  for (let i = 1; i < route.length; i++) km += D[route[i - 1]][route[i]];
  return km;
}

// The simple method: always drive to the nearest stop that is left.
export function nearest(D) {
  const left = new Set(D.keys()), route = []; left.delete(0);
  for (let here = 0; left.size;) { let best = -1; for (const s of left) if (best < 0 || D[here][s] < D[here][best]) best = s; route.push(best); left.delete(best); here = best; }
  return route;
}

export function shuffled(n, rand) { const a = Array.from({ length: n }, (_, i) => i + 1); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// Crossover: keep a piece of the first parent and fill the rest in the order of the second, so no stop is lost or doubled.
export function cross(a, b, i, j) { const piece = a.slice(i, j + 1), has = new Set(piece), rest = b.filter(s => !has.has(s)); return [...rest.slice(0, i), ...piece, ...rest.slice(i)]; }
// Mutation: drive one part of the route in the opposite direction.
export const reverse = (r, i, j) => [...r.slice(0, i), ...r.slice(i, j + 1).reverse(), ...r.slice(j + 1)];

// The genetic algorithm. Call step() once per generation. `start` is a known route to continue from.
export function evolution(D, { size, rate }, seed, start) {
  const rand = random(seed), n = D.length - 1, score = route => ({ route, km: length(D, route) }), int = k => Math.floor(rand() * k);
  const range = () => { const i = int(n), j = int(n); return i < j ? [i, j] : [j, i]; };
  let all = Array.from({ length: size }, (_, i) => score(!i && start ? [...start] : shuffled(n, rand)));
  const rank = () => { all.sort((a, b) => a.km - b.km); return { km: all[0].km, route: all[0].route, average: all.reduce((s, x) => s + x.km, 0) / size }; };
  const first = rank();
  return { first, step() {
    const parents = all.slice(0, Math.ceil(size / 2)), next = [...parents]; // the better half stays, as in the original project
    while (next.length < size) {
      let child = cross(parents[int(parents.length)].route, parents[int(parents.length)].route, ...range());
      if (rand() * 100 < rate) child = reverse(child, ...range());
      next.push(score(child));
    }
    all = next; return rank();
  } };
}
