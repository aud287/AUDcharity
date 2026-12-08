/* ===== المشروع الخيري للدفعة: Google Apps Script backend (نسخة مصححة) =====
   1) Extensions > Apps Script > امسح أي كود قديم والصق الملف ده.
   2) غيّر ADMIN_KEY تحت.
   3) شغّل دالة setup مرة واحدة من المحرر (وافق على الصلاحيات).
   4) Deploy > New deployment > Web app (Execute as: Me · Who has access: Anyone) وانسخ الرابط في js/config.js (backend).
   أي تعديل بعد كده: Deploy > Manage deployments > Edit > New version.
   الهدف الإجمالي (goal) محفوظ هنا بس: الزوار بياخدوا النسبة المئوية فقط ومش بيشوفوا الهدف أبدًا. */

const SPREADSHEET_ID = '1Xl6aRyfLuaWkFKWCwCNOBAX0Vlnz5yJ6FAsmwATNaOA';
const ADMIN_KEY = 'aud287**bn';
const GRACE_MS = 6 * 3600 * 1000;            // الموقع يختفي بعد نهاية الحدث بـ 6 ساعات
const MAX_LIST = 400;                        // أقصى عدد تبرعات تظهر للزوار (الأحدث أولًا)
const TABS = { Config: ['key', 'value'], Donations: ['id', 'amount', 'ts'] };

/* شغّلها مرة واحدة من المحرر: بتعمل التابات وبتطلب الصلاحيات */
function setup() {
  tab('Config');
  tab('Donations');
  ['start', 'end', 'initial', 'goal'].forEach(function (k) {
    if (!rows('Config').some(function (r) { return r.key === k; })) tab('Config').appendRow([k, 0]);
  });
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
  }
  return s;
}
function num(v) { return v instanceof Date ? v.getTime() : (Number(v) || 0); }
function rows(n) {
  const s = tab(n), lr = s.getLastRow();
  if (lr < 2) return [];
  const h = TABS[n];
  return s.getRange(2, 1, lr - 1, h.length).getValues().map(function (r, i) {
    const o = { row: i + 2 };
    h.forEach(function (k, j) { o[k] = r[j]; });
    return o;
  });
}
function cfg() {
  const c = { start: 0, end: 0, initial: 0, goal: 0 };
  rows('Config').forEach(function (r) { if (r.key in c) c[r.key] = num(r.value); });
  return c;
}
function putCfg(k, v) {
  const f = rows('Config').find(function (r) { return r.key === k; });
  if (f) tab('Config').getRange(f.row, 2).setValue(v);
  else tab('Config').appendRow([k, v]);
}
function stateOf(c, now) {
  return !c.start || !c.end ? 'unset' : now < c.start ? 'before' : now > c.end + GRACE_MS ? 'ended' : 'live';
}
function view(admin) {
  const c = cfg(), now = Date.now(), d = rows('Donations');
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

function doGet() {
  const cache = CacheService.getScriptCache(), hit = cache.get('pub');
  if (hit) {
    // 15 ثانية كاش، بس لو الحالة ما اتغيرتش
    const o = JSON.parse(hit);
    o.now = Date.now();
    if (stateOf(cfg(), o.now) === o.state) return out(o);
  }
  const o = view(false);
  try { cache.put('pub', JSON.stringify(o), 15); } catch (e) { }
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
    const a = d.action, now = Date.now();
    if (a === 'add') {
      const v = Math.round(Number(d.amount) * 100) / 100;
      if (!(v > 0) || v > 1e7) return out({ ok: 0, error: 'bad' });
      tab('Donations').appendRow([Utilities.getUuid().slice(0, 8), v, now]);
    } else if (a === 'del') {
      const f = rows('Donations').find(function (r) { return String(r.id) === String(d.id); });
      if (!f) return out({ ok: 0, error: 'nomsg' });
      tab('Donations').deleteRow(f.row);
    } else if (a === 'cfg') {
      const r = setConfig(d, now);
      if (r) return out(r);
    } else if (a !== 'adm') {
      return out({ ok: 0, error: 'action' });
    }
    try { CacheService.getScriptCache().remove('pub'); } catch (x) { }
    return out(view(true));
  } finally {
    lock.releaseLock();
  }
}

/* تعديل الإعدادات. بعد ما الحدث يبدأ: المبلغ الابتدائي والهدف وموعد البداية يتقفلوا تمامًا (موعد النهاية بس يتعدل) */
function setConfig(d, now) {
  const c = cfg(), started = !!c.start && now >= c.start;
  const has = function (k) { return d[k] !== undefined && d[k] !== null && d[k] !== ''; };
  if (started && (has('start') || has('initial') || has('goal'))) return { ok: 0, error: 'locked' };
  const s = has('start') ? Number(d.start) : c.start;
  const en = has('end') ? Number(d.end) : c.end;
  const i = has('initial') ? Number(d.initial) : c.initial;
  const g = has('goal') ? Number(d.goal) : c.goal;
  if (!isFinite(s) || !isFinite(en) || !isFinite(i) || !isFinite(g) || i < 0 || g <= 0 || i > 1e9 || g > 1e10) return { ok: 0, error: 'bad' };
  if (!(en > s)) return { ok: 0, error: 'range' };
  if (!started && has('start') && s < now - 60000) return { ok: 0, error: 'past' };
  putCfg('start', s); putCfg('end', en); putCfg('initial', i); putCfg('goal', g);
  return null;
}