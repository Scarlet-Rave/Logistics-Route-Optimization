import { makeTown, pickStops, corner, AREA, COLS } from './town.js';
import { matrix, length, nearest, evolution, LIMITS, DEFAULTS, ORIGINAL, REPORT } from './genetic.js';
import { createMap } from './map.js';
import { sample, load, save, MAX_STOPS, MAX_GENS } from './store.js';

const $ = id => document.getElementById(id), km = v => v.toFixed(1), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const still = matchMedia('(prefers-reduced-motion: reduce)'), pause = () => new Promise(r => setTimeout(r)), newSeed = () => 1 + Math.floor(Math.random() * 1e9);
let S = load(), first = !S; S ??= sample();
let town = makeTown(S.seed), at = S.log ? S.log.length - 1 : 0, page = '', job = 0, playing = null, note = '', warned = false;
const plan = createMap($('map')), left = createMap($('left').querySelector('svg')), right = createMap($('right').querySelector('svg'));

const keep = () => { if (!save(S) && !warned) { warned = true; toast('This browser does not allow saving, so your changes will be lost when you close the page.'); } };
const distances = () => matrix(town, S.depot, S.stops);
let toastTimer; function toast(text, undo) { clearTimeout(toastTimer); const t = $('toast'); t.replaceChildren(document.createTextNode(text)); if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { t.replaceChildren(); undo(); }; t.append(b); } toastTimer = setTimeout(() => t.replaceChildren(), 6000); }
const fill = i => i.style.setProperty('--v', `${(i.value - i.min) / (i.max - i.min || 1) * 100}%`);
const say = t => { $('say').textContent = t; };

// Every change to the town, depot or stops goes through here, so Undo always works.
function change(next, text) {
  stop(); const before = S; S = { ...S, log: null, ...next }; use(); keep();
  if (text) toast(text, () => { stop(); S = before; use(); keep(); });
}
function use() { if (town.seed !== S.seed) town = makeTown(S.seed); at = S.log ? S.log.length - 1 : 0; note = ''; results = null; render(); }

