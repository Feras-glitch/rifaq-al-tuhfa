/* عامل الخدمة: يخزّن التطبيق كاملًا ليعمل دون إنترنت.
   قيمتا VERSION وPRECACHE يكتبهما tools/build_web.py عند البناء. */
'use strict';

const VERSION = '__VERSION__';
/* 9.39.14 (D8): الموقع الرئيسي والتجريبي (/beta/) على أصل واحد يتشاركان مخزن الذاكرة؛ لكل منهما بادئة لا يمسح غيرها،
   وعامل الرئيسي (نطاقه الجذر) لا يتدخل في طلبات /beta/ فلها عاملها. */
const PREFIX = '__CACHE_PREFIX__';
const CACHE = PREFIX + VERSION;
const PRECACHE = __PRECACHE__;
const MINE = (k) => k.startsWith(PREFIX) && !(PREFIX === 'rifaq-' && k.startsWith('rifaq-beta-'));
const BETA_PATH = new URL('./beta/', self.registration.scope).pathname;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' }))))  // 9.39.2: لا نسخ قديمة من ذاكرة HTTP
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => MINE(k) && k !== CACHE)
            .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (PREFIX === 'rifaq-' && url.pathname.startsWith(BETA_PATH)) return; // 9.39.14 (D8): للتجريبي عامله

  /* 9.42: التخزين المسبق كان 10.8 م.ب (تطبيق الطالب 3 نسخ، والاستوديو والتجربة نسختان لكل منهما). صار:
     - تطبيق الطالب نسختان: الصفحة (app/index.html، ومنها يُخدم المسار المختصر /app/) وقالب الصفحة المضيفة (app/template.txt).
       جُرّبت نسخة واحدة يُبنى منها ردّ القالب داخل عامل الخدمة، فعلّق طلب القالب في WebKit (اختبار الدخان W6)، فبقيت النسختان.
     - الاستوديو والتجربة لا يُنزَّلان مسبقًا؛ يُخزَّنان عند أول فتح لهما فيعملان بعدها دون إنترنت. */
  const cachedIndex = (path) => caches.match(new URL(path + 'index.html', url.origin).href);

  /* التنقل: نخدم الصفحة من المخزن، فإن لم تكن فيه نجلبها ونخزّنها، وإن تعذّر نرجع لصفحة الإطلاق. */
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const hit = (await caches.match(req, { ignoreSearch: true })) || (url.pathname.endsWith('/') ? await cachedIndex(url.pathname) : null);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      } catch (e) { return caches.match('./index.html'); }
    })());
    return;
  }

  /* بقية الملفات: المخزن أولًا (كلها ثابتة ومرقّمة بالإصدار). */
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  const d = event.data;
  if (d && d.type === 'rifaq-lm-progress') event.waitUntil(lmSend(d, event.ports && event.ports[0]));
});

/* 9.44 (قرار 29 نوفمبر 2026): سطر تقدّم الطفل إلى «لوحة المعلمة». التطبيق بلا اتصال، فيمرّ السطر من هنا وحده:
   دالة واحدة على مشروع Supabase الذي في رابط الربط، بأرقام ونص قصير فقط. */
async function lmSend(d, port) {
  const reply = (x) => { try { if (port) port.postMessage(x); } catch (e) {} };
  try {
    const l = d.link || {}, p = d.p || {};
    if (!/^https:\/\/[a-z0-9-]{1,63}\.supabase\.co$/.test(String(l.u)) || !/^[A-Za-z0-9._-]{1,600}$/.test(String(l.k)) || !/^[A-Z2-9]{16}$/.test(String(l.c))) throw new Error('رابط الربط غير صالح');
    const n = (x, max) => Math.max(0, Math.min(max, Math.floor(Number(x)) || 0));
    const body = { p_code: l.c, p_done: n(p.done, 100), p_total: Math.max(1, n(p.total, 100)), p_last: String(p.last || '').slice(0, 80), p_stars: n(p.stars, 1000), p_day: /^\d{4}-\d{2}-\d{2}$/.test(String(p.day)) ? p.day : null };
    if (body.p_done > body.p_total) body.p_done = body.p_total;
    const r = await fetch(l.u + '/rest/v1/rpc/tuhfa_progress_put', { method: 'POST', headers: { apikey: l.k, Authorization: 'Bearer ' + l.k, 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit', cache: 'no-store' });
    reply(r.ok ? { ok: true } : { ok: false, err: r.status === 401 || r.status === 403 ? 'رفض الخادم الرابط؛ أصدِر رابطًا جديدًا من اللوحة' : 'الخادم (' + r.status + ')' });
  } catch (e) { reply({ ok: false, err: (e && e.message) || 'تعذر الاتصال' }); }
}
