{
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const S = {mode:null, ready:{}, late:false, family:{}, places:{}, plans:{}, tab:'votes', kind:'all', q:'', picking:null};
let me = null; try { me = localStorage.getItem('ft-me'); } catch {}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const icon = k => `<svg viewBox="0 0 24 24">${(KINDS[k] || KINDS.explore).g}</svg>`, col = k => (KINDS[k] || KINDS.explore).c;
const badge = p => `<span class="kind" style="--c:${col(p.kind)}">${icon(p.kind)}</span>`;
const X = '<button type="button" class="close" data-do="close" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';

/* ---------- data ---------- */
const custom = () => Object.entries(S.places).map(([id, p]) => ({...p, id, x:+p.x || 0, y:+p.y || 0, mine:true}));
const all = () => [...PLACES, ...custom()];
const place = id => all().find(p => p.id === id);
const people = () => Object.entries(S.family).map(([id, m]) => ({...m, id, name:String(m.name || 'Someone')}))
  .sort((a, b) => (b.id === me) - (a.id === me) || (a.id < b.id ? -1 : 1));
const at = id => people().filter(m => m.at === id);
const ideas = id => people().filter(m => m.idea === id);
const homeBodies = () => people().filter(m => !m.at || !place(m.at));
const canEdit = () => S.mode === 'shared' || S.mode === 'device';
function guard() {
  if (canEdit() && S.ready.family) return true;
  toast(S.mode === 'locked' ? 'Open your family link first.' : S.mode === 'readonly' ? 'You can look, but this map was shared as view only.' : 'Still connecting. Try again in a moment.');
  return false;
}
const fail = e => toast(/invalid.argument|permission.denied/.test(e?.code) ? 'That did not save. This map may be view only for you.' : 'That did not save. Check your signal and try again.');
const save = (...a) => Store[a.shift()](...a).catch(fail);

function move(id, to, extra) {
  const m = S.family[id]; if (!m || !guard()) return;
  const was = {at:m.at || null, idea:m.idea || null}, next = {at:to};
  // First to an unclaimed place plants their flag. Backing someone else's place keeps your own flag where it was.
  if (to && !ideas(to).length && !at(to).length) next.idea = to;
  if (was.at === to) return;
  save('patch', 'family', id, next);
  const p = to && (place(to) || extra);
  toast(p ? `${m.name} wants to go to ${p.name}` : `${m.name} is back home`, () => save('patch', 'family', id, was));
}
function ranking() {
  return all().map(p => ({p, here:at(p.id), ideas:ideas(p.id)})).filter(r => r.here.length || r.ideas.length)
    .sort((a, b) => b.here.length - a.here.length || b.ideas.length - a.ideas.length || (a.p.name < b.p.name ? -1 : 1));
}

/* ---------- map ---------- */
const map = $('#map'), W = {k:1, x:560, y:420}, MW = 1380, MH = 1180, KMAX = 9;

// Painted tiles, two sharper levels over one overview. Roads and names are drawn on a canvas above them from the survey data.
const LEVELS = [{d:1, from:0, u:1380}, {d:2, from:1.1, u:690}, {d:3, from:2.7, u:276}], tiles = new Map();
function tileImgs(w, h, dpr) {
  const lv = LEVELS.filter(l => W.k * dpr > l.from), want = new Set(), x0 = W.x - w / 2 / W.k, y0 = W.y - h / 2 / W.k;
  for (const l of [lv[0], lv.at(-1)]) for (let c = Math.max(0, Math.floor(x0 / l.u)); c * l.u < Math.min(MW, x0 + w / W.k); c++) for (let r = Math.max(0, Math.floor(y0 / l.u)); r * l.u < Math.min(MH, y0 + h / W.k); r++) {
    const id = `${l.d}/${c}_${r}`; want.add(id); if (tiles.has(id)) continue;
    const i = new Image(), tw = Math.min(l.u, MW - c * l.u), th = Math.min(l.u, MH - r * l.u); i.draggable = false; i.alt = ''; i.decoding = 'async'; i.onload = () => i.classList.add('on'); i.src = `tiles/${id}.webp`;
    i.style.cssText = `left:${c * l.u}px;top:${r * l.u}px;width:${tw + .15}px;height:${th + .15}px;z-index:${l.d}`; $('#world').append(i); tiles.set(id, i);
  }
  if (tiles.size > 22) for (const [id, i] of tiles) if (!want.has(id) && !id.startsWith('1/')) { i.remove(); tiles.delete(id); }
}
const cv = $('#ink'), cx = cv.getContext('2d'); let LINES = null;
fetch('vector.json').then(r => r.json()).then(([V]) => {
  LINES = {};
  for (const k in V) LINES[k] = V[k].map(e => { const p = new Float32Array(e.length); let x = 0, y = 0, a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < e.length; i += 2) { x += e[i]; y += e[i + 1]; const u = p[i] = x / 20, v = p[i + 1] = y / 20; if (u < a) a = u; if (u > c) c = u; if (v < b) b = v; if (v > d) d = v; } p.b = [a, b, c, d]; return p; });
  redraw();
}).catch(() => {});
document.fonts?.ready.then(() => redraw());
//        shows from, width at zoom 1, casing, fill, dash
const ROAD = {w:[2.2, 1.1, 0, '#2fa6b4'], r4:[3.4, .75, '#4a3520aa', '#ecd9b0'], r3:[2, 1, '#4a3520bb', '#f0dcae'], t:[1.2, .9, '#1b2326', '#d9d4c8', [5, 4]], n:[.9, 1.1, '#5a1f1c', '#ffb3a1', [4, 3]], r2:[.95, 1.25, '#4a3520cc', '#f5dfa9'], r1:[.4, 1.6, '#4a3520dd', '#ffe19a'], r0:[0, 2, '#40280fee', '#ffcf6b']};
const RANK = [0, .5, .95, 1.7, 2.9, 4.6], INK = {t:'#fff', p:'#fff', b:'#ffe9b0', i:'#e6fff2', s:'#c5f4f5', l:'#c5f4f5', f:'#c5f4f5'};
const wide = new Map(); const width = (f, t) => { const k = f + t; let v = wide.get(k); if (!v) { cx.font = f; v = cx.measureText(t).width; if (document.fonts?.status === 'loaded') wide.set(k, v); } return v; };
function ink(w, h, dpr, boxes) {
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const ox = w / 2 - W.x * W.k, oy = h / 2 - W.y * W.k, x0 = -ox / W.k, y0 = -oy / W.k, x1 = x0 + w / W.k, y1 = y0 + h / W.k;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.lineJoin = cx.lineCap = 'round';
  if (LINES) for (const k in ROAD) {
    const [from, wd, edge, fill, dash] = ROAD[k]; if (W.k < from || !LINES[k]) continue;
    const p = new Path2D(); for (const l of LINES[k]) { const b = l.b; if (b[0] > x1 || b[2] < x0 || b[1] > y1 || b[3] < y0) continue; p.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) p.lineTo(l[i], l[i + 1]); }
    cx.setTransform(W.k * dpr, 0, 0, W.k * dpr, ox * dpr, oy * dpr); const s = wd * Math.min(3.4, Math.max(.62, W.k ** .62)) / W.k;
    if (edge) { cx.strokeStyle = edge; cx.lineWidth = s + 1.6 / W.k; cx.stroke(p); }
    cx.strokeStyle = fill; cx.lineWidth = s; if (dash) cx.setLineDash(dash.map(d => d / W.k)); cx.stroke(p); cx.setLineDash([]);
  }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round';
  const say = (t, x, y, f, c, lw = 3.5) => { cx.font = f; cx.lineWidth = lw; cx.strokeStyle = '#06222ae0'; cx.strokeText(t, x, y); cx.fillStyle = c; cx.fillText(t, x, y); };
  const busy = b => boxes.some(q => hit(q, b));
  for (const [n, cy, ux, uy, kind, rank, m] of NAMES) {
    if (W.k < RANK[rank]) break;
    if (ux < x0 - 20 || ux > x1 + 20 || uy < y0 || uy > y1) continue;
    const big = kind === 't' && rank < 2, size = kind === 't' ? [18, 16, 15, 14, 13, 13][rank] + (W.k > 3 ? 1 : 0) : rank < 3 ? 14 : 13, f = `${kind === 't' ? 600 : 'italic 700'} ${size}px ${kind === 't' ? 'Fredoka' : 'Nunito'}, sans-serif`;
    const two = cy && W.k > Math.max(1.3, RANK[rank] * 1.25), sub = [two && cy, m && W.k > 1.6 && m.toLocaleString('en-GB') + ' m'].filter(Boolean).join(', '), f2 = 'italic 700 13px Nunito, sans-serif';
    let x = ux * W.k + ox; const mark = kind === 'p' || kind === 'f'; let y = uy * W.k + oy + (mark ? 13 : 0), hw = Math.max(width(f, n), sub ? width(f2, sub) : 0) / 2 + 3, X = x, Y = y;
    // towns step aside for a pin before giving up
    let b = null; for (const [dx, dy] of kind === 't' && rank < 4 ? [[0, 0], [0, 15], [0, -15], [hw + 10, 0], [-hw - 10, 0], [0, 28], [hw + 12, 14], [-hw - 12, 14], [hw + 12, -14], [-hw - 12, -14]] : [[0, 0]]) { x = X + dx; y = Y + dy; const q = [x - hw, y - size * .6 - (mark ? 8 : 0), x + hw, y + size * .6 + (sub ? 15 : 0)]; if (!busy(q)) { b = q; break; } }
    if (!b) continue; boxes.push(b);
    if (x !== X) { cx.beginPath(); cx.arc(X, Y, 3.5, 0, 7); cx.lineWidth = 3; cx.strokeStyle = '#06222ae0'; cx.stroke(); cx.fillStyle = '#fff'; cx.fill(); }   // the town itself, when its name sits to one side
    if (kind === 'p') { cx.beginPath(); cx.moveTo(x, y - 20); cx.lineTo(x + 6, y - 10); cx.lineTo(x - 6, y - 10); cx.closePath(); cx.lineWidth = 3; cx.strokeStyle = '#06222ae0'; cx.stroke(); cx.fillStyle = '#fff'; cx.fill(); }
    say(n, x, y, f, INK[kind], big ? 4.5 : 3.5); if (sub) say(sub, x, y + size * .5 + 8, f2, '#d5ece6');
  }
  const near = {}; if (W.k > .8) for (const [t, ux, uy, c] of ROADNOS) {
    if (W.k < [0, 1.1, 2.4][c]) continue; const x = ux * W.k + ox, y = uy * W.k + oy; if (x < 0 || x > w || y < 0 || y > h) continue;
    const f = '600 13px Fredoka, sans-serif', hw = width(f, t) / 2 + 5, b = [x - hw, y - 9, x + hw, y + 9]; if (busy(b) || (near[t] ||= []).some(q => Math.hypot(q[0] - x, q[1] - y) < 210)) continue; boxes.push(b); near[t].push([x, y]);
    cx.fillStyle = c ? '#0d5a3c' : '#0b5f46'; cx.strokeStyle = '#fff'; cx.lineWidth = 1.5; cx.beginPath(); cx.roundRect(b[0], b[1], hw * 2, 18, 4); cx.fill(); cx.stroke(); cx.font = f; cx.fillStyle = c === 2 ? '#fff' : '#ffe27a'; cx.fillText(t, x, y + 1);
  }
}
/* The aurora: curtains of light painted once on a small canvas, then only slid about, so phones stay smooth. */
document.querySelectorAll('.aurora canvas').forEach((c, n) => {
  c.width = 420; c.height = 150; const g = c.getContext('2d'); g.globalCompositeOperation = 'lighter';
  for (const [i, [h1, h2]] of [['90,255,190', '70,190,255'], ['60,235,205', '170,120,255'], ['130,255,160', '255,110,200']].entries()) for (let x = 0; x < 420; x++) {
    const t = x / 420 * 6.28, y = 78 + i * 13 + 20 * Math.sin(t * (1 + i * .5) + n * 2 + i) + 8 * Math.sin(t * 3.3 + i * 2), H = 50 + 26 * Math.sin(t * 2.3 + i + n), a = (.11 + .07 * Math.sin(t * 9 + i * 3 + 2 * Math.sin(t * 4)) + .025 * Math.sin(x * .21 + i)) * Math.sin(x / 420 * 3.14);
    const q = g.createLinearGradient(0, y - H, 0, y + 14); q.addColorStop(0, `rgba(${h2},0)`); q.addColorStop(.55, `rgba(${h2},${Math.max(0, a * .7)})`); q.addColorStop(.88, `rgba(${h1},${Math.max(0, a * 1.7)})`); q.addColorStop(1, `rgba(${h1},0)`); g.fillStyle = q; g.fillRect(x, y - H, 1, H + 14);
  }
});
const pinEls = new Map(), whoEls = new Map();
const scr = (x, y) => [(x - W.x) * W.k + map.clientWidth / 2, (y - W.y) * W.k + map.clientHeight / 2];
const wor = (sx, sy) => { const r = map.getBoundingClientRect(); return [(sx - r.left - r.width / 2) / W.k + W.x, (sy - r.top - r.height / 2) / W.k + W.y]; };
const put = (el, x, y) => el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
const shown = p => S.kind === 'all' || p.id === S.keep || (S.kind === 'rainy' ? p.rainy : p.kind === S.kind) || at(p.id).length;

function pins() {
  const seen = new Set();
  for (const p of all().filter(shown)) {
    seen.add(p.id); let el = pinEls.get(p.id);
    if (!el) { el = document.createElement('button'); el.className = 'pin'; el.dataset.place = p.id; $('#pins').append(el); pinEls.set(p.id, el); }
    const f = ideas(p.id), sig = [p.kind, p.name, f.length].join('|');
    if (el.sig !== sig) { el.sig = sig; el.style.setProperty('--c', col(p.kind)); el.setAttribute('aria-label', p.name);
      el.innerHTML = `<i>${icon(p.kind)}</i><span class="name">${esc(p.name)}</span>${f.length ? '<svg class="flag" viewBox="0 0 20 24"><path d="M3 22V3l13 4.500L3 12"/></svg>' : ''}`; }
    el.p = p; el.title = f.length ? 'Suggested by ' + f.map(m => m.name).join(' and ') : '';
  }
  for (const [id, el] of pinEls) if (!seen.has(id)) { el.remove(); pinEls.delete(id); }
}
function crowd() {
  const seen = new Set();
  for (const m of people()) {
    if (!m.at || !place(m.at)) continue;
    seen.add(m.id); let el = whoEls.get(m.id);
    if (!el) { el = document.createElement('button'); el.className = 'who'; el.dataset.who = m.id; $('#people').append(el); whoEls.set(m.id, el); }
    const g = at(m.at), sig = JSON.stringify([m.look, m.name]);
    if (el.sig !== sig) { el.sig = sig; el.innerHTML = avatar(m.look) + `<small>${esc(m.name)}</small>`; }
    el.setAttribute('aria-label', `${m.name}, at ${place(m.at).name}`);
    el.classList.toggle('solo', g.length === 1);
    if (el.at && el.at !== m.at) { el.classList.add('hop'); clearTimeout(el.t); el.t = setTimeout(() => el.classList.remove('hop'), 600); }
    el.at = m.at; el.i = g.findIndex(q => q.id === m.id); el.n = g.length;
  }
  for (const [id, el] of whoEls) if (!seen.has(id)) { el.remove(); whoEls.delete(id); }
  const h = homeBodies(), any = people().length;
  $('#dock').innerHTML = (h.length ? `<div class="home">${h.map(m => `<button class="who" data-who="${esc(m.id)}" aria-label="${esc(m.name)}, at home">${avatar(m.look)}<small>${esc(m.name)}</small></button>`).join('')}</div>` : '')
    + (S.mode === 'locked' ? '<p>Open your family link to join in.</p>' : S.ready.family ? (!any ? '<p>Make an avatar for each of you, then drag them to where you want to go.</p>' : h.length ? '' : '<p>Everyone has picked. Drop someone here to send them home.</p>') : '<p>Loading your family.</p>')
    + '<button class="add" data-do="person" aria-label="Add a family member"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>';
}
const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
function layout() {
  const w = map.clientWidth, h = map.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!w || !h) return;
  $('#world').style.transform = `translate(${w / 2 - W.x * W.k}px,${h / 2 - W.y * W.k}px) scale(${W.k})`; tileImgs(w, h, dpr);
  const boxes = [], names = [];
  const list = [...pinEls.values()].map(el => ({el, n:at(el.p.id).length, f:ideas(el.p.id).length})).sort((a, b) => b.n - a.n || b.f - a.f);
  for (const o of list) {
    const [x, y] = o.at = scr(o.el.p.x, o.el.p.y); put(o.el, x, y);
    const box = [x - 18, y - 46, x + 18, y], dot = !o.n && boxes.some(b => hit(b, box));
    o.el.classList.toggle('dot', dot); o.el.classList.toggle('crowd', !!o.n); o.dot = dot;
    boxes.push(dot ? [x - 7, y - 7, x + 7, y + 7] : o.n ? [x - 18 - 17 * Math.min(3, o.n - 1), y - 66, x + 18 + 17 * Math.min(3, o.n - 1), y + 4] : box);
  }
  for (const o of list) {
    const [x, y] = o.at, hw = width('600 13px Fredoka, sans-serif', o.el.p.name) / 2 + 9, box = [x - hw, y + 5, x + hw, y + 25];
    const ok = !o.dot && (o.n || W.k > 1.05) && !names.some(b => hit(b, box)) && !boxes.some(b => hit(b, box));
    o.el.classList.toggle('quiet', !ok); if (ok) names.push(box);
  }
  ink(w, h, dpr, [...boxes, ...names]);
  for (const el of whoEls.values()) {
    const p = place(el.at); if (!p) continue;
    const [x, y] = scr(p.x, p.y), r = Math.floor(el.i / 4), inRow = Math.min(4, el.n - r * 4);
    put(el, x + (el.i % 4 - (inRow - 1) / 2) * 34, y - r * 40 + 2); el.style.zIndex = 10 - r;
  }
}
let raf = 0; const redraw = () => raf ||= requestAnimationFrame(() => { raf = 0; layout(); });
// The panel floats over the map, so "the middle" means the middle of what is left showing.
const pad = () => innerWidth > 820 ? {r:404, t:100, b:100} : {r:0, t:110, b:$('#panel').offsetHeight - 20 + ($('#dock').offsetHeight || 0) * .6};
const clamp = () => { const w = map.clientWidth, h = map.clientHeight, q = pad(); W.k = Math.max((w - q.r) / MW, (h - q.b) / MH, Math.min(KMAX, W.k));
  const hw = w / 2 / W.k, hh = h / 2 / W.k; W.x = Math.max(hw, Math.min(MW - hw + q.r / W.k, W.x)); W.y = Math.max(hh, Math.min(MH - hh + q.b / W.k, W.y)); };
