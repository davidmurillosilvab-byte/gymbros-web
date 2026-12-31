'use strict';
{
/* ───────── Utilidades ───────── */
const $ = (q, r = document) => r.querySelector(q);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = v => JSON.parse(JSON.stringify(v));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nf = (v, d = 0) => (+v || 0).toLocaleString('es', { maximumFractionDigits: d });
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pad = n => String(n).padStart(2, '0');
const key = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const shift = (k, n) => { const d = toDate(k); d.setDate(d.getDate() + n); return key(d); };
const monday = k => shift(k, -((toDate(k).getDay() + 6) % 7));
const sum = (a, f) => a.reduce((t, x) => t + (+f(x) || 0), 0);
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const dayName = k => k === key() ? 'Hoy' : k === shift(key(), -1) ? 'Ayer' : toDate(k).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase());
const mins = s => s >= 3600 ? `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const buzz = p => KIT.buzz(p);

/* ───────── Estado ───────── */
const S = { tab: 'hoy', date: key(), prof: null, active: null, days: {}, wos: {}, routines: {}, customs: {}, prods: {}, weeks: {}, buy: null, food: 'dia', buyTab: 'lista', people: {}, cheers: {}, sheets: [], ob: null, rest: null, ready: false };
const COLORS = ['#ff5a1f', '#2f8fff', '#ff2d55', '#18a874', '#b0791a', '#1493a8'];
const SLOTS = { desayuno: 'Desayuno', almuerzo: 'Almuerzo', cena: 'Cena', snack: 'Snacks' };
const TABS = [['hoy', 'home', 'Inicio'], ['comida', 'fork', 'Comida'], ['gym', 'gym', 'Gym'], ['cardio', 'pulse', 'Cardio'], ['avisos', 'bell', 'Avisos'], ['amigos', 'people', 'Amigos']];
const me = 'local';

/* ───────── Guardado: en este celular ───────── */
const pend = new Map(), timers = {};
const priv = () => `data/users/${me}`;
const PATH = { prof: () => `${priv()}/profile`, active: () => `${priv()}/active`, days: id => `${priv()}/lists/days/${id}`, wos: id => `${priv()}/lists/workouts/${id}`, routines: id => `${priv()}/lists/routines/${id}`, customs: id => `${priv()}/lists/exercises/${id}`, prods: id => `${priv()}/lists/products/${id}`, weeks: id => `${priv()}/lists/weeks/${id}`, buy: () => `${priv()}/compra` };
let all = {};
function save(path, data, wait = 0) {
  pend.set(path, data === null ? null : clone(data));
  clearTimeout(timers[path]); timers[path] = setTimeout(flush, wait);
}
function flush() {
  if (!pend.size) return;
  for (const [p, v] of pend) v === null ? delete all[p] : all[p] = v;
  pend.clear(); const t = JSON.stringify(all);
  try { localStorage.setItem('gymbros', t); } catch { if (!KIT.native) toast('No queda espacio para guardar más datos'); }
  clearTimeout(flush.t); flush.t = setTimeout(() => KIT.backup('gymbros', t), 1500);
}
addEventListener('pagehide', () => { if (pend.size) { flush(); KIT.backup('gymbros', JSON.stringify(all)); } });
const put = (list, id, wait) => { save(PATH[list](id), S[list][id], wait); changed(); };
const drop = (list, id) => { delete S[list][id]; save(PATH[list](id), null); changed(); };
const putProf = wait => { save(PATH.prof(), S.prof, wait); changed(); notes(); };
const putActive = wait => { save(PATH.active(), S.active || null, wait); changed(); };
let rankCache = null;
function changed() { rankCache = null; clearTimeout(changed.t); changed.t = setTimeout(publish, 1400); }

async function connect() {
  const read = t => { try { const v = JSON.parse(t); return v && typeof v === 'object' ? v : null; } catch { return null; } };
  all = read(localStorage.getItem('gymbros')) || read(await KIT.restore('gymbros')) || {};
  S.soc = read(localStorage.getItem('gymbros-soc')) || read(await KIT.restore('gymbros-soc')) || {}; CLOUD.init(S.soc.auth, a => { S.soc.auth = a; putSoc(); }); S.people = S.soc.people || {};
  const sub = n => Object.fromEntries(Object.entries(all).filter(([p]) => p.startsWith(`${priv()}/lists/${n}/`)).map(([p, v]) => [p.split('/').pop(), v]));
  S.prof = all[PATH.prof()] || null; S.active = all[PATH.active()] || null;
  S.days = sub('days'); S.wos = sub('workouts'); S.routines = sub('routines'); S.customs = sub('exercises'); S.prods = sub('products'); S.weeks = sub('weeks'); S.buy = all[PATH.buy()] || null; mondayNote();
  KIT.photos.ready = () => render(); start(); notes(); sync(); pullSteps();
  KIT.canSteps().then(x => { S.canSteps = x; if (x) render(); });
}

/* ───────── Amigos: por código, con permiso de los dos ───────── */
const putSoc = () => { const t = JSON.stringify({ ...S.soc, people: S.people }); try { localStorage.setItem('gymbros-soc', t); } catch { } KIT.backup('gymbros-soc', t); };
const pairOf = (a, b) => a < b ? `${a}_${b}` : `${b}_${a}`;
let lastPub = '';
// Ficha que ven tus amigos aceptados. El peso corporal nunca se publica.
function publish() {
  if (!S.soc?.uid || !S.prof || !S.ready) return;
  const t = key(), d = day(t), T = totals(t), wk = weekStats(monday(t)), a = S.active, r = ranks();
  const card = {
    name: S.prof.name, color: S.prof.color, streak: streak(), ranks: Object.fromEntries(Object.keys(MUSCLES).map(m => [m, Math.round(r[m].score)])),
    cardio: { date: t, steps: d.steps, goal: stepGoal(), sports: d.sports.map(x => ({ n: sportOf(x).n, min: x.min })) },
    week: { key: monday(t), steps: wk.steps, pts: wk.pts, sets: wk.sets, vol: Math.round(wk.vol) },
    today: S.prof.share ? { date: t, kcal: Math.round(T.kcal), goal: S.prof.kcal, p: Math.round(T.p), water: d.water, wgoal: S.prof.water, meals: d.meals.map(m => ({ slot: m.slot, name: m.name, kcal: Math.round(m.kcal), p: Math.round(m.p) })) } : null,
    last: workouts().slice(0, 5).map(w => ({ title: w.title, start: w.start, min: Math.round((w.end - w.start) / 60000), vol: Math.round(volume(w)), ex: w.ex.map(x => { const e = exOf(x.id); return { id: x.id, n: e.name, m: e.m, sets: x.sets.length, reps: x.sets[0]?.reps || 10 }; }) })),
    live: a ? { title: a.title, start: a.start, ex: exOf((a.ex.find(x => x.sets.some(s => !s.done)) || a.ex.at(-1) || {}).id).name, sets: sum(a.ex, x => x.sets.filter(s => s.done).length), vol: Math.round(volume(a, true)) } : null
  };
  const j = JSON.stringify(card); if (j === lastPub) return; lastPub = j;
  CLOUD.set('users/' + S.soc.uid, card).catch(() => { lastPub = ''; });
}
async function joinCloud() {
  await CLOUD.token(); const L = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', code = Array.from(crypto.getRandomValues(new Uint8Array(8)), x => L[x % 31]).join('');
  await CLOUD.set('codes/gym-' + code, { uid: CLOUD.uid, name: S.prof.name, color: S.prof.color }); Object.assign(S.soc, { uid: CLOUD.uid, code, friends: [] }); putSoc(); publish();
}
let syncing = false;
async function sync() {
  if (!S.soc?.uid || syncing) return; syncing = true; sync.t = Date.now();
  try {
    await CLOUD.token(); publish(); const u = S.soc.uid, F = await CLOUD.mine('friends', 60), fr = F.map(d => { const mine = d.from === u; return { uid: d.m.find(x => x !== u), ok: d.ok === true, mine, name: String((mine ? d.toName : d.fromName) || 'Amigo').slice(0, 24), color: mine ? d.toColor : d.fromColor }; }), people = {};
    const [msgs] = await Promise.all([CLOUD.list(`inbox/${u}/in`), ...fr.filter(f => f.ok).map(async f => { const c = await CLOUD.get('users/' + f.uid).catch(() => S.people[f.uid]); people[f.uid] = { name: f.name, color: f.color, ...(c || {}) }; people[f.uid].name = String(people[f.uid].name || 'Amigo').slice(0, 24); })]);
    S.soc.friends = fr; S.people = people; putSoc();
    const from = new Set(); for (const m of msgs) { if (m.cheer && people[m.from]) from.add(people[m.from].name); CLOUD.del(`inbox/${u}/in/${m.id}`).catch(() => { }); }
    if (from.size) { toast(`${[...from].join(' y ')} te ${from.size > 1 ? 'mandaron' : 'mandó'} fuerza`); buzz([60, 60, 60]); }
    render();
  } catch { } syncing = false;
}
setInterval(() => { if (document.hidden || !S.soc?.uid) return; const n = (S.soc.friends || []).length, near = S.tab === 'amigos' || S.active && n; if (Date.now() - (sync.t || 0) > (near ? 20000 : 120000)) sync(); }, 3000);

/* Notificaciones y pasos del celular */
const NOTE = { creatina: 'Toma tu creatina', agua: 'Toma un vaso de agua', proteina: 'Hora de tu proteína', vitaminas: 'Toma tus vitaminas', entrenar: 'Te toca entrenar. Tu rutina te espera', dormir: 'Hora de ir a dormir', desayuno: 'Hora de desayunar. Regístralo en Gymbros', almuerzo: 'Hora de almorzar. Regístralo en Gymbros', cena: 'Hora de cenar. Regístralo en Gymbros', propositos: 'Empieza la semana: pon tus propósitos' };
// Un mensaje distinto cada día; cambian cada semana
const motiva = d => { const w = Math.round((toDate(monday(key())) - toDate('2026-01-05')) / 6048e5); return MOTIVA[((w * 7 + d) % MOTIVA.length + MOTIVA.length) % MOTIVA.length]; };
const noteList = () => rems().filter(r => r.on).flatMap(r => r.kind === 'motivacion' ? r.days.map(d => ({ name: 'Gymbros', body: motiva(d), times: slotsOf(r), days: [d] })) : [{ name: r.name, body: NOTE[r.kind] || 'Es hora', times: slotsOf(r), days: r.days }]);
// El aviso de los lunes viene puesto; se puede cambiar o apagar en Avisos
function mondayNote() { const P = S.prof; if (!P || P.goalNote) return; P.goalNote = true; if (!rems().some(r => r.kind === 'propositos')) P.rem = [...rems(), { ...blankRem('propositos'), id: uid(), on: true, t: Date.now() }]; save(PATH.prof(), P); }
function notes() { clearTimeout(notes.t); notes.t = setTimeout(() => { if (KIT.native) KIT.setNotes(noteList()); else PUSH.sync(noteList()); }, 400); }
async function pullSteps() {
  if (!S.prof?.autoSteps) return; let ch = false;
  for (const k of [shift(key(), -1), key()]) { const a = toDate(k), b = toDate(k); a.setHours(0, 0, 0, 0); b.setHours(23, 59, 59, 0); const n = await KIT.steps(a, new Date(Math.min(b, Date.now()))); if (n > day(k).steps) { setDay(k, d => { d.steps = Math.min(100000, n); }); ch = true; } }
  if (ch) render();
}

/* Pasos de Salud (iPhone), por medio de Atajos */
const iPhone = /iPhone|iPod/.test(navigator.userAgent);
let salud = null; try { salud = JSON.parse(localStorage.getItem('gymbros-salud')); } catch { }
const putSalud = v => { salud = v; try { v ? localStorage.setItem('gymbros-salud', JSON.stringify(v)) : localStorage.removeItem('gymbros-salud'); } catch { } };
async function pullHealth() {
  if (!salud || !S.prof || document.hidden || pullHealth.on) return; pullHealth.on = true; pullHealth.t = Date.now();
  try {
    const { code } = salud, r = await SALUD.read(code); if (salud?.code !== code || !r) return;
    if (r.steps === null) { if (!salud.bad) { putSalud({ ...salud, bad: true }); render(); } return; }
    const k = key(new Date(r.at)); if (salud.last?.at === r.at || k < shift(key(), -7)) return;
    if (r.steps > day(k).steps) setDay(k, q => { q.steps = r.steps; });
    const first = !salud.last; putSalud({ code, last: { ...r, date: k } }); if (first) { buzz(20); toast('Listo. Tus pasos de Salud ya llegan a Gymbros'); } render();
  } catch { } finally { pullHealth.on = false; }
}
setInterval(() => { if (salud && !document.hidden && Date.now() - (pullHealth.t || 0) > (top()?.t === 'salud' ? 5000 : 60000)) pullHealth(); }, 1000);

/* ───────── Cálculos ───────── */
const day = k => ({ date: k, water: 0, habits: {}, meals: [], steps: 0, sports: [], ...(S.days[k] || {}) });
const setDay = (k, fn, wait) => { const d = clone(day(k)); fn(d); S.days[k] = d; put('days', k, wait); };
const totals = k => { const m = day(k).meals; return { kcal: sum(m, x => x.kcal), p: sum(m, x => x.p), c: sum(m, x => x.c), f: sum(m, x => x.f) }; };
const exOf = id => EXERCISES[id] || (S.customs[id] ? { s: [], eq: 'Propio', std: 1.2, bw: 0, id, ...S.customs[id] } : { id, name: 'Ejercicio', m: [], s: [], eq: '', std: 1, bw: 0 });
const allEx = () => [...Object.keys(S.customs), ...Object.keys(EXERCISES)].map(exOf);
const workouts = () => Object.entries(S.wos).map(([id, w]) => ({ id, ...w })).sort((a, b) => b.start - a.start);
const load = (e, s) => (+s.kg || 0) + (e.bw || 0) * (S.prof?.weight || 70);
const volume = (w, done) => sum(w.ex, x => sum(x.sets.filter(s => !done || s.done), s => load(exOf(x.id), s) * s.reps));
const e1 = (e, s) => s.reps > 0 ? load(e, s) * (1 + Math.min(s.reps, 15) / 30) : 0;
const isLb = () => S.prof?.unit === 'lb';
const U = kg => kg === '' || kg == null ? '' : Math.round((isLb() ? kg * 2.20462 : kg) * 10) / 10;
const fromU = v => v === '' ? '' : Math.round((isLb() ? num(v) / 2.20462 : num(v)) * 1000) / 1000;
const unit = () => isLb() ? 'lb' : 'kg';

// Rango de un músculo = 70 % fuerza (mejor 1RM estimado frente a tu peso) + 30 % series de los últimos 28 días.
function ranks(list) {
  if (!list && rankCache) return rankCache;
  const out = {}, bw = S.prof?.weight || 70, sx = { h: 1, m: .7, x: .85 }[S.prof?.sex] || 1, since = Date.now() - 28 * 864e5;
  for (const m in MUSCLES) out[m] = { str: 0, sets: 0, best: null };
  for (const w of list || Object.values(S.wos)) for (const x of w.ex) {
    const e = exOf(x.id);
    for (const s of x.sets) {
      if (!(s.reps > 0)) continue;
      const v = Math.min(1, e1(e, s) / (bw * e.std * sx));
      for (const m of e.m) if (out[m]) { if (v > out[m].str) { out[m].str = v; out[m].best = { ex: e.name, kg: s.kg, reps: s.reps }; } if (w.start > since) out[m].sets++; }
      for (const m of e.s) if (out[m] && w.start > since) out[m].sets += .5;
    }
  }
  for (const m in out) out[m].score = 70 * out[m].str + 30 * Math.min(1, out[m].sets / 40);
  if (!list) rankCache = out;
  return out;
}
const tierI = score => RANK.of(score).lv;
const tier = score => { const r = RANK.of(score); return { ...r, c: TIERS[r.i]?.c || '' }; };
const overall = r => sum(Object.values(r), x => x.score ?? x) / 12;

function dayPoints(k, wos = Object.values(S.wos)) {
  if (!S.prof) return 0;
  const T = totals(k), d = day(k), P = S.prof;
  const sets = sum(wos.filter(w => key(new Date(w.start)) === k), w => sum(w.ex, x => x.sets.length));
  return (T.p >= P.p ? 10 : 0) + (d.water >= P.water ? 10 : 0) + (T.kcal && Math.abs(T.kcal - P.kcal) <= P.kcal * .1 ? 10 : 0) + Math.min(60, sets * 2) + (d.steps >= stepGoal() ? 10 : 0) + Math.min(30, Math.floor(sum(d.sports, x => x.min) / 5));
}
function weekStats(m) {
  const end = shift(m, 7), wos = Object.values(S.wos).filter(w => { const k = key(new Date(w.start)); return k >= m && k < end; });
  let pts = 0; for (let i = 0; i < 7; i++) pts += dayPoints(shift(m, i), wos);
  return { pts, steps: sum([0, 1, 2, 3, 4, 5, 6], i => day(shift(m, i)).steps), n: wos.length, sets: sum(wos, w => sum(w.ex, x => x.sets.length)), vol: sum(wos, w => volume(w)) };
}
function streak() {
  const on = new Set(Object.values(S.wos).map(w => key(new Date(w.start))));
  for (const k in S.days) if (S.days[k].meals?.length || S.days[k].sports?.length) on.add(k);
  let k = key(), n = 0; if (!on.has(k)) k = shift(k, -1);
  while (on.has(k)) { n++; k = shift(k, -1); }
  return n;
}
/* Cardio: calorías activas (sin contar las que gastas en reposo) */
const stepGoal = () => S.prof?.steps || 10000;
const sportOf = x => { const s = SPORTS[x.type] || SPORTS.otro; return { n: s[0], met: s[1][x.int ?? 1] || s[1][1], cad: s[2] }; };
const sportKcal = x => Math.max(0, sportOf(x).met - 1) * (S.prof?.weight || 70) * x.min / 60;
function burn(k) {
  const d = day(k), kg = S.prof?.weight || 70, m = (S.prof?.height || 170) * .414 / 100;
  const free = Math.max(0, d.steps - sum(d.sports, x => x.min * sportOf(x).cad)); // los pasos dados haciendo deporte no se cuentan dos veces
  const steps = free * m / 1000 * kg * .5, sports = sum(d.sports, sportKcal);
  const gymMin = sum(Object.values(S.wos).filter(w => key(new Date(w.start)) === k), w => clamp((w.end - w.start) / 60000, 0, 120)), gym = gymMin * 4 * kg / 60;
  return { steps, sports, gym, gymMin, total: steps + sports + gym, km: d.steps * m / 1000, min: sum(d.sports, x => x.min) + Math.round(gymMin) };
}
// Entiende frases como "jugué tenis 2 horas" o "corrí 20 minutos"
function readSport(q) {
  const s = norm(q), out = {}, W = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4 };
  const hit = Object.entries(SPORTS).find(([, v]) => new RegExp(`\\b(?:${norm(v[3])})`).test(s)); if (hit) out.type = hit[0];
  let n = 0;
  const h = s.match(/(\d+(?:[.,]\d+)?|\bun|\buna|\bdos|\btres|\bcuatro)\s*(?:h|hr|hrs|hora|horas)\b(\s*y\s*(media|cuarto))?/); if (h) n += (W[h[1]] || num(h[1])) * 60 + (h[3] === 'media' ? 30 : h[3] ? 15 : 0);
  else if (/media hora/.test(s)) n += 30;
  const m = s.match(/(\d+)\s*(?:m|min|mins|minuto|minutos)\b/); if (m) n += +m[1];
  if (n) out.min = clamp(Math.round(n), 1, 600);
  return out;
}
/* Recordatorios: viven en el perfil privado. Cada día guarda hasta qué hora quedó atendido cada uno. */
const rems = () => S.prof?.rem || [];
const hm = v => { const [h, m] = String(v).split(':').map(Number); return h * 60 + m; };
const clock = n => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const at = (k, n) => { const d = toDate(k); d.setHours(0, n, 0, 0); return d.getTime(); };
const dow = k => (toDate(k).getDay() + 6) % 7;
function slotsOf(r) {
  if (r.mode !== 'cada') return [...new Set(r.times.map(hm))].sort((a, b) => a - b);
  const out = []; for (let n = hm(r.from); n <= hm(r.to); n += r.every * 60) out.push(n); return out;
}
const covered = r => { const d = day(key()); return r.kind === 'creatina' ? !!d.habits.creatina : r.kind === 'agua' ? d.water >= S.prof.water : SLOTS[r.kind] ? d.meals.some(m => m.slot === r.kind) : r.kind === 'propositos' ? goals().length > 0 : r.kind === 'entrenar' ? Object.values(S.wos).some(w => key(new Date(w.start)) === key()) : false; };
function pendingOf(r) {
  const k = key(), n = nowMin(); if (!r.on || r.kind === 'motivacion' || !r.days.includes(dow(k)) || covered(r)) return null;
  return slotsOf(r).filter(x => x <= n && x > (day(k).rem?.[r.id] ?? -1) && at(k, x) >= r.t).at(-1) ?? null;
}
function nextOf(r) {
  for (let i = 0; i < 8; i++) {
    const k = shift(key(), i); if (!r.days.includes(dow(k)) || !i && covered(r)) continue;
    const x = slotsOf(r).find(x => i || x > nowMin());
    if (x != null) return `${i ? i === 1 ? 'Mañana' : toDate(k).toLocaleDateString('es', { weekday: 'long' }).replace(/^./, c => c.toUpperCase()) : 'Hoy'} a las ${clock(x)}`;
  }
  return '';
}
function previous(id) { for (const w of workouts()) { const x = w.ex.find(x => x.id === id); if (x) return x.sets; } return []; }
function plan(o) {
  const c = { h: 5, m: -161, x: -78 }[o.sex], bmi = o.weight / (o.height / 100) ** 2;
  const keep = o.goal === 'bajar' && (o.age < 18 || bmi < 18.5);
  let k = (10 * o.weight + 6.25 * o.height - 5 * o.age + c) * [1.2, 1.375, 1.55, 1.725][o.act];
  if (o.goal === 'bajar' && !keep) k *= .82;
  if (o.goal === 'subir') k *= 1.12;
  k = Math.round(Math.max(k, { h: 1500, m: 1200, x: 1350 }[o.sex]) / 10) * 10;
  const p = Math.round(o.weight * (o.age < 18 ? 1.5 : o.goal === 'bajar' ? 2 : 1.8)), f = Math.round(k * .27 / 9);
  return { kcal: k, p, f, c: Math.max(0, Math.round((k - p * 4 - f * 9) / 4)), water: clamp(Math.round(o.weight * 35 / 250), 6, 16), keep };
}

/* ───────── Dibujo eficiente: actualiza solo lo que cambia ───────── */
function morph(a, b) {
  if (a.nodeType === 3) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  if (a.nodeType !== 1 || a.hasAttribute('data-keep')) return;
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a.tagName === 'INPUT') { if (a.hasAttribute('data-keepv')) return; if (a !== document.activeElement || a.type === 'range') { const v = b.getAttribute('value') ?? ''; if (a.value !== v) a.value = v; } return; }
  if (a.tagName === 'TEXTAREA') { if (a !== document.activeElement && a.value !== b.textContent) a.value = b.textContent; return; }
  kids(a, b);
}
function kids(a, b) {
  const same = (x, y) => x.nodeType === y.nodeType && x.nodeName === y.nodeName && (x.nodeType !== 1 || x.getAttribute('data-k') === y.getAttribute('data-k'));
  const want = [...b.childNodes];
  want.forEach((n, i) => {
    let o = a.childNodes[i];
    if (o && !same(o, n)) { const k = n.nodeType === 1 && n.getAttribute('data-k'); const f = k && [...a.childNodes].slice(i).find(x => same(x, n)); if (f) { a.insertBefore(f, o); o = f; } }
    if (!o) a.append(n); else if (same(o, n)) morph(o, n); else if (n.nodeType === 1 && n.getAttribute('data-k')) a.insertBefore(n, o); else o.replaceWith(n);
  });
  while (a.childNodes.length > want.length) a.lastChild.remove();
}
function paint(el, html) { const t = document.createElement('template'); t.innerHTML = html; kids(el, t.content); }

let shown = '';
function render() {
  if (!S.ready) return;
  const v = $('#view'), id = S.prof ? S.tab : 'ob';
  document.body.dataset.tab = S.prof ? S.tab : 'hoy';
  document.body.classList.toggle('lock', S.sheets.some(s => !s.out));
  $('#nav').hidden = !S.prof;
  if (id !== shown) { v.replaceChildren(); v.className = 'enter'; clearTimeout(render.t); render.t = setTimeout(() => v.classList.remove('enter'), 900); scrollTo(0, 0); shown = id; }
  if (id === 'ob') { v.className = ''; v.style.padding = 0; paint(v, onboarding()); }
  else { v.style.padding = ''; paint(v, VIEWS[S.tab]()); nav(); }
  paint($('#sheets'), S.sheets.map(s => `<div class="layer${s.out ? ' out' : ''}" data-k="${s.k}"><section class="sheet${s.t === 'wo' || s.t === 'food' || s.t === 'pick' ? ' full' : ''}" role="dialog" aria-modal="true" aria-label="${esc(SHEETS[s.t].title(s))}" tabindex="-1"><div class="bar0"><h2>${esc(SHEETS[s.t].title(s))}</h2>${SHEETS[s.t].right?.(s) || ''}<button class="round" data-a="close" aria-label="Cerrar">${icon('close')}</button></div>${SHEETS[s.t].body(s)}</section></div>`).join(''));
  tick();
}
function nav() {
  paint($('#nav'), `<div class="tabs glass" id="tabs" style="--i:${TABS.findIndex(t => t[0] === S.tab)}"><span class="pill"></span>${TABS.map(([t, i, n]) => `<button data-a="tab" data-v="${t}" class="${t === S.tab ? 'on' : ''}"${t === S.tab ? ' aria-current="page"' : ''}>${icon(i)}<span>${n}</span></button>`).join('')}</div><button class="add glass" data-a="open" data-v="add" aria-label="Registrar">${icon('plus')}</button>`);
}
const open = (t, st = {}) => { S.sheets.push({ t, k: uid(), ...st }); render(); $('#sheets .layer:last-child .sheet')?.focus({ preventScroll: true }); };
function close(n = 1) {
  const live = S.sheets.filter(s => !s.out).slice(-n); if (!live.length) return;
  live.forEach(s => { s.out = true; SHEETS[s.t].bye?.(s); });
  render();
  setTimeout(() => { S.sheets = S.sheets.filter(s => !live.includes(s)); render(); }, 340);
}
const closeAll = () => close(99);
const top = () => S.sheets.filter(s => !s.out).at(-1);
let undoFn = null;
function toast(msg, undo, label = 'Deshacer') {
  const t = $('#toast'); undoFn = undo || null;
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button data-a="undo">${label}</button>` : ''}`;
  t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), undo ? 5500 : 3200);
}

/* ───────── Piezas ───────── */
const ring = (r, v, c) => { const L = 2 * Math.PI * r, p = clamp(v || 0, 0, 1); return `<circle class="t" cx="100" cy="100" r="${r}" stroke="${c}"/><circle class="r" cx="100" cy="100" r="${r}" stroke="${c}" stroke-dasharray="${L}" stroke-dashoffset="${L * (1 - p)}" style="opacity:${p ? 1 : 0}"/>`; };
const macro = (n, v, g, c) => `<div style="--c:var(--${c})"><small>${n}</small><div class="bar"><i style="width:${clamp(v / (g || 1) * 100, 0, 100)}%"></i></div><span class="num">${nf(v)}</span><small> / ${nf(g)} g</small></div>`;
const badge = score => { const r = RANK.of(score); return RANK.logo(r.i, r.d); };
const ava = (p, extra = '') => `<span class="ava" style="--c:${/^#[0-9a-f]{6}$/i.test(p?.color) ? p.color : '#ff5a1f'}" ${extra}>${esc((p?.name || '?').trim()[0]?.toUpperCase())}</span>`;
function bodyMap(r) {
  const half = side => `<path class="sk" d="${BODY.outline}"/>${BODY[side].map(s => { const c = s.m === 'n' ? '' : tier(r[s.m].score ?? r[s.m]).c; return `<path class="m${s.m === 'n' ? ' n"' : `" data-a="muscle" data-v="${s.m}"${c ? ` style="--c:${c}"` : ''}`} d="${s.d}"/><g class="fx"><path class="sd" d="${s.shade}"/><path class="fb" d="${s.fib}"/></g>`; }).join('')}<path class="sh fx" d="${BODY.shorts[side]}"/><path class="ln fx" d="${BODY.lines[side]}"/>`;
  const fig = (side, n) => `<figure><svg viewBox="-466 26 932 1970" role="img" aria-label="${n}"><g>${half(side)}</g><g transform="scale(-1 1)">${half(side)}</g></svg><small>${n}</small></figure>`;  return `<div class="maps">${fig('front', 'Frente')}${fig('back', 'Espalda')}</div>`;
}
const header = (title, sub) => `<header class="top"><div><small>${esc(sub)}</small><h1>${esc(title)}</h1></div><button data-a="open" data-v="profile" aria-label="Tu perfil">${ava(S.prof)}</button></header>`;
const slider = (m, v, a, b, step = 1) => `<input type="range" id="r-${m}" data-m="${m}" data-r min="${a}" max="${b}" step="${step}" value="${v}" style="--p:${(v - a) / (b - a) * 100}%" aria-label="${m}">`;
const seg = (m, v, opts) => `<div class="seg">${opts.map(([k, n]) => `<button class="${k === v ? 'on' : ''}" aria-pressed="${k === v}" data-a="set" data-m="${m}" data-v="${k}">${n}</button>`).join('')}</div>`;
const field = (label, m, v, attr = '') => `<label class="fld">${label}<input class="in" id="f-${m}" data-m="${m}" value="${esc(v)}" ${attr}></label>`;
const art = (name, product) => `<span class="tile art">${foodArt(name, product)}</span>`;
const shot = (m, cls) => { const u = m.photo && KIT.photos.url(m.photo); return u ? `<img class="${cls}" src="${u}" alt="">` : ''; };
const mealRow = (m, k) => `<button data-k="${m.id}" data-a="meal" data-v="${m.id}" data-d="${k}">${shot(m, 'tile') || art(m.name)}<span class="g"><span>${esc(m.name)}</span><small>P ${nf(m.p)} · C ${nf(m.c)} · G ${nf(m.f)} g</small></span><span class="v num">${nf(m.kcal)}</span></button>`;
const liveCard = () => { const a = S.active; return a ? `<button class="live" data-a="open" data-v="wo"><i class="dot"></i><span class="g"><b>${esc(a.title)}</b><small>Entrenamiento en curso</small></span><span class="num" data-since="${a.start}"></span>${icon('right')}</button>` : ''; };
const friends = () => Object.entries(S.people).filter(([id]) => id !== me).map(([id, p]) => ({ id, ...p }));
const liveFriends = () => friends().filter(p => p.live && Date.now() - p.live.start < 4 * 36e5);

function weekStrip(k, has) {
  const m = monday(k);
  return `<div class="card" style="padding:10px;margin-bottom:14px"><div class="hd" style="margin:0 4px 4px"><button data-a="date" data-v="${shift(k, -7)}" aria-label="Semana anterior">${icon('left')}</button><h3>${toDate(m).toLocaleDateString('es', { month: 'long', year: 'numeric' })}</h3><button data-a="date" data-v="${shift(k, 7) > key() ? key() : shift(k, 7)}" aria-label="Semana siguiente">${icon('right')}</button></div><div class="week" style="margin:0">${[0, 1, 2, 3, 4, 5, 6].map(i => { const x = shift(m, i); return `<button data-a="date" data-v="${x}" class="${x === k ? 'on' : ''}${has(day(x)) ? ' has' : ''}" ${x > key() ? 'disabled' : ''} aria-label="${dayName(x)}">${'LMXJVSD'[i]}<b class="num">${toDate(x).getDate()}</b><em></em></button>`; }).join('')}</div></div>`;
}

const kindOf = r => KINDS[r.kind] || KINDS.otro;
const remRow = (r, p) => `<div data-k="${r.id}"><span class="tile" style="--c:${kindOf(r)[2]}">${icon(kindOf(r)[0])}</span><button class="g" data-a="rem" data-v="${r.id}"><span>${esc(r.name)}</span><small>${p != null ? `Pendiente desde las ${clock(p)}` : r.on ? nextOf(r) : 'Apagado'}</small></button>${p != null ? `<button class="btn p sm" data-a="remDone" data-v="${r.id}">${kindOf(r)[3]}</button>` : `<button class="sw${r.on ? ' on' : ''}" role="switch" aria-checked="${!!r.on}" aria-label="Activar ${esc(r.name)}" data-a="remSwitch" data-v="${r.id}"></button>`}</div>`;
function remPending() {
  const l = rems().map(r => [r, pendingOf(r)]).filter(x => x[1] != null);
  return l.length ? `<section class="card" data-k="pend"><div class="hd"><h2>Pendiente ahora</h2></div><div class="rows">${l.map(x => remRow(...x)).join('')}</div></section>` : '';
}
const ptsOf = v => { const s = nf(Math.max(.1, v), 1); return `${s} ${s === '1' ? 'punto' : 'puntos'}`; };
const rankCard = o => { const t = tier(o); return `<button class="card rkcard" data-k="rk" data-a="open" data-v="rank" style="--c:${t.c || '#86868f'}">${badge(o)}<span class="g"><small>Tu rango</small><b>${t.n}</b><span class="bar"><i style="width:${t.p * 100}%"></i></span><small>${t.next ? t.i < 0 ? 'Haz tu primera serie para entrar' : `Te faltan ${ptsOf(t.next.min - o)} para ${t.next.n}` : 'Rango máximo'}</small></span>${icon('right')}</button>`; };
const ladder = o => { const me = RANK.of(o).i; return `<section class="card"><h3>Camino a GYMBRO</h3><div class="ladder">${TIERS.map((t, i) => `<div class="${i === me ? 'on' : i > me ? 'off' : ''}">${RANK.logo(i, 2, 1)}<b>${t.n}</b><small class="num">${Math.floor(t.min)}+</small></div>`).join('')}</div></section>`; };

/* ───────── Propósitos de la semana ───────── */
const goals = (m = monday(key())) => S.weeks[m]?.items || [];
const setGoals = fn => { const m = monday(key()), w = clone(S.weeks[m] || { items: [] }); fn(w.items); S.weeks[m] = w; put('weeks', m); };
const pastGoals = () => goals(shift(monday(key()), -7)).filter(x => !x.done && !goals().some(y => y.t === x.t));
function goalCard() {
  const l = goals(), ok = l.filter(x => x.done).length, past = pastGoals();
  return `<section class="card" data-k="goals"><div class="hd"><h2>Propósitos de la semana</h2>${l.length ? `<small class="num">${ok} de ${l.length}</small>` : ''}</div>${l.length ? `<div class="bar" style="--c:var(--ok);margin-top:0"><i style="width:${ok / l.length * 100}%"></i></div><div class="rows goals">${l.map(x => `<div data-k="${x.id}" class="${x.done ? 'done' : ''}"><button class="ck${x.done ? ' on' : ''}" data-a="goalDo" data-v="${x.id}" role="checkbox" aria-checked="${!!x.done}" aria-label="${esc(x.t)}">${x.done ? icon('check') : ''}</button><button class="g" data-a="goalEdit" data-v="${x.id}"><span>${esc(x.t)}</span></button><button class="pen" data-a="goalEdit" data-v="${x.id}" aria-label="Editar ${esc(x.t)}">${icon('pen')}</button></div>`).join('')}</div>` : `<p class="empty" style="padding:0 0 12px">¿Qué quieres lograr esta semana? Escríbelo y táchalo cuando lo cumplas.</p>`}<div class="say"><input class="in" id="purp" data-keepv maxlength="90" autocomplete="off" enterkeyhint="done" placeholder="${l.length ? 'Agregar otro' : 'Ej. Entrenar 4 días'}" aria-label="Nuevo propósito"><button class="round" data-a="goalAdd" aria-label="Agregar propósito">${icon('plus')}</button></div>${past.length ? `<button class="link" data-a="goalPast">Traer ${past.length === 1 ? 'el que quedó' : `los ${past.length} que quedaron`} de la semana pasada</button>` : ''}</section>`;
}

/* ───────── Compras de la semana ───────── */
const money = v => '$' + Math.round(v).toLocaleString('es-CO'), DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const MEAL3 = { desayuno: 'Desayuno', almuerzo: 'Almuerzo', cena: 'Cena' }, storeName = s => s === 'mix' ? 'Lo más barato de cada una' : TIENDA.STORES[s][0];
const badImg = new Set(), dishPic = (r, cls) => badImg.has(r.img) ? `<span class="${cls} art">${foodArt(r.n)}</span>` : `<img class="${cls}" src="${esc(r.img)}" alt="${esc(r.n)}" loading="lazy" referrerpolicy="no-referrer">`;
document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && /wikimedia/.test(e.target.src)) { badImg.add(e.target.getAttribute('src')); clearTimeout(badImg.t); badImg.t = setTimeout(render, 200); } }, true);
const buyOpt = () => S.bo ||= { budget: 100000, meals: Object.keys(MEAL3), days: 7, people: 1, store: 'mix', ...(S.buy?.o || {}) };
const planOpt = () => ({ ...S.buy.o, have: S.buy.have, goal: { kcal: S.prof.kcal, p: S.prof.p } });
const putBuy = () => { save(PATH.buy(), S.buy); render(); };
const day10 = k => k ? toDate(k).toLocaleDateString('es', { day: 'numeric', month: 'long' }) : '';
function buyForm() {
  const o = buyOpt();
  return `<div class="grid"><div class="col"><section class="card col"><h2>Tu mercado de la semana</h2><label class="fld">Presupuesto en pesos<input class="in num" id="budget" data-b="budget" inputmode="numeric" autocomplete="off" value="${o.budget ? Math.round(o.budget).toLocaleString('es-CO') : ''}" placeholder="100.000"></label><div class="picks">${[60000, 100000, 150000, 200000].map(v => `<button class="chip${o.budget === v ? ' on' : ''}" data-a="buySet" data-m="budget" data-v="${v}">${money(v)}</button>`).join('')}</div></section>
  <section class="card col"><small>¿Para qué comidas?</small><div class="three">${Object.entries(MEAL3).map(([k, n]) => `<button class="habit${o.meals.includes(k) ? ' on' : ''}" aria-pressed="${o.meals.includes(k)}" data-a="buyMeal" data-v="${k}">${n}</button>`).join('')}</div><div class="two"><div class="col" style="gap:6px"><small>Días</small><div class="seg">${[[5, 'Lun a vie'], [7, 'Los 7']].map(([k, n]) => `<button class="${o.days === k ? 'on' : ''}" aria-pressed="${o.days === k}" data-a="buySet" data-m="days" data-v="${k}">${n}</button>`).join('')}</div></div><div class="col" style="gap:6px"><small>Personas</small><div class="count"><button class="round" data-a="buySet" data-m="people" data-v="${Math.max(1, o.people - 1)}" aria-label="Menos personas">${icon('minus')}</button><b class="num">${o.people}</b><button class="round" data-a="buySet" data-m="people" data-v="${Math.min(6, o.people + 1)}" aria-label="Más personas">${icon('plus')}</button></div></div></div></section></div>
  <div class="col"><section class="card col"><small>¿Dónde vas a comprar?</small><div class="picks">${['mix', ...Object.keys(TIENDA.STORES)].map(s => `<button class="chip${o.store === s ? ' on' : ''}" aria-pressed="${o.store === s}" data-a="buySet" data-m="store" data-v="${s}">${storeName(s)}</button>`).join('')}</div>${o.store === 'ara' ? '<p class="s">Ara no publica sus precios en internet. Los calculo a partir de los de D1, que son muy parecidos.</p>' : ''}</section>
  ${S.short ? `<section class="card col" data-k="short"><h3>Con ${money(S.short.o.budget)} no alcanza</h3><p class="s">Lo mínimo que encontré para ${S.short.o.meals.map(m => MEAL3[m].toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' y $1')}, ${S.short.o.days} días y ${S.short.o.people === 1 ? 'una persona' : `${S.short.o.people} personas`}, es cerca de ${money(S.short.min)}. También puedes quitar una comida o bajar los días.</p><button class="btn w" data-a="buyShort">Hacerla con ${money(S.short.min)}</button></section>` : ''}
  <button class="btn p w" data-a="buyMake" ${S.making ? 'disabled' : ''}>${icon('cart')}${S.making ? 'Armando tu lista' : 'Generar mi lista'}</button>${S.buy ? '<button class="btn w" data-a="buyBack">Volver a mi lista</button>' : ''}<p class="s" style="padding:0 6px">El menú sigue tu meta de ${nf(S.prof.kcal)} kcal y ${nf(S.prof.p)} g de proteína. No incluye sal ni condimentos.</p></div></div>`;
}
function buyView() {
  if (!S.buy || S.editBuy) return buyForm();
  const { o, plan, have, got } = S.buy, l = TIENDA.list(plan, planOpt()), pay = l.filter(x => !have.includes(x.id)), tot = sum(pay, x => x.cost), T = TIENDA.macros([], 1); for (const x of plan) { const m = TIENDA.R[x.r].m; for (const q in T) T[q] += m[q] * x.k / o.days; }
  const by = {}; for (const x of pay) (by[x.store] ||= []).push(x); const at = TIENDA.at, tab = S.buyTab;
  const head = `<section class="card" data-k="sum"><div class="hd"><div><small>Tu mercado cuesta</small><div class="num big">${money(tot)}</div></div><button data-a="buyEdit">Cambiar</button></div><div class="bar" style="--c:${tot > o.budget ? 'var(--prot)' : 'var(--ok)'}"><i style="width:${clamp(tot / o.budget * 100, 0, 100)}%"></i></div><small>${tot > o.budget ? `${money(tot - o.budget)} por encima de ${money(o.budget)}` : `Te sobran ${money(o.budget - tot)} de ${money(o.budget)}`}</small><div class="stat" style="margin-top:14px"><div><b class="num">${nf(T.kcal)}</b><small>kcal al día</small></div><div><b class="num">${nf(T.p)} g</b><small>Proteína al día</small></div><div><b class="num">${plan.length}</b><small>Platillos</small></div></div></section>
  <div class="seg" data-k="sg">${[['lista', 'Lista'], ['menu', 'Platillos'], ['precios', 'Precios']].map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" aria-pressed="${tab === k}" data-a="buyTab" data-v="${k}">${n}</button>`).join('')}</div>`;
  if (tab === 'precios') return `<div class="grid"><div class="col">${head}</div><div class="col">${priceTable()}</div></div>`;
  if (tab === 'menu') return `<div class="grid"><div class="col">${head}<p class="s" style="padding:0 6px">Toca un platillo para ver la receta. Si no te gusta, ahí mismo lo cambias por otro.</p></div><div class="col">${Array.from({ length: o.days }, (_, d) => `<section class="card" data-k="d${d}"><h2>${DAYS[d]}</h2><div class="rows">${plan.map((x, i) => [x, i]).filter(([x]) => x.d === d).map(([x, i]) => { const r = TIENDA.R[x.r]; return `<button data-k="p${i}" data-a="dish" data-v="${i}">${dishPic(r, 'dish')}<span class="g"><small>${MEAL3[x.s]}</small><span>${r.n}</span><small>${nf(r.m.kcal * x.k)} kcal · ${nf(r.m.p * x.k)} g de proteína · ${r.min} min</small></span>${icon('right')}</button>`; }).join('')}</div></section>`).join('')}</div></div>`;
  const row = (x, off) => `<div data-k="${x.id}" class="${off || got.includes(x.id) ? 'done' : ''}">${off ? '' : `<button class="ck${got.includes(x.id) ? ' on' : ''}" data-a="buyGot" data-v="${x.id}" role="checkbox" aria-checked="${got.includes(x.id)}" aria-label="Ya compré ${TIENDA.P[x.id].n}">${got.includes(x.id) ? icon('check') : ''}</button>`}${art(TIENDA.P[x.id].n)}<button class="g" data-a="item" data-v="${x.id}"><span>${TIENDA.P[x.id].n}</span><small>${off ? 'Ya lo tienes en casa' : x.buy.map(([n, p]) => `${n} × ${esc(p.name)}`).join(' + ')}</small></button>${off ? '' : `<span class="v num">${money(x.cost)}</span>`}</div>`;
  return `<div class="grid"><div class="col">${head}<div class="btns"><button class="btn" style="background:var(--card)" data-a="buyAgain" ${S.making ? 'disabled' : ''}>${icon('swap')}Otro menú</button><button class="btn" style="background:var(--card)" data-a="buyShare">${icon('copy')}Compartir</button></div></div><div class="col">${Object.keys(TIENDA.STORES).filter(s => by[s]).map(s => `<section class="card" data-k="s${s}"><div class="hd"><h2 class="store" style="--c:${TIENDA.STORES[s][1]}">${TIENDA.STORES[s][0]}</h2><span class="num">${s === 'ara' ? 'cerca de ' : ''}${money(sum(by[s], x => x.cost))}</span></div><div class="rows">${by[s].map(x => row(x)).join('')}</div></section>`).join('')}${have.length ? `<section class="card" data-k="have"><h2>Ya lo tienes</h2><div class="rows">${l.filter(x => have.includes(x.id)).map(x => row(x, 1)).join('')}</div></section>` : ''}
  <p class="s" style="padding:0 6px">Precios de las tiendas en línea: D1, Jumbo y Olímpica al ${day10(at.d1)}, y Éxito al ${day10(at.exito)}. Los de Ara son un cálculo. En la tienda pueden cambiar un poco. Toca un producto para comparar.</p></div></div>`;
}
function priceTable() {
  const q = norm(S.pq || ''), by = S.pby || 'prot', l = Object.values(TIENDA.P).map(p => ({ ...p, u: TIENDA.unit(p.id) })).filter(p => p.u && (!q || norm(p.n + ' ' + p.cat).includes(q))).map(p => ({ ...p, gp: p.p / p.u.v * 1000 })).sort((a, b) => by === 'prot' ? b.gp - a.gp : by === 'cheap' ? a.u.v / Math.max(1, a.kcal) - b.u.v / Math.max(1, b.kcal) : 0);
  return `<section class="card" data-k="pt"><input class="in" id="pq" data-b="pq" type="search" value="${esc(S.pq || '')}" placeholder="Buscar producto" aria-label="Buscar producto" autocomplete="off"><div class="seg" style="margin:12px 0 6px">${[['prot', 'Más proteína'], ['cheap', 'Más rendidor'], ['cat', 'Pasillo']].map(([k, n]) => `<button class="${by === k ? 'on' : ''}" aria-pressed="${by === k}" data-a="priceBy" data-v="${k}">${n}</button>`).join('')}</div><small>${by === 'prot' ? 'Gramos de proteína que compras con $1.000.' : by === 'cheap' ? 'Calorías que compras con $1.000.' : 'Precio más bajo por 100 g.'} Valores nutricionales por 100 g.</small><div class="rows">${l.map(p => `<button data-k="${p.id}" data-a="item" data-v="${p.id}">${art(p.n)}<span class="g"><span>${p.n}</span><small>${nf(p.kcal)} kcal · P ${nf(p.p, 1)} · C ${nf(p.c, 1)} · G ${nf(p.f, 1)}</small></span><span class="v"><b class="num">${by === 'prot' ? nf(p.gp) + ' g' : by === 'cheap' ? nf(p.kcal / p.u.v * 1000) : money(p.u.v)}</b><small style="display:block">${TIENDA.STORES[p.u.store][0]}</small></span></button>`).join('') || '<p class="empty">No está en la tabla.</p>'}</div></section>`;
}
/* ───────── Pantallas ───────── */
const VIEWS = {
  hoy() {
    const k = key(), P = S.prof, T = totals(k), d = day(k), n = streak(), left = P.kcal - T.kcal, h = new Date().getHours();
    const done = workouts().filter(w => key(new Date(w.start)) === k);
    const bn = burn(k), hab = id => d.habits[id] || id === 'pasos' && d.steps >= stepGoal();
    const ws = Object.values(S.days).filter(x => x.w).sort((a, b) => a.date < b.date ? -1 : 1).slice(-30);
    return header(`${h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'}, ${P.name.split(' ')[0]}`, toDate(k).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase())) + `<div class="grid"><div class="col">${liveCard()}
    <section class="card"><div class="hero"><svg class="rings" viewBox="0 0 200 200" role="img" aria-label="Progreso del día">${ring(88, T.kcal / P.kcal, 'var(--kcal)')}${ring(68, T.p / P.p, 'var(--prot)')}${ring(48, d.water / P.water, 'var(--water)')}</svg>
      <div class="legend"><div style="--c:var(--kcal)"><small>Calorías</small><b class="num">${nf(T.kcal)}<i> / ${nf(P.kcal)}</i></b></div><div style="--c:var(--prot)"><small>Proteína</small><b class="num">${nf(T.p)}<i> / ${P.p} g</i></b></div><div style="--c:var(--water)"><small>Agua</small><b class="num">${d.water}<i> / ${P.water} vasos</i></b></div></div></div></section>
    ${remPending()}
    ${goalCard()}
    <section class="card"><div class="water"><svg class="glassy" viewBox="0 0 80 100" aria-hidden="true"><defs><clipPath id="cup"><path d="M9 6h62l-7 84a6 6 0 0 1-6 5H22a6 6 0 0 1-6-5z"/></clipPath></defs><g clip-path="url(#cup)"><path d="M0 0h80v100H0z" fill="var(--water)" opacity=".14"/><g class="lv" style="transform:translateY(${95 - clamp(d.water / P.water, 0, 1) * 80}px)"><path d="M-20 5q15-8 30 0t30 0 30 0 30 0v110H-20z" fill="var(--water)"/></g></g><path d="M9 6h62l-7 84a6 6 0 0 1-6 5H22a6 6 0 0 1-6-5z" fill="none" stroke="var(--water)" stroke-width="3"/></svg>
      <div style="flex:1"><h2>Agua</h2><small>${nf(d.water * .25, 2)} de ${nf(P.water * .25, 2)} litros</small><div class="cups">${Array.from({ length: Math.max(P.water, d.water) }, (_, i) => `<i class="${i < d.water ? 'on' : ''}"></i>`).join('')}</div></div>
      <div class="col" style="gap:8px"><button class="round" data-a="water" data-v="1" aria-label="Sumar un vaso">${icon('plus')}</button><button class="round" data-a="water" data-v="-1" aria-label="Quitar un vaso">${icon('minus')}</button></div></div></section>
    <section class="card"><div class="hd"><h2>Hábitos</h2><small>${Object.keys(HABITS).filter(hab).length} de 4</small></div><div class="habits">${Object.entries(HABITS).map(([id, [i, t]]) => `<button class="habit${hab(id) ? ' on' : ''}" aria-pressed="${!!hab(id)}" data-a="habit" data-v="${id}">${icon(hab(id) ? 'check' : i)}${id === 'pasos' ? `${nf(stepGoal())} pasos` : t}</button>`).join('')}</div></section></div>
    <div class="col"><section class="card"><div class="hd"><h2>${left >= 0 ? `Te quedan ${nf(left)} kcal` : `${nf(-left)} kcal sobre tu meta`}</h2></div><div class="bars">${macro('Proteína', T.p, P.p, 'prot')}${macro('Carbos', T.c, P.c, 'carb')}${macro('Grasa', T.f, P.f, 'fat')}</div><div class="btns" style="margin-top:16px"><button class="btn p" data-a="photo">${icon('camera')}Foto</button><button class="btn" data-a="food">${icon('plus')}Comida</button></div></section>
    <section class="card"><div class="rows"><div><span class="tile">${icon('flame')}</span><span class="g"><span>${n ? `Racha de ${n} ${n === 1 ? 'día' : 'días'}` : 'Empieza tu racha hoy'}</span><small>Registra una comida o un entreno cada día</small></span></div>
      <button data-a="tab" data-v="gym"><span class="tile" style="--c:#2f8fff">${icon('gym')}</span><span class="g"><span>${done.length ? esc(done[0].title) : 'Aún no entrenas hoy'}</span><small>${done.length ? `${sum(done, w => sum(w.ex, x => x.sets.length))} series · ${nf(U(sum(done, w => volume(w))))} ${unit()} movidos` : 'Elige una rutina y dale'}</small></span>${icon('right')}</button>
      <button data-a="tab" data-v="cardio"><span class="tile" style="--c:var(--move)">${icon('pulse')}</span><span class="g"><span>${nf(d.steps)} pasos</span><small>${nf(bn.total)} kcal quemadas${d.sports.length ? ` · ${esc(d.sports.map(x => sportOf(x).n).join(', '))}` : ''}</small></span>${icon('right')}</button>
      <button data-a="tab" data-v="amigos"><span class="tile" style="--c:#ff2d55">${icon('trophy')}</span><span class="g"><span>${nf(weekStats(monday(k)).pts)} puntos esta semana</span><small>${liveFriends().length ? `${esc(liveFriends()[0].name)} está entrenando ahora` : 'Compite con tus amigos'}</small></span>${icon('right')}</button></div></section>
    <section class="card"><div class="hd"><h2>Peso</h2><button data-a="open" data-v="weight">Registrar</button></div>${ws.length > 1 ? `<span class="num" style="font-size:28px">${nf(U(ws.at(-1).w), 1)} ${unit()}</span> <small>${(d => d ? `${d > 0 ? '+' : '−'}${nf(Math.abs(d), 1)} ${unit()} desde el ${toDate(ws[0].date).toLocaleDateString('es', { day: 'numeric', month: 'short' })}` : 'Sin cambios')(Math.round((U(ws.at(-1).w) - U(ws[0].w)) * 10) / 10)}</small>${line(ws.map(x => x.w))}` : `<p class="empty">${ws.length ? `${nf(U(ws[0].w), 1)} ${unit()} registrados. Con el próximo registro verás tu curva.` : 'Registra tu peso para ver tu progreso. Solo lo ves tú.'}</p>`}</section></div></div>`;
  },
  comida() {
    const k = S.date, P = S.prof, T = totals(k), d = day(k), left = P.kcal - T.kcal;
    const head = header('Comida', S.food === 'dia' ? dayName(k) : 'Compras de la semana') + `<div class="seg top2">${[['dia', 'Mi día'], ['compras', 'Compras']].map(([v, n]) => `<button class="${S.food === v ? 'on' : ''}" aria-pressed="${S.food === v}" data-a="foodTab" data-v="${v}">${n}</button>`).join('')}</div>`; if (S.food === 'compras') return head + buyView();
    return head + weekStrip(k, x => x.meals.length) + `    <div class="grid"><div class="col"><section class="card"><div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:18px"><div><small>${left >= 0 ? 'Te quedan' : 'Sobre tu meta'}</small><div class="num big">${nf(Math.abs(left))}</div></div><small class="num">${nf(T.kcal)} / ${nf(P.kcal)} kcal</small></div><div class="bars">${macro('Proteína', T.p, P.p, 'prot')}${macro('Carbos', T.c, P.c, 'carb')}${macro('Grasa', T.f, P.f, 'fat')}</div></section>
    <button class="act wide" data-a="photo">${icon('camera')}<span>Foto de tu plato<br><small>${AI.on ? 'La IA reconoce qué lleva' : 'Guárdala y di qué lleva'}</small></span></button>
    <div class="btns"><button class="btn" style="background:var(--card)" data-a="describe">${icon('text')}Describir</button><button class="btn" style="background:var(--card)" data-a="suggest">${icon('spark')}¿Qué como?</button></div></div>
    <div class="col">${Object.entries(SLOTS).map(([s, n]) => { const ms = d.meals.filter(x => x.slot === s); return `<section class="card" data-k="${s}"><div class="hd"${ms.length ? '' : ' style="margin:0"'}><h2>${n}${ms.length ? ` <small class="num">${nf(sum(ms, x => x.kcal))} kcal</small>` : ''}</h2><button class="round" style="background:var(--fill)" data-a="food" data-v="${s}" aria-label="Agregar a ${n}">${icon('plus')}</button></div><div class="rows">${ms.map(x => mealRow(x, k)).join('')}</div></section>`; }).join('')}</div></div>`;
  },
  cardio() {
    const k = S.date, d = day(k), b = burn(k), g = stepGoal(), m = monday(k), w = [0, 1, 2, 3, 4, 5, 6].map(i => shift(m, i)), mx = Math.max(g, ...w.map(x => day(x).steps)), wk = S.walk;
    const seen = new Set(), rec = Object.values(S.days).sort((p, q) => p.date < q.date ? 1 : -1).flatMap(x => x.sports || []).filter(x => !seen.has(x.type) && seen.add(x.type)).slice(0, 5);
    const lines = [...d.sports.map(x => `<button data-k="${x.id}" data-a="sport" data-v="${x.id}"><span class="tile" style="--c:var(--move)">${icon('pulse')}</span><span class="g"><span>${sportOf(x).n}</span><small>${dur(x.min)} · ${INT[x.int ?? 1]}</small></span><span class="v"><span class="num">${nf(sportKcal(x))}</span> <small>kcal</small></span>${icon('right')}</button>`),
      ...(d.steps ? [`<button data-k="st" data-a="open" data-v="steps"><span class="tile" style="--c:var(--move)">${icon('walk')}</span><span class="g"><span>Pasos</span><small>${nf(d.steps)}${d.sports.some(x => sportOf(x).cad) ? ', sin repetir los del deporte' : ''}</small></span><span class="v"><span class="num">${nf(b.steps)}</span> <small>kcal</small></span>${icon('right')}</button>`] : []),
      ...(b.gym ? [`<div data-k="gy"><span class="tile" style="--c:#2f8fff">${icon('gym')}</span><span class="g"><span>Gimnasio</span><small>${dur(Math.max(1, Math.round(b.gymMin)))}</small></span><span class="v"><span class="num">${nf(b.gym)}</span> <small>kcal</small></span></div>`] : [])];
    return header('Cardio', dayName(k)) + weekStrip(k, x => x.steps || x.sports.length) + `<div class="grid"><div class="col">
    <section class="card"><div class="hero"><div class="dial"><svg class="rings" viewBox="0 0 200 200" role="img" aria-label="${nf(d.steps)} de ${nf(g)} pasos">${ring(88, d.steps / g, 'var(--move)')}</svg><div><b class="num">${nf(d.steps)}</b><small>de ${nf(g)}<br>pasos</small></div></div>
      <div class="legend"><div style="--c:var(--kcal)"><small>Quemadas</small><b class="num">${nf(b.total)}<i> kcal</i></b></div><div style="--c:var(--move)"><small>Distancia a pie</small><b class="num">${nf(b.km, 1)}<i> km</i></b></div><div style="--c:var(--prot)"><small>Ejercicio</small><b class="num">${b.min}<i> min</i></b></div></div></div>
      <div class="btns" style="margin-top:18px"><button class="btn" data-a="open" data-v="steps">${icon('walk')}Anotar</button>${k === key() && !wk && !S.prof.autoSteps && !salud && 'DeviceMotionEvent' in window && navigator.maxTouchPoints ? `<button class="btn" data-a="walk">${icon('timer')}Contar</button>` : ''}</div>${S.canSteps ? `<div class="rows" style="margin-top:8px"><div><span class="g"><span>Contar mis pasos solos</span><small>Los lee de Health Connect, también con la app cerrada</small></span><button class="sw${S.prof.autoSteps ? ' on' : ''}" role="switch" aria-checked="${!!S.prof.autoSteps}" aria-label="Contar mis pasos solos" data-a="autoSteps"></button></div></div>` : !KIT.native && (iPhone || salud) ? `<div class="rows" style="margin-top:8px"><button data-a="open" data-v="salud"><span class="g"><span>Pasos de la app Salud</span><small>${salud?.last ? `Último dato: ${dayName(salud.last.date).toLowerCase()}, ${nf(salud.last.steps)} pasos` : salud ? 'Falta terminar de conectarlos' : 'Que lleguen solos desde tu iPhone'}</small></span>${icon('right')}</button></div>` : ''}</section>
    ${wk ? `<section class="card walk" data-k="walk"><div><small>Contando con el sensor</small><b class="num big" id="walkN">${nf(wk.n)}</b><small class="num" data-since="${wk.start}"></small></div><button class="btn" data-a="walkStop">Terminar</button><p>Deja Gymbros abierto y la pantalla encendida; si se apaga, deja de contar.</p></section>` : ''}
    <button class="act wide" data-a="sport">${icon('pulse')}<span>Registrar deporte<br><small>Tenis, correr, fútbol, bici y más</small></span></button>
    ${rec.length ? `<div class="scroll" style="margin:0 -16px;padding:4px 16px">${rec.map(x => `<button class="chip" style="background:var(--card);min-height:44px" data-k="${x.type}" data-a="sportAgain" data-v="${x.type}" data-min="${x.min}" data-int="${x.int ?? 1}">${sportOf(x).n} · ${dur(x.min)}</button>`).join('')}</div>` : ''}</div>
    <div class="col"><section class="card"><div class="hd"><h2>${lines.length ? `${nf(b.total)} kcal quemadas` : 'Calorías quemadas'}</h2></div>${lines.length ? `<div class="rows">${lines.join('')}</div>` : '<p class="empty">Anota tus pasos o un deporte y verás aquí cuánto quemaste en cada cosa.</p>'}</section>
    <section class="card"><div class="hd"><h2>Pasos de la semana</h2><small class="num">${nf(sum(w, x => day(x).steps))}</small></div><div class="cols mv">${w.map((x, i) => `<div class="${day(x).steps >= g ? 'ok' : ''}"><span class="num">${day(x).steps ? day(x).steps >= 1000 ? nf(day(x).steps / 1000, 1) + 'k' : day(x).steps : ''}</span><i style="height:${day(x).steps / mx * 70}%"></i>${'LMXJVSD'[i]}</div>`).join('')}</div></section>
    <p class="s" style="padding:0 6px">Son calorías activas estimadas con tu peso y la intensidad. No se suman a tu meta de comida, porque tu plan ya incluye tu nivel de actividad.</p></div></div>`;
  },
  gym() {
    const r = ranks(), ws = workouts(), o = overall(r), order = Object.keys(MUSCLES).sort((a, b) => r[b].score - r[a].score), m = monday(key());
    const wk = Array.from({ length: 8 }, (_, i) => { const k = shift(m, (i - 7) * 7); return { k, v: weekStats(k).sets }; }), mx = Math.max(1, ...wk.map(x => x.v));
    const card = (x, own) => `<div class="rt" data-k="${own ? x.id : 't-' + x.name}"><h3>${esc(x.name)}</h3><small>${x.ex.length} ejercicios · ${esc([...new Set(x.ex.flatMap(e => exOf(e.id).m))].slice(0, 3).map(q => MUSCLES[q]).join(', '))}</small><div class="btns" style="flex-wrap:nowrap"><button class="btn p" style="padding:0 14px" data-a="${own ? 'startRt' : 'startTpl'}" data-v="${esc(own ? x.id : x.name)}">Empezar</button><button class="btn" style="flex:0 0 72px;padding:0" data-a="${own ? 'editRt' : 'editTpl'}" data-v="${esc(own ? x.id : x.name)}">Ver</button></div></div>`;
    return header('Gimnasio', ws.length ? `${weekStats(m).n} ${weekStats(m).n === 1 ? 'entreno' : 'entrenos'} esta semana` : 'Tu primer entreno empieza aquí') + `<div class="grid"><div class="col">${liveCard()}
    ${rankCard(o)}
    <section class="card"><div class="hd"><h2>Tus músculos</h2></div>${bodyMap(r)}<div class="tiers">${TIERS.map(t => `<span style="--c:${t.c}">${t.n}</span>`).join('')}</div></section>
    <section class="card"><div class="hd"><h2>Ranking por músculo</h2><button data-a="open" data-v="how">Cómo funciona</button></div><div class="rows">${order.map(x => `<button data-k="${x}" data-a="muscle" data-v="${x}">${badge(r[x].score)}<span class="g"><span>${MUSCLES[x]}</span><small>${tier(r[x].score).n}</small></span><span class="v num">${nf(r[x].score)}</span>${icon('right')}</button>`).join('')}</div></section></div>
    <div class="col">${S.active ? '' : `<button class="btn p w" data-a="startEmpty">${icon('bolt')}Entreno libre</button>`}
    <section><div class="hd" style="margin:4px"><h2>Mis rutinas</h2><button data-a="editRt">Nueva</button></div><div class="scroll" style="margin:0 -16px;padding:4px 16px">${Object.entries(S.routines).map(([id, x]) => card({ id, ...x }, 1)).join('')}${TEMPLATES.map(t => card({ name: t.name, ex: t.ex.map(e => ({ id: e[0] })) })).join('')}</div></section>
    <section class="card"><div class="hd"><h2>Series por semana</h2><small>8 semanas</small></div><div class="cols">${wk.map(x => `<div><span class="num">${x.v || ''}</span><i style="height:${x.v / mx * 70}%"></i>${toDate(x.k).getDate()}/${toDate(x.k).getMonth() + 1}</div>`).join('')}</div></section>
    <section class="card"><div class="hd"><h2>Historial</h2></div>${ws.length ? `<div class="rows">${ws.slice(0, S.moreWos || 8).map(w => `<button data-k="${w.id}" data-a="wd" data-v="${w.id}"><span class="tile" style="--c:#2f8fff">${icon('gym')}</span><span class="g"><span>${esc(w.title)}</span><small>${dayName(key(new Date(w.start)))} · ${Math.max(1, Math.round((w.end - w.start) / 60000))} min</small></span><span class="v"><span class="num">${nf(U(volume(w)))}</span> <small>${unit()}</small></span></button>`).join('')}</div>${ws.length > (S.moreWos || 8) ? '<button class="link" data-a="moreWos">Ver más</button>' : ''}` : '<p class="empty">Cuando termines un entreno, aparece aquí con tus series y récords.</p>'}</section></div></div>`;
  },
  avisos() {
    const l = rems(), on = l.filter(r => r.on).length;
    return header('Avisos', on ? `${on} ${on === 1 ? 'activo' : 'activos'}` : 'Sin recordatorios activos') + `<div class="grid"><div class="col">${remPending()}
    <button class="act wide" data-a="rem">${icon('bell')}<span>Nuevo recordatorio<br><small>Elige la hora y los días</small></span></button>
    ${Object.keys(PACK).some(k => !l.some(r => r.kind === k && r.on)) ? `<button class="card pack" data-k="pack" data-a="remAll"><span class="tile" style="--c:#ff2d55">${icon('spark')}</span><span class="g"><b>Activar todas</b><small>Desayuno, almuerzo, cena, creatina, agua, entreno, dormir, motivación y propósitos</small></span>${icon('right')}</button>` : ''}
    <div class="acts">${['proteina', 'vitaminas'].filter(k => !l.some(r => r.kind === k)).map(k => `<button class="act" data-k="${k}" data-a="remNew" data-v="${k}"><span class="tile" style="--c:${KINDS[k][2]}">${icon(KINDS[k][0])}</span>${KINDS[k][1]}</button>`).join('')}</div></div>
    <div class="col"><section class="card"><div class="hd"><h2>Mis recordatorios</h2></div>${l.length ? `<div class="rows">${l.map(r => remRow(r, null)).join('')}</div>` : '<p class="empty">Crea el primero y Gymbros te avisa con una alarma a esa hora.</p>'}</section>
    ${KIT.native || !PUSH.can ? '' : `<section class="card" data-k="push"><div class="rows"><div><span class="g"><span>Notificaciones en este celular</span><small>${PUSH.active ? 'Te llegan aunque Gymbros esté cerrada' : 'Actívalas para que lleguen con la app cerrada'}</small></span><button class="sw${PUSH.active ? ' on' : ''}" role="switch" aria-checked="${PUSH.active}" aria-label="Notificaciones en este celular" data-a="${PUSH.active ? 'pushOff' : 'pushOn'}" ${S.pushing ? 'disabled' : ''}></button></div></div></section>`}
    <section class="card" ${PUSH.active ? 'hidden' : ''}><h2>¿Y con la app cerrada?</h2><p class="s" style="margin:8px 0 14px">${KIT.native ? 'Tu celular te avisa con una notificación, aunque Gymbros esté cerrada. Si no llegan, revisa que las notificaciones estén permitidas en los ajustes.' : 'La alarma suena mientras Gymbros está abierto. Para que te avise siempre, pasa tus recordatorios al calendario de tu celular.'}</p>${KIT.native ? '' : on ? `<button class="btn w" data-a="open" data-v="cal">${icon('bell')}Pasar a mi calendario</button>` : `<small>Activa al menos un recordatorio para hacerlo.</small>`}</section></div></div>`;
  },
  amigos() {
    if (!S.soc?.uid) return header('Amigos', 'Compitan cada semana') + `<div class="grid"><div class="col"><section class="card center" style="padding:28px 22px"><span class="tile" style="--c:#ff2d55">${icon('people')}</span><h2>Entrena con tus amigos</h2><p class="s">Comparen sus rangos por músculo, sus puntos de la semana y mírense entrenar en vivo.</p><button class="btn p w" data-a="joinCloud" ${S.joining ? 'disabled' : ''}>${S.joining ? 'Activando' : 'Activar mis amigos'}</button><p class="s">Solo los amigos que aceptes verán tu nombre, tu puntaje, tus rangos, tus entrenos, tus pasos y, si lo permites, lo que comes. Tu peso y tus fotos nunca se comparten.</p></section></div><div class="col"><section class="card"><div class="hd"><h2>Tu semana</h2><button data-a="open" data-v="pts">Puntos</button></div><b class="num big">${nf(weekStats(monday(key())).pts)}</b><p class="s">puntos. La tabla vuelve a cero cada lunes.</p></section></div></div>`;
    const wk = monday(key()), mine = weekStats(wk), r = ranks();
    const all = [{ id: me, name: S.prof.name, color: S.prof.color, streak: streak(), pts: mine.pts, sets: mine.sets, score: overall(r) }, ...friends().map(p => ({ ...p, pts: p.week?.key === wk ? +p.week.pts || 0 : 0, sets: p.week?.key === wk ? +p.week.sets || 0 : 0, score: overall(p.ranks || {}) }))].sort((a, b) => b.pts - a.pts);
    const mx = Math.max(1, all[0].pts), fr = friends(), lv = liveFriends(), reqs = (S.soc.friends || []).filter(f => !f.ok && !f.mine), sent = (S.soc.friends || []).filter(f => !f.ok && f.mine);
    return header('Amigos', 'La semana cierra el domingo') + `<div class="grid"><div class="col">${lv.map(p => `<button class="live" data-k="${esc(p.id)}" data-a="friend" data-v="${esc(p.id)}">${ava(p)}<span class="g"><b>${esc(p.name)} está entrenando</b><small>${esc(p.live.title)} · ${esc(p.live.ex)}</small></span><span class="num">${nf(p.live.sets)} series</span></button>`).join('')}
    <section class="card"><div class="hd"><h2>Tabla de la semana</h2><button data-a="open" data-v="pts">Puntos</button></div><div class="rows">${all.map((p, i) => `<button data-k="${esc(p.id)}" ${p.id === me ? 'data-a="open" data-v="profile"' : `data-a="friend" data-v="${esc(p.id)}"`}><b class="num" style="width:18px">${i + 1}</b>${ava(p)}${badge(p.score)}<span class="g"><span>${esc(p.name)}${p.id === me ? ' (tú)' : ''}</span><span class="bar" style="--c:${i ? '#ff8aa3' : '#ff2d55'};display:block"><i style="width:${p.pts / mx * 100}%"></i></span></span><span class="v num">${nf(p.pts)}</span></button>`).join('')}</div></section></div>
    <div class="col">${fr.map(p => { const t = p.today?.date === key() ? p.today : null; return `<section class="card" data-k="${esc(p.id)}"><div class="hd"><span style="display:flex;gap:12px;align-items:center">${ava(p)}<span><h3>${esc(p.name)}</h3><small>${tier(overall(p.ranks || {})).n} · racha de ${nf(p.streak)}</small></span></span><button data-a="friend" data-v="${esc(p.id)}">Comparar</button></div>${friendCardio(p)}${friendMeals(t, p)}<button class="btn w" style="margin-top:12px" data-a="cheer" data-v="${esc(p.id)}">${icon('bolt')}Mandar fuerza</button></section>`; }).join('')}
    ${reqs.length ? `<section class="card" data-k="reqs"><h2>Quieren ser tus amigos</h2><div class="rows">${reqs.map(f => `<div data-k="${esc(f.uid)}">${ava(f)}<span class="g">${esc(f.name)}</span><button class="round" data-a="palNo" data-v="${esc(f.uid)}" aria-label="Rechazar a ${esc(f.name)}">${icon('close')}</button><button class="btn p sm" data-a="palYes" data-v="${esc(f.uid)}">Aceptar</button></div>`).join('')}</div></section>` : ''}
    <section class="card col" data-k="inv"><h2>${fr.length ? 'Suma a alguien más' : 'Agrega a tu primer amigo'}</h2><div class="code"><span><small>Tu código</small><b class="num">${esc(S.soc.code.slice(0, 4))} ${esc(S.soc.code.slice(4))}</b></span><button class="btn p sm" data-a="codeShare">${icon('copy')}Compartir</button></div><div class="say"><input class="in" id="pal" data-keepv maxlength="12" autocomplete="off" autocapitalize="characters" placeholder="Código de tu amigo" aria-label="Código de tu amigo"><button class="btn p" data-a="palAdd">Agregar</button></div>${sent.length ? `<small>Esperando respuesta de ${sent.map(f => esc(f.name)).join(', ')}</small>` : ''}
    <div class="rows" style="margin-top:8px"><div><span class="g">Compartir lo que como</span><button class="sw${S.prof.share ? ' on' : ''}" role="switch" aria-checked="${!!S.prof.share}" aria-label="Compartir lo que como" data-a="share"></button></div></div></section></div></div>`;
  }
};
function friendCardio(p) {
  const c = p.cardio?.date === key() ? p.cardio : null; if (!c || !(c.steps || c.sports?.length)) return '';
  return `<p class="s">Hoy: ${[c.steps ? `${nf(c.steps)} pasos` : '', ...(Array.isArray(c.sports) ? c.sports : []).map(x => `${esc(x.n)} ${dur(Math.round(num(x.min)))}`)].filter(Boolean).join(' · ')}</p>`;
}
function friendMeals(t, p) {
  if (!p.today) return '<p class="empty">Prefiere no compartir sus comidas.</p>';
  if (!t?.meals?.length) return '<p class="empty">Hoy todavía no registra comidas.</p>';
  return `<small>Hoy: ${nf(t.kcal)} de ${nf(t.goal)} kcal · ${nf(t.p)} g de proteína · ${nf(t.water)} vasos</small><div class="rows">${t.meals.map(m => `<div>${art(m.name)}<span class="g"><span>${esc(m.name)}</span><small>${esc(SLOTS[m.slot] || '')} · ${nf(m.p)} g de proteína</small></span><span class="v num">${nf(m.kcal)}</span></div>`).join('')}</div>`;
}
function line(v) {
  const a = Math.min(...v), b = Math.max(...v), h = b - a || 1, pt = v.map((y, i) => `${i / (v.length - 1) * 300},${80 - (y - a) / h * 66}`);
  return `<svg class="line" viewBox="0 0 300 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0,90 L${pt.join(' L')} L300,90z" fill="var(--kcal)" opacity=".13"/><path d="M${pt.join(' L')}" fill="none" stroke="var(--kcal)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}

/* ───────── Bienvenida ───────── */
const GOALS = { bajar: ['Perder grasa', 'Déficit moderado y proteína alta'], mantener: ['Mantenerme', 'Comer mejor y rendir más'], subir: ['Ganar músculo', 'Superávit ligero para crecer'] };
const ACTS = [['Poco activo', 'Trabajo sentado, casi sin ejercicio'], ['Ligero', '1 a 3 entrenos por semana'], ['Activo', '3 a 5 entrenos por semana'], ['Muy activo', '6 o más, o trabajo físico']];
const ADDHOME = !KIT.native && /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
function onboarding() {
  const o = S.ob ||= { step: 0, name: '', sex: 'h', age: 25, height: 170, weight: 70, goal: 'subir', act: 2 }, q = plan(o);
  const steps = [
    `<div class="center"><svg width="112" height="112" viewBox="0 0 104 104" fill="none" stroke="var(--accent)" stroke-width="9" stroke-linecap="round" aria-hidden="true"><path d="M33 52h38M28 30v44M76 30v44M13 41v22M91 41v22"/></svg><h1 style="font-size:46px">Gymbros</h1><p class="s" style="font-size:18px;max-width:320px">Come bien, entrena fuerte y supera a tus amigos.</p>${ADDHOME ? `<div class="card addh"><b>Primero agrégala a tu inicio</b><p class="s">En Safari toca <b>Compartir</b> y luego <b>Agregar a inicio</b>. Ábrela desde su ícono y empieza ahí, para que tus datos no se pierdan.</p></div>` : ''}</div>`,
    `<h1>¿Cómo te llamas?</h1>${field('Así te verán tus amigos', 'name', o.name, 'maxlength="24" autocomplete="given-name" placeholder="Tu nombre"')}`,
    `<h1>Sobre tu cuerpo</h1>${seg('sex', o.sex, [['h', 'Hombre'], ['m', 'Mujer'], ['x', 'Otro']])}${[['Edad', 'age', 14, 80, 'años', 1], ['Estatura', 'height', 130, 215, 'cm', 1], ['Peso', 'weight', 35, 180, 'kg', .5]].map(([n, m, a, b, u, st]) => `<div class="card"><div class="hd" style="margin:0"><span>${n}</span><span><b class="num" style="font-size:28px">${nf(o[m], 1)}</b> <small>${u}</small></span></div>${slider(m, o[m], a, b, st)}</div>`).join('')}<small>Tu peso y tus medidas son privados.</small>`,
    `<h1>¿Qué buscas?</h1>${Object.entries(GOALS).map(([k, [a, b]]) => `<button class="opt${o.goal === k ? ' on' : ''}" aria-pressed="${o.goal === k}" data-a="set" data-m="goal" data-v="${k}"><span><h3>${a}</h3><small>${b}</small></span></button>`).join('')}`,
    `<h1>¿Cuánto te mueves?</h1>${ACTS.map(([a, b], i) => `<button class="opt${o.act === i ? ' on' : ''}" aria-pressed="${o.act === i}" data-a="set" data-m="act" data-v="${i}" data-n><span><h3>${a}</h3><small>${b}</small></span></button>`).join('')}`,
    `<h1>Tu plan, ${esc(o.name.split(' ')[0])}</h1><div class="card center"><small>Meta diaria</small><b class="num big">${nf(q.kcal)}</b><small>kcal</small></div><div class="card stat"><div><b class="num">${q.p} g</b><small>Proteína</small></div><div><b class="num">${q.c} g</b><small>Carbos</small></div><div><b class="num">${q.f} g</b><small>Grasa</small></div></div><small>${q.keep ? 'Por tu edad o tu peso actual, te proponemos mantener y no recortar calorías. ' : ''}Es una estimación. Puedes cambiarla en tu perfil; si tienes una condición médica, consúltala con un profesional.</small>`
  ];
  return `<div class="ob">${o.step ? `<div style="display:flex;gap:14px;align-items:center"><button class="round" data-a="ob" data-v="-1" aria-label="Atrás">${icon('left')}</button><div class="prog" style="flex:1"><i style="width:${o.step * 20}%"></i></div></div>` : ''}<div class="mid" data-k="step${o.step}">${steps[o.step]}</div><button class="btn p w" id="obNext" data-a="ob" data-v="1" ${o.step === 1 && !o.name.trim() ? 'disabled' : ''}>${['Empezar', 'Continuar', 'Continuar', 'Continuar', 'Ver mi plan', 'Entrar a Gymbros'][o.step]}</button></div>`;
}

/* ───────── Hojas ───────── */
const INT = ['Suave', 'Media', 'Fuerte'], dur = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
const per = (f, g) => ({ n: f.n, g, kcal: f.kcal * g / 100, p: f.p * g / 100, c: f.c * g / 100, f: f.f * g / 100 });
const foodOf = s => s.f || FOODS[s.i];
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'internet'; } };
const itemsTotal = a => ({ kcal: sum(a, x => x.kcal), p: sum(a, x => x.p), c: sum(a, x => x.c), f: sum(a, x => x.f) });
const macroStat = t => `<div class="card stat" style="grid-template-columns:repeat(4,minmax(0,1fr))"><div><b class="num">${nf(t.kcal)}</b><small>kcal</small></div><div><b class="num">${nf(t.p)}</b><small>Proteína</small></div><div><b class="num">${nf(t.c)}</b><small>Carbos</small></div><div><b class="num">${nf(t.f)}</b><small>Grasa</small></div></div>`;
const slotSeg = s => seg('slot', s.slot, Object.entries(SLOTS));
const autoSlot = () => { const h = new Date().getHours(); return h < 11 ? 'desayuno' : h < 16 ? 'almuerzo' : h < 18 ? 'snack' : 'cena'; };
function recents() {
  const seen = new Map();
  for (const d of Object.values(S.days).sort((a, b) => a.date < b.date ? 1 : -1)) { for (const m of d.meals || []) if (!seen.has(m.name)) seen.set(m.name, m); if (seen.size > 14) break; }
  return [...seen.values()];
}
const SHEETS = {
  add: { title: () => 'Registrar', body: () => `<div class="acts"><button class="act wide" data-a="photo">${icon('camera')}<span>Foto de comida<br><small>${AI.on ? 'La IA reconoce qué lleva' : 'Guárdala y calcula sus macros'}</small></span></button><button class="act" data-a="food">${icon('fork')}Buscar comida</button><button class="act" data-a="describe">${icon('text')}Describir comida</button><button class="act" data-a="${S.active ? 'open' : 'startEmpty'}" data-v="wo">${icon('gym')}${S.active ? 'Seguir entreno' : 'Entreno libre'}</button><button class="act" data-a="open" data-v="weight">${icon('scale')}Mi peso</button><button class="act" data-a="sport">${icon('pulse')}Deporte</button><button class="act" data-a="open" data-v="steps">${icon('walk')}Mis pasos</button><button class="act" data-a="scan">${icon('barcode')}Código de barras</button><button class="act" data-a="rem">${icon('bell')}Recordatorio</button></div><button class="btn w" data-a="water" data-v="1">${icon('drop')}Un vaso de agua (llevas ${day(key()).water})</button>` },
  rem: { title: s => s.id ? 'Editar recordatorio' : 'Nuevo recordatorio', body: s => `<div class="picks">${Object.entries(KINDS).map(([id, x]) => `<button class="chip${s.kind === id ? ' on' : ''}" aria-pressed="${s.kind === id}" data-a="remKind" data-v="${id}">${id === 'otro' ? 'Otro' : x[1]}</button>`).join('')}</div>${field('Nombre', 'name', s.name, 'maxlength="40" placeholder="Ej. Tomar magnesio"')}${seg('mode', s.mode, [['hora', 'A una hora'], ['cada', 'Cada cierto tiempo']])}
  ${s.mode === 'cada' ? `<div class="card col" data-k="cada"><small>Cada cuánto</small>${seg('every', s.every, [1, 2, 3, 4].map(n => [n, `${n} h`])).replaceAll('data-a="set"', 'data-a="set" data-n')}<div class="two">${field('Desde', 'from', s.from, 'type="time"')}${field('Hasta', 'to', s.to, 'type="time"')}</div></div>` : `<div class="card col" data-k="hora">${s.times.map((x, i) => `<div style="display:flex;gap:10px;align-items:center"><input class="in" type="time" id="tm${i}" data-m="times.${i}" value="${esc(x)}" aria-label="Hora ${i + 1}">${s.times.length > 1 ? `<button class="round" data-a="remTimeDel" data-v="${i}" aria-label="Quitar hora">${icon('trash')}</button>` : ''}</div>`).join('')}${s.times.length < 8 ? `<button class="link" data-a="remTime">Agregar otra hora</button>` : ''}</div>`}
  <div class="card"><small>Días</small><div class="dows">${[0, 1, 2, 3, 4, 5, 6].map(i => `<button class="${s.days.includes(i) ? 'on' : ''}" aria-pressed="${s.days.includes(i)}" aria-label="${['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'][i]}" data-a="remDay" data-v="${i}">${'LMXJVSD'[i]}</button>`).join('')}</div></div><button class="btn p w" data-a="saveRem">Guardar</button>${s.id ? `<button class="btn red w" data-a="delRem">${icon('trash')}Eliminar</button>` : ''}` },
  alarm: { title: () => 'Es hora', bye: s => clearInterval(s.bell), body: s => s.ids.map(id => rems().find(r => r.id === id)).filter(Boolean).map(r => { const K = KINDS[r.kind] || KINDS.otro, p = pendingOf(r); return `<div class="card center" data-k="${r.id}"><span class="tile ringing" style="--c:${K[2]}">${icon(K[0])}</span><h2>${esc(r.name)}</h2>${p != null ? `<b class="num big">${clock(p)}</b>` : ''}<button class="btn p w" data-a="remDone" data-v="${r.id}">${K[3]}</button><div class="btns" style="width:100%"><button class="btn" data-a="remSnooze" data-v="${r.id}">En 10 min</button><button class="btn" data-a="remSkip" data-v="${r.id}">Omitir</button></div></div>`; }).join('') },
  cal: { title: () => 'Alarma con la app cerrada', body: () => `<div class="card col"><p>Una página web no puede sonar cuando está cerrada. El calendario de tu celular sí.</p><p>Descarga el archivo, ábrelo y acepta agregar los eventos. Tu calendario te avisará a cada hora, según tus ajustes de notificaciones.</p></div><button class="btn p w" data-a="remCal">Descargar para mi calendario</button><p class="s">En iPhone se abre con Calendario. En Android depende de tu app: si no lo acepta, impórtalo desde calendar.google.com en un computador. Si luego cambias un recordatorio aquí, el calendario no se entera: borra los eventos viejos y descárgalo otra vez.</p>` },
  sport: { title: s => s.id ? 'Editar deporte' : 'Registrar deporte', body: s => `<input class="in" id="sportq" data-m="q" data-r value="${esc(s.q || '')}" placeholder="Ej. jugué tenis 2 horas" aria-label="Escribe qué hiciste" autocomplete="off"><div class="card center"><small>${sportOf(s).n} · ${dur(s.min)}</small><b class="num big">${nf(sportKcal(s))}</b><small>kcal quemadas</small></div><div class="picks">${Object.entries(SPORTS).map(([id, x]) => `<button class="chip${s.type === id ? ' on' : ''}" aria-pressed="${s.type === id}" data-a="set" data-m="type" data-v="${id}">${x[0]}</button>`).join('')}</div><div class="card"><div class="hd" style="margin:0"><span>Duración</span><b class="num" style="font-size:24px">${dur(s.min)}</b></div>${slider('min', Math.min(s.min, 240), 5, 240, 5)}</div>${seg('int', s.int, INT.map((n, i) => [i, n])).replaceAll('data-a="set"', 'data-a="set" data-n')}<button class="btn p w" data-a="saveSport">${s.id ? 'Guardar cambios' : 'Registrar'}</button>${s.id ? `<button class="btn red w" data-a="delSport">${icon('trash')}Eliminar</button>` : ''}` },
  salud: { title: () => 'Pasos de Salud', body: s => !salud ? `<div class="card col"><p class="s">Tu iPhone cuenta tus pasos todo el día, aunque Gymbros esté cerrada. Un atajo tuyo los lee en la app Salud y los trae aquí.</p><p class="s">Solo viaja el total de pasos de hoy, sin tu nombre. Lo armas una sola vez.</p></div><button class="btn p w" data-a="saludOn">Empezar</button>`
    : `${salud.last ? `<div class="card center"><h2 class="num">${nf(salud.last.steps)} pasos</h2><small>${dayName(salud.last.date)}, ${new Date(salud.last.at).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' })}</small></div>` : salud.bad ? '<div class="card center"><h2>Llegó algo que no es un número</h2><small>Revisa el paso 4: en lugar de PASOS debe ir el resultado de la suma.</small></div>' : ''}
    <section class="card col"><h3>1. Crea el atajo</h3><p class="s">Abre la app Atajos, toca + y ponle de nombre <b>gymbros-pasos</b>, tal cual. Luego agrega estas 4 acciones, en orden, con el buscador.</p><a class="btn w" href="shortcuts://create-shortcut">Abrir Atajos</a></section>
    <section class="card col"><h3>2. Buscar muestras de salud</h3><p class="s">En Tipo elige <b>Pasos</b>. Agrega el filtro <b>Fecha de inicio</b>, <b>es hoy</b>. En Agrupar por elige <b>Día</b>.</p></section>
    <section class="card col"><h3>3. Calcular estadísticas</h3><p class="s">Cambia Promedio por <b>Suma</b>.</p></section>
    <section class="card col"><h3>4. Texto</h3><p class="s">Pega este texto. Borra la palabra <b>PASOS</b>, deja las comillas y pon ahí la variable con el resultado de la suma.</p><button class="btn w" data-a="saludCopy" data-v="body">Copiar texto</button></section>
    <section class="card col"><h3>5. Obtener contenido de URL</h3><p class="s">Pega el enlace y abre las opciones. En Método elige <b>PATCH</b>, en Cuerpo elige <b>Archivo</b>, y como archivo pon el <b>Texto</b> del paso 4.</p><button class="btn w" data-a="saludCopy" data-v="url">Copiar enlace</button><p class="s">El enlace lleva tu código secreto: no lo compartas.</p></section>
    <section class="card col"><h3>6. Pruébalo</h3><p class="s">La primera vez el iPhone pide permisos: elige Permitir siempre. Después vuelve a Gymbros.</p><a class="btn ${salud.last ? '' : 'p '}w" href="shortcuts://run-shortcut?name=gymbros-pasos">Actualizar ahora</a></section>
    <section class="card col"><h3>7. Que se haga solo</h3><p class="s">En Atajos entra en Automatización y crea una nueva. Elige App, marca las que más abres, como WhatsApp, deja Se abre y Ejecutar inmediatamente, y escoge gymbros-pasos.</p><p class="s">Cada vez que abras una de esas apps se envían tus pasos, y Gymbros los muestra al entrar.</p></section>
    <button class="btn red w" data-a="saludOff">${s.sure ? 'Toca otra vez para desconectar' : 'Desconectar'}</button>` },
  steps: { title: () => 'Mis pasos', body: s => { s.n ??= day(cardioDay()).steps || ''; return `${field(`Total de ${dayName(cardioDay()).toLowerCase()}`, 'n', s.n, 'inputmode="numeric" placeholder="Ej. 8400"')}<div class="btns">${[500, 1000, 2500].map(x => `<button class="btn" data-a="plusSteps" data-v="${x}">+${nf(x)}</button>`).join('')}</div><button class="btn p w" data-a="saveSteps">Guardar</button><p class="s">Mira el total en Salud (iPhone), Google Fit o tu reloj y cópialo aquí. Este número reemplaza el que ya tenías ese día.</p>`; } },
  food: {
    title: s => 'Agregar comida',
    body: s => {
      const q = norm(s.q || ''), rc = recents().filter(m => !q || norm(m.name).includes(q)).slice(0, q ? 4 : 8), pr = Object.entries(S.prods).filter(([, f]) => !q || norm(f.n + ' ' + (f.brand || '')).includes(q)).sort((a, b) => (b[1].t || 0) - (a[1].t || 0)).slice(0, q ? 20 : 5), fs = FOODS.map((f, i) => ({ ...f, i })).filter(f => !q || norm(f.n).includes(q)).slice(0, 40);
      return `${slotSeg(s)}<input class="in" id="foodq" data-m="q" data-r type="search" value="${esc(s.q || '')}" placeholder="Alimento, producto o marca" aria-label="Buscar alimento" autocomplete="off"><div class="btns"><button class="btn" data-a="scan">${icon('barcode')}Código</button><button class="btn" data-a="photo">${icon('camera')}Foto</button><button class="btn" data-a="describe">${icon('text')}Describir</button><button class="btn" data-a="manual">${icon('plus')}Manual</button></div>
      ${q.trim().length > 1 ? `<button class="btn p w" data-k="brand" data-a="brand">${icon('search')}<span class="cut">Buscar “${esc(s.q.trim())}” en marcas</span></button>` : ''}
      ${pr.length ? `<section class="card" data-k="prods"><h3>Mis productos</h3><div class="rows">${pr.map(([id, f]) => `<button data-k="p${id}" data-a="prod" data-v="${id}">${art(f.n, 1)}<span class="g"><span>${esc(f.n)}</span><small>${f.brand ? esc(f.brand) + ' · ' : ''}${nf(f.g)} g</small></span><span class="v num">${nf(f.kcal * f.g / 100)}</span>${icon('right')}</button>`).join('')}</div></section>` : ''}
      ${rc.length ? `<section class="card"><h3>Recientes</h3><div class="rows">${rc.map(m => `<button data-k="${m.id}" data-a="again" data-v="${m.id}">${art(m.name)}<span class="g"><span>${esc(m.name)}</span><small>P ${nf(m.p)} · C ${nf(m.c)} · G ${nf(m.f)} g</small></span><span class="v num">${nf(m.kcal)}</span>${icon('plus')}</button>`).join('')}</div></section>` : ''}
      ${fs.length ? `<section class="card"><h3>Alimentos</h3><div class="rows">${fs.map(f => `<button data-k="f${f.i}" data-a="portion" data-v="${f.i}">${art(f.n)}<span class="g"><span>${f.n}</span><small>${f.u} · ${f.g} g</small></span><span class="v num">${nf(f.kcal * f.g / 100)}</span>${icon('right')}</button>`).join('')}</div></section>` : `<p class="empty">No está en la lista básica. Búscalo en marcas, descríbelo o agrégalo manualmente.</p>`}`;
    }
  },
  portion: { title: s => foodOf(s).n, body: s => { const f = foodOf(s); return `<div class="bigart">${foodArt(f.n, !!s.f)}</div>${macroStat(per(f, s.g))}<div class="card"><div class="hd" style="margin:0"><span>Cantidad</span><span><b class="num" style="font-size:28px">${nf(s.g)}</b> <small>g</small></span></div>${slider('g', s.g, 5, Math.max(500, f.g * 3), 5)}<div class="scroll">${[.5, 1, 1.5, 2].map(x => `<button class="chip" data-a="set" data-m="g" data-n data-v="${Math.round(f.g * x)}">${x === 1 ? esc(f.u) : `×${nf(x, 1)}`}</button>`).join('')}</div></div>${slotSeg(s)}<button class="btn p w" data-a="addPortion">Agregar</button>${s.f ? `<p class="s">${f.brand ? `${esc(f.brand)}. ` : ''}${f.src ? `Datos de <a href="${esc(f.src)}" target="_blank" rel="noopener">${esc(host(f.src))}</a>. ` : ''}Compáralos con la etiqueta: la receta puede cambiar según el país.</p><div class="btns"><button class="btn" data-a="prodEdit">Corregir datos</button>${s.id ? `<button class="btn red" data-a="delProd">${icon('trash')}Olvidar</button>` : ''}</div>` : ''}`; } },
  prodform: { title: () => 'Datos del producto', body: s => `${s.hint ? `<p class="s">${esc(s.hint)}</p>` : ''}${field('Producto', 'n', s.n, 'maxlength="60" placeholder="Ej. Yogur griego fresa"')}${field('Marca', 'brand', s.brand, 'maxlength="40"')}<div class="card col"><small>Por cada 100 g o ml</small><div class="two">${[['Calorías (kcal)', 'kcal'], ['Proteína (g)', 'p'], ['Carbos (g)', 'c'], ['Grasa (g)', 'f']].map(([a, m]) => field(a, m, s[m] ?? '', 'inputmode="decimal" placeholder="0"')).join('')}</div>${field('Una porción pesa (g o ml)', 'g', s.g ?? '', 'inputmode="decimal" placeholder="30"')}</div><button class="btn p w" data-a="saveProd">Continuar</button>` },
  brand: { title: s => s.q, bye: s => s.ctl?.abort(), body: s => s.status === 'load' ? `<div class="center" style="padding:30px 14px"><h3>Buscando productos</h3><small>En la base abierta de Open Food Facts.</small></div>` : s.status === 'err' ? `<p>${esc(s.msg)}</p><div class="btns"><button class="btn p" data-a="brandAgain">Intentar de nuevo</button><button class="btn" data-a="prodNew">Escribir los datos</button></div>` : `<section class="card"><div class="rows">${s.list.map((f, i) => `<button data-k="b${i}" data-a="pickProd" data-v="${i}">${art(f.n, 1)}<span class="g"><span>${esc(f.n)}</span><small>${esc(f.brand)} · ${esc(f.u)}</small></span><span class="v num">${nf(f.kcal * f.g / 100)}</span>${icon('right')}</button>`).join('')}</div></section><small>Datos de Open Food Facts, que llena la gente. Las calorías son por porción. Confírmalas con la etiqueta.</small><button class="btn w" data-a="prodNew">No está aquí, escribir los datos</button>` },
  scan: { title: () => 'Código de barras', bye: s => { stopCam(s); s.ctl?.abort(); }, body: s => s.status === 'load' ? `<div class="center" style="padding:30px 14px"><h3>${esc(s.msg)}</h3><small>Unos segundos.</small></div>`
    : s.status === 'miss' ? `<div class="card center"><h2>No encontré este producto</h2><small class="num">${esc(s.code)}</small><p class="s">Copia los valores de la tabla nutricional una sola vez. Cuando lo escanees de nuevo saldrá al instante.</p></div>${AI.on ? `<button class="btn p w" data-a="label">${icon('camera')}Foto de la etiqueta</button>` : ''}<button class="btn ${AI.on ? '' : 'p '}w" data-a="prodNew">Escribir los datos</button>`
    : `${s.cam ? `<div class="cam" data-k="cam" data-keep><video id="cam" playsinline muted autoplay></video><i></i></div><p class="s center">Centra el código dentro del marco</p>` : ''}${s.msg ? `<p class="s">${esc(s.msg)}</p>` : ''}<button class="btn ${s.cam ? '' : 'p '}w" data-a="codePhoto">${icon('camera')}Foto del código</button><div class="card col">${field('O escribe el número', 'code', s.code || '', 'inputmode="numeric" maxlength="14" placeholder="Ej. 7702001043224"')}<button class="btn w" data-a="codeGo">Buscar</button></div><button class="link" data-a="prodNew">Mejor escribir los datos de la etiqueta</button>` },
  manual: { title: s => s.id ? 'Editar comida' : 'Comida manual', body: s => `${field('Nombre', 'name', s.name || '', 'maxlength="60" placeholder="Ej. Sándwich de atún"')}<div class="two">${[['Calorías (kcal)', 'kcal'], ['Proteína (g)', 'p'], ['Carbos (g)', 'c'], ['Grasa (g)', 'f']].map(([n, m]) => field(n, m, s[m] ?? '', 'inputmode="decimal" placeholder="0"')).join('')}</div>${slotSeg(s)}<button class="btn p w" data-a="addManual">${s.id ? 'Guardar cambios' : 'Agregar'}</button>` },
  describe: { title: s => s.url ? '¿Qué hay en el plato?' : 'Describe tu comida', bye: s => { if (s.url) setTimeout(() => URL.revokeObjectURL(s.url), 1500); }, body: s => `${s.url ? `<img class="pic" src="${s.url}" alt="Tu plato">` : ''}<textarea class="in" id="desc" data-m="text" placeholder="${s.url && AI.on ? 'Opcional. Ej. frito, con dos cucharadas de aceite' : 'Ej. 150 g de pollo, una taza de arroz, medio aguacate y ensalada'}" aria-label="Descripción">${esc(s.text || '')}</textarea>${slotSeg(s)}${AI.on ? `<button class="btn p w" data-a="runAI">${icon('spark')}${s.url ? 'Analizar foto con IA' : 'Calcular con IA'}</button><button class="btn w" data-a="runText">Calcular solo con el texto, gratis</button><small>${s.url ? 'Escribe lo que no se ve, como el aceite o si está frito: es lo que más ayuda. La foto se envía a Claude para analizarla.' : 'Para algo simple, como "2 huevos y una arepa", la opción gratis es suficiente.'}</small>` : `<button class="btn p w" data-a="runText">${icon('spark')}Calcular macros</button><small>${s.url ? 'La foto queda guardada con tu comida. ' : ''}Escribe los alimentos con su cantidad: gramos, tazas, cucharadas o unidades. Si no pones cantidad, uso una porción normal.</small>${s.url ? '<button class="link" data-a="open" data-v="ia">Quiero que la IA analice mis fotos</button>' : ''}`}` },
  ai: {
    title: s => s.status === 'done' ? 'Revisa tu plato' : s.status === 'load' ? 'Analizando' : 'No salió', bye: s => s.ctl?.abort(),
    body: s => {
      const pic = s.url ? `<div class="${s.status === 'load' ? 'scan' : ''}"><img class="pic" src="${s.url}" alt="Tu plato"></div>` : '';
      if (s.status === 'load') return `${pic}<div class="center" style="padding:14px" role="status"><h3>${s.url ? 'Mirando tu plato' : 'Calculando macros'}</h3><small>${s.model === 'sonnet' ? 'Con Sonnet tarda un poco más' : 'Unos segundos'}</small></div>`;
      if (s.status === 'err') return `${pic}<p>${esc(s.msg)}</p><div class="btns"><button class="btn p" data-a="close">Cambiar el texto</button><button class="btn" data-a="manual">Escribir macros</button></div>`;
      return `${pic}${field('Nombre', 'name', s.name, 'maxlength="60"')}${macroStat(itemsTotal(s.items))}${s.ask && s.opts?.length ? `<section class="card col"><b>${esc(s.ask)}</b><div class="picks">${s.opts.map(o => `<button class="chip" data-a="aiAnswer" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div></section>` : ''}${s.miss?.length ? `<p class="s">No reconocí: ${esc(s.miss.slice(0, 5).join(', '))}. Agrégalo aparte si suma calorías.</p>` : ''}<section class="card"><div class="hd"><h3>Ingredientes</h3><small>${s.items.length}</small></div><div class="rows">${s.items.map((x, i) => `<div class="ing" data-k="i${x.k}">${art(x.n)}<span class="g"><span>${esc(x.n)}</span><small>${nf(x.kcal)} kcal · P ${nf(x.p)} · C ${nf(x.c)} · G ${nf(x.f)}${x.est ? ' · valor estimado' : ''}</small></span><button class="round trash" data-a="ingDel" data-v="${i}" aria-label="Quitar ${esc(x.n)}">${icon('trash')}</button><button class="round" data-a="gram" data-v="${i}" data-d="-1" aria-label="Menos ${esc(x.n)}">${icon('minus')}</button><b class="num" style="width:52px;text-align:center">${nf(x.g)} g</b><button class="round" data-a="gram" data-v="${i}" data-d="1" aria-label="Más ${esc(x.n)}">${icon('plus')}</button></div>`).join('') || '<p class="empty">No queda ningún ingrediente. Añade el primero.</p>'}</div><button class="btn w" style="margin-top:12px" data-a="ingAdd">${icon('plus')}Añadir ingrediente</button></section>${slotSeg(s)}<button class="btn p w" data-a="addAI" ${s.items.length ? '' : 'disabled'}>Agregar a mi día</button>${s.usd != null ? `${s.model === 'haiku' ? `<button class="btn w" data-a="aiBetter">${icon('spark')}Analizar mejor con Sonnet</button>` : ''}<small>Analizado con ${AI.MODELS[s.model].n}, confianza ${esc(s.conf)}. ${esc(s.note)} Costó cerca de ${cents(s.usd)}. Los gramos son a ojo: ajústalos si ves algo distinto.</small>` : '<small>Es una estimación con valores promedio de cada alimento. Ajusta los gramos si ves algo distinto.</small>'}`;
    }
  },
  ing: { title: () => 'Añadir ingrediente', body: s => {
    const q = norm(s.q || '').trim(), hit = n => q.split(/\s+/).every(w => norm(n).includes(w)), row = (f, id, own) => `<button data-k="${id}" data-a="ingPick" data-v="${id}">${art(f.n, own)}<span class="g"><span>${esc(f.n)}</span><small>${f.brand ? esc(f.brand) + ' · ' : ''}${esc(f.u || '1 porción')} · ${nf(f.g)} g</small></span><span class="v num">${nf(f.kcal * f.g / 100)}</span>${icon('plus')}</button>`;
    const pr = Object.entries(S.prods).filter(([, f]) => !q || hit(f.n + ' ' + (f.brand || ''))).slice(0, q ? 12 : 4), fs = FOODS.map((f, i) => [f, i]).filter(([f]) => !q || hit(f.n) || new RegExp(`(?:^|[^a-z])${q.replace(/[^a-z0-9ñ ]/g, '')}`).test(norm(MEALS.WORDS[f.n] || '')));
    return `<input class="in" id="ingq" data-m="q" data-r type="search" value="${esc(s.q || '')}" placeholder="Ej. aceite, queso, salsa" aria-label="Buscar ingrediente" autocomplete="off">${pr.length ? `<section class="card" data-k="pr"><h3>Mis productos</h3><div class="rows">${pr.map(([id, f]) => row(f, 'p:' + id, 1)).join('')}</div></section>` : ''}${fs.length ? `<section class="card" data-k="fs"><h3>Alimentos</h3><div class="rows">${fs.map(([f, i]) => row(f, 'f:' + i)).join('')}</div></section>` : '<p class="empty">No está en la lista. Escríbelo a mano con sus calorías.</p>'}<button class="btn w" data-k="man" data-a="ingNew">Escribirlo a mano</button>`; } },
  ingnew: { title: () => 'Ingrediente a mano', body: s => `${field('Nombre', 'n', s.n, 'maxlength="50" placeholder="Ej. Salsa de la casa"')}<div class="two">${[['Gramos', 'g'], ['Calorías (kcal)', 'kcal'], ['Proteína (g)', 'p'], ['Carbos (g)', 'c'], ['Grasa (g)', 'f']].map(([a, m]) => field(a, m, s[m] ?? '', 'inputmode="decimal" placeholder="0"')).join('')}</div><small>Los valores son para esos gramos, no por cada 100.</small><button class="btn p w" data-a="ingSave">Añadir</button>` },
  meal: { title: s => findMeal(s)?.name || 'Comida', body: s => { const m = findMeal(s); if (!m) return ''; return `${shot(m, 'pic')}${macroStat(m)}${m.items?.length ? `<section class="card"><div class="rows">${m.items.map(x => `<div>${art(x.n)}<span class="g">${esc(x.n)}</span><small>${nf(x.g)} g</small><span class="v num">${nf(x.kcal)}</span></div>`).join('')}</div></section>` : ''}<div class="btns"><button class="btn" data-a="editMeal">Editar</button><button class="btn" data-a="repeatMeal">${icon('copy')}Repetir hoy</button><button class="btn red" data-a="delMeal">${icon('trash')}Eliminar</button></div>`; } },
  ia: { title: () => 'Fotos con IA', body: s => AI.on ? `<div class="card col"><small>Este mes</small><b class="num big">${nf(AI.use.usd, 2)}<span class="u"> USD</span></b><small>${nf(AI.use.n)} ${AI.use.n === 1 ? 'análisis' : 'análisis'} en este celular. Es un cálculo; el cobro exacto está en platform.claude.com.</small></div><section class="card col"><small>Modelo para cada foto</small>${seg('m', AI.model, [['haiku', 'Haiku'], ['sonnet', 'Sonnet']]).replaceAll('data-a="set"', 'data-a="iaModel"')}<p class="s">Haiku cuesta cerca de 0,001 USD por foto. Sonnet es más capaz y cuesta entre 0,01 y 0,02 USD. Con Haiku siempre puedes tocar "Analizar mejor" en un plato difícil.</p></section><section class="card"><div class="rows"><div><span class="g"><span>Clave guardada</span><small>Termina en ${esc(AI.tail)}</small></span><button class="btn red sm" data-a="iaOff">${s.sure ? 'Confirmar' : 'Quitar'}</button></div></div></section>`
    : `<div class="card col"><p>Claude puede reconocer tu plato y estimar los gramos. Se paga por uso con tu propia cuenta de la API, aparte de la suscripción de Claude.</p><p class="s"><b>1.</b> Entra en <a href="https://platform.claude.com" target="_blank" rel="noopener">platform.claude.com</a>, crea la cuenta y carga un saldo pequeño.<br><b>2.</b> Pon un límite de gasto mensual.<br><b>3.</b> Crea una clave de la API y pégala aquí.</p></div><label class="fld">Clave de la API<input class="in" type="password" id="iaKey" data-keepv autocomplete="off" spellcheck="false" placeholder="sk-ant-…"></label><button class="btn p w" data-a="iaSave" ${s.busy ? 'disabled' : ''}>${s.busy ? 'Comprobando' : 'Guardar clave'}</button><small>La clave es como una contraseña: se queda en este celular y solo se envía a Anthropic. No la compartas por chat. Las fotos que analices también se envían a Anthropic.</small>` },
  suggest: { title: () => '¿Qué como?', body: s => !s.list ? '' : `<p class="s">${s.left.kcal > 0 ? `Te quedan ${nf(s.left.kcal)} kcal${s.left.p > 0 ? ` y ${nf(s.left.p)} g de proteína` : ''} hoy.` : 'Ya llegaste a tu meta de hoy. Si tienes hambre, come algo ligero.'}</p>${s.list.map((x, i) => `<section class="card" data-k="${esc(x.name)}"><div class="hd"><h3>${esc(x.name)}</h3><b class="num">${nf(x.kcal)} <small>kcal</small></b></div><div class="rows">${x.items.map(q => `<div>${art(q.n)}<span class="g">${esc(q.n)}</span><small>${nf(q.g)} g</small></div>`).join('')}</div><button class="btn w" style="margin-top:12px" data-a="useIdea" data-v="${i}">Agregar · ${nf(x.p)} g de proteína</button></section>`).join('')}<button class="btn w" data-a="suggestAgain">Otras ideas</button>` },
  goal: { title: () => 'Editar propósito', body: s => `${field('Propósito', 't2', s.t2 ?? s.v, 'maxlength="90"')}<button class="btn p w" data-a="goalSave">Guardar</button><p class="s">Los propósitos no se borran: se tachan cuando los cumples. El lunes empieza una lista nueva.</p>` },
  dish: { title: s => TIENDA.R[S.buy.plan[s.i].r].n, body: s => { const x = S.buy.plan[s.i], r = TIENDA.R[x.r], n = S.buy.o.people, m = TIENDA.macros(r.ing, x.k); return `${dishPic(r, 'pic')}<p class="s">${DAYS[x.d]}, ${MEAL3[x.s].toLowerCase()} · ${r.min} minutos</p>${macroStat(m)}<section class="card"><div class="hd"><h3>Ingredientes</h3><small>${n === 1 ? 'Para una persona' : `Para ${n} personas`}</small></div><div class="rows">${r.ing.map(([id, g]) => `<div data-k="${id}">${art(TIENDA.P[id].n)}<span class="g">${TIENDA.P[id].n}</span><b class="num">${id === 'huevo' ? `${nf(g * x.k * n / 55, 1)} und` : `${nf(g * x.k * n)} g`}</b></div>`).join('')}</div></section><section class="card"><h3>Preparación</h3><ol class="steps">${r.steps.map(t => `<li>${t}</li>`).join('')}</ol></section><div class="btns"><button class="btn" data-a="dishSwap">${icon('swap')}Cambiar</button><button class="btn p" data-a="dishEat">${icon('check')}Me lo comí</button></div><small>Foto de referencia: <a href="${esc(r.src)}" target="_blank" rel="noopener">${esc(r.by)}</a>, ${r.lic}.</small>`; } },
  item: { title: s => TIENDA.P[s.id].n, body: s => { const p = TIENDA.P[s.id], q = TIENDA.prices(s.id), l = Object.keys(q).map(k => ({ k, x: q[k].slice().sort((a, b) => a.price / a.g - b.price / b.g)[0] })).sort((a, b) => a.x.price / a.x.g - b.x.price / b.x.g), used = S.buy?.plan.some(x => TIENDA.R[x.r].ing.some(i => i[0] === s.id)), has = S.buy?.have.includes(s.id);
    return `<div class="bigart">${foodArt(p.n)}</div>${macroStat(p)}<small>Por 100 g tal como lo compras.</small><section class="card"><h3>Precio en cada tienda</h3><div class="rows">${l.map(({ k, x }) => `<div data-k="${k}"><i class="dotc" style="--c:${TIENDA.STORES[k][1]}"></i><span class="g"><span>${TIENDA.STORES[k][0]}${x.est ? ' (cálculo)' : ''}</span><small>${esc(x.name)}</small></span><span class="v"><b class="num">${money(x.price)}</b><small style="display:block">${money(x.price / x.g * 100)} por 100 g</small></span></div>`).join('')}</div></section>${used ? `<section class="card"><div class="rows"><div><span class="g"><span>Ya lo tengo en casa</span><small>Lo quita de la cuenta</small></span><button class="sw${has ? ' on' : ''}" role="switch" aria-checked="${!!has}" aria-label="Ya lo tengo en casa" data-a="buyHave" data-v="${s.id}"></button></div></div></section>` : ''}`; } },
  weight: { title: () => 'Mi peso', body: s => { s.w ??= U(S.prof.weight); const a = isLb() ? 77 : 35, b = isLb() ? 400 : 180; return `<div class="card center"><b class="num big">${nf(s.w, 1)}</b><small>${unit()}</small>${slider('w', s.w, a, b, .1)}<div class="btns" style="width:100%"><button class="btn" data-a="nudge" data-v="-0.1">− 0,1</button><button class="btn" data-a="nudge" data-v="0.1">+ 0,1</button></div></div><button class="btn p w" data-a="saveWeight">Guardar peso de hoy</button>`; } },
  how: { title: () => 'Cómo subes de rango', body: () => `<div class="card col"><p>Cada músculo tiene un puntaje de 0 a 100.</p><p><b>70 puntos por fuerza.</b> Tomamos tu mejor serie, estimamos tu máximo a una repetición y lo comparamos con tu peso corporal.</p><p><b>30 puntos por constancia.</b> Cuentan tus series de los últimos 28 días; con 40 llegas al tope. Los músculos secundarios suman media serie.</p></div><div class="card col"><p><b>Tres pasos por rango.</b> De Hierro a Campeón subes de III a II y a I. Las estrellas del logo muestran en cuál vas.</p><p><b>GYMBRO es el tope.</b> Se llega con 93 puntos o más: fuerza de élite y constancia completa.</p><p>Tu rango general es el promedio de tus 12 músculos.</p></div>${ladder(overall(ranks()))}` },
  rank: { title: () => 'Tu rango', body: () => { const r = ranks(), o = overall(r), t = tier(o), near = Object.keys(MUSCLES).map(m => ({ m, x: tier(r[m].score), left: (tier(r[m].score).next?.min ?? 999) - r[m].score })).filter(q => q.x.next && r[q.m].score > 0).sort((a, b) => a.left - b.left).slice(0, 3);
    return `<div class="card center rkbig">${badge(o)}<h2>${t.n}</h2><div class="bar" style="width:100%;--c:${t.c || 'var(--ink2)'}"><i style="width:${t.p * 100}%"></i></div><small>${t.next ? `${nf(o, 1)} puntos. Te faltan ${nf(Math.max(.1, t.next.min - o), 1)} para ${t.next.n}` : 'Llegaste al tope. Ahora toca mantenerlo'}</small></div>${near.length ? `<section class="card"><h3>Más cerca de subir</h3><div class="rows">${near.map(q => `<button data-k="${q.m}" data-a="muscle" data-v="${q.m}">${badge(r[q.m].score)}<span class="g"><span>${MUSCLES[q.m]}</span><small>${ptsOf(q.left)} para ${q.x.next.n}</small></span>${icon('right')}</button>`).join('')}</div></section>` : ''}${ladder(o)}<button class="btn w" data-a="open" data-v="how">Cómo funciona</button>`; } },
  pts: { title: () => 'Cómo se suman puntos', body: () => `<div class="card"><div class="rows">${[['Cada serie completada, hasta 60 por día', '+2'], ['Cada 5 minutos de deporte, hasta 30 por día', '+1'], ['Llegar a tu meta de pasos', '+10'], ['Llegar a tu proteína', '+10'], ['Llegar a tu meta de agua', '+10'], ['Calorías a ±10 % de tu meta', '+10']].map(([a, b]) => `<div><span class="g">${a}</span><b class="num">${b}</b></div>`).join('')}</div></div><p class="s">Todos compiten contra sus propias metas, así que pesar más o levantar más no da ventaja. La tabla vuelve a cero cada lunes.</p>` },
  muscle: { title: s => MUSCLES[s.m], body: s => { const x = ranks()[s.m], q = tier(x.score), nx = q.next; return `<div class="card center">${badge(x.score)}<h2>${tier(x.score).n}</h2><div class="bar" style="width:100%;--c:${tier(x.score).c || 'var(--ink2)'}"><i style="width:${Math.max(2, q.p * 100)}%"></i></div><small>${nx ? q.i < 0 ? 'Haz una serie para entrar al ranking' : `Te faltan ${ptsOf(nx.min - x.score)} para ${nx.n}` : 'Rango máximo'}</small></div><div class="card stat"><div><b class="num">${nf(70 * x.str)}</b><small>Fuerza / 70</small></div><div><b class="num">${nf(30 * Math.min(1, x.sets / 40))}</b><small>Constancia / 30</small></div><div><b class="num">${nf(x.sets, 1)}</b><small>Series, 28 días</small></div></div>${x.best ? `<div class="card"><small>Mejor serie</small><h3>${esc(x.best.ex)}: ${+x.best.kg ? `${nf(U(x.best.kg), 1)} ${unit()} × ` : ''}${x.best.reps} reps</h3></div>` : ''}<section class="card"><h3>Ejercicios para ${MUSCLES[s.m].toLowerCase()}</h3><div class="rows">${allEx().filter(e => e.m.includes(s.m)).map(e => `<div data-k="${e.id}"><span class="g">${esc(e.name)}</span><small>${esc(e.eq)}</small></div>`).join('')}</div></section>`; } },
  rt: { title: s => s.id ? 'Rutina' : 'Nueva rutina', body: s => `${field('Nombre', 'name', s.name, 'maxlength="40" placeholder="Ej. Pecho y tríceps"')}${s.ex.length ? `<section class="card"><div class="rows">${s.ex.map((x, i) => `<div data-k="${x.k}" style="flex-wrap:wrap"><span class="g" style="flex:1 1 100%;display:flex;align-items:center"><span class="g">${esc(exOf(x.id).name)}</span><button class="round" data-a="rtDel" data-v="${i}" aria-label="Quitar">${icon('trash')}</button></span><label class="fld" style="flex:1">Series<input class="in" id="rs${x.k}" inputmode="numeric" data-m="ex.${i}.sets" value="${esc(x.sets)}"></label><label class="fld" style="flex:1">Repeticiones<input class="in" id="rr${x.k}" inputmode="numeric" data-m="ex.${i}.reps" value="${esc(x.reps)}"></label></div>`).join('')}</div></section>` : '<p class="empty">Agrega los ejercicios que haces en este día.</p>'}<button class="btn w" data-a="pick">${icon('plus')}Agregar ejercicio</button><div class="btns"><button class="btn" data-a="saveRt" ${s.ex.length ? '' : 'disabled'}>Guardar</button><button class="btn p" data-a="goRt" ${s.ex.length ? '' : 'disabled'}>Empezar</button></div>${s.id ? `<button class="btn red w" data-a="delRt">Eliminar rutina</button>` : ''}` },
  pick: { title: () => 'Ejercicios', body: s => { const q = norm(s.q || ''), l = allEx().filter(e => (!s.f || e.m.includes(s.f)) && (!q || norm(e.name + ' ' + e.eq).includes(q))); return `<input class="in" id="exq" data-m="q" data-r type="search" value="${esc(s.q || '')}" placeholder="Buscar ejercicio" aria-label="Buscar ejercicio" autocomplete="off"><div class="scroll">${[['', 'Todos'], ...Object.entries(MUSCLES)].map(([k, n]) => `<button class="chip${(s.f || '') === k ? ' on' : ''}" data-a="set" data-m="f" data-v="${k}">${n}</button>`).join('')}</div><section class="card"><div class="rows">${l.map(e => `<button data-k="${e.id}" data-a="picked" data-v="${e.id}"><span class="g"><span>${esc(e.name)}</span><small>${esc(e.m.map(m => MUSCLES[m]).join(', '))} · ${esc(e.eq)}</small></span>${icon('plus')}</button>`).join('') || '<p class="empty">No aparece. Créalo abajo.</p>'}</div></section><button class="btn w" data-a="newEx">Crear ejercicio propio</button>`; } },
  newex: { title: () => 'Ejercicio propio', body: s => `${field('Nombre', 'name', s.name || '', 'maxlength="50"')}<div class="card"><small>Músculo principal</small><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">${Object.entries(MUSCLES).map(([k, n]) => `<button class="chip${s.m === k ? ' on' : ''}" data-a="set" data-m="m" data-v="${k}">${n}</button>`).join('')}</div></div><button class="btn p w" data-a="saveEx">Crear y agregar</button>` },
  wo: {
    title: () => S.active?.title || 'Entreno', right: () => S.active ? `<span class="num" data-since="${S.active.start}"></span>` : '',
    body: () => {
      const a = S.active; if (!a) return '';
      return `${liveFriends().map(p => `<div class="live" data-k="${esc(p.id)}"><i class="dot"></i><span class="g"><b>${esc(p.name)} entrena contigo</b><small>${esc(p.live.ex)}</small></span><span class="num">${nf(p.live.sets)} series<br>${nf(U(p.live.vol))} ${unit()}</span></div>`).join('')}
      ${a.ex.map((x, i) => { const e = exOf(x.id), pv = previous(x.id); return `<section class="card" data-k="${x.k}"><div class="hd"><span><h3>${esc(e.name)}</h3><small>${esc(e.m.map(m => MUSCLES[m]).join(', '))}${e.eq === 'Mancuernas' ? ' · peso de una mancuerna' : e.bw ? ' · peso extra opcional' : ''}</small></span><button class="round" style="color:inherit" data-a="woDel" data-v="${i}" aria-label="Quitar ${esc(e.name)}">${icon('trash')}</button></div><div class="sets"><small>Serie</small><small>Antes</small><small>${unit()}</small><small>Reps</small><span></span>${x.sets.map((s, j) => { const p = pv[j] || pv.at(-1); return `<b class="num">${j + 1}</b><small>${p ? `${+p.kg ? nf(U(p.kg), 1) + '×' : ''}${p.reps}` : '–'}</small><input class="in" id="k${x.k}${j}" inputmode="decimal" data-set="${i}.${j}.kg" value="${esc(U(s.kg))}" placeholder="${p ? U(p.kg) || 0 : 0}" aria-label="Peso, serie ${j + 1}"><input class="in" id="r${x.k}${j}" inputmode="numeric" data-set="${i}.${j}.reps" value="${esc(s.reps)}" placeholder="${p?.reps || x.goal || 10}" aria-label="Repeticiones, serie ${j + 1}"><button class="ck${s.done ? ' on' : ''}" data-a="check" data-v="${i}.${j}" aria-pressed="${!!s.done}" aria-label="Completar serie ${j + 1}">${icon('check')}</button>`; }).join('')}</div><div class="btns" style="margin-top:12px"><button class="btn" data-a="addSet" data-v="${i}">Agregar serie</button>${x.sets.length > 1 ? `<button class="btn" data-a="cutSet" data-v="${i}">Quitar última</button>` : ''}</div></section>`; }).join('')}
      <button class="btn w" data-k="pk" data-a="pick">${icon('plus')}Agregar ejercicio</button><div class="btns" data-k="fin"><button class="btn red" data-a="discard">Descartar</button><button class="btn p" data-a="finish">Terminar</button></div>${S.rest ? `<div class="rest glass" data-k="rest">${icon('timer')}<b class="num" data-until="${S.rest}"></b><button class="btn" style="min-height:44px" data-a="rest" data-v="15">+15 s</button><button class="btn" style="min-height:44px" data-a="rest">Saltar</button></div>` : ''}`;
    }
  },
  done: { title: () => 'Entreno terminado', body: s => `${s.ups.length ? `<div class="card center">${badge(s.ups[0].score)}<h2>${MUSCLES[s.ups[0].m]} subió a ${tier(s.ups[0].score).n}</h2>${s.ups.length > 1 ? `<small>También: ${s.ups.slice(1).map(u => `${MUSCLES[u.m]} (${tier(u.score).n})`).join(', ')}</small>` : ''}</div>` : `<div class="card center"><h2>Buen trabajo, ${esc(S.prof.name.split(' ')[0])}</h2><small>Una sesión más en tu cuenta.</small></div>`}<div class="card stat"><div><b class="num">${s.min}</b><small>Minutos</small></div><div><b class="num">${s.sets}</b><small>Series</small></div><div><b class="num">${nf(U(s.vol))}</b><small>${unit()} movidos</small></div></div>${s.prs.length ? `<section class="card"><h3>Récords personales</h3><div class="rows">${s.prs.map(p => `<div><span class="tile">${icon('trophy')}</span><span class="g">${esc(p.n)}</span><span class="v num">${+p.kg ? `${nf(U(p.kg), 1)} ${unit()} × ` : ''}${p.reps}</span></div>`).join('')}</div></section>` : ''}<button class="btn p w" data-a="close">Listo</button>` },
  wd: { title: s => S.wos[s.id]?.title || 'Entreno', body: s => { const w = S.wos[s.id]; if (!w) return ''; return `<p class="s">${dayName(key(new Date(w.start)))}</p><div class="card stat"><div><b class="num">${Math.max(1, Math.round((w.end - w.start) / 60000))}</b><small>Minutos</small></div><div><b class="num">${sum(w.ex, x => x.sets.length)}</b><small>Series</small></div><div><b class="num">${nf(U(volume(w)))}</b><small>${unit()}</small></div></div>${w.ex.map(x => `<section class="card"><h3>${esc(exOf(x.id).name)}</h3><p class="s num" style="margin-top:6px;font-weight:500;letter-spacing:0">${x.sets.map(q => `${+q.kg ? nf(U(q.kg), 1) + ' ' + unit() + ' × ' : ''}${q.reps}`).join('  ·  ')}</p></section>`).join('')}<div class="btns"><button class="btn red" data-a="delWo">Eliminar</button><button class="btn p" data-a="againWo">Repetir</button></div>`; } },
  friend: { title: s => S.people[s.id]?.name || 'Amigo', body: s => { const p = S.people[s.id]; if (!p) return ''; const r = ranks(), t = p.today?.date === key() ? p.today : null, c = p.ranks || {}; const wins = Object.keys(MUSCLES).filter(m => Math.round(r[m].score) > (+c[m] || 0)).length, lost = Object.keys(MUSCLES).filter(m => Math.round(r[m].score) < (+c[m] || 0)).length;
    return `<section class="card"><div class="hd"><h2>${wins > lost ? `Vas ganando ${wins} a ${lost}` : wins < lost ? `Vas perdiendo ${wins} a ${lost}` : 'Van empatados'}</h2></div><div class="vs">${ava(S.prof, 'data-s')}<b>Tú</b><small>Músculo</small><b>${esc(p.name)}</b>${ava(p)}</div>${Object.keys(MUSCLES).map(m => { const a = Math.round(r[m].score), b = clamp(+c[m] || 0, 0, 100); return `<div class="vs"><b class="num">${a}</b><div class="bar l" style="--c:${tier(a).c || '#86868f'}"><i style="width:${a}%"></i></div><small>${MUSCLES[m]}</small><div class="bar" style="--c:${tier(b).c || '#86868f'}"><i style="width:${b}%"></i></div><b class="num">${nf(b)}</b></div>`; }).join('')}</section>${friendCardio(p) ? `<section class="card"><h2 style="margin-bottom:8px">Cardio</h2>${friendCardio(p)}</section>` : ''}<section class="card"><h2 style="margin-bottom:8px">Comidas de hoy</h2>${friendMeals(t, p)}</section><section class="card"><h2>Últimos entrenos</h2>${p.last?.length ? `<div class="rows">${p.last.map((w, i) => `<div><span class="g"><span>${esc(w.title)}</span><small>${dayName(key(new Date(+w.start || 0)))} · ${nf(w.min)} min · ${nf(U(w.vol))} ${unit()}</small></span><button class="btn" style="min-height:44px;padding:0 16px" data-a="copyRt" data-v="${i}">Copiar</button></div>`).join('')}</div>` : '<p class="empty">Todavía no hay entrenos.</p>'}</section><button class="btn p w" data-a="cheer" data-v="${esc(s.id)}">${icon('bolt')}Mandar fuerza</button><button class="btn red w" data-a="palDel" data-v="${esc(s.id)}">${s.sure ? 'Toca otra vez para eliminarlo' : 'Eliminar amigo'}</button>`; } },
  profile: { title: () => 'Perfil', body: s => { const P = S.prof; s.e ||= { name: P.name, kcal: P.kcal, p: P.p, c: P.c, f: P.f, water: P.water, steps: stepGoal() }; return `<div class="card center">${ava(P)}<h2>${esc(P.name)}</h2><small>${GOALS[P.goal]?.[0]} · ${P.height} cm · ${nf(U(P.weight), 1)} ${unit()}</small></div><section class="card col">${field('Nombre', 'e.name', s.e.name, 'maxlength="24"')}<div class="two">${[['Calorías', 'kcal'], ['Proteína (g)', 'p'], ['Carbos (g)', 'c'], ['Grasa (g)', 'f'], ['Vasos de agua', 'water'], ['Pasos', 'steps']].map(([n, m]) => field(n, 'e.' + m, s.e[m], 'inputmode="numeric"')).join('')}</div><button class="btn p w" data-a="saveProf">Guardar cambios</button><button class="link" data-a="redo">Recalcular mi plan desde cero</button></section><section class="card"><div class="rows"><button data-a="open" data-v="ia"><span class="tile">${icon('spark')}</span><span class="g"><span>Fotos con IA</span><small>${AI.on ? `${nf(AI.use.n)} este mes · ${nf(AI.use.usd, 2)} USD` : 'Opcional, se paga por uso'}</small></span>${icon('right')}</button></div></section><section class="card col"><small>Unidad de peso</small>${seg('unit', P.unit, [['kg', 'Kilos'], ['lb', 'Libras']]).replaceAll('data-a="set"', 'data-a="unit"')}<small>Tu color</small><div style="display:flex;gap:10px;flex-wrap:wrap">${COLORS.map(c => `<button class="ava" style="--c:${c}" data-a="color" data-v="${c}" aria-label="Color" aria-pressed="${P.color === c}">${P.color === c ? icon('check') : ''}</button>`).join('')}</div></section><p class="s">Tus datos y tus fotos se guardan solo en este celular: si borras la app, se pierden.${S.soc?.uid ? ' Tus amigos solo ven lo que aparece en Amigos.' : ''}</p><button class="btn red w" data-a="wipe">${s.sure ? 'Toca otra vez para borrar todo' : 'Borrar todos mis datos'}</button>${UPDATE.label ? `<p class="s" style="text-align:center">${UPDATE.label}</p>` : ''}`; } }
};
const findMeal = s => day(s.d).meals.find(m => m.id === s.id);

/* ───────── Calcular comida (sin IA) ───────── */
async function shrink(file, max = 1000) {
  const im = await createImageBitmap(file), k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
  c.width = im.width * k; c.height = im.height * k;
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im.close();
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('blob')), 'image/jpeg', .8));
}
function analyze(s) {
  const r = MEALS.parse(s.text, Object.values(S.prods)); s.items = r.items.map((x, i) => ({ k: i, ...x }));
  if (!s.items.length) { s.status = 'err'; s.msg = 'No reconocí ningún alimento. Escríbelo más simple, por ejemplo: "150 g de pollo, una taza de arroz y ensalada".'; }
  else { const n = s.items.map(x => x.n.replace(/ (cocid[oa]s?|enter[oa]|magra|natural|en agua|en hojuelas)$/, '')); s.name = (n.slice(0, 3).join(', ').toLowerCase().replace(/^./, c => c.toUpperCase()).replace(/, ([^,]*)$/, ' y $1')).slice(0, 60); s.miss = r.miss; s.status = 'done'; buzz(12); }
}
// Con la clave puesta, Claude reconoce el plato; las calorías salen de la tabla de la app
async function look(s, which = AI.model) {
  s.status = 'load'; s.model = which; s.ctl = new AbortController(); render();
  try {
    const mine = s.items?.filter(x => s.fix?.add.includes(x.k)) || [], said = [s.text, s.fix?.del.length ? `No lleva: ${s.fix.del.join(', ')}` : '', mine.length ? `También lleva: ${mine.map(x => `${x.n}, ${Math.round(x.g)} g`).join('; ')}` : ''].filter(Boolean).join('. ').replaceAll('`', '');
    const r = await AI.plate(which, s.blob, said, s.ctl.signal); if (s.out) return;
    if (!r.items.length) { s.status = 'err'; s.msg = 'No encontré comida ahí. Prueba con una foto más cercana y con buena luz, o descríbela.'; } else { Object.assign(s, r, { status: 'done', miss: null, fix: null, text: said }); buzz(12); }
  } catch (e) { if (e?.name === 'AbortError' || s.out) return; if (s.items?.length) { s.status = 'done'; toast(e.say || 'Algo falló. Intenta de nuevo.'); } else { s.status = 'err'; s.msg = e.say || 'Algo falló. Intenta de nuevo.'; } }
  render();
}
async function readLabel(s, blob) {
  s.status = 'load'; s.msg = 'Leyendo la etiqueta'; s.ctl = new AbortController(); render(); const back = m => { s.status = s.code ? 'miss' : 'idle'; toast(m); render(); };
  try { const f = readProd(await AI.label(blob, s.ctl.signal), s.code); if (s.out) return; if (!f) return back('No pude leer la tabla. Prueba con más luz y la etiqueta de frente.'); s.status = s.code ? 'miss' : 'idle'; open('prodform', { ...f, n: f.n.trim(), slot: s.slot, hint: 'Revisa lo que leyó la IA antes de continuar.' }); }
  catch (e) { if (e?.name !== 'AbortError' && !s.out) back(e.say || 'Algo falló. Intenta de nuevo.'); }
}
const cents = v => v < .01 ? `${nf(v * 100, 2)} centavos de dólar` : `${nf(v, 2)} USD`;
function suggest(s) {
  const T = totals(key()), P = S.prof; s.slot = autoSlot(); s.left = { kcal: P.kcal - T.kcal, p: P.p - T.p };
  s.list = MEALS.ideas(s.left, s.slot, (s.list || []).map(x => x.name)); render();
}