/* ---- playing a run ---- */
function stop() { job++; if (playing) { cancelAnimationFrame(playing.raf); playing = null; } plan.van(null); }
function play(from, to, draw, done) {
  if (still.matches || document.hidden) { draw(1, to); done(); return; }
  const T = 2500 + Math.min(4500, (to - from) * 30), t0 = performance.now(); playing = { end() { cancelAnimationFrame(playing.raf); playing = null; draw(1, to); done(); } };
  const tick = now => { const k = Math.max(0, Math.min(1, (now - t0) / T)); draw(k, Math.round(from + (to - from) * k ** 1.7)); if (k < 1) playing.raf = requestAnimationFrame(tick); else { playing = null; done(); } }; playing.raf = requestAnimationFrame(tick);
}
function drive() { if (still.matches || page !== 'plan') return; const t0 = performance.now(), mine = job; const tick = now => { if (mine !== job || page !== 'plan') return; const k = (now - t0) / 6000; plan.van(k < 1 ? Math.max(0, k) : null); if (k < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }

// Works in short slices, so the page never freezes.
async function evolve() {
  const mine = ++job, old = S.log && S.log.length <= MAX_GENS ? S.log : null, run = evolution(distances(), S.set, newSeed(), old?.at(-1).route), log = old ? [...old] : [run.first]; let t = performance.now();
  for (let g = 0; g < S.set.gens; g++) { log.push(run.step()); if (performance.now() - t > 14) { await pause(); if (mine !== job) return null; t = performance.now(); } }
  if (mine !== job) return null; const from = old ? old.length - 1 : 0; S = { ...S, log }; at = from; keep(); return { from, saved: old ? +km(old.at(-1).km) - +km(log.at(-1).km) : null };
}
async function go() {
  if (playing) { playing.end(); return; }
  if (S.stops.length < 2) return; stop(); note = ''; $('go').disabled = true; const r = await evolve(); if (!r) { renderPlan(); return; }
  play(r.from, S.log.length - 1, (_, g) => { at = g; renderPlan(); }, () => { if (r.saved != null) note = r.saved > 0 ? `${km(r.saved)} km shorter than before` : 'No shorter route found this time'; renderPlan(); say(`${km(S.log.at(-1).km)} km. ${$('sub').textContent}`); drive(); });
  renderPlan();
}

/* ---- plan ---- */
function free() {
  const m = $('map').getBoundingClientRect(), c = $('card').getBoundingClientRect(), b = document.querySelector('.brand').getBoundingClientRect(), side = c.width < m.width * .62;
  return side ? { left: c.right, right: 0, top: innerHeight < 560 ? 0 : b.bottom, bottom: 0 } : { left: 0, right: 0, top: b.bottom, bottom: m.bottom - c.top };
}
function renderPlan() {
  const g = S.log?.[at], last = S.log ? S.log.length - 1 : 0, few = S.stops.length < 2;
  plan.draw({ depot: S.depot, stops: S.stops, order: g?.route }); $('gen').max = last || 1; $('gen').value = at; $('gen').disabled = !g; fill($('gen')); $('gen').setAttribute('aria-valuetext', g ? `Generation ${at}, ${km(g.km)} kilometres` : 'No route yet'); $('details').disabled = !g;
  $('km').textContent = g ? km(g.km) : S.stops.length; $('unit').textContent = g ? 'km' : S.stops.length === 1 ? 'stop' : 'stops';
  $('sub').textContent = !g ? (few ? 'Click street corners to add at least two stops.' : 'Click a street corner to add a stop. Click a stop to remove it, or drag it.') : note && at === last ? note : at ? `${km(+km(S.log[0].km) - +km(g.km))} km shorter than the first try` : `The best of ${S.set.size} random routes`;
  $('genText').textContent = g ? `Generation ${at} of ${last}` : 'No route yet'; $('go').disabled = few; $('go').textContent = playing ? 'Skip to the end' : !g ? 'Find a route' : last > MAX_GENS ? 'Start again' : 'Find a shorter route';
}
$('go').onclick = go; $('gen').oninput = e => { const v = +e.target.value; stop(); note = ''; at = v; renderPlan(); };

const toggle = i => {
  if (i === S.depot) { toast('This is the depot. Drag it to another street corner to move it.'); return; }
  if (S.stops.includes(i)) { change({ stops: S.stops.filter(s => s !== i) }, 'Stop removed.'); say(`Stop removed. ${many(S.stops.length, 'stop')}.`); }
  else if (S.stops.length >= MAX_STOPS) toast(`You can place up to ${MAX_STOPS} stops.`); else { change({ stops: [...S.stops, i] }); say(`Stop added. ${many(S.stops.length, 'stop')}.`); }
};
const map = $('map'), taken = i => i === S.depot || S.stops.includes(i); let grab = null, cursor = null;
map.onpointerdown = e => { if (e.button || grab) return; const i = plan.near(e.clientX, e.clientY); grab = { id: e.pointerId, i, x: e.clientX, y: e.clientY, moved: false, to: null }; map.setPointerCapture(e.pointerId); };
map.onpointermove = e => {
  if (!grab) { if (e.pointerType === 'mouse') plan.mark(((i = plan.near(e.clientX, e.clientY)) => i != null && !taken(i) ? i : null)()); return; }
  if (e.pointerId !== grab.id) return; if (!grab.moved && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 9) return;
  if (!grab.moved) { grab.moved = true; if (grab.i != null && taken(grab.i)) stop(); }
  if (grab.i == null || !taken(grab.i)) return; grab.to = plan.near(e.clientX, e.clientY, i => i !== grab.i && taken(i)); plan.mark(grab.to); plan.draw({ depot: S.depot, stops: S.stops, order: null, hide: grab.i === S.depot ? 'depot' : S.stops.indexOf(grab.i) });
};
map.onpointerup = e => { if (!grab || e.pointerId !== grab.id) return; const g = grab; grab = null; plan.mark(null); if (!g.moved) { if (g.i != null) toggle(g.i); else toast('Stops can only be placed on street corners in the middle of the map.'); return; } if (g.i == null || !taken(g.i)) return; if (g.to == null || g.to === g.i) { renderPlan(); return; } if (g.i === S.depot) change({ depot: g.to }, 'Depot moved.'); else change({ stops: S.stops.map(s => s === g.i ? g.to : s) }, 'Stop moved.'); };
map.onpointercancel = () => { grab = null; plan.mark(null); renderPlan(); }; map.onpointerleave = () => { if (!grab) plan.mark(null); };
const place = i => `Column ${i % COLS - AREA.c0 + 1}, row ${Math.floor(i / COLS) - AREA.r0 + 1}. ${i === S.depot ? 'Depot' : S.stops.includes(i) ? 'Stop' : 'Empty corner'}.`;
map.onkeydown = e => {
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (step) { e.preventDefault(); if (cursor == null) cursor = S.depot; else cursor = corner(Math.max(AREA.c0, Math.min(AREA.c1, cursor % COLS + step[0])), Math.max(AREA.r0, Math.min(AREA.r1, Math.floor(cursor / COLS) + step[1]))); plan.mark(cursor, 'cursor'); say(place(cursor)); }
  else if ((e.key === 'Enter' || e.key === ' ') && cursor != null) { e.preventDefault(); toggle(cursor); plan.mark(cursor, 'cursor'); }
  else if (e.key.toLowerCase() === 'd' && !e.ctrlKey && !e.metaKey && !e.altKey && cursor != null) { if (!taken(cursor)) change({ depot: cursor }, 'Depot moved.'); else toast('Choose an empty street corner for the depot.'); plan.mark(cursor, 'cursor'); }
};
map.onblur = () => { cursor = null; plan.mark(null); };

/* ---- details ---- */
const dialog = $('dialog'); dialog.onclick = e => { if (e.target === dialog || e.target.closest('[data-close]')) dialog.close(); };
$('details').onclick = () => {
  if (playing) playing.end(); const log = S.log, last = log.length - 1, route = log[last].route, D = distances(), all = [0, ...route, 0], name = i => i === 0 || i === all.length - 1 ? 'Depot' : `Stop ${i}`;
  const W = innerWidth < 620 ? 330 : 540, H = 210, L = 34, B = 24, hi = Math.ceil(Math.max(...log.map(g => g.average)) / 20) * 20 || 20, x = g => L + (W - L - 6) * g / last, y = v => 8 + (H - B - 8) * (1 - v / hi), line = k => log.map((g, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(g[k]).toFixed(1)}`).join(''), gap = [5, 10, 25, 50, 100, 250, 500, 1000].find(s => last / s <= 5) || 1000, marks = [...Array.from({ length: Math.ceil(last / gap) }, (_, i) => i * gap).filter(g => last - g > gap / 2 || !g), last];
  $('dBody').innerHTML = `<div class="top"><h2 id="dTitle">${km(log[last].km)} km, ${many(route.length, 'stop')}</h2><button class="soft" data-close>Close</button></div>
    <div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="The best route went from ${km(log[0].km)} to ${km(log[last].km)} kilometres in ${last} generations">${[0, hi / 2, hi].map(v => `<path class="grid" d="M${L} ${y(v)}H${W - 6}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}${marks.map(g => `<text x="${x(g)}" y="${H - 4}" text-anchor="${g === last ? 'end' : 'middle'}">${g}</text>`).join('')}<path class="l-avg" d="${line('average')}"/><path class="l-best" d="${line('km')}"/><path class="cross" id="cross"/></svg></div>
    <p class="legend"><span><svg aria-hidden="true"><line class="l-best" x2="24" y1="4" y2="4"/></svg>Best route (km)</span><span><svg aria-hidden="true"><line class="l-avg" x2="24" y1="4" y2="4"/></svg>Average route (km)</span></p><p class="tip" id="tip">Move along the chart to read each generation.</p>
    <details><summary>Show as a table</summary><ul class="legs">${marks.map(g => `<li><span>Generation ${g}</span><span>Best ${km(log[g].km)} km, average ${km(log[g].average)} km</span></li>`).join('')}</ul></details>
    <details><summary>Show the delivery order</summary><ol class="legs">${all.slice(1).map((s, i) => `<li><span>${name(i)} to ${name(i + 1).toLowerCase()}</span><span>${D[all[i]][s].toFixed(2)} km</span></li>`).join('')}</ol></details>`;
  const svg = dialog.querySelector('.chart svg'); svg.onpointermove = e => { const b = svg.getBoundingClientRect(), g = Math.max(0, Math.min(last, Math.round(((e.clientX - b.left) / b.width * W - L) / (W - L - 6) * last))); $('cross').setAttribute('d', `M${x(g)} 8V${H - B}`); $('tip').textContent = `Generation ${g}: Best ${km(log[g].km)} km, average ${km(log[g].average)} km`; };
  dialog.showModal();
};

/* ---- compare ---- */
function renderCompare(k = 1, g = S.log ? S.log.length - 1 : 0) {
  const few = S.stops.length < 2, D = distances(), near = nearest(D), run = S.log?.[g], full = length(D, near), shown = near.slice(0, Math.round(near.length * Math.min(1, k * 1.6))), ended = shown.length === near.length, base = { depot: S.depot, stops: S.stops };
  left.draw({ ...base, order: few || !S.log ? null : shown, home: ended }); right.draw({ ...base, order: run?.route });
  let part = 0; if (!ended) for (let i = 0, a = 0; i < shown.length; i++) { part += D[a][shown[i]]; a = shown[i]; }
  const a = $('left').querySelector('.big span'), b = $('right').querySelector('.big span'); a.textContent = !S.log ? '–' : km(ended ? full : part); b.textContent = run ? km(run.km) : '–';
  left.svg.setAttribute('aria-label', S.log ? `Route that always drives to the nearest stop: ${km(full)} kilometres` : 'Stops without a route'); right.svg.setAttribute('aria-label', run ? `Route found by the genetic algorithm: ${km(run.km)} kilometres` : 'Stops without a route');
  const d = run ? +km(full) - +km(run.km) : 0; $('verdict').textContent = few ? 'Add at least two stops on the Plan page.' : !run ? '' : playing ? `Generation ${g}` : d > 0 ? `${km(d)} km shorter` : d < 0 ? `${km(-d)} km longer` : 'Both are the same length'; $('race').disabled = few; $('race').hidden = few; $('race').textContent = playing ? 'Skip to the end' : run ? 'Race again' : 'Start the race';
}
$('race').onclick = async () => { if (playing) { playing.end(); return; } if (!S.log) { $('race').disabled = true; const r = await evolve(); $('race').disabled = false; if (!r) return; } stop(); play(0, S.log.length - 1, (k, g) => renderCompare(k, g), () => { renderCompare(); say(`Genetic algorithm: ${$('verdict').textContent}`); }); if (playing) renderCompare(0, 0); };

/* ---- test ---- */
const RUNS = 20; let results = null;
function renderTest(done = null) {
  const few = S.stops.length < 2, best = results && Math.min(...results.map(r => r.km)), max = results && Math.max(...results.map(r => r.km)); $('run').disabled = few || done != null; $('run').textContent = done != null ? `Running, ${Math.round(done * 100)}%` : results ? 'Run it again' : 'Run the test';
  $('rows').innerHTML = REPORT.map((s, i) => { const r = results?.[i], top = r && km(r.km) === km(best); return `<div class="row${top ? ' best' : ''}"><span><b>Population ${s.size}</b> <i>and mutation\u00a0${s.rate}%</i>${top ? ' <span class="tag">Shortest</span>' : ''}</span><output>${r ? km(r.km) + ' km' : ''}</output><svg class="track" aria-hidden="true"><rect height="10" rx="5" width="${r ? r.km / max * 100 : 0}%"/></svg>${top ? `<button class="link" data-use="${i}">Use these settings</button>` : ''}</div>`; }).join('');
  $('testNote').textContent = few ? 'Add at least two stops on the Plan page first.' : `Every run has 50 generations and your ${many(S.stops.length, 'stop')}. A larger population tries more routes, so it also needs more work.`;
}
$('run').onclick = async () => { stop(); const mine = ++job, D = distances(), out = []; results = null; renderTest(0); let t = performance.now();
  for (let i = 0; i < REPORT.length; i++) { let sum = 0; for (let n = 0; n < RUNS; n++) { const e = evolution(D, REPORT[i], newSeed()); let g = e.first; for (let k = 0; k < REPORT[i].gens; k++) g = e.step(); sum += g.km; if (performance.now() - t > 40) { $('run').textContent = `Running, ${Math.round((i + n / RUNS) / REPORT.length * 100)}%`; await pause(); if (mine !== job) { if (page === 'test' && !results) renderTest(); return; } t = performance.now(); } } out.push({ km: sum / RUNS }); }
  results = out; renderTest(); const b = out.indexOf(out.reduce((a, c) => c.km < a.km ? c : a)); say(`Shortest average: population ${REPORT[b].size} and mutation ${REPORT[b].rate}%, ${km(out[b].km)} kilometres.`); };
$('rows').onclick = e => { const b = e.target.closest('[data-use]'); if (!b) return; const old = S.set; S = { ...S, set: { ...REPORT[+b.dataset.use] } }; keep(); toast('Your next route will use these settings.', () => { S = { ...S, set: old }; keep(); }); };

/* ---- more ---- */
let count = 18; const NAMES = { size: ['Population', 'Routes in each generation', v => v], gens: ['Generations', 'Rounds of improvement', v => v], rate: ['Mutation', 'Chance that part of a new route is reversed', v => v + '%'] };
function renderMore() {
  $('v-more').innerHTML = `<h1>More</h1>
  <div class="group"><h2>Genetic algorithm</h2>${Object.entries(NAMES).map(([k, [n, h]]) => `<label class="set"><span>${n} <span class="hint">${h}</span></span><output id="o-${k}"></output><input type="range" data-set="${k}" min="${LIMITS[k][0]}" max="${LIMITS[k][1]}" step="${k === 'rate' ? 1 : 10}" value="${S.set[k]}"></label>`).join('')}<div class="acts"><button class="soft" data-do="best">Recommended settings</button><button class="soft" data-do="original">Original settings</button></div></div>
  <div class="group"><h2>Town and stops</h2><label class="set"><span>Number of stops</span><output id="o-count"></output><input type="range" id="count" min="2" max="${MAX_STOPS}" value="${count}"></label><div class="acts"><button class="soft" data-do="stops">Place stops at random</button><button class="soft" data-do="town">Draw a new town</button><button class="soft" data-do="clear">Remove all stops</button><button class="soft" data-do="reset">Reset sample data</button></div></div>
  <div class="group"><h2>How it works</h2><p>The genetic algorithm starts with random routes. In every generation, the shorter half stays and is combined into new routes, and some of them are changed a little.</p><p>It usually finds a good route quickly, but it cannot promise the shortest one. All distances follow the streets of a drawn town.</p></div>
  <div class="group"><h2>About this project</h2><p>Improved version, built in 2026. The original was an Undergraduate group project completed in November 2024.</p><p>Your changes are saved in this browser only.</p><p><a href="https://github.com/Scarlet-Rave/Logistics-Route-Optimization">See the code on GitHub</a></p></div>`; labels();
}
const labels = () => { for (const k in NAMES) { $('o-' + k).textContent = NAMES[k][2](S.set[k]); $('v-more').querySelector(`[data-set=${k}]`).value = S.set[k]; } $('o-count').textContent = count; $('v-more').querySelectorAll('input').forEach(fill); };
$('v-more').oninput = e => { const k = e.target.dataset.set; if (k) { S = { ...S, set: { ...S.set, [k]: +e.target.value } }; keep(); } else count = +e.target.value; labels(); };
const setTo = (set, text) => { const old = S.set; S = { ...S, set: { ...set } }; keep(); labels(); toast(text, () => { S = { ...S, set: old }; keep(); if (page === 'more') labels(); }); };
const DO = {
  best: () => setTo(DEFAULTS, 'Recommended settings are on.'), original: () => setTo(ORIGINAL, 'Original settings are on.'),
  stops: () => change({ stops: pickStops(town, S.depot, count, newSeed()) }, `${count} stops placed.`),
  town: () => { const seed = newSeed(); change({ seed, stops: pickStops(makeTown(seed), S.depot, count, seed) }, 'A new town is ready.'); },
  clear: () => change({ stops: [] }, 'All stops removed.'), reset: () => { count = 18; change({ ...sample() }, 'Sample data is back.'); },
};
$('v-more').onclick = e => DO[e.target.closest('[data-do]')?.dataset.do]?.();

/* ---- pages ---- */
const PAGES = { plan: ['', renderPlan], compare: ['Compare', renderCompare], test: ['Test', renderTest], more: ['More', renderMore] };
function layout() {
  if (page === 'plan') plan.fit(free());
  if (page === 'compare') { const b = document.querySelector('.brand').getBoundingClientRect(), wide = $('left').getBoundingClientRect().top === $('right').getBoundingClientRect().top; for (const [m, el] of [[left, $('left')], [right, $('right')]]) { const h = el.getBoundingClientRect(), f = { top: Math.min(...[...el.querySelectorAll('.foot, .act')].map(x => x.getBoundingClientRect().top)) }; m.fit({ left: 0, right: 0, top: el.id === 'left' || wide ? b.bottom : 0, bottom: Math.max(0, h.bottom - f.top - (wide ? 0 : 14)) }); } }
}
function render() { plan.setTown(town); left.setTown(town); right.setTown(town); PAGES[page][1](); layout(); PAGES[page][1](); } // the text comes first, because its height decides how much room the map has
new ResizeObserver(() => { if (page !== 'plan') return; layout(); renderPlan(); }).observe($('card'));
function open() {
  const next = location.hash.replace(/^#\/?/, '') || 'plan', name = PAGES[next] ? next : 'plan', moved = page && page !== name; stop(); note = ''; at = S.log ? S.log.length - 1 : 0; page = name; if (dialog.open) dialog.close();
  for (const p in PAGES) { $('v-' + p).hidden = p !== page; } $('v-test').classList.toggle('fresh', page === 'test'); $('v-more').classList.toggle('fresh', page === 'more');
  document.querySelectorAll('nav a').forEach(a => a.dataset.nav === page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); document.title = (PAGES[page][0] ? PAGES[page][0] + ' | ' : '') + 'Logistics Route Optimization'; render(); if (moved) { scrollTo(0, 0); $('main').focus({ preventScroll: true }); }
}
document.querySelector('.skip').onclick = e => { e.preventDefault(); $('main').focus(); };
addEventListener('hashchange', open); addEventListener('resize', () => { if (!playing) render(); else layout(); });
document.fonts.ready.then(() => { open(); document.body.classList.add('ready'); if (first && page === 'plan') go(); });
