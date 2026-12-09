/* ===== المشروع الخيري للدفعة: Google Apps Script backend (نسخة مصححة) =====
   1) Extensions > Apps Script > امسح أي كود قديم والصق الملف ده.
   2) غيّر ADMIN_KEY تحت.
   3) شغّل دالة setup مرة واحدة من المحرر (وافق على الصلاحيات).
   4) Deploy > New deployment > Web app (Execute as: Me · Who has access: Anyone) وانسخ الرابط في js/config.js (backend).
   أي تعديل بعد كده: Deploy > Manage deployments > Edit > New version.
   الهدف الإجمالي (goal) محفوظ هنا بس: الزوار بياخدوا النسبة المئوية فقط ومش بيشوفوا الهدف أبدًا.
   إعادة الحدث من جديد: غيّر eventId في js/config.js (مثلًا "event-2") وخلاص. كل حدث بياناته منفصلة (عمود event في الشيت)،
   فالحدث الجديد يبدأ فاضي من غير ما يتمسح أي حاجة قديمة، وترجّع الـ id القديم لو عايز تشوفه تاني.
   (لو بتحدّث من نسخة قديمة من الملف ده: Deploy > Manage deployments > Edit > New version مرة واحدة.) */

const SPREADSHEET_ID = '1Xl6aRyfLuaWkFKWCwCNOBAX0Vlnz5yJ6FAsmwATNaOA';
const ADMIN_KEY = 'aud287**bn';
const GRACE_MS = 6 * 3600 * 1000;            // الموقع يختفي بعد نهاية الحدث بـ 6 ساعات
const MAX_LIST = 400;                        // أقصى عدد تبرعات تظهر للزوار (الأحدث أولًا)
const DEFAULT_EVENT = 'event-1';             // الحدث الافتراضي (وبياناتك القديمة بتتحسب عليه)
const TABS = { Config: ['key', 'value'], Donations: ['id', 'amount', 'ts', 'event'] };
/* اسم الحدث جاي من js/config.js (eventId). أي قيمة غريبة بترجع للافتراضي */
function evId(v) { v = String(v || '').trim(); return /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : DEFAULT_EVENT; }

/* شغّلها مرة واحدة من المحرر: بتعمل التابات وبتطلب الصلاحيات */
function setup() {
  tab('Config');
  tab('Donations');
  Logger.log('تمام: الشيت جاهز -> ' + SpreadsheetApp.openById(SPREADSHEET_ID).getUrl());
}

function tab(n) {
  if (!TABS[n]) throw new Error('tab لازم ياخد اسم: Config أو Donations. متشغلهاش من زرار Run، شغّل setup بدلها.');
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let s = ss.getSheetByName(n);
  if (!s) {
    s = ss.insertSheet(n);
    if (n === 'Donations') s.getRange('A:A').setNumberFormat('@');   // الـ id يفضل نص (يمنع تحويله لرقم علمي)
    s.getRange(1, 1, 1, TABS[n].length).setValues([TABS[n]]);
  } else if (s.getRange(1, 1, 1, TABS[n].length).getValues()[0].join('|') !== TABS[n].join('|')) {
    s.getRange(1, 1, 1, TABS[n].length).setValues([TABS[n]]);      // شيت قديم: يضيف عنوان عمود event
  }
  return s;
}
function num(v) { return v instanceof Date ? v.getTime() : (Number(v) || 0); }
function rows(n, ev) {
  const s = tab(n), lr = s.getLastRow();
  if (lr < 2) return [];
  const h = TABS[n];
  const all = s.getRange(2, 1, lr - 1, h.length).getValues().map(function (r, i) {
    const o = { row: i + 2 };
    h.forEach(function (k, j) { o[k] = r[j]; });
    return o;
  });
  if (n !== 'Donations' || !ev) return all;
  return all.filter(function (r) { return (String(r.event || '').trim() || DEFAULT_EVENT) === ev; });   // صفوف قديمة من غير event = الحدث الافتراضي
}
/* إعدادات حدث معيّن. المفاتيح بتتخزن كـ "event-2:start"؛ والمفاتيح القديمة (start...) بتتحسب للحدث الافتراضي بس */
function cfg(ev) {
  const c = { start: 0, end: 0, initial: 0, goal: 0 }, seen = {};
  rows('Config').forEach(function (r) {
    const k = String(r.key);
    if (k.indexOf(ev + ':') === 0) { const kk = k.slice(ev.length + 1); if (kk in c) { c[kk] = num(r.value); seen[kk] = 1; } }
    else if (ev === DEFAULT_EVENT && k in c && !seen[k]) c[k] = num(r.value);
  });
  return c;
}
function putCfg(ev, k, v) {
  const key = ev + ':' + k;
  const f = rows('Config').find(function (r) { return String(r.key) === key; });
  if (f) tab('Config').getRange(f.row, 2).setValue(v);
  else tab('Config').appendRow([key, v]);
}
function stateOf(c, now) {
  return !c.start || !c.end ? 'unset' : now < c.start ? 'before' : now > c.end + GRACE_MS ? 'ended' : 'live';
}
function view(admin, ev) {
  const c = cfg(ev), now = Date.now(), d = rows('Donations', ev);
  const sum = d.reduce(function (s, r) { return s + (Number(r.amount) || 0); }, 0);
  const total = c.initial + sum, st = stateOf(c, now);
  const pct = c.goal > 0 ? Math.min(100, Math.round(total / c.goal * 1000) / 10) : 0;       // النسبة بس، من غير الهدف
  const list = d.map(function (r, i) { return { n: i + 1, a: Number(r.amount) || 0, id: String(r.id) }; }).reverse();
  if (!admin) {
    if (st !== 'live') {
      // خارج المدة: مفيش أي أرقام تتبعت
      return { ok: 1, now: now, state: st, start: st === 'before' ? c.start : 0, end: st === 'before' ? c.end : 0 };
    }
    return {
      ok: 1, now: now, state: st, start: c.start, end: c.end, total: total, pct: pct, count: list.length,
      donors: list.slice(0, MAX_LIST).map(function (x) { return { n: x.n, a: x.a }; })
    };
  }
  return {
    ok: 1, admin: 1, now: now, state: st, start: c.start, end: c.end, total: total, pct: pct,
    count: list.length, donors: list, cfg: c, started: !!c.start && now >= c.start
  };
}
function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const ev = evId(e && e.parameter && e.parameter.event), ck = 'pub:' + ev;
  const cache = CacheService.getScriptCache(), hit = cache.get(ck);
  if (hit) {
    // 15 ثانية كاش، بس لو الحالة ما اتغيرتش
    const o = JSON.parse(hit);
    o.now = Date.now();
    if (stateOf(cfg(ev), o.now) === o.state) return out(o);
  }
  const o = view(false, ev);
  try { cache.put(ck, JSON.stringify(o), 15); } catch (x) { }
  return out(o);
}