function zoom(f, sx, sy) { const r = map.getBoundingClientRect(); sx ??= r.left + r.width / 2; sy ??= r.top + r.height / 2; const [a, b] = wor(sx, sy); W.k *= f; clamp(); const [c, d] = wor(sx, sy); W.x += a - c; W.y += b - d; clamp(); redraw(); }
function centre(x, y) { const q = pad(); W.x = x + q.r / 2 / W.k; W.y = y + (q.b - q.t) / 2 / W.k; clamp(); redraw(); }
function fit() {
  const q = pad(), w = map.clientWidth - q.r, h = map.clientHeight - q.t - q.b, b = w < 640 ? [140, 170, 700, 700] : [130, 160, 1180, 800];
  W.k = Math.min(w / (b[2] - b[0]), Math.max(120, h) / (b[3] - b[1])); if (w < 640) W.k = Math.max(W.k, w / 620); clamp(); centre((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
}
function go(p) { W.k = Math.max(W.k, 3); centre(p.x, p.y); }

/* ---------- touch: pan, pinch, drag an avatar ---------- */
const ptr = new Map(); let pan = null, held = null, quiet = false;
map.addEventListener('pointerdown', e => {
  if (e.button || e.target.closest('header,.zoom,#hint')) return;
  const who = e.target.closest('.who');
  if (who) { if (!held) held = {id:who.dataset.who, pid:e.pointerId, x:e.clientX, y:e.clientY, el:who}; return; }
  if (e.target.closest('#dock')) return;
  ptr.set(e.pointerId, [e.clientX, e.clientY]); pan = {moved:pan?.moved || false, x:e.clientX, y:e.clientY};
});
addEventListener('pointermove', e => {
  if (held?.pid === e.pointerId) {
    if (!held.ghost) {
      if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 7) return;
      if (!guard()) { held = null; return; }
      const g = document.createElement('div'); g.className = 'who ghost'; g.innerHTML = avatar(S.family[held.id]?.look); document.body.append(g);
      held.ghost = g; held.el.classList.add('lift'); map.classList.add('drag');
    }
    put(held.ghost, e.clientX, e.clientY + 8);
    let best = null, d = 48; const r = map.getBoundingClientRect(), over = document.elementFromPoint(e.clientX, e.clientY);
    held.home = !!over?.closest('#dock'); held.off = !over?.closest('#map') || !!over?.closest('header,.zoom');
    if (!held.home && !held.off) for (const el of pinEls.values()) { const [x, y] = scr(el.p.x, el.p.y), q = Math.hypot(x + r.left - e.clientX, y - 12 + r.top - e.clientY); if (q < d) { d = q; best = el; } }
    if (held.best !== best) { held.best?.classList.remove('near'); best?.classList.add('near'); held.best = best; }
    $('#dock').classList.toggle('over', held.home);
    return;
  }
  const o = ptr.get(e.pointerId); if (!o) return;
  if (!pan.moved && Math.hypot(e.clientX - pan.x, e.clientY - pan.y) < 7) return;
  pan.moved = true; map.classList.add('drag');
  if (ptr.size === 1) { W.x -= (e.clientX - o[0]) / W.k; W.y -= (e.clientY - o[1]) / W.k; clamp(); redraw(); }
  else { const q = [...ptr].find(([i]) => i !== e.pointerId)[1], a = Math.hypot(o[0] - q[0], o[1] - q[1]), b = Math.hypot(e.clientX - q[0], e.clientY - q[1]); if (a > 10 && b > 10) zoom(b / a, q[0], q[1]); }
  ptr.set(e.pointerId, [e.clientX, e.clientY]);
});
const lift = e => {
  if (held?.pid === e.pointerId) {
    const h = held; held = null;
    if (h.ghost) {
      quiet = true; setTimeout(() => quiet = false, 60);
      h.ghost.remove(); h.el.classList.remove('lift'); h.best?.classList.remove('near'); map.classList.remove('drag'); $('#dock').classList.remove('over');
      if (e.type === 'pointerup' && !h.off) {
        if (h.home) move(h.id, null); else if (h.best) move(h.id, h.best.p.id);
        else { const [x, y] = wor(e.clientX, e.clientY); open('spot', {x, y, who:h.id}); }
      }
      if (h.stale) render();
    }
    return;
  }
  if (!ptr.delete(e.pointerId)) return;
  if (pan?.moved) { quiet = true; setTimeout(() => quiet = false, 60); }
  else if (S.picking && e.type === 'pointerup') { const [x, y] = wor(e.clientX, e.clientY); pick_(null); quiet = true; setTimeout(() => { quiet = false; open('spot', {x, y}); }, 60); }
  if (!ptr.size) { pan = null; map.classList.remove('drag'); }
};
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
map.addEventListener('wheel', e => { if (e.target.closest('header,#dock')) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0018)), e.clientX, e.clientY); }, {passive:false});
map.addEventListener('dragstart', e => e.preventDefault());
map.addEventListener('contextmenu', e => { if (e.target.closest('.who')) e.preventDefault(); });
map.addEventListener('click', e => {
  if (quiet) return;
  const w = e.target.closest('.who'), p = e.target.closest('.pin');
  if (w) openPerson(w.dataset.who); else if (p) open('place', {id:p.dataset.place});
});
function pick_(on) { S.picking = on; $('#hint').hidden = !on; if (on) $('#hint').innerHTML = 'Tap the map where it is <button data-do="nopick">Cancel</button>'; }