/* ───────── Acciones ───────── */
function addMeal(m, k = S.tab === 'comida' ? S.date : key()) {
  const id = uid(), { blob, ...rest } = m;
  setDay(k, d => d.meals.push({ id, t: Date.now(), items: [], ...rest }));
  closeAll(); buzz(12); toast(`${m.name}: ${nf(m.kcal)} kcal`);
  if (blob) KIT.photos.add(blob).then(p => { if (day(k).meals.some(x => x.id === id)) { setDay(k, d => { d.meals.find(x => x.id === id).photo = p; }); render(); } else KIT.photos.del(p); }).catch(() => toast('La comida se guardó, pero la foto no'));
  return id;
}
function begin(title, ex) {
  if (S.active) { closeAll(); setTimeout(() => open('wo'), 350); return toast('Ya tienes un entreno en curso'); }
  S.active = { title, start: Date.now(), ex: ex.map(x => blankEx(x.id, x.sets, x.reps)) }; putActive(); closeAll(); setTimeout(() => open('wo'), S.sheets.length ? 350 : 0);
}
const blankEx = (id, n = 3, goal = 10) => ({ id, k: uid(), goal: +goal || 10, sets: Array.from({ length: clamp(Math.round(num(n)) || 1, 1, 15) }, () => ({ kg: '', reps: '', done: false })) });
const rtState = (r, id) => ({ id, name: r.name, ex: r.ex.map(x => ({ k: uid(), id: x.id ?? x[0], sets: x.sets ?? x[1], reps: x.reps ?? x[2] })) });
const cleanEx = s => s.ex.map(x => ({ id: x.id, sets: clamp(Math.round(num(x.sets)) || 3, 1, 15), reps: clamp(Math.round(num(x.reps)) || 10, 1, 100) }));

