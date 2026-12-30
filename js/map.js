// Draws a town, a route and its stops into an <svg>.
import { corner, AREA, COLS, ROWS } from './town.js';
const f = v => v.toFixed(1), line = pts => pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L');

export function createMap(svg) {
  let town, scale = 1, view = [0, 0], drawn = '';
  svg.innerHTML = '<g class="town"></g><path class="casing"/><path class="route"/><g class="over"></g><g class="pins"></g><g class="top"></g>';
  const $ = s => svg.querySelector(s), casing = $('.casing'), route = $('.route'), pins = $('.pins'), over = $('.over'), top = $('.top');
  const put = ([x, y], cls, body) => `<g class="${cls}" transform="translate(${f(x)} ${f(y)}) scale(${(1 / scale).toFixed(4)})">${body}</g>`;
  const path = (order, stops, depot) => { const all = [depot, ...order.map(n => stops[n - 1])]; let out = [depot]; for (let i = 1; i < all.length; i++) out = out.concat(town.walk(all[i - 1], all[i]).slice(1)); return out; };
  return {
    svg, route,
    setTown(t) {
      if (town === t) return; town = t; const shape = list => list.map(q => `M${line(q.map(i => t.at[i]))}Z`).join('');
      const river = Array.from({ length: 62 }, (_, i) => [t.riverX(i * 42 - 60), i * 42 - 60]);
      $('.town').innerHTML = `<path class="blocks" d="${shape(t.blocks)}"/><path class="parks" d="${shape(t.parks)}"/><path class="river" d="M${line(river)}"/><path class="bridges" d="${t.bridges.map(b => `M${line(b.map(i => t.at[i]))}`).join('')}"/>`;
    },
    // Shows the part of the town where stops can be, inside the free space {left, top, right, bottom} of the window.
    fit(free) {
      const { width: w, height: h } = svg.getBoundingClientRect(); if (!w || !h) return;
      const pts = []; for (let r = AREA.r0; r <= AREA.r1; r++) for (let c = AREA.c0; c <= AREA.c1; c++) pts.push(town.at[corner(c, r)]);
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(...xs) - x0, bh = Math.max(...ys) - y0, pad = 22;
      const fw = Math.max(80, w - free.left - free.right - pad * 2), fh = Math.max(80, h - free.top - free.bottom - pad * 2); scale = Math.min(fw / bw, fh / bh, 2);
      view = [x0 + bw / 2 - (free.left + pad + fw / 2) / scale, y0 + bh / 2 - (free.top + pad + fh / 2) / scale];
      svg.setAttribute('viewBox', `${f(view[0])} ${f(view[1])} ${f(w / scale)} ${f(h / scale)}`); drawn = '';
    },
    // `order` lists stop numbers in driving order, or is null before a route exists. `home` closes the round trip.
    draw({ depot, stops, order, home = true, hide = -1 }) {
      const key = [town.seed, depot, stops, order, home, hide].join(); if (key === drawn) return; drawn = key;
      let d = ''; if (order?.length) { const p = path(order, stops, depot); d = 'M' + line((home ? p.concat(town.walk(p[p.length - 1], depot).slice(1)) : p).map(i => town.at[i])); }
      casing.setAttribute('d', d); route.setAttribute('d', d); const nth = new Map((order || []).map((n, i) => [n - 1, i + 1])), R = scale < .55 ? 11 : 14;
      pins.innerHTML = stops.map((s, i) => put(town.at[s], i === hide ? 'pin drag' : 'pin', nth.has(i) ? `<circle r="${R}"/><text y="4.500">${nth.get(i)}</text>` : `<circle r="${R - 4}"/>`)).join('') + put(town.at[depot], hide === 'depot' ? 'home drag' : 'home', `<g transform="scale(${scale < .55 ? .8 : 1})"><rect x="-18" y="-18" width="36" height="36" rx="9"/><path d="M-9 9V-3L0-11l9 8V9z"/></g>`);
    },
    mark(node, cls = 'ghost') { over.innerHTML = node == null ? '' : put(town.at[node], '', `<circle class="${cls}" r="${cls === 'cursor' ? 23 : 12}"/>`); },
    // The street corner closest to a point on the screen, or null when it is outside the area for stops.
    near(x, y, skip = () => false) {
      const b = svg.getBoundingClientRect(), px = view[0] + (x - b.left) / scale, py = view[1] + (y - b.top) / scale; let best = null, min = 70;
      for (let r = AREA.r0; r <= AREA.r1; r++) for (let c = AREA.c0; c <= AREA.c1; c++) { const i = corner(c, r), d = Math.hypot(town.at[i][0] - px, town.at[i][1] - py); if (d < min && !skip(i)) { min = d; best = i; } }
      return best;
    },
    van(k) { if (k == null || !route.getAttribute('d')) { top.innerHTML = ''; return; } const n = route.getTotalLength(), a = route.getPointAtLength(n * k), b = route.getPointAtLength(Math.min(n, n * k + 4)); top.innerHTML = `<g class="van" transform="translate(${f(a.x)} ${f(a.y)}) scale(${(1 / scale).toFixed(4)}) rotate(${f(Math.atan2(b.y - a.y, b.x - a.x) * 57.296)})"><rect x="-12" y="-7" width="24" height="14" rx="4"/></g>`; },
  };
}