/* ---------- panel ---------- */
const faces = l => `<span class="faces">${l.map(m => `<span title="${esc(m.name)}">${avatar(m.look)}</span>`).join('')}</span>`;
const names = l => l.map(m => esc(m.name)).join(', ').replace(/, ([^,]*)$/, ' and $1');
const today = () => { const d = new Date(); return ymd(d); };
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const goLink = p => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(p.mine ? `${(53.6 - p.y / 1000).toFixed(5)},${(p.x / 600 - 4.95).toFixed(5)}` : `${p.name}, ${p.near}, Wales`);
const row = (p, sub, end = '') => `<button class="item" data-place="${esc(p.id)}">${badge(p)}<span><b>${esc(p.name)}</b><em>${sub}</em></span>${end}</button>`;
function votes() {
  if (S.mode === 'locked') return '<div class="stack"><h2>Open your family link</h2><p>This map belongs to one family. ' + (S.badLink ? 'The link you used is not quite right, so ask for it again.' : 'Ask whoever set it up to send you their link, then open it once on this phone and you are in.') + '</p></div>';
  if (!S.ready.family) return `<p class="muted">${S.late ? 'The family map cannot be reached right now. It will appear here once you are back online.' : 'Loading the family map.'}</p>`;
  const n = people().length;
  if (!n) return `<div class="stack"><h2>Where shall we go?</h2><p>Everyone gets an avatar. Drag yours to the place you fancy, and if someone else has the better idea, go and stand with them. The biggest crowd wins.</p><p class="muted">Avatars show where you want to go. Nobody's real location is ever used.</p><div><button class="btn" data-do="person">Make the first avatar</button></div></div>`;
  const r = ranking(), top = r[0]?.here.length || 0, tie = r.filter(x => x.here.length === top), rest = top && tie.length === 1 ? r.slice(1) : r;
  const sub = x => [x.here.length ? names(x.here) : 'Nobody here yet', x.ideas.length && 'suggested by ' + names(x.ideas)].filter(Boolean).join(', ');
  const h = homeBodies();
  let s = '<div class="stack">';
  if (!top) s += `<h2>Where shall we go?</h2><p>Drag an avatar from the map's bottom corner to a place to vote for it.</p>`;
  else if (tie.length === 1) { const {p, here, ideas:f} = r[0];
    s += `<div class="lead"><h2>${esc(p.name)}</h2>${faces(here)}<p>${here.length === n ? (n === 1 ? 'The only vote so far.' : 'Everyone is in.') : `In the lead with ${here.length} of ${n} votes.`}${f.length ? ` Suggested by ${names(f)}.` : ''}</p><div class="row"><button class="btn" data-do="plan" data-id="${esc(p.id)}">Make it the day out</button></div></div>`; }
  else s += `<h2>It's a ${tie.length > 2 ? tie.length + '-way ' : ''}tie</h2><p class="muted">Someone needs to go and join a rival. ${tie.length} places have ${top} vote${top > 1 ? 's' : ''} each.</p>`;
  s += `<div>${rest.map(x => row(x.p, sub(x), x.here.length ? faces(x.here) : '')).join('')}</div>`;
  if (h.length) s += `<p class="muted">Still to pick: ${names(h)}.</p>`;
  if (r.length) s += '<div><button class="link" data-do="reset">Send everyone home and start again</button></div>';
  if (Store.invite()) s += '<div><button class="btn alt" data-do="invite">Copy the family link</button><p class="small muted" style="margin-top:8px">Anyone with this link can see and change the map, so keep it in the family chat.</p></div>';
  return s + '</div>';
}
function days() {
  const l = Object.entries(S.plans).map(([id, p]) => ({...p, id})).sort((a, b) => a.date < b.date ? -1 : 1), t = today(), up = l.filter(p => p.date >= t), gone = l.filter(p => p.date < t).reverse();
  const one = p => { const d = day(p.date), q = place(p.place), n = Math.round((d - day(t)) / 864e5), who = people().filter(m => (p.who || []).includes(m.id));
    return `<article class="day ${n < 0 ? 'past' : ''}"><div class="date">${d.toLocaleDateString('en-GB', {weekday:'short'})}<b>${d.getDate()}</b>${d.toLocaleDateString('en-GB', {month:'short'})}</div><div class="stack" style="gap:6px"><h3>${esc(q?.name || p.placeName)}</h3><p class="small muted">${n < 0 ? 'Been' : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`}${who.length ? ', ' + names(who) : ''}</p>${p.note ? `<p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(p.note)}</p>` : ''}<div class="row">${q && n >= 0 ? `<a class="link" style="display:inline-flex;align-items:center" target="_blank" rel="noopener" href="${esc(goLink(q))}">Directions</a>` : ''}<button class="link" data-do="editplan" data-id="${esc(p.id)}">Edit</button><button class="link" data-do="delplan" data-id="${esc(p.id)}">Remove</button></div></div></article>`; };
  return `<div class="stack"><div class="row" style="justify-content:space-between"><h2>${up.length ? 'Coming up' : 'Nothing booked in yet'}</h2><button class="btn alt" data-do="plan">Plan a day</button></div>${up.length ? '' : '<p class="muted">When a place wins the vote, turn it into a day with a date and notes. You can also plan one straight away.</p>'}<div>${up.map(one).join('')}</div>${gone.length ? `<h3>Places we have been</h3><div>${gone.map(one).join('')}</div>` : ''}</div>`;
}
const listRows = () => { const q = S.q.trim().toLowerCase(), l = all().filter(p => (S.kind === 'all' || (S.kind === 'rainy' ? p.rainy : p.kind === S.kind)) && `${p.name} ${p.near} ${p.blurb}`.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name)); return l.map(p => row(p, esc(p.near || 'Added by the family') + (p.rainy ? ', good in the rain' : ''))).join('') || '<p class="muted">Nothing matches. Try another word, or add it yourself.</p>'; };
function places() { return `<div class="stack"><div class="row" style="flex-wrap:nowrap"><input id="q" type="search" placeholder="Search places" aria-label="Search places" value="${esc(S.q)}"><button class="btn" style="flex:none" data-do="add">Add</button></div><div id="list">${listRows()}</div><p class="small muted">Opening times and seasons change, so check before you set off. Map data © OpenStreetMap contributors, via Overture Maps. Heights from Terrain Tiles. County outline contains National Statistics and OS data © Crown copyright and database right.</p></div>`; }
function panel() {
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === S.tab));
  if (S.tab === 'places' && $('#q')) { $('#list').innerHTML = listRows(); return; }
  $('#body').innerHTML = {votes, days, places}[S.tab]();
}
function filters() {
  $('#filters').innerHTML = [['all','All'], ['rainy','Rainy day'], ...Object.entries(KINDS).map(([k, v]) => [k, v.name])].map(([k, n]) => `<button data-kind="${k}" aria-pressed="${S.kind === k}">${n}</button>`).join('');
}
function render() {
  if (held?.ghost) { held.stale = true; return; }
  pins(); crowd(); layout(); panel();
  $('#status').textContent = {shared:'', readonly:'View only', device:'Saved on this device only', locked:'Private map'}[S.mode] ?? 'Connecting';
  if (dlg.open && D?.kind === 'place') draw();
}

/* ---------- dialogs: each draws from D, a plain draft ---------- */
const dlg = $('#dlg'), box = $('#dbox'); let D = null;
function open(kind, d) { if (kind !== 'place' && !guard()) return; D = {...d, kind}; draw(); if (!dlg.open) dlg.showModal(); }
const openPerson = id => { const m = id && S.family[id]; open('person', {id:id || null, name:m?.name || '', look:{kind:0, skin:1, hair:1, style:people().length % 4, top:people().length % 8, extra:0, fur:0, ...m?.look}, isMe:id ? id === me : !me && !people().length, at:m?.at || ''}); };
const nextSat = () => { const d = new Date(); d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); return ymd(d); };
const openPlan = (pid, planId) => { const p = planId && S.plans[planId]; open('plan', p ? {id:planId, place:p.place, date:p.date, who:[...(p.who || [])], note:p.note || ''} : {id:null, place:pid || ranking()[0]?.p.id || 'conwy', date:nextSat(), who:people().map(m => m.id), note:''}); };
const swatch = (k, list, sel, colour) => `<div class="sw">${list.map((c, i) => `<button type="button" data-look="${k}" data-v="${i}" aria-pressed="${sel === i}" ${colour ? `class="col" style="--c:${c}" aria-label="Colour ${i + 1}"` : ''}>${colour ? '' : c}</button>`).join('')}</div>`;
const set = (l, b) => `<fieldset><legend>${l}</legend>${b}</fieldset>`;
const DRAW = {
  person() {
    const l = D.look, pet = l.kind > 1;
    return `<form>${X}<div class="make"><div class="big">${avatar(l)}</div><label for="pname">Name<input id="pname" data-f="name" maxlength="24" autocomplete="off" required value="${esc(D.name)}"></label></div>`
      + set('Who is it?', swatch('kind', KINDSOF, l.kind))
      + (pet ? set('Fur', swatch('fur', FUR, l.fur, 1)) : set('Skin', swatch('skin', SKIN, l.skin, 1)) + set('Hair', swatch('style', STYLES, l.style)) + set('Hair colour', swatch('hair', HAIR, l.hair, 1)) + set('Extras', swatch('extra', EXTRAS, l.extra)))
      + set(pet ? 'Collar' : 'Top', swatch('top', TOPS, l.top, 1))
      + (D.id ? `<label for="pat">Wants to go to<select id="pat" data-f="at"><option value="">At home, not picked yet</option>${options(D.at)}</select></label>` : '')
      + (pet ? '' : `<label class="check"><input type="checkbox" id="pme" data-f="isMe" ${D.isMe ? 'checked' : ''}>This is me, on this phone</label>`)
      + `<div class="row"><button class="btn">${D.id ? 'Save' : 'Add to the family'}</button>${D.id ? '<button type="button" class="link" data-do="delperson">Remove</button>' : ''}</div></form>`;
  },
  place() {
    const p = place(D.id); if (!p) { dlg.close(); return ''; }
    const f = ideas(p.id), l = people(), mine = l.find(m => m.id === me);
    return `<div class="in">${X}<div class="head">${badge(p)}<div><h2>${esc(p.name)}</h2><p class="muted">${esc(p.near || '')}${p.rainy ? (p.near ? ', good' : 'Good') + ' in the rain' : ''}</p></div></div>${p.blurb ? `<p style="overflow-wrap:anywhere">${esc(p.blurb)}</p>` : ''}`
      + (f.length ? `<p class="row"><b>Suggested by ${names(f)}</b><button class="link" data-do="unflag">Take the flag down</button></p>` : '')
      + (mine && mine.at !== p.id ? `<button class="btn" data-vote="${esc(me)}">Move me here</button>` : '')
      + (l.length ? set('Who wants to go?', `<div class="vote">${l.map(m => `<button data-vote="${esc(m.id)}" aria-pressed="${m.at === p.id}">${avatar(m.look)}${esc(m.name)}</button>`).join('')}</div>`) : '<button class="btn" data-do="person">Make an avatar to vote</button>')
      + `<div class="row"><button class="btn alt" data-do="plan" data-id="${esc(p.id)}">Plan this day</button><a class="btn alt" target="_blank" rel="noopener" href="${esc(goLink(p))}">Directions</a>${p.mine ? '' : `<a class="btn alt" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(p.name + ' ' + p.near + ' opening times')}">Opening times</a>`}</div>`
      + (p.mine ? '<div class="row"><button class="link" data-do="editspot">Edit place</button><button class="link" data-do="delspot">Remove place</button></div>' : '') + '</div>';
  },
  spot() {
    return `<form>${X}<div class="head"><h2>${D.id ? 'Edit this place' : 'Add this place'}</h2></div>${D.who && S.family[D.who] ? `<p class="muted">Nothing is pinned here yet. Name it and ${esc(S.family[D.who].name)} will be the first one there.</p>` : ''}
      <label for="sname">Name<input id="sname" data-f="name" maxlength="60" required autocomplete="off" value="${esc(D.name)}"></label>
      <label for="skind">What is it?<select id="skind" data-f="kindOf">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}" ${(D.kindOf || 'explore') === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>
      <label for="snote">Why go?<textarea id="snote" data-f="note" rows="2" maxlength="300">${esc(D.note)}</textarea></label>
      <label class="check"><input type="checkbox" id="srain" data-f="rainy" ${D.rainy ? 'checked' : ''}>Good in the rain</label><div><button class="btn">Save place</button></div></form>`;
  },
  plan() {
    return `<form>${X}<div class="head"><h2>${D.id ? 'Edit the day' : 'Plan a day out'}</h2></div><label for="dplace">Where<select id="dplace" data-f="place">${options(D.place)}</select></label><label for="ddate">When<input type="date" id="ddate" data-f="date" required value="${esc(D.date)}"></label>`
      + (people().length ? set("Who's coming", `<div class="vote">${people().map(m => `<button type="button" data-who-in="${esc(m.id)}" aria-pressed="${D.who.includes(m.id)}">${avatar(m.look)}${esc(m.name)}</button>`).join('')}</div>`) : '')
      + `<label for="dnote">Notes<textarea id="dnote" data-f="note" rows="3" maxlength="800" placeholder="Set off time, picnic, what to pack">${esc(D.note)}</textarea></label><div><button class="btn">${D.id ? 'Save' : 'Add to planned days'}</button></div></form>`;
  }
};
const options = sel => all().sort((a, b) => a.name.localeCompare(b.name)).map(p => `<option value="${esc(p.id)}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
function draw() { const top = box.firstElementChild?.scrollTop, k = dlg.dataset.k; const h = DRAW[D.kind](); if (!h) return; box.innerHTML = h; if (k === D.kind) box.firstElementChild.scrollTop = top; dlg.dataset.k = D.kind; }
dlg.addEventListener('close', () => { D = null; dlg.dataset.k = ''; box.innerHTML = ''; document.body.append($('#toast')); });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
dlg.addEventListener('input', e => { const f = e.target.dataset.f; if (f) D[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; });
dlg.addEventListener('submit', e => {
  e.preventDefault(); if (!guard()) return; const d = D;
  if (d.kind === 'person') {
    const name = d.name.trim(); if (!name) return; const id = d.id || newId(), old = S.family[id];
    if (d.id) { save('patch', 'family', id, {name, look:d.look}); if ((old?.at || '') !== d.at) setTimeout(() => move(id, d.at || null)); }
    else { save('put', 'family', id, {name, look:d.look, at:null, idea:null}); toast(`${name} is on the map. Drag them to where they want to go.`); }
    if (d.isMe && d.look.kind < 2) me = id; else if (me === id) me = null;
    try { me ? localStorage.setItem('ft-me', me) : localStorage.removeItem('ft-me'); } catch {}
  }
  if (d.kind === 'spot') {
    const name = d.name?.trim(); if (!name) return; const id = d.id || 'p-' + newId(), p = {name, near:'', kind:d.kindOf || 'explore', blurb:(d.note || '').trim(), rainy:!!d.rainy, x:Math.round(d.x * 10) / 10, y:Math.round(d.y * 10) / 10};
    S.places = {...S.places, [id]:p}; save('put', 'places', id, p); if (S.kind !== 'all') { S.keep = id; } if (d.who) move(d.who, id, p); else toast(`${name} is on the map`);
  }
  if (d.kind === 'plan') {
    if (!d.date) return; save('put', 'plans', d.id || newId(), {place:d.place, placeName:place(d.place)?.name || '', date:d.date, who:d.who, note:d.note.trim()});
    S.tab = 'days'; toast(d.id ? 'Day updated' : 'Added to your planned days');
  }
  dlg.close(); render();
});

/* ---------- clicks ---------- */
const DO = {
  invite:() => navigator.clipboard.writeText(Store.invite()).then(() => toast('Link copied. Paste it in the family chat.'), () => toast('Could not copy. Share this page from the browser instead.')),
  close:() => dlg.close(), person:() => openPerson(null), nopick:() => pick_(null),
  plan:b => openPlan(b.dataset.id), editplan:b => openPlan(null, b.dataset.id),
  delplan:b => { if (!guard()) return; const id = b.dataset.id, p = S.plans[id]; save('remove', 'plans', id); toast('Day removed', () => save('put', 'plans', id, p)); },
  add:() => { if (!guard()) return; document.body.classList.remove('tall'); $('#grow').setAttribute('aria-expanded', false); pick_(true); },
  reset:() => { if (!guard()) return; const was = people().filter(m => m.at || m.idea).map(m => [m.id, {at:m.at || null, idea:m.idea || null}]); was.forEach(([id]) => save('patch', 'family', id, {at:null, idea:null})); toast('Everyone is home. Fresh vote.', () => was.forEach(([id, w]) => save('patch', 'family', id, w))); },
  unflag:() => { if (guard()) ideas(D.id).forEach(m => save('patch', 'family', m.id, {idea:null})); },
  delperson:() => { const id = D.id, m = S.family[id]; dlg.close(); if (!guard()) return; save('remove', 'family', id); toast(`${m.name} removed`, () => save('put', 'family', id, m)); },
  editspot:() => { const p = S.places[D.id]; open('spot', {id:D.id, name:p.name, kindOf:p.kind, note:p.blurb, rainy:p.rainy, x:p.x, y:p.y}); },
  delspot:() => { const id = D.id, p = S.places[id]; dlg.close(); if (!guard()) return; save('remove', 'places', id); toast(`${p.name} removed`, () => save('put', 'places', id, p)); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || quiet) return; const d = b.dataset;
  if (d.do) DO[d.do](b);
  else if (d.tab) { S.tab = d.tab; $('#body').innerHTML = ''; panel(); $('#body').scrollTop = 0; }
  else if (d.kind) { S.kind = d.kind; S.keep = null; filters(); render(); }
  else if (d.vote) move(d.vote, S.family[d.vote]?.at === D.id ? null : D.id);
  else if (d.whoIn) { D.who = D.who.includes(d.whoIn) ? D.who.filter(i => i !== d.whoIn) : [...D.who, d.whoIn]; b.setAttribute('aria-pressed', D.who.includes(d.whoIn)); }
  else if (d.look) { D.look = {...D.look, [d.look]:+d.v}; draw(); dlg.querySelector(`[data-look="${d.look}"][data-v="${d.v}"]`)?.focus({preventScroll:true}); }
  else if (d.place && b.closest('#panel')) { const p = place(d.place); if (p) { go(p); open('place', {id:p.id}); } }
});
$('#in').onclick = () => zoom(1.5); $('#out').onclick = () => zoom(1 / 1.5); $('#fit').onclick = fit;
$('#grow').onclick = e => { const t = document.body.classList.toggle('tall'); redraw(); e.currentTarget.setAttribute('aria-expanded', t); };
$('#panel').addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; $('#list').innerHTML = listRows(); } });
let tt; function toast(msg, undo) { const t = $('#toast'); clearTimeout(tt); t.textContent = msg; if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { t.textContent = ''; undo(); }; t.append(b); } (dlg.open ? dlg : document.body).append(t); tt = setTimeout(() => { t.textContent = ''; }, 6000); }

/* ---------- start ---------- */
let sized = false; const mapRO = new ResizeObserver(() => { if (!map.clientWidth) return; if (!sized) { sized = true; fit(); } else { clamp(); redraw(); } }); mapRO.observe(map);
const boot = h => {
  if (h?.tab) S.tab = h.tab;
  filters(); render();
  Store.ready().then(mode => {
    S.mode = mode; if (mode === 'locked') return render(); const slow = setTimeout(() => { S.late = true; render(); }, 10000);
    let back = h?.draft;
    for (const c of ['family', 'places', 'plans']) Store.watch(c, (docs, sure) => {
      S[c] = docs; if (sure) { S.ready[c] = true; S.late = false; clearTimeout(slow); } render();
      if (back && S.ready.family && S.ready.places) { const {kind, ...d} = back; back = null; open(kind, d); }
    }, e => { if (/permission/.test(e?.code)) { S.mode = 'locked'; S.badLink = true; return render(); } S.mode = null; S.ready.family = false; S.late = true; render(); });
    render();
  });
};
const hot = window.claude?.hot; hot?.snapshot?.(() => ({tab:S.tab, draft:D}));
hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