const A = {
  tab(v) { S.tab = v; if (v === 'comida' || v === 'cardio') S.date = key(); try { history.replaceState(null, '', '#' + v); } catch { } render(); },
  open(v) { if (top()?.t === 'add') { close(); setTimeout(() => open(v), 200); } else open(v); },
  close() { close(); }, undo() { undoFn?.(); undoFn = null; $('#toast').classList.remove('on'); render(); },
  set(v, el) { setPath(el.dataset.m, 'n' in el.dataset ? +v : v); render(); },
  date(v) { S.date = v; render(); },
  water(v) { setDay(key(), d => { d.water = clamp(d.water + +v, 0, 40); }); buzz(10); const d = day(key()); if (+v > 0 && d.water === S.prof.water) toast('Llegaste a tu meta de agua'); render(); },
  habit(v) { setDay(key(), d => { d.habits[v] = !d.habits[v]; }); buzz(10); render(); },
  moreWos() { S.moreWos = (S.moreWos || 8) + 20; render(); },
  food(v) { const go = () => open('food', { slot: v || autoSlot(), q: '' }); if (top()) { close(); setTimeout(go, 200); } else go(); },
  photo() { S.photoFor = 'meal'; $('#photoInput').click(); },
  describe() { open('describe', { slot: top()?.slot || autoSlot() }); },
  suggest() { open('suggest'); suggest(top()); }, useIdea(i) { const x = top().list[i]; open('ai', { status: 'done', name: x.name, slot: top().slot, items: x.items.map((q, k) => ({ k, ...q })) }); },
  suggestAgain() { suggest(top()); },
  runAI() { const s = top(); if (!s.url && !s.text?.trim()) return toast('Escribe qué comiste'); open('ai', { status: 'load', text: (s.text || '').trim(), slot: s.slot, url: s.url, blob: s.blob }); look(top()); },
  aiBetter() { look(top(), 'sonnet'); }, aiAnswer(v) { const s = top(); s.text = [s.text, `${s.ask} ${v}`].filter(Boolean).join('. '); look(s, s.model); },
  async iaSave() { const s = top(), i = $('#iaKey'); if (!i.value.trim()) return toast('Pega tu clave'); s.busy = true; render(); try { await AI.setKey(i.value); i.value = ''; buzz(20); toast('Listo. Ya puedes analizar fotos'); } catch (e) { toast(e.say || 'No se pudo comprobar la clave'); } s.busy = false; render(); },
  iaOff() { const s = top(); if (!s.sure) { s.sure = true; return render(); } AI.clearKey(); s.sure = false; render(); toast('Clave quitada de este celular'); }, iaModel(v) { AI.model = v; render(); },
  label() { S.photoFor = 'label'; $('#photoInput').click(); },
  runText() { const s = top(); if (!s.text?.trim()) return toast('Escribe qué comiste'); const n = { text: s.text.trim(), slot: s.slot, url: s.url, blob: s.blob }; analyze(n); open('ai', n); },
  gram(i, el) { const x = top().items[i], g = Math.max(5, x.g + el.dataset.d * (x.g < 40 ? 5 : x.g < 150 ? 10 : 25)), k = g / x.g; for (const p of ['kcal', 'p', 'c', 'f']) x[p] *= k; x.g = g; render(); },
  ingDel(i) {
    const s = top(), [x] = s.items.splice(i, 1), fx = s.fix ||= { add: [], del: [] }, was = fx.add.includes(x.k); was ? fx.add = fx.add.filter(k => k !== x.k) : fx.del.push(x.n); buzz(10); render();
    toast(`${x.n}: quitado`, () => { s.items.splice(i, 0, x); was ? fx.add.push(x.k) : fx.del.splice(fx.del.lastIndexOf(x.n), 1); });
  },
  ingAdd() { open('ing', { q: '' }); }, ingNew() { open('ingnew', { n: (top().q || '').trim(), g: 100 }); },
  ingPut(x, sheets) { const s = S.sheets.filter(q => q.t === 'ai' && !q.out).at(-1), k = 'm' + uid(); s.items.push({ k, ...x }); (s.fix ||= { add: [], del: [] }).add.push(k); buzz(12); close(sheets); toast(`${x.n}: añadido. Ajusta los gramos.`); },
  ingPick(v) { const id = v.slice(2), f = v[0] === 'p' ? S.prods[id] : FOODS[id], x = per(f, f.g); A.ingPut({ ...x, n: f.brand ? `${f.n} (${f.brand})` : f.n }, 1); },
  ingSave() { const s = top(), v = (m, b) => clamp(num(s[m]), 0, b), x = { n: (s.n || '').trim(), g: Math.max(1, v('g', 3000)), p: v('p', 500), c: v('c', 900), f: v('f', 500) }; x.kcal = v('kcal', 9000) || x.p * 4 + x.c * 4 + x.f * 9; if (!x.n) return toast('Ponle un nombre'); if (!x.kcal) return toast('Escribe las calorías o los macros'); A.ingPut(x, 2); },
  addAI() { const s = top(); addMeal({ name: s.name.trim() || 'Comida', slot: s.slot, ...itemsTotal(s.items), items: s.items.map(({ k, est, ...x }) => x), blob: s.blob }); render(); },
  portion(i) { open('portion', { i: +i, g: FOODS[i].g, slot: top().slot }); },
  addPortion() { const s = top(), x = per(foodOf(s), s.g); if (s.f) { const id = s.id || s.f.code || uid(); S.prods[id] = { ...s.f, t: Date.now() }; put('prods', id); if (s.f.brand) x.n = `${x.n} (${s.f.brand})`; } addMeal({ name: x.n, slot: s.slot, kcal: x.kcal, p: x.p, c: x.c, f: x.f, items: [x] }); },
  manual() { open('manual', { slot: top()?.slot || autoSlot(), blob: top()?.blob }); },
  addManual() {
    const s = top(), m = { name: (s.name || '').trim(), slot: s.slot, kcal: clamp(num(s.kcal), 0, 9999), p: clamp(num(s.p), 0, 999), c: clamp(num(s.c), 0, 999), f: clamp(num(s.f), 0, 999) };
    if (!m.name) return toast('Ponle un nombre');
    if (!m.kcal) m.kcal = m.p * 4 + m.c * 4 + m.f * 9;
    if (!m.kcal) return toast('Escribe las calorías o los macros');
    if (s.id) { setDay(s.d, d => Object.assign(d.meals.find(x => x.id === s.id) || {}, m, { items: [] })); closeAll(); } else addMeal({ ...m, blob: s.blob });
  },
  again(v) { const m = recents().find(x => x.id === v); if (m) addMeal({ name: m.name, slot: top().slot, kcal: m.kcal, p: m.p, c: m.c, f: m.f, items: m.items || [] }); },
  meal(v, el) { open('meal', { id: v, d: el.dataset.d }); },
  editMeal() { const s = top(), m = findMeal(s), r = x => Math.round(x * 10) / 10; open('manual', { id: m.id, d: s.d, name: m.name, slot: m.slot, kcal: r(m.kcal), p: r(m.p), c: r(m.c), f: r(m.f) }); },
  repeatMeal() { const m = findMeal(top()); addMeal({ name: m.name, slot: autoSlot(), kcal: m.kcal, p: m.p, c: m.c, f: m.f, items: m.items || [] }, key()); },
  delMeal() {
    const { d: k, id } = top(), m = clone(findMeal(top())); let kept = false;
    setDay(k, d => { d.meals = d.meals.filter(x => x.id !== id); }); close();
    toast('Comida eliminada', () => { kept = true; setDay(k, d => d.meals.push(m)); });
    if (m.photo) setTimeout(() => { if (!kept) KIT.photos.del(m.photo); }, 7000);
  },
  sport(v) { const go = () => { const x = v && day(cardioDay()).sports.find(x => x.id === v); open('sport', x ? { int: 1, ...x } : { type: 'correr', min: 30, int: 1, q: '' }); }; if (top()?.t === 'add') { close(); setTimeout(go, 200); } else go(); },
  sportAgain(v, el) { open('sport', { type: v, min: +el.dataset.min, int: +el.dataset.int, q: '' }); },
  saveSport() {
    const s = top(), k = cardioDay(), x = { id: s.id || uid(), type: s.type, min: s.min, int: s.int, t: s.t || Date.now() };
    setDay(k, d => { const i = d.sports.findIndex(y => y.id === x.id); i < 0 ? d.sports.push(x) : d.sports[i] = x; }); closeAll(); buzz(12); toast(`${sportOf(x).n}: ${nf(sportKcal(x))} kcal quemadas`);
  },
  delSport() { const k = cardioDay(), { id } = top(), x = clone(day(k).sports.find(y => y.id === id)); setDay(k, d => { d.sports = d.sports.filter(y => y.id !== id); }); close(); toast('Deporte eliminado', () => setDay(k, d => d.sports.push(x))); },
  plusSteps(v) { const s = top(); s.n = Math.min(100000, stepNum(s.n) + +v); render(); },
  saveSteps() { const n = clamp(stepNum(top().n), 0, 100000), was = day(cardioDay()).steps; setDay(cardioDay(), d => { d.steps = n; }); close(); buzz(12); toast(n >= stepGoal() && was < stepGoal() ? 'Llegaste a tu meta de pasos' : 'Pasos guardados'); },
  walk() { startWalk(); }, walkStop() { stopWalk(); },
  rem(v) { const go = () => { const r = rems().find(r => r.id === v); open('rem', { ...blankRem('creatina'), ...(r ? clone(r) : {}) }); }; if (top()?.t === 'add') { close(); setTimeout(go, 200); } else go(); },
  remNew(v) { open('rem', blankRem(v)); },
  remKind(v) { const s = top(), mine = s.name.trim() && !Object.values(KINDS).some(k => k[1] === s.name); s.kind = v; if (!mine) s.name = v === 'otro' ? '' : KINDS[v][1]; if (!s.id) { const { mode, times, days } = blankRem(v); Object.assign(s, { mode, times, days }); } render(); },
  remTime() { top().times.push('20:00'); render(); }, remTimeDel(i) { top().times.splice(i, 1); render(); },
  remDay(v) { const s = top(), i = +v; s.days = s.days.includes(i) ? s.days.filter(x => x !== i) : [...s.days, i].sort(); render(); },
  saveRem() {
    const s = top(), ok = x => /^\d\d:\d\d$/.test(x), times = s.times.filter(ok);
    if (!s.name.trim()) return toast('Ponle un nombre');
    if (!s.days.length) return toast('Elige al menos un día');
    if (s.mode === 'hora' ? !times.length : !ok(s.from) || !ok(s.to)) return toast('Elige una hora');
    if (s.mode === 'cada' && hm(s.to) <= hm(s.from)) return toast('La hora final debe ser después de la inicial');
    const r = { id: s.id || uid(), kind: s.kind, name: s.name.trim(), mode: s.mode, times: times.length ? times : ['09:00'], every: s.every, from: s.from, to: s.to, days: s.days, on: true, t: Date.now() };
    const l = rems().slice(), i = l.findIndex(x => x.id === r.id); i < 0 ? l.push(r) : l[i] = r; S.prof.rem = l; snooze.delete(r.id); putProf(); unlock(); allowNotes(); close(); buzz(12); toast(`Te aviso: ${nextOf(r).replace(/^./, c => c.toLowerCase())}`);
  },
  delRem() { const { id } = top(), r = clone(rems().find(x => x.id === id)); S.prof.rem = rems().filter(x => x.id !== id); putProf(); close(); toast('Recordatorio eliminado', () => { S.prof.rem = [...rems(), r]; putProf(); }); },
  remSwitch(v) { const r = rems().find(r => r.id === v); r.on = !r.on; r.t = Date.now(); snooze.delete(v); putProf(); render(); },
  // Activa de una vez comidas, creatina, agua, entreno, motivación, dormir y propósitos
  async remAll() {
    const l = rems().slice(); for (const k in PACK) { const r = l.find(x => x.kind === k); if (r) { if (!r.on) { r.on = true; r.t = Date.now(); } } else l.push({ ...blankRem(k), id: uid(), on: true, t: Date.now() }); }
    S.prof.rem = l; putProf(); unlock(); buzz(20); render(); if (await allowNotes()) toast('Listo. Toca cualquiera para cambiar su hora');
  },
  async pushOn() { S.pushing = true; render(); try { await PUSH.on(noteList()); buzz(20); toast('Listo. Te llega una de prueba en unos segundos'); } catch (e) { toast(e.say || 'No se pudo activar. Intenta de nuevo.'); } S.pushing = false; render(); },
  async pushOff() { await PUSH.off().catch(() => { }); render(); toast('Notificaciones apagadas en este celular'); },
  remDone(v) {
    const r = rems().find(r => r.id === v), p = pendingOf(r) ?? nowMin();
    if (SLOTS[r.kind] || r.kind === 'propositos') { setDay(key(), d => { (d.rem ||= {})[v] = p; }); closeAll(); return void setTimeout(() => { if (SLOTS[r.kind]) return A.food(r.kind); S.tab = 'hoy'; render(); const i = $('#purp'); i?.scrollIntoView({ block: 'center' }); i?.focus(); }, top() ? 380 : 0); }
    setDay(key(), d => { (d.rem ||= {})[v] = p; if (r.kind === 'agua') d.water = Math.min(40, d.water + 1); if (r.kind === 'creatina') d.habits.creatina = true; });
    buzz(12); settle(v); toast(r.kind === 'agua' ? `Llevas ${day(key()).water} de ${S.prof.water} vasos` : `${r.name}: hecho`);
  },
  remSkip(v) { const p = pendingOf(rems().find(r => r.id === v)) ?? nowMin(); setDay(key(), d => { (d.rem ||= {})[v] = p; }); settle(v); },
  remSnooze(v) { snooze.set(v, Date.now() + 6e5); settle(v); toast('Te aviso de nuevo en 10 minutos'); },
  async remCal() {
    try { await KIT.saveFile('recordatorios-gymbros.ics', calendar(), 'text/calendar'); close(); toast('Abre el archivo para agregarlo a tu calendario'); }
    catch (e) { if (e?.name !== 'AbortError') toast('No se pudo descargar el archivo aquí'); }
  },
  goalAdd() { const i = $('#purp'), t = i.value.trim().slice(0, 90); if (!t) return i.focus(); setGoals(l => l.push({ id: uid(), t, done: false })); i.value = ''; buzz(12); render(); },
  goalDo(v) { let d; setGoals(l => { const x = l.find(y => y.id === v); d = x.done = !x.done; }); buzz(d ? [15, 40, 25] : 10); render(); const l = goals(); if (d && l.every(x => x.done)) toast('Cumpliste todos tus propósitos de la semana'); },
  goalEdit(v) { open('goal', { id: v, v: goals().find(x => x.id === v).t }); },
  goalSave() { const s = top(), t = (s.t2 ?? s.v).trim(); if (!t) return toast('No se puede dejar vacío. Si ya lo cumpliste, táchalo.'); setGoals(l => { l.find(x => x.id === s.id).t = t; }); close(); },
  goalPast() { const p = pastGoals(); setGoals(l => p.forEach(x => l.push({ id: uid(), t: x.t, done: false }))); buzz(12); render(); },
  foodTab(v) { S.food = v; S.short = null; scrollTo(0, 0); render(); if (v === 'compras' && !TIENDA.asked) { TIENDA.asked = true; TIENDA.refresh().then(ok => { if (ok) render(); }); } },
  buySet(v, el) { const m = el.dataset.m; buyOpt()[m] = m === 'store' ? v : +v; S.short = null; render(); },
  buyMeal(v) { const o = buyOpt(), l = o.meals.includes(v) ? o.meals.filter(x => x !== v) : [...o.meals, v]; if (!l.length) return toast('Deja al menos una comida'); o.meals = Object.keys(MEAL3).filter(x => l.includes(x)); S.short = null; render(); },
  buyMake() {
    const o = clone(buyOpt()); if (!(o.budget >= 5000)) return toast('Escribe tu presupuesto de la semana'); S.making = true; S.short = null; render();
    setTimeout(() => { const r = TIENDA.make({ ...o, goal: { kcal: S.prof.kcal, p: S.prof.p } }); S.making = false; if (r.min) { S.short = { o, min: r.min, plan: r.plan }; render(); $('[data-k=short]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; } A.buyKeep(o, r.plan); }, 60);
  },
  buyKeep(o, plan) { S.buy = { o, plan, have: [], got: [], at: key() }; S.bo = null; S.editBuy = false; S.short = null; S.buyTab = 'lista'; buzz(20); scrollTo(0, 0); putBuy(); },
  buyShort() { const { o, min, plan } = S.short; A.buyKeep({ ...o, budget: min }, plan); },
  buyAgain() { const was = S.buy; S.bo = clone(was.o); S.making = true; render(); setTimeout(() => { const r = TIENDA.make({ ...was.o, have: was.have, goal: { kcal: S.prof.kcal, p: S.prof.p } }); S.making = false; S.bo = null; if (r.min) { render(); return toast('No encontré otro menú con ese presupuesto. Súbelo un poco en Cambiar'); } S.buy = { ...was, plan: r.plan, got: [] }; putBuy(); toast('Menú nuevo listo', () => { S.buy = was; putBuy(); }); }, 60); },
  buyEdit() { S.bo = null; S.editBuy = true; scrollTo(0, 0); render(); }, buyBack() { S.editBuy = false; S.bo = null; S.short = null; render(); },
  buyTab(v) { S.buyTab = v; render(); }, priceBy(v) { S.pby = v; render(); },
  buyGot(v) { const b = S.buy; b.got = b.got.includes(v) ? b.got.filter(x => x !== v) : [...b.got, v]; buzz(10); putBuy(); },
  buyHave(v) { const b = S.buy; b.have = b.have.includes(v) ? b.have.filter(x => x !== v) : [...b.have, v]; buzz(10); putBuy(); },
  async buyShare() { const l = TIENDA.list(S.buy.plan, planOpt()).filter(x => !S.buy.have.includes(x.id)), t = `Mercado de la semana: ${money(sum(l, x => x.cost))}\n` + Object.keys(TIENDA.STORES).filter(s => l.some(x => x.store === s)).map(s => `\n${TIENDA.STORES[s][0]}\n` + l.filter(x => x.store === s).map(x => `- ${x.buy.map(([n, p]) => `${n} × ${p.name}`).join(' + ')}: ${money(x.cost)}`).join('\n')).join('\n'); try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); toast('Lista copiada'); } } catch (e) { if (e?.name !== 'AbortError') toast('No se pudo compartir'); } },
  item(v) { open('item', { id: v }); }, dish(i) { open('dish', { i: +i }); },
  dishSwap() { const i = top().i, n = TIENDA.swap(S.buy.plan, i, planOpt()); if (!n) return toast('No hay otro que quepa en tu presupuesto'); S.buy.plan = n; buzz(12); putBuy(); toast(`Ahora es ${TIENDA.R[n[i].r].n.toLowerCase()}`); },
  dishEat() { const x = S.buy.plan[top().i], r = TIENDA.R[x.r]; addMeal({ name: r.n, slot: x.s, ...TIENDA.macros(r.ing, x.k), items: r.ing.map(([id, g]) => ({ n: TIENDA.P[id].n, g: Math.round(g * x.k), ...TIENDA.macros([[id, g]], x.k) })) }, key()); render(); },
  nudge(v) { const s = top(); s.w = Math.round((num(s.w) + +v) * 10) / 10; render(); },
  saveWeight() { const kg = fromU(top().w); S.prof.weight = kg; putProf(); setDay(key(), d => { d.w = kg; }); close(); toast('Peso guardado'); },
  muscle(v) { open('muscle', { m: v }); },
  startEmpty() { begin('Entreno libre', []); },
  startRt(v) { const r = S.routines[v]; begin(r.name, r.ex); },
  startTpl(v) { const t = TEMPLATES.find(x => x.name === v); begin(t.name, rtState(t).ex); },
  editRt(v) { open('rt', v ? rtState(S.routines[v], v) : { name: '', ex: [] }); },
  editTpl(v) { open('rt', rtState(TEMPLATES.find(x => x.name === v))); },
  rtDel(i) { top().ex.splice(i, 1); render(); },
  saveRt() { const s = top(), id = s.id || uid(); S.routines[id] = { name: s.name.trim() || 'Mi rutina', ex: cleanEx(s) }; put('routines', id); close(); toast('Rutina guardada'); },
  goRt() { const s = top(); begin(s.name.trim() || 'Entreno', cleanEx(s)); },
  delRt() { const { id } = top(), r = clone(S.routines[id]); drop('routines', id); close(); toast('Rutina eliminada', () => { S.routines[id] = r; put('routines', id); }); },
  pick() { open('pick', { q: '', f: '' }); },
  picked(v) {
    const p = S.sheets.filter(s => !s.out && (s.t === 'rt' || s.t === 'wo')).at(-1);
    if (p?.t === 'rt') p.ex.push({ k: uid(), id: v, sets: 3, reps: 10 }); else if (S.active) { S.active.ex.push(blankEx(v)); putActive(); }
    close(top().t === 'newex' ? 2 : 1);
  },
  newEx() { open('newex', { name: top().q || '', m: top().f || 'pecho' }); },
  saveEx() { const s = top(); if (!s.name.trim()) return toast('Ponle un nombre'); const id = 'mio-' + uid(); S.customs[id] = { name: s.name.trim(), m: [s.m] }; put('customs', id); A.picked(id); },
  check(v) {
    const [i, j] = v.split('.'), x = S.active.ex[i], s = x.sets[j], pv = previous(x.id), p = pv[j] || pv.at(-1);
    s.done = !s.done;
    if (s.done) { if (s.kg === '') s.kg = p ? +p.kg || 0 : 0; if (!num(s.reps)) s.reps = p?.reps || x.goal || 10; S.rest = Date.now() + 90000; buzz(18); }
    putActive(); render();
  },
  rest(v) { S.rest = v ? S.rest + 15000 : null; render(); },
  addSet(i) { const x = S.active.ex[i], l = x.sets.at(-1); x.sets.push({ kg: l?.kg ?? '', reps: l?.reps ?? '', done: false }); putActive(); render(); },
  cutSet(i) { S.active.ex[i].sets.pop(); putActive(); render(); },
  woDel(i) { const [x] = S.active.ex.splice(i, 1); putActive(); render(); toast('Ejercicio quitado', () => { S.active?.ex.splice(i, 0, x); putActive(); }); },
  discard() { const a = S.active; S.active = null; S.rest = null; putActive(); close(); toast('Entreno descartado', () => { S.active = a; putActive(); }); },
  finish() {
    const a = S.active, ex = a.ex.map(x => ({ id: x.id, sets: x.sets.filter(s => s.done && num(s.reps) > 0).map(s => ({ kg: num(s.kg), reps: Math.round(num(s.reps)) })) })).filter(x => x.sets.length);
    if (!ex.length) return toast('Marca al menos una serie completada');
    const w = { title: a.title, start: a.start, end: Date.now(), ex }, before = clone(ranks()), old = workouts(), prs = [];
    for (const id of new Set(ex.map(x => x.id))) {
      const e = exOf(id), all = l => l.flatMap(q => q.ex.filter(x => x.id === id).flatMap(x => x.sets)), prev = Math.max(0, ...all(old).map(s => e1(e, s))), b = all([w]).sort((m, n) => e1(e, n) - e1(e, m))[0];
      if (prev && e1(e, b) > prev + .01) prs.push({ n: e.name, ...b });
    }
    const id = uid(); S.wos[id] = w; S.active = null; S.rest = null; put('wos', id); putActive();
    const after = ranks(), ups = Object.keys(MUSCLES).filter(m => tierI(after[m].score) > tierI(before[m].score)).map(m => ({ m, score: after[m].score })).sort((x, y) => y.score - x.score);
    closeAll(); buzz([20, 60, 40]); setTimeout(() => open('done', { ups, prs, min: Math.max(1, Math.round((w.end - w.start) / 60000)), sets: sum(ex, x => x.sets.length), vol: volume(w) }), 380);
  },
  wd(v) { open('wd', { id: v }); },
  delWo() { const { id } = top(), w = clone(S.wos[id]); drop('wos', id); close(); toast('Entreno eliminado', () => { S.wos[id] = w; put('wos', id); }); },
  againWo() { const w = S.wos[top().id]; begin(w.title, w.ex.map(x => ({ id: x.id, sets: x.sets.length, reps: x.sets[0].reps }))); },
  friend(v) { open('friend', { id: v }); },
  copyRt(i) {
    const p = S.people[top().id], w = p.last[i], id = uid();
    const ex = (Array.isArray(w.ex) ? w.ex : []).slice(0, 30).map(x => { let e = String(x.id); if (!EXERCISES[e] && !S.customs[e]) { e = 'mio-' + uid(); S.customs[e] = { name: String(x.n || 'Ejercicio').slice(0, 50), m: (Array.isArray(x.m) ? x.m : []).filter(m => MUSCLES[m]) }; put('customs', e); } return { id: e, sets: x.sets, reps: x.reps }; });
    S.routines[id] = { name: `${String(w.title).slice(0, 25)} de ${String(p.name).slice(0, 14)}`, ex: cleanEx({ ex }) }; put('routines', id); toast('Rutina copiada a Mis rutinas'); render();
  },
  async joinCloud() { S.joining = true; render(); try { await joinCloud(); buzz(20); toast('Listo. Comparte tu código con tus amigos'); } catch { toast('No hay conexión. Intenta de nuevo.'); } S.joining = false; render(); sync(); },
  async codeShare() { const c = S.soc.code, t = `Agrégame en Gymbros con mi código: ${c}`; try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); toast('Código copiado'); } } catch (e) { if (e?.name !== 'AbortError') toast(`Tu código es ${c}`); } },
  async palAdd() {
    const s = S.soc, i = $('#pal'), c = i.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 8) return toast('El código tiene 8 letras o números'); if (c === s.code) return toast('Ese es tu propio código');
    try {
      const u = await CLOUD.get('codes/gym-' + c); if (!u) return toast('Ese código no existe. Revísalo con tu amigo.'); const id = 'friends/' + pairOf(s.uid, u.uid), was = await CLOUD.get(id);
      if (was?.ok) toast(`${u.name} ya está en tus amigos`); else if (was && was.from !== s.uid) { const { id: _, ...o } = was; await CLOUD.set(id, { ...o, ok: true }); toast(`${u.name} y tú ya son amigos`); } else { if (!was) await CLOUD.set(id, { m: [s.uid, u.uid], from: s.uid, ok: false, fromName: S.prof.name, fromColor: S.prof.color, toName: u.name, toColor: u.color }); toast(`Solicitud enviada a ${u.name}`); }
      i.value = ''; i.blur(); buzz(15); sync();
    } catch { toast('No se pudo agregar. Revisa tu conexión.'); }
  },
  async palYes(v) { const id = 'friends/' + pairOf(S.soc.uid, v); try { const { id: _, ...o } = await CLOUD.get(id); await CLOUD.set(id, { ...o, ok: true }); buzz(20); toast('Ya son amigos'); } catch { toast('No se pudo aceptar. Intenta de nuevo.'); } sync(); },
  async palNo(v) { try { await CLOUD.del('friends/' + pairOf(S.soc.uid, v)); S.soc.friends = S.soc.friends.filter(f => f.uid !== v); delete S.people[v]; putSoc(); render(); } catch { toast('No se pudo eliminar. Revisa tu conexión.'); } },
  palDel(v) { const s = top(); if (!s.sure) { s.sure = true; return render(); } close(); setTimeout(() => A.palNo(v), 360); },
  async cheer(v) { try { await CLOUD.set(`inbox/${v}/in/${uid()}`, { from: S.soc.uid, cheer: true, t: Date.now() }); buzz(15); toast(`Le mandaste fuerza a ${S.people[v]?.name || 'tu amigo'}`); } catch { toast('No se pudo enviar. Revisa tu conexión.'); } },
  saludOn() { putSalud({ code: SALUD.make() }); render(); },
  async saludCopy(v) { try { await navigator.clipboard.writeText(v === 'url' ? SALUD.url(salud.code) : SALUD.body); buzz(12); toast(v === 'url' ? 'Enlace copiado' : 'Texto copiado'); } catch { toast('No se pudo copiar. Intenta de nuevo.'); } },
  saludOff() { const s = top(); if (!s.sure) { s.sure = true; return render(); } SALUD.drop(salud.code).catch(() => { }); putSalud(null); close(); toast('Desconectado. Ya puedes borrar el atajo'); },
  async autoSteps() { if (S.prof.autoSteps) { S.prof.autoSteps = false; putProf(); return render(); } if (!await KIT.askSteps()) return toast('Sin ese permiso no puedo leer tus pasos'); S.prof.autoSteps = true; putProf(); render(); await pullSteps(); toast(day(key()).steps ? `${nf(day(key()).steps)} pasos hoy` : 'Listo. Si no aparecen, conecta Google Fit o Samsung Health con Health Connect'); },
  share() { S.prof.share = !S.prof.share; putProf(); render(); },
  unit(v) { S.prof.unit = v; putProf(); render(); }, color(v) { S.prof.color = v; putProf(); render(); },
  saveProf() {
    const e = top().e, P = S.prof; if (!e.name.trim()) return toast('Ponte un nombre');
    P.name = e.name.trim(); P.kcal = clamp(Math.round(num(e.kcal)), 1200, 8000); P.p = clamp(Math.round(num(e.p)), 20, 500); P.c = clamp(Math.round(num(e.c)), 0, 1200); P.f = clamp(Math.round(num(e.f)), 20, 400); P.water = clamp(Math.round(num(e.water)), 1, 30); P.steps = clamp(Math.round(num(String(e.steps).replace(/\D/g, ''))) || 10000, 1000, 60000);
    putProf(); close(); toast('Cambios guardados');
  },
  redo() { const { name, sex, age, height, weight, goal, act } = S.prof; S.ob = { step: 2, name, sex, age, height, weight, goal, act }; S.editing = S.prof; S.prof = null; S.sheets = []; render(); },
  ob(v) {
    const o = S.ob; if (+v > 0 && o.step === 1 && !o.name.trim()) return;
    if (+v < 0 && S.editing && o.step === 2) { S.prof = S.editing; S.editing = S.ob = null; return render(); }
    if (+v > 0 && o.step === 5) {
      const { step, ...b } = o, { keep, ...pl } = plan(o), old = S.editing;
      S.prof = { unit: 'kg', color: COLORS[Math.floor(Math.random() * COLORS.length)], share: true, ...(old || {}), ...b, ...pl, name: o.name.trim() };
      S.editing = S.ob = null; mondayNote(); putProf(); setDay(key(), d => { d.w = b.weight; });
    } else o.step = clamp(o.step + +v, 0, 5);
    scrollTo(0, 0); render();
  },
  wipe() {
    const s = top(); if (!s.sure) { s.sure = true; return render(); }
    KIT.photos.clear(); AI.wipe(); if (salud) { SALUD.drop(salud.code).catch(() => { }); putSalud(null); }
    for (const l of ['days', 'wos', 'routines', 'customs', 'prods', 'weeks']) for (const id of Object.keys(S[l])) drop(l, id);
    S.prof = S.active = S.ob = S.buy = S.bo = null; S.sheets = []; save(PATH.buy(), null); PUSH.off().catch(() => { }); save(PATH.prof(), null); save(PATH.active(), null);
    const q = S.soc; if (q?.uid) { for (const f of q.friends || []) CLOUD.del('friends/' + pairOf(q.uid, f.uid)).catch(() => { }); CLOUD.del('codes/gym-' + q.code).catch(() => { }); CLOUD.del('users/' + q.uid).catch(() => { }); } S.soc = { auth: q?.auth }; S.people = {}; lastPub = ''; putSoc(); KIT.setNotes([]);
    render(); toast('Tus datos se borraron');
  }
};
/* ───────── Productos de marca y código de barras ───────── */
function readProd(x, code) {
  const v = [x?.kcal, x?.proteina, x?.carbos, x?.grasa].map(n => typeof n === 'number' ? n : parseFloat(n));
  if (!x?.nombre || v.some(n => !Number.isFinite(n) || n < 0) || v[0] > 905 || v[1] + v[2] + v[3] > 105) return null;
  return { n: String(x.nombre).slice(0, 60), brand: String(x.marca || '').slice(0, 40), u: String(x.porcion || '1 porción').slice(0, 30), g: clamp(num(x.gramos) || 100, 1, 2000), kcal: v[0], p: v[1], c: v[2], f: v[3], src: /^https:\/\/[^\s"<>]+$/.test(x.fuente) ? String(x.fuente).slice(0, 300) : '', code: code || '' };
}
async function findBrand(s) {
  s.status = 'load'; s.ctl = new AbortController(); render();
  try {
    const r = await MEALS.brands(s.q, s.ctl.signal);
    s.list = r.map(q => readProd(q.x, goodCode(q.code) ? q.code : '')).filter(Boolean).slice(0, 12); s.status = s.list.length ? 'done' : 'err'; s.msg = 'No encontré ese producto con sus datos completos. Prueba con otras palabras o copia los valores de la etiqueta.';
  } catch { if (s.out) return; s.status = 'err'; s.msg = 'No se pudo buscar. Revisa tu conexión e intenta de nuevo.'; }
  if (!s.out) render();
}
// Dígito de control de EAN-8, UPC-A, EAN-13 y GTIN-14
const goodCode = t => /^(\d{8}|\d{12,14})$/.test(t) && [...t].reverse().reduce((a, d, i) => a + d * (i % 2 ? 3 : 1), 0) % 10 === 0;
async function gotCode(s, raw) {
  const t = String(raw).replace(/\D/g, ''), code = t.length === 12 ? '0' + t : t; stopCam(s);
  s.code = code; s.msg = ''; buzz(18);
  const mine = S.prods[code]; if (mine) return showProd({ ...mine, id: code }, s.slot);
  s.status = 'load'; s.msg = 'Buscando el producto'; s.ctl = new AbortController(); render();
  try { const f = readProd(await MEALS.barcode(code, s.ctl.signal), code); if (s.out) return; s.status = 'miss'; f ? showProd(f, s.slot) : render(); }
  catch { if (s.out) return; s.status = 'miss'; toast('No se pudo buscar. Revisa tu conexión.'); render(); }
}
const showProd = (f, slot) => { const { id, ...x } = f; open('portion', { f: x, id, g: x.g, slot: slot || autoSlot() }); };

let zx = null, detector;
const zxing = () => zx ||= new Promise((ok, no) => { const el = document.createElement('script'); el.src = KIT.native ? 'vendor/zxing.js' : 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js'; el.crossOrigin = 'anonymous'; if (!KIT.native) el.integrity = 'sha384-BzBxP10ZE72aitqj5UMmUsbKFliP/DZqA8Wq+BNNhlIJDGoEd1tpkMYXOg9+n6sB'; el.onload = () => ok(self.ZXing); el.onerror = () => { zx = null; el.remove(); no(new Error('zxing')); }; document.head.append(el); });
async function decode(cv) {
  if (detector === undefined) { detector = null; try { if ((await self.BarcodeDetector?.getSupportedFormats())?.includes('ean_13')) detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'] }); } catch { } }
  if (detector) { try { const t = (await detector.detect(cv)).map(x => x.rawValue).find(goodCode); return t || ''; } catch { detector = null; } }
  const Z = await zxing(), F = Z.BarcodeFormat, rd = new Z.MultiFormatReader();
  rd.setHints(new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [F.EAN_13, F.EAN_8, F.UPC_A]], [Z.DecodeHintType.TRY_HARDER, true]]));
  try { const t = rd.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)))).getText(); return goodCode(t) ? t : ''; } catch { return ''; }
}
function draw(im, w, h, width, turn) {
  const k = width / w, cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true }), W = Math.round(w * k), H = Math.round(h * k);
  cv.width = turn ? H : W; cv.height = turn ? W : H; if (turn) { x.translate(H, 0); x.rotate(Math.PI / 2); } x.drawImage(im, 0, 0, W, H); return cv;
}
async function codeFromPhoto(s, file) {
  s.status = 'load'; s.msg = 'Leyendo el código'; stopCam(s); render();
  let t = '';
  try { const im = await createImageBitmap(file); for (const [w, turn] of [[1000, 0], [1600, 0], [600, 0], [1000, 1], [1600, 1]]) if (t = await decode(draw(im, im.width, im.height, Math.min(w, im.width), turn))) break; im.close(); }
  catch { s.status = 'idle'; s.msg = 'No se pudo leer la foto. Escribe el número que está debajo de las barras.'; return render(); }
  if (s.out) return;
  if (t) return gotCode(s, t);
  s.status = 'idle'; s.msg = 'No vi el código. Acércate, que quede nítido y sin reflejos, o escribe el número.'; render();
}
async function startCam(s) {
  try { s.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } }); } catch { return; }
  if (s.out || s.status !== 'idle') return stopCam(s);
  s.cam = true; render();
  const v = $('#cam'); if (!v) return stopCam(s);
  v.srcObject = s.stream; v.play().catch(() => { });
  while (s.stream && !s.out) {
    await new Promise(ok => setTimeout(ok, 220)); if (!s.stream || !v.videoWidth) continue;
    let t = ''; try { t = await decode(draw(v, v.videoWidth, v.videoHeight, Math.min(960, v.videoWidth))); } catch { stopCam(s); s.msg = 'El lector no cargó. Escribe el número del código.'; return render(); }
    if (t && s.stream && !s.out) return gotCode(s, t);
  }
}
function stopCam(s) { s.stream?.getTracks().forEach(x => x.stop()); s.stream = null; s.cam = false; }

