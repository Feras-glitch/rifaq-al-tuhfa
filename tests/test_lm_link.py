# -*- coding: utf-8 -*-
"""9.44: الربط بلوحة المعلمة — سطر تقدّم واحد يمرّ من عامل الخدمة إلى دالة واحدة على خادم العائلة.
  L1 القسم في إعدادات ولي الأمر          L2 رابط غير صالح يُرفض، والصالح يُحفظ خارج حالة الطفل
  L3 بعد الحفظ يرسل عامل الخدمة السطر     L4 لا إرسال بلا جديد، والفشل يُعاد في الحفظ التالي
  L5 الرابط لا يدخل الحالة ولا ملفات الإرسال  L6 فك الربط يوقف الإرسال
التشغيل: python3 -I tests/test_lm_link.py"""
import asyncio, base64, json, os, subprocess, sys, tempfile
os.environ.setdefault('PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS', '1')  # طلبات عامل الخدمة تمر عبر context.route
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8797; BASE = 'http://127.0.0.1:%d' % PORT
SITE = tempfile.mkdtemp(prefix='rifaq_lm_site_')
R = []
def rec(n, ok, d=''):
    R.append((n, bool(ok))); print(('PASS' if ok else 'FAIL'), n, '|', str(d)[:420], flush=True)

LINK = 'rq1.' + base64.urlsafe_b64encode(json.dumps({'u': 'https://abcdefgh.supabase.co', 'k': 'sb_publishable_test-Key.1', 'c': 'ABCD-EFGH-JKMN-PQRS'}).encode()).decode().rstrip('=')

