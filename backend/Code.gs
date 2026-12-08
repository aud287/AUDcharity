/* ===== المشروع الخيري للدفعة: Google Apps Script backend =====
   1) اعمل Google Sheet جديد > Extensions > Apps Script > الصق الملف ده.
   2) غيّر ADMIN_KEY تحت.
   3) Deploy > New deployment > Web app (Execute as: Me · Who has access: Anyone) وانسخ الرابط في js/config.js (backend).
   أي تعديل بعد كده: Deploy > Manage deployments > Edit > New version.
   الهدف الإجمالي (goal) محفوظ هنا بس: الزوار بياخدوا النسبة المئوية فقط ومش بيشوفوا الهدف أبدًا. */
const ADMIN_KEY = 'change-this-key';
const GRACE_MS = 6 * 3600 * 1000;            // الموقع يختفي بعد نهاية الحدث بـ 6 ساعات
const MAX_LIST = 400;                        // أقصى عدد تبرعات تظهر للزوار (الأحدث أولًا)
const TABS = { Config: ['key', 'value'], Donations: ['id', 'amount', 'ts'] };

function tab(n) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(n);
  if (!s) { s = ss.insertSheet(n); s.getRange(1, 1, 1, TABS[n].length).setValues([TABS[n]]); }
  return s;
}
function rows(n) { const s = tab(n), lr = s.getLastRow(); if (lr < 2) return []; const h = TABS[n]; return s.getRange(2, 1, lr - 1, h.length).getValues().map((r, i) => { const o = { row: i + 2 }; h.forEach((k, j) => o[k] = r[j]); return o; }); }
function cfg() { const c = { start: 0, end: 0, initial: 0, goal: 0 }; rows('Config').forEach(r => { if (r.key in c) c[r.key] = Number(r.value) || 0; }); return c; }
function putCfg(k, v) { const f = rows('Config').find(r => r.key === k); if (f) tab('Config').getRange(f.row, 2).setValue(v); else tab('Config').appendRow([k, v]); }
function stateOf(c, now) { return !c.start || !c.end ? 'unset' : now < c.start ? 'before' : now > c.end + GRACE_MS ? 'ended' : 'live'; }
function view(admin) {
  const c = cfg(), now = Date.now(), d = rows('Donations'), sum = d.reduce((s, r) => s + (Number(r.amount) || 0), 0), total = c.initial + sum, st = stateOf(c, now);
  const pct = c.goal > 0 ? Math.min(100, Math.round(total / c.goal * 1000) / 10) : 0;       // النسبة بس، من غير الهدف
  const list = d.map((r, i) => ({ n: i + 1, a: Number(r.amount) || 0, id: String(r.id) })).reverse();
  if (!admin) {
    if (st !== 'live') return { ok: 1, now: now, state: st, start: st === 'before' ? c.start : 0, end: st === 'before' ? c.end : 0 };     // خارج المدة: مفيش أي أرقام تتبعت
    return { ok: 1, now: now, state: st, start: c.start, end: c.end, total: total, pct: pct, count: list.length, donors: list.slice(0, MAX_LIST).map(x => ({ n: x.n, a: x.a })) };
  }
  return { ok: 1, admin: 1, now: now, state: st, start: c.start, end: c.end, total: total, pct: pct, count: list.length, donors: list, cfg: c, started: !!c.start && now >= c.start };
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet() {
  const cache = CacheService.getScriptCache(), hit = cache.get('pub');
  if (hit) { const o = JSON.parse(hit); o.now = Date.now(); const c = cfg(); const st = stateOf(c, o.now); if (st === o.state) return out(o); }      // 15 ثانية كاش، بس لو الحالة ما اتغيرتش
  const o = view(false); try { cache.put('pub', JSON.stringify(o), 15); } catch (e) { }
  return out(o);
}
function doPost(e) {
  let d; try { d = JSON.parse(e.postData.contents); } catch (x) { return out({ ok: 0, error: 'bad' }); }
  if (String(d.key || '') !== ADMIN_KEY) return out({ ok: 0, error: 'key' });
  const lock = LockService.getScriptLock(); try { lock.waitLock(20000); } catch (x) { return out({ ok: 0, error: 'busy' }); }
  try {
    const a = d.action, now = Date.now(); let r;
    if (a === 'add') {
      const v = Math.round(Number(d.amount) * 100) / 100; if (!(v > 0) || v > 1e7) return out({ ok: 0, error: 'bad' });
      tab('Donations').appendRow([Utilities.getUuid().slice(0, 8), v, now]);
    } else if (a === 'del') {
      const f = rows('Donations').find(r => String(r.id) === String(d.id)); if (!f) return out({ ok: 0, error: 'nomsg' }); tab('Donations').deleteRow(f.row);
    } else if (a === 'cfg') {
      r = setConfig(d, now); if (r) return out(r);
    } else if (a !== 'adm') return out({ ok: 0, error: 'action' });
    try { CacheService.getScriptCache().remove('pub'); } catch (x) { }
    return out(view(true));
  } finally { lock.releaseLock(); }
}
/* تعديل الإعدادات. بعد ما الحدث يبدأ: المبلغ الابتدائي والهدف وموعد البداية يتقفلوا تمامًا (موعد النهاية بس يتعدل) */
function setConfig(d, now) {
  const c = cfg(), started = !!c.start && now >= c.start;
  const has = k => d[k] !== undefined && d[k] !== null && d[k] !== '';
  if (started && (has('start') || has('initial') || has('goal'))) return { ok: 0, error: 'locked' };
  const s = has('start') ? Number(d.start) : c.start, en = has('end') ? Number(d.end) : c.end, i = has('initial') ? Number(d.initial) : c.initial, g = has('goal') ? Number(d.goal) : c.goal;
  if (!isFinite(s) || !isFinite(en) || !isFinite(i) || !isFinite(g) || i < 0 || g <= 0 || i > 1e9 || g > 1e10) return { ok: 0, error: 'bad' };
  if (!(en > s)) return { ok: 0, error: 'range' };
  if (!started && has('start') && s < now - 60000) return { ok: 0, error: 'past' };
  putCfg('start', s); putCfg('end', en); putCfg('initial', i); putCfg('goal', g);
  return null;
}