Object.assign(A, {
  scan() { const slot = top()?.slot || autoSlot(), go = () => { open('scan', { status: 'idle', slot }); startCam(top()); }; if (top()?.t === 'add') { close(); setTimeout(go, 200); } else go(); },
  codePhoto() { S.photoFor = 'code'; $('#photoInput').click(); },
  codeGo() { const s = top(), t = String(s.code || '').replace(/\D/g, ''); goodCode(t) ? gotCode(s, t) : toast('Ese número no es un código válido. Revisa los dígitos.'); },
  brand() { const { q, slot } = top(); open('brand', { q: q.trim().slice(0, 80), slot, status: 'load' }); findBrand(top()); },
  brandAgain() { findBrand(top()); },
  pickProd(i) { const s = top(); showProd(s.list[i], s.slot); },
  prod(v) { showProd({ ...S.prods[v], id: v }, top()?.slot); },
  prodNew() { const s = top(); open('prodform', { n: s.t === 'brand' ? s.q : '', brand: '', g: 100, code: s.t === 'scan' ? s.code || '' : '', slot: s.slot }); },
  prodEdit() { const s = top(); open('prodform', { ...s.f, id: s.id, slot: s.slot, edit: true }); },
  saveProd() {
    const s = top(), v = m => num(s[m]); if (!s.n.trim()) return toast('Ponle un nombre');
    const f = { n: s.n.trim(), brand: (s.brand || '').trim(), u: s.u || '1 porción', g: clamp(v('g') || 100, 1, 2000), kcal: v('kcal') || v('p') * 4 + v('c') * 4 + v('f') * 9, p: v('p'), c: v('c'), f: v('f'), src: '', code: s.code || '' };
    if (f.kcal > 905 || f.p + f.c + f.f > 105 || Math.min(f.p, f.c, f.f, f.kcal) < 0) return toast('Revisa los valores: deben ser por cada 100 g');
    const { slot, id, edit } = s, under = edit && S.sheets.filter(x => x.t === 'portion' && !x.out).at(-1); close();
    if (under) { under.f = f; if (id) { S.prods[id] = { ...f, t: Date.now() }; put('prods', id); } render(); } else setTimeout(() => showProd(f, slot), 200);
  },
  delProd() { const { id } = top(), f = clone(S.prods[id]); drop('prods', id); close(); toast('Producto olvidado', () => { S.prods[id] = f; put('prods', id); }); }
});

const cardioDay = () => S.tab === 'cardio' ? S.date : key();
const stepNum = v => Math.round(num(String(v ?? '').replace(/\D/g, '')));

/* ───────── Contador de pasos con el acelerómetro ───────── */
// Detecta picos rítmicos de movimiento. Empieza a sumar tras 6 pasos seguidos para ignorar sacudidas.
function stepMeter() {
  let slow = null, fast = 0, up = false, last = 0, run = 0;
  return (mag, t) => {
    if (slow === null) { slow = fast = mag; return 0; }
    slow += (mag - slow) * .03; fast += (mag - fast) * .3;
    const v = fast - slow;
    if (v < .3) up = false;
    if (v > 1 && !up && t - last > 270) { up = true; run = t - last < 1600 ? run + 1 : 1; last = t; return run === 6 ? 6 : run > 6 ? 1 : 0; }
    return 0;
  };
}
const NOWALK = 'El sensor no está disponible aquí. Anota tus pasos a mano.';
async function startWalk() {
  try {
    if (typeof DeviceMotionEvent.requestPermission === 'function' && await DeviceMotionEvent.requestPermission() !== 'granted') return toast('Sin permiso de movimiento no se pueden contar pasos');
  } catch { return toast(NOWALK); }
  if (S.walk) return;
  const meter = stepMeter(), w = S.walk = { start: Date.now(), n: 0, saved: 0, live: false };
  w.on = e => {
    const a = e.accelerationIncludingGravity; if (a?.x == null) return; w.live = true;
    const n = meter(Math.hypot(a.x, a.y, a.z), e.timeStamp); if (!n) return;
    w.n += n; const el = $('#walkN'); if (el) el.textContent = nf(w.n);
    if (w.n - w.saved >= 25) saveWalk();
  };
  addEventListener('devicemotion', w.on); render();
  try { w.lock = await navigator.wakeLock?.request('screen'); } catch { }
  setTimeout(() => { if (S.walk === w && !w.live) { stopWalk(true); toast(NOWALK); } }, 1800);
}
function saveWalk() { const w = S.walk, n = w ? w.n - w.saved : 0; if (n > 0) { w.saved = w.n; setDay(key(), d => { d.steps += n; }, 1500); render(); } }
function stopWalk(quiet) { const w = S.walk; if (!w) return; saveWalk(); removeEventListener('devicemotion', w.on); w.lock?.release?.().catch(() => { }); S.walk = null; render(); if (!quiet) toast(`${nf(w.n)} pasos sumados a tu día`); }