async def main():
    subprocess.check_call([sys.executable, '-I', os.path.join(ROOT, 'tools', 'build_web.py'), SITE], stdout=subprocess.DEVNULL)
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1', '-d', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    await asyncio.sleep(1.2)
    try:
      async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(locale='ar', service_workers='allow')
        calls = []; status = {'v': 204}
        async def handle(route):
            req = route.request
            calls.append({'url': req.url, 'method': req.method, 'body': json.loads(req.post_data or '{}'), 'apikey': req.headers.get('apikey'), 'auth': req.headers.get('authorization')})
            await route.fulfill(status=status['v'], body='' if status['v'] == 204 else '{"message":"bad code"}', headers={'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json'})
        await ctx.route('https://abcdefgh.supabase.co/**', handle)
        pg = await ctx.new_page(); await pg.set_viewport_size({'width': 390, 'height': 780})
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(BASE + '/index.html')
        for _ in range(100):  # الصفحة تمنع eval، فننتظر بالسؤال المتكرر
            if await pg.evaluate("!!(navigator.serviceWorker && navigator.serviceWorker.controller)"): break
            await pg.wait_for_timeout(200)
        await pg.goto(BASE + '/app/'); await pg.wait_for_timeout(900)
        await pg.evaluate("continueFromSplash()"); await pg.wait_for_timeout(250)
        await pg.fill('#setup-name', 'سارة'); await pg.evaluate("saveSetup()"); await pg.wait_for_timeout(700)
        if await pg.locator('#consent-intro-no').count(): await pg.click('#consent-intro-no')
        ctl = await pg.evaluate("!!(navigator.serviceWorker && navigator.serviceWorker.controller)")

        # L1
        await pg.evaluate("openGuardianSettingsInner()"); await pg.wait_for_timeout(200)
        l1 = await pg.evaluate("(() => { var b = document.getElementById('gs-lm-box'); return b ? {h: b.querySelector('h4').textContent, ta: !!document.getElementById('gs-lm-link'), t: b.innerText} : null; })()")
        rec('L1 guardian settings: «🔗 الربط بلوحة المعلمة» with a box for the link', ctl and l1 and l1['h'] == '🔗 الربط بلوحة المعلمة' and l1['ta'] and 'لا تُرسل التسجيلات ولا الإجابات ولا الاسم' in l1['t'], (ctl, l1))

        # L2
        await pg.fill('#gs-lm-link', 'not a link'); await pg.click('#gs-lm-save'); await pg.wait_for_timeout(150)
        bad = await pg.evaluate("lmGet()")
        await pg.fill('#gs-lm-link', LINK); await pg.click('#gs-lm-save'); await pg.wait_for_timeout(1500)
        good = await pg.evaluate("[lmGet(), localStorage.getItem(STORAGE_KEY + '_lm') !== null, document.getElementById('gs-lm-box').innerText]")
        rec('L2 an invalid link is refused; a valid one is kept for this child, the code normalised', bad is None and good[0] and good[0]['c'] == 'ABCDEFGHJKMNPQRS' and good[0]['u'] == 'https://abcdefgh.supabase.co' and good[1] and 'مربوط' in good[2], (bad, good))

        # L3: linking sends the current line at once; a finished section sends a new line
        first = list(calls)
        await pg.evaluate("(() => { var s = CURRICULUM.filter(function(x){ return !x._synthetic; }); STATE.progress[s[0].id] = {bestScore: 90, stars: 2, bestStars: 3, attempts: 1}; STATE.progress[s[1].id] = {bestScore: 30, stars: 0, attempts: 1}; save(); })()")
        await pg.wait_for_timeout(5500)
        exp = await pg.evaluate("(() => { var s = CURRICULUM.filter(function(x){ return !x._synthetic; }); return {total: s.length, last: s[1].title}; })()")
        c = calls[-1] if calls else {}
        rec('L3 after a save the service worker sends one line to the one function, with the public key', len(first) == 1 and first[0]['body']['p_done'] == 0 and c.get('url') == 'https://abcdefgh.supabase.co/rest/v1/rpc/tuhfa_progress_put' and c.get('method') == 'POST' and c.get('apikey') == 'sb_publishable_test-Key.1' and c.get('auth') == 'Bearer sb_publishable_test-Key.1', (first, c))
        body = c.get('body', {})
        rec('L3 the line: sections done of all, the last one reached, the stars, today; no name', body.get('p_code') == 'ABCDEFGHJKMNPQRS' and body.get('p_done') == 1 and body.get('p_total') == exp['total'] and body.get('p_last') == exp['last'] and body.get('p_stars') == 3 and len(str(body.get('p_day'))) == 10 and 'سارة' not in json.dumps(body, ensure_ascii=False), (body, exp))

        # L4
        n = len(calls)
        await pg.evaluate("save()"); await pg.wait_for_timeout(5000)
        same = len(calls) - n
        status['v'] = 403
        await pg.evaluate("(() => { var s = CURRICULUM.filter(function(x){ return !x._synthetic; }); STATE.progress[s[2].id] = {bestScore: 80, stars: 2, bestStars: 2, attempts: 1}; save(); })()")
        await pg.wait_for_timeout(5500)
        err = await pg.evaluate("lmGet().err")
        status['v'] = 204
        n2 = len(calls)
        await pg.evaluate("save()"); await pg.wait_for_timeout(5500)
        retry = (len(calls) - n2, calls[-1]['body']['p_done'], await pg.evaluate("lmGet().err"))
        rec('L4 no send when nothing changed; a refused send is kept as an error and retried at the next save', same == 0 and 'رفض الخادم الرابط' in err and retry == (1, 2, ''), (same, err, retry))

        # L5
        l5 = await pg.evaluate("[JSON.stringify(STATE).indexOf('ABCDEFGHJKMNPQRS') < 0, JSON.stringify(STATE).indexOf('supabase') < 0]")
        rec('L5 the link is not in the child state (so not in submission, gift or backup files)', l5 == [True, True], l5)

        # L6
        await pg.evaluate("document.getElementById('guardian-overlay') && document.getElementById('guardian-overlay').remove(); openGuardianSettingsInner()"); await pg.wait_for_timeout(200)
        await pg.click('#gs-lm-clear'); await pg.wait_for_timeout(200)
        n3 = len(calls)
        await pg.evaluate("(() => { var s = CURRICULUM.filter(function(x){ return !x._synthetic; }); STATE.progress[s[3].id] = {bestScore: 80, stars: 1, bestStars: 1, attempts: 1}; save(); })()")
        await pg.wait_for_timeout(5000)
        rec('L6 unlinking stops the sends and shows the box again', len(calls) == n3 and await pg.evaluate("lmGet() === null && !!document.getElementById('gs-lm-link')"), len(calls) - n3)
        await b.close()
    finally:
        srv.terminate()
    passed = sum(1 for r in R if r[1]); print('\nSUMMARY: %d / %d' % (passed, len(R)))
    sys.exit(0 if passed == len(R) else 1)

asyncio.run(main())
