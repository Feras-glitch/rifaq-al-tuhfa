/* ===== 9.44 (قرار المالك 29 نوفمبر 2026): سطر تقدّم في «لوحة المعلمة» =====
   اختياري، لأسرة تتابع معلمتُها الطفل في لوحة المعلمة. يلصق ولي الأمر رابط الربط نفسه الذي في رفيق القرآن
   (لوحة المعلمة ← الإعدادات ← أجهزة الأطفال)، فيُرسل بعد كل حفظ سطر واحد: الأقسام المنجزة من مجموعها، وآخر قسم وصله، والنجوم.
   لا تُرسل التسجيلات ولا الإجابات ولا الاسم. التطبيق نفسه بلا اتصال (connect-src 'none'): يمرّ السطر إلى عامل الخدمة
   برسالة، وعامل الخدمة وحده يرسله إلى دالة واحدة على الخادم. الرابط يُحفظ لهذا الطفل على هذا الجهاز وحده، خارج حالته،
   فلا يدخل ملفات الإرسال والإهداء والنسخ الاحتياطية. على أندرويد (بلا عامل خدمة) لا يُرسل شيء بعد. */
function lmKey(){ return STORAGE_KEY + '_lm'; }
function lmGet(){
  try {
    var v = JSON.parse(localStorage.getItem(lmKey()) || 'null');
    return (v && /^https:\/\/[a-z0-9-]{1,63}\.supabase\.co$/.test(String(v.u)) && /^[A-Za-z0-9._-]{1,600}$/.test(String(v.k)) && /^[A-Z2-9]{16}$/.test(String(v.c))) ? v : null;
  } catch(e){ return null; }
}
function lmSet(v){ try { if (v) localStorage.setItem(lmKey(), JSON.stringify(v)); else localStorage.removeItem(lmKey()); } catch(e){} }
/* الرابط الذي تصدره لوحة المعلمة: rq1.<base64url لـ {u: الخادم، k: المفتاح العام، c: رمز الجهاز}> */
function lmParse(text){
  var t = String(text == null ? '' : text).trim();
  if (t.indexOf('rq1.') !== 0 || t.length > 2000) return null;
  var o;
  try {
    var bin = atob(t.slice(4).replace(/-/g, '+').replace(/_/g, '/'));
    o = JSON.parse(decodeURIComponent(Array.prototype.map.call(bin, function(ch){ return '%' + ch.charCodeAt(0).toString(16).padStart(2, '0'); }).join('')));
  } catch(e){ return null; }
  if (!o || typeof o !== 'object' || typeof o.u !== 'string' || typeof o.k !== 'string' || typeof o.c !== 'string') return null;
  var url; try { url = new URL(o.u); } catch(e){ return null; }
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.search || url.hash || !/^\/?$/.test(url.pathname)) return null;
  if (!/^[a-z0-9-]{1,63}\.supabase\.co$/.test(url.hostname)) return null;
  if (!o.k || o.k.length > 600 || /[^A-Za-z0-9._-]/.test(o.k)) return null;
  var code = o.c.replace(/-/g, '').toUpperCase();
  if (!/^[A-Z2-9]{16}$/.test(code)) return null;
  return {u: url.origin, k: o.k, c: code};
}
function lmToday(){ var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
/* السطر نفسه: منجز = قسم له نجمة على الأقل؛ آخر قسم = آخر قسم بترتيب المنهج حاول فيه الطفل */
function lmSummary(){
  var secs = (CURRICULUM || []).filter(function(s){ return s && s.id && !s._synthetic; });
  var done = 0, stars = 0, last = '';
  secs.forEach(function(s){
    var p = STATE.progress && STATE.progress[s.id]; if (!p) return;
    var n = Math.max(Number(p.bestStars) || 0, Number(p.stars) || 0);
    if (n > 0) done++;
    stars += n;
    if ((Number(p.attempts) || 0) > 0 || n > 0) last = String(s.title || '').slice(0, 80);
  });
  return {done: done, total: Math.max(secs.length, 1), last: last, stars: Math.min(stars, 1000)};
}
var lmTimer = null;
function lmNotify(delay){
  var v = lmGet(); if (!v) return;
  clearTimeout(lmTimer);
  lmTimer = setTimeout(function(){
    var cur = lmGet(); if (!cur) return;
    var s = lmSummary(), sig = JSON.stringify(s);
    if (cur.sig === sig && !cur.err) return; // لا جديد منذ آخر إرسال ناجح
    var sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!sw || typeof MessageChannel === 'undefined'){ cur.err = 'يُرسل من الموقع المثبَّت على الحاسوب فقط'; lmSet(cur); return; }
    var ch = new MessageChannel();
    ch.port1.onmessage = function(e){
      var r = e.data || {}, now = lmGet(); if (!now || now.c !== cur.c) return;
      if (r.ok){ now.sig = sig; now.at = Date.now(); now.err = ''; } else now.err = String(r.err || 'تعذر الإرسال').slice(0, 120);
      lmSet(now);
    };
    sw.postMessage({type: 'rifaq-lm-progress', link: {u: cur.u, k: cur.k, c: cur.c}, p: {done: s.done, total: s.total, last: s.last, stars: s.stars, day: lmToday()}}, [ch.port2]);
  }, delay == null ? 4000 : delay);
}
/* قسم في إعدادات ولي الأمر */
function lmLinkSection(card){
  var box = document.createElement('div'); box.id = 'gs-lm-box';
  box.style.cssText = 'border-top:1px solid #e0e0e0;margin-top:14px;padding-top:10px';
  var add = function(tag, text, css){ var e = document.createElement(tag); if (css) e.style.cssText = css; if (text) e.textContent = text; box.appendChild(e); return e; };
  add('h4', '🔗 الربط بلوحة المعلمة', 'margin:0 0 4px;color:#283593;font-size:.98rem');
  var v = lmGet();
  if (!v){
    add('p', 'إن كانت المعلمة تتابع الطفل في «لوحة المعلمة»: الصق هنا رابط الربط نفسه الذي في رفيق القرآن (لوحة المعلمة ← الإعدادات ← أجهزة الأطفال). يُرسل سطر واحد: الأقسام المنجزة وآخر قسم والنجوم. لا تُرسل التسجيلات ولا الإجابات ولا الاسم.', 'margin:4px 0;font-size:.88rem');
    var ta = add('textarea', '', 'width:100%;box-sizing:border-box;direction:ltr;font-family:monospace;font-size:.8rem;min-height:64px');
    ta.id = 'gs-lm-link'; ta.setAttribute('aria-label', 'رابط الربط'); ta.setAttribute('placeholder', 'rq1.…');
    var b = add('button', '🔗 ربط', ''); b.type = 'button'; b.className = 'btn'; b.id = 'gs-lm-save';
    b.onclick = function(){
      var l = lmParse(ta.value);
      if (!l){ toast('هذا ليس رابط ربط صالحًا. انسخه كاملًا من لوحة المعلمة.'); return; }
      lmSet({u: l.u, k: l.k, c: l.c, sig: '', at: 0, err: ''}); lmNotify(0);
      box.replaceWith(lmLinkSection(null)); toast('رُبط الطفل بلوحة المعلمة.');
    };
  } else {
    var when = v.at ? new Date(v.at).toLocaleString('ar-EG-u-nu-arab', {weekday: 'long', hour: 'numeric', minute: '2-digit'}) : '';
    var s = lmSummary();
    add('p', 'مربوط. يصل إلى المعلمة: ' + s.done + ' من ' + s.total + ' أقسام' + (s.last ? '، وآخرها «' + s.last + '»' : '') + '.', 'margin:4px 0;font-size:.88rem');
    add('p', (when ? 'آخر إرسال: ' + when + '. ' : 'لم يُرسل بعد. ') + (v.err ? '⚠️ ' + v.err : ''), 'margin:4px 0;font-size:.82rem;color:#555');
    var row = add('div', '', 'display:flex;gap:6px;flex-wrap:wrap');
    var mk = function(id, t, fn){ var x = document.createElement('button'); x.type = 'button'; x.id = id; x.className = 'btn'; x.textContent = t; x.onclick = fn; row.appendChild(x); };
    mk('gs-lm-send', '↻ إرسال الآن', function(){ var c = lmGet(); if (c){ c.err = 'يُرسل…'; lmSet(c); } lmNotify(0); toast('يُرسل…'); });
    mk('gs-lm-clear', 'فك الربط', function(){ if (confirm('فك ربط الطفل بلوحة المعلمة؟ يتوقف إرسال تقدّمه.')){ lmSet(null); box.replaceWith(lmLinkSection(null)); } });
  }
  if (card){
    var slot = card.querySelector('#gs-extras-slot'), last = card.lastElementChild;
    if (slot) slot.appendChild(box); else if (last) card.insertBefore(box, last); else card.appendChild(box);
    if (!card.style.maxHeight){ card.style.maxHeight = '92vh'; card.style.overflow = 'auto'; } // بطاقة «لا موافقة بعد» كانت بلا تمرير
  }
  return box;
}

try { lmNotify(8000); } catch(e){} /* عند الفتح: يعيد ما لم يصل في المرة السابقة */