/* ───────── Alarmas ───────── */
async function allowNotes() {
  if (KIT.native) { const ok = await KIT.askNotes(); ok ? notes() : toast('Permite las notificaciones para que te avise con la app cerrada'); return ok; }
  if (PUSH.can && !PUSH.active) { await A.pushOn(); return false; } return true;
}
const blankRem = kind => ({ kind, name: kind === 'otro' ? '' : KINDS[kind][1], mode: kind === 'agua' ? 'cada' : 'hora', times: [PACK[kind]?.[0] || '09:00'], every: 2, from: '08:00', to: '20:00', days: PACK[kind]?.[1]?.slice() || [0, 1, 2, 3, 4, 5, 6] });
const snooze = new Map();
let audio = null, lastTick = Date.now();
// El navegador solo permite sonido después de un toque en la página
function unlock() { if (!rems().some(r => r.on)) return; try { audio ||= new AudioContext(); if (audio.state !== 'running') audio.resume().catch(() => { }); } catch { } }
function chime() {
  buzz([200, 90, 200]); if (audio?.state !== 'running') return;
  [660, 880, 1100].forEach((f, i) => { const t = audio.currentTime + i * .17, o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.32, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .5); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .55); });
}
function alarms(n) {
  const from = lastTick; lastTick = n; if (!S.prof || !S.ready) return;
  const due = rems().filter(r => {
    const z = snooze.get(r.id); if (z > n) return false;
    const p = pendingOf(r); if (z) snooze.delete(r.id);
    return p != null && (z || at(key(), p) > from);
  }).map(r => r.id);
  if (!due.length) return;
  let s = S.sheets.find(x => x.t === 'alarm' && !x.out);
  if (s) { s.ids = [...new Set([...s.ids, ...due])]; clearInterval(s.bell); render(); } else { open('alarm', { ids: due }); s = top(); }
  let left = 12; chime(); s.bell = setInterval(() => { if (s.out || !--left) clearInterval(s.bell); else chime(); }, 2500);
}
function settle(id) { const s = S.sheets.find(x => x.t === 'alarm' && !x.out); if (s && top() === s) { if (s.ids.every(x => x === id)) return close(); s.ids = s.ids.filter(x => x !== id); } render(); }
function calendar() {
  const D = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], txt = s => s.replace(/[\\;,]/g, '\\$&').replace(/[\r\n]+/g, ' '), stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const ev = rems().filter(r => r.on && r.kind !== 'motivacion').flatMap(r => slotsOf(r).map(n => {
    let k = key(); while (!r.days.includes(dow(k)) || at(k, n) < Date.now()) k = shift(k, 1);
    return ['BEGIN:VEVENT', `UID:${r.id}-${n}@gymbros`, `DTSTAMP:${stamp}`, `DTSTART:${k.replaceAll('-', '')}T${clock(n).replace(':', '')}00`, 'DURATION:PT5M', `RRULE:FREQ=WEEKLY;BYDAY=${r.days.map(i => D[i]).join(',')}`, `SUMMARY:${txt(r.name)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${txt(r.name)}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT'];
  }));
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gymbros//ES', 'CALSCALE:GREGORIAN', ...ev.flat(), 'END:VCALENDAR', ''].join('\r\n');
}

function setPath(p, v) { const o = p.split('.'), l = o.pop(); let t = S.prof ? top() : S.ob; for (const k of o) t = t[k]; t[l] = v; }

/* ───────── Eventos ───────── */
document.addEventListener('click', e => {
  unlock();
  const el = e.target.closest('[data-a]');
  if (el && !el.disabled) return A[el.dataset.a]?.(el.dataset.v, el);
  if (e.target.classList?.contains('layer')) close();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') close();
  if (e.key === 'Enter' && e.target.id === 'f-name' && !S.prof) A.ob(1); if (e.key === 'Enter' && e.target.id === 'pal') A.palAdd(); if (e.key === 'Enter' && e.target.id === 'purp') A.goalAdd(); if (e.key === 'Enter' && e.target.id === 'f-t2') A.goalSave(); if (e.key === 'Enter' && e.target.id === 'budget') e.target.blur();
  if (e.key === 'Tab' && top()) { const f = [...document.querySelectorAll('#sheets .layer:last-child :is(button,input,textarea)')].filter(x => !x.disabled), a = document.activeElement; if (f.length && (e.shiftKey ? a === f[0] || !f.includes(a) : a === f.at(-1))) { e.preventDefault(); f.at(e.shiftKey ? -1 : 0).focus(); } }
});
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.set) { const [i, j, f] = d.set.split('.'); S.active.ex[i].sets[j][f] = f === 'kg' ? fromU(t.value) : t.value === '' ? '' : Math.round(num(t.value)); return putActive(700); }
  if (d.b === 'budget') { const n = Math.min(9999999, +t.value.replace(/\D/g, '')); buyOpt().budget = n; t.value = n ? n.toLocaleString('es-CO') : ''; S.short = null; return; }
  if (d.b === 'pq') { S.pq = t.value; return render(); }
  if (!d.m) return;
  setPath(d.m, t.type === 'range' ? +t.value : t.value);
  if (d.m === 'q' && top()?.t === 'sport') Object.assign(top(), readSport(t.value));
  if ('r' in d) render();
  if (!S.prof && d.m === 'name') $('#obNext').disabled = !t.value.trim();
});
$('#photoInput').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (S.photoFor === 'code' && top()?.t === 'scan') return codeFromPhoto(top(), f);
  if (S.photoFor === 'label' && top()?.t === 'scan') { const s = top(); stopCam(s); let b; try { b = await shrink(f, 1500); } catch { return toast('No se pudo leer esa foto. Prueba con otra.'); } return readLabel(s, b); }
  const slot = top()?.slot || autoSlot(); let blob; try { blob = await shrink(f); } catch { return toast('No se pudo leer esa foto. Prueba con otra.'); }
  const go = () => open('describe', { slot, blob, url: URL.createObjectURL(blob) }); if (top()?.t === 'add') { close(); setTimeout(go, 200); } else go();
});
// Sin zoom con dos dedos ni doble toque (Safari ignora parte de la etiqueta viewport)
for (const n of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => {
  if (!e.cancelable) return; if (e.touches.length > 1) return e.preventDefault();
  const t = e.target; if (t.closest?.('.scroll, input, textarea')) return;
  // Con una hoja abierta, el fondo no se mueve; y la barra de abajo nunca arrastra la página
  const s = t.closest?.('.sheet'); if (t.closest?.('#nav') || (top() ? !s || s.scrollHeight <= s.clientHeight + 1 : document.documentElement.scrollHeight <= innerHeight + 1)) e.preventDefault();
}, { passive: false });
// Arrastrar una hoja hacia abajo para cerrarla
let drag = null;
document.addEventListener('pointerdown', e => { const b = e.target.closest?.('.bar0'); if (b && !e.target.closest('button') && innerWidth < 760) { drag = { y: e.clientY, t: e.timeStamp, el: b.parentElement }; b.setPointerCapture(e.pointerId); } });
document.addEventListener('pointermove', e => { if (drag) { drag.el.style.transition = 'none'; drag.el.style.transform = `translateY(${Math.max(0, e.clientY - drag.y)}px)`; } });
const endDrag = e => { if (!drag) return; const { el, y, t } = drag, d = e.clientY - y; drag = null; el.style.transition = ''; if (e.type === 'pointerup' && (d > 130 || d / (e.timeStamp - t) > .6 && d > 30)) return close(); el.style.transition = 'transform .4s cubic-bezier(.32,.72,0,1)'; el.style.transform = ''; };
document.addEventListener('pointerup', endDrag); document.addEventListener('pointercancel', endDrag);
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (S.prof && VIEWS[h] && h !== S.tab) { S.tab = h; render(); } });
let lastDay = key();
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveWalk(); flush(); } if (!document.hidden && S.ready) { sync(); pullSteps(); pullHealth(); UPDATE.check(tellUpdate); if (S.date === lastDay) S.date = key(); lastDay = key(); render(); } });

function tick() {
  const n = Date.now(); alarms(n);
  if (tick.m !== nowMin()) { tick.m = nowMin(); if (S.ready && S.prof && (S.tab === 'hoy' || S.tab === 'avisos') && rems().length) return render(); }
  if (S.rest && n >= S.rest) { S.rest = null; buzz([120, 70, 120]); toast('Descanso terminado'); return render(); }
  document.querySelectorAll('[data-since]').forEach(e => { e.textContent = mins(Math.max(0, Math.floor((n - e.dataset.since) / 1000))); });
  document.querySelectorAll('[data-until]').forEach(e => { e.textContent = mins(Math.max(0, Math.ceil((e.dataset.until - n) / 1000))); });
}
setInterval(tick, 500);

/* Refracción del cristal en el borde de la barra (Chromium; en Safari queda el desenfoque) */
function lens() {
  const el = $('#tabs'); if (!el || !navigator.userAgentData || !el.offsetWidth) return;
  const w = el.offsetWidth, h = el.offsetHeight, r = Math.min(33, h / 2); if (lens.s === w + 'x' + h) return; lens.s = w + 'x' + h;
  const map = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="a"><stop stop-color="#f00"/><stop offset="1" stop-color="#000"/></linearGradient><linearGradient id="b" x2="0" y2="1"><stop stop-color="#00f"/><stop offset="1" stop-color="#000"/></linearGradient><filter id="f"><feGaussianBlur stdDeviation="7"/></filter></defs><rect width="100%" height="100%" fill="#000"/><rect width="100%" height="100%" rx="${r}" fill="url(#a)"/><rect width="100%" height="100%" rx="${r}" fill="url(#b)" style="mix-blend-mode:screen"/><rect x="9" y="9" width="${w - 18}" height="${h - 18}" rx="${r - 9}" fill="#800080" filter="url(#f)"/></svg>`;
  $('#lensDefs')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<svg id="lensDefs" width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="lens" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage href="data:image/svg+xml,${encodeURIComponent(map)}" x="0" y="0" width="${w}" height="${h}" result="m" preserveAspectRatio="none"/><feDisplacementMap in="SourceGraphic" in2="m" scale="46" xChannelSelector="R" yChannelSelector="B"/></filter></svg><style id="lensCss">#tabs{backdrop-filter:blur(5px) url(#lens) saturate(180%)}</style>`);
}
addEventListener('resize', () => { document.querySelectorAll('#lensCss').forEach(x => x.remove()); lens.s = ''; lens(); });

function start() {
  S.ready = true;
  const h = location.hash.slice(1); if (VIEWS[h]) S.tab = h;
  render(); lens(); changed();
  $('#splash').classList.add('bye'); setTimeout(() => $('#splash').remove(), 600); UPDATE.alive(); setTimeout(() => UPDATE.check(tellUpdate), 6000);
}

const tellUpdate = x => x === 'apk' ? toast('Hay una versión que necesita el APK nuevo. Pídeselo a quien te pasó la app.') : S.active ? 0 : toast('Hay una versión nueva', () => UPDATE.now(), 'Actualizar');
UPDATE.boot(false).then(connect).catch(e => { console.error(e); $('#splashMsg').textContent = 'No se pudieron abrir tus datos. Cierra Gymbros y vuelve a abrirla.'; });
}