function doPost(e) {
  if (!e || !e.postData || !e.postData.contents) return out({ ok: 0, error: 'bad' });   // لو اتشغلت من المحرر مباشرة
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return out({ ok: 0, error: 'bad' }); }
  if (!d || String(d.key || '') !== ADMIN_KEY) return out({ ok: 0, error: 'key' });
  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (x) { return out({ ok: 0, error: 'busy' }); }
  try {
    const a = d.action, now = Date.now(), ev = evId(d.event);
    if (a === 'add') {
      const v = Math.round(Number(d.amount) * 100) / 100;
      if (!(v > 0) || v > 1e7) return out({ ok: 0, error: 'bad' });
      tab('Donations').appendRow([Utilities.getUuid().slice(0, 8), v, now, ev]);
    } else if (a === 'del') {
      const f = rows('Donations', ev).find(function (r) { return String(r.id) === String(d.id); });
      if (!f) return out({ ok: 0, error: 'nomsg' });
      tab('Donations').deleteRow(f.row);
    } else if (a === 'cfg') {
      const r = setConfig(d, now, ev);
      if (r) return out(r);
    } else if (a !== 'adm') {
      return out({ ok: 0, error: 'action' });
    }
    try { CacheService.getScriptCache().remove('pub:' + ev); } catch (x) { }
    return out(view(true, ev));
  } finally {
    lock.releaseLock();
  }
}

/* تعديل الإعدادات. بعد ما الحدث يبدأ: المبلغ الابتدائي والهدف وموعد البداية يتقفلوا تمامًا (موعد النهاية بس يتعدل) */
function setConfig(d, now, ev) {
  const c = cfg(ev), started = !!c.start && now >= c.start;
  const has = function (k) { return d[k] !== undefined && d[k] !== null && d[k] !== ''; };
  if (started && (has('start') || has('initial') || has('goal'))) return { ok: 0, error: 'locked' };
  const s = has('start') ? Number(d.start) : c.start;
  const en = has('end') ? Number(d.end) : c.end;
  const i = has('initial') ? Number(d.initial) : c.initial;
  const g = has('goal') ? Number(d.goal) : c.goal;
  if (!isFinite(s) || !isFinite(en) || !isFinite(i) || !isFinite(g) || i < 0 || g <= 0 || i > 1e9 || g > 1e10) return { ok: 0, error: 'bad' };
  if (!(en > s)) return { ok: 0, error: 'range' };
  if (!started && has('start') && s < now - 60000) return { ok: 0, error: 'past' };
  putCfg(ev, 'start', s); putCfg(ev, 'end', en); putCfg(ev, 'initial', i); putCfg(ev, 'goal', g);
  return null;
}