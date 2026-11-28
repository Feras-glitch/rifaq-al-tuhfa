# -*- coding: utf-8 -*-
"""9.43: سلسلة الإهداء من أولها إلى آخرها، بالمسار الحقيقي (الموقع وصفحة «فتح ملف وصلك») وميكروفون وهمي.
  G1 الطفل يسجّل رسالة صوتية لأصدقائه في «ملفي»        G2 تذهب مع تسجيلاته إلى المعلم
  G3 المعلم يراها بندًا مستقلًا بلا تقييم تجويد         G4 الزر والملف باسم «الإهداء»، والتأكيد يذكر الرسالة
  G5 الإهداء يحمل الرسالة المعتمدة                     G6 الصديق يسمعها في الترحيب وعلى الخريطة
  G7 «أهدِ لصديق» داخل التطبيق يرسل ملف المعلم نفسه بلا تغيير   G8 والصديق يسمع تلاوة صاحب الإهداء في الدرس
التشغيل: python3 -I tests/test_gift_chain.py   (RIFAQ_SHOTS=<مجلد> لحفظ لقطات الشاشة)"""
import asyncio, json, os, re, subprocess, sys
from playwright.async_api import async_playwright
import tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8795; BASE = 'http://127.0.0.1:%d' % PORT
SITE = tempfile.mkdtemp(prefix='rifaq_gift_site_'); OUT = tempfile.mkdtemp(prefix='rifaq_gift_') + '/'
SH = os.environ.get('RIFAQ_SHOTS', OUT + 'shots') + '/'; os.makedirs(SH, exist_ok=True)
R=[]
def rec(n, ok, d=''): R.append((n,bool(ok))); print(('PASS' if ok else 'FAIL'), n, '|', str(d)[:300], flush=True)
async def frame_of(pg, cond, tries=120):
    for _ in range(tries):
        await asyncio.sleep(0.15)
        for f in pg.frames:
            if f.url.startswith('blob:'):
                try:
                    if await f.evaluate(cond): return f
                except Exception: pass
    return None
def extract(path):
    s=open(path,encoding='utf-8').read(); a=s.index('var PACK_DATA = ')+16; e=s.index('/* ===PACK_DATA_END=== */',a)
    return json.loads(s[a:e].rstrip().rstrip(';'))
async def main():
    subprocess.check_call([sys.executable, '-I', os.path.join(ROOT, 'tools', 'build_web.py'), SITE, '--channel', 'beta'], stdout=subprocess.DEVNULL)
    srv = subprocess.Popen([sys.executable,'-I','-m','http.server',str(PORT),'--bind','127.0.0.1','--directory',SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    await asyncio.sleep(1.2)
    try:
      async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
        mk = lambda: b.new_context(viewport={'width':390,'height':780}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ar', service_workers='block', accept_downloads=True, permissions=['microphone'], bypass_csp=True)
        _mk = mk
        async def mk():
            c = await _mk(); await c.add_init_script("document.addEventListener('DOMContentLoaded', function(){ var s = document.createElement('style'); s.textContent = '.toast{display:none!important}'; document.head.appendChild(s); });"); return c
        # ---- الطفل
        ctx = await mk(); pg = await ctx.new_page(); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(BASE+'/index.html'); await pg.wait_for_timeout(700); await pg.screenshot(path=SH+'01_site.png')
        await pg.goto(BASE+'/app/'); await pg.wait_for_timeout(900)
        await pg.evaluate("continueFromSplash()"); await pg.fill('#setup-name','فرح'); await pg.evaluate("setSetupGender('boy')"); await pg.evaluate("saveSetup()"); await pg.wait_for_timeout(700)
        await pg.screenshot(path=SH+'02_consent_intro.png')
        await pg.click('#consent-intro-no')
        await pg.evaluate("async () => { await setGuardianPin('2580'); STATE.student.consent = {v: CONSENT_VERSION, guardian: 'أبو فرح', at: new Date().toISOString(), permissions: {record: true, review: true, shareWithPeers: true}, excludedRecordings: {}}; save(); }")
        ids = await pg.evaluate("realSections().slice(0,4).map(s => s.id)")
        await pg.evaluate("ids => { STATE.progress[ids[0]] = {stars:3,bestStars:3,attempts:1,bestScore:40}; STATE.progress[ids[1]] = {stars:2,bestStars:3,attempts:2,bestScore:40}; recalcStats(); save(); goHome(); }", ids)
        # تسجيل آية حقيقي بالميكروفون الوهمي
        await pg.evaluate("openSection(realSections()[2].id)"); await pg.wait_for_timeout(500)
        rb = pg.locator('#lesson-content [data-call*="startRec"]').first; await rb.scroll_into_view_if_needed()
        await rb.click(); await pg.wait_for_timeout(2600); await pg.screenshot(path=SH+'03_recording.png'); await rb.click(); await pg.wait_for_timeout(1200)
        item = await pg.evaluate("Object.keys(STATE.studentAudios)[0]")
        await pg.evaluate("window.scrollTo(0,0)"); await pg.screenshot(path=SH+'04_lesson.png')
        # رسالة الإهداء
        await pg.evaluate("showProfile()"); await pg.wait_for_timeout(300)
        await pg.click('#gift-msg-rec'); await pg.wait_for_timeout(2600); await pg.click('#gift-msg-rec'); await pg.wait_for_timeout(1200)
        gm = await pg.evaluate("[(STATE.studentAudios.gift_msg||{}).status, document.getElementById('gift-msg-card').innerText.includes('محفوظة')]")
        await pg.locator('#gift-msg-card').scroll_into_view_if_needed(); await pg.screenshot(path=SH+'05_gift_msg_card.png')
        rec('G1 the child records a short voice message for friends in «ملفي»', gm == ['pending', True], gm)
        await pg.evaluate("goHome()"); await pg.wait_for_timeout(300); await pg.screenshot(path=SH+'06_home_send.png')
        async with pg.expect_download(timeout=60000) as dl: await pg.evaluate("doExportStudent('submission')")
        sub = OUT+'sub.html'; await (await dl.value).save_as(sub)
        sp = extract(sub); rec('G2 the submission carries the voice message for the teacher', 'gift_msg' in sp['studentAudios'] and item in sp['studentAudios'], list(sp['studentAudios']))
        await ctx.close()
        # ---- المعلمة
        ctx = await mk(); pg = await ctx.new_page(); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(BASE+'/open.html'); await pg.wait_for_timeout(500); await pg.set_input_files('#file-in', sub)
        fr = await frame_of(pg, "!!document.querySelector('#view-teacher-review:not(.hidden)')")
        await fr.fill('#review-teacher-name','آية'); await asyncio.sleep(0.6); await pg.screenshot(path=SH+'07_teacher_top.png')
        lab = await fr.evaluate("[...document.querySelectorAll('#review-list .review-item .label')].map(e => e.textContent)")
        rec('G3 the teacher sees the voice message as its own item, without tajweed rating', any('رسالتي' in x for x in lab) and await fr.evaluate("!document.querySelector('#review-list .review-item[data-item=gift_msg] .note-bank')"), lab)
        await fr.evaluate("document.querySelector('#review-list .review-item[data-item=\"'+%s+'\"]').scrollIntoView()" % json.dumps(item)); await asyncio.sleep(0.4); await pg.screenshot(path=SH+'08_teacher_item.png')
        await fr.evaluate("ids => ids.forEach(id => setReview(id, 'approved'))", [item, 'gift_msg']); await asyncio.sleep(0.5)
        btn = await fr.evaluate("[...document.querySelectorAll('#view-teacher-review button')].map(b => b.textContent.trim()).filter(t => t.includes('إهداء'))")
        await fr.evaluate("document.querySelector('[data-call*=exportApprovedPack]').scrollIntoView()"); await asyncio.sleep(0.3); await pg.screenshot(path=SH+'09_teacher_export.png')
        await fr.evaluate("setTimeout(exportApprovedPack, 0)"); await asyncio.sleep(2.5)
        mtxt = await fr.evaluate("document.getElementById('modal-body').textContent")
        await pg.screenshot(path=SH+'10_gift_confirm.png')
        async with pg.expect_download(timeout=60000) as dl: await fr.click('#modal-actions button.primary')
        d = await dl.value; gift = OUT+'gift.html'; await d.save_as(gift)
        rec('G4 the button and file are named as a gift, and the confirmation mentions the voice message', btn == ['🎁 إصدار الإهداء بالتسجيلات المعتمدة'] and d.suggested_filename.startswith('إهداء_من_فرح') and 'رسالة الطالب الصوتية' in mtxt, (btn, d.suggested_filename))
        gp = extract(gift); grp = (gp.get('approvedPeerRecordings') or [{}])[-1]
        rec('G5 the gift carries the approved voice message', 'gift_msg' in (grp.get('audios') or {}), list((grp.get('audios') or {}).keys()))
        await ctx.close()
        key = (gp.get('signature') or {}).get('key')
        # ---- الصديق
        ctx = await mk(); pg = await ctx.new_page(); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        if key: await ctx.route('**/trusted-teachers.json', lambda r: r.fulfill(json={'keys': [key]}))
        await pg.goto(BASE+'/open.html'); await pg.wait_for_timeout(500); await pg.set_input_files('#file-in', gift)
        fr = await frame_of(pg, "typeof STATE !== 'undefined' && document.querySelectorAll('[id^=view-]:not(.hidden)').length > 0")
        await asyncio.sleep(1.5)
        if await fr.evaluate("!document.getElementById('view-splash').classList.contains('hidden')"): await fr.evaluate("continueFromSplash()"); await asyncio.sleep(0.6)
        await fr.evaluate("buildSetup()"); await asyncio.sleep(0.6)
        hostbtn = await pg.evaluate("!document.getElementById('gift-share-btn').hidden")
        ob = await fr.evaluate("[GIFT_TRUST, !!document.querySelector('#gift-msg-onboard audio'), (document.getElementById('gift-source-name')||{}).textContent]")
        await pg.screenshot(path=SH+'11_friend_welcome.png')
        await fr.fill('#setup-name','سارة'); await fr.evaluate("setSetupGender('girl'); saveSetup()"); await asyncio.sleep(0.8)
        if await fr.evaluate("!!document.getElementById('consent-intro-no')"): await fr.click('#consent-intro-no')
        await fr.evaluate("goHome()"); await asyncio.sleep(0.5)
        hm = await fr.evaluate("[!!document.querySelector('#home-gift-msg audio'), (document.getElementById('home-gift-share')||{}).textContent]")
        await pg.screenshot(path=SH+'12_friend_home.png')
        async with pg.expect_download(timeout=20000) as dl: await fr.click('#home-gift-share')
        fwd = await dl.value; fpath = OUT+'fwd.html'; await fwd.save_as(fpath)
        same = open(fpath,encoding='utf-8').read() == open(gift,encoding='utf-8').read()
        await fr.evaluate("openSection(realSections()[2].id)"); await asyncio.sleep(0.5)
        peer = await fr.evaluate("document.querySelectorAll('#lesson-content .giver-person-audio').length")
        await fr.evaluate("document.querySelector('#lesson-content .giver-person-audio') && document.querySelector('#lesson-content .giver-person-audio').scrollIntoView({block:'center'})"); await asyncio.sleep(0.3)
        await pg.screenshot(path=SH+'13_friend_lesson_peer.png')
        await ctx.close()
        rec('G6 the friend hears the giver message on the welcome screen and on the map', hostbtn and ob[0] == 'verified' and ob[1] and ob[2] == 'فرح' and hm[0], (hostbtn, ob, hm))
        rec('G7 «أهدِ لصديق» inside the app forwards the exact file the teacher issued', same and 'أهد' in (hm[1] or ''), (same, hm[1], fwd.suggested_filename))
        rec('G8 the friend hears the giver\'s recitation inside the lesson', peer >= 1, peer)
        await b.close()
    finally: srv.terminate()
    passed = sum(1 for r in R if r[1]); print('\nSUMMARY: %d / %d' % (passed, len(R)))
    sys.exit(0 if passed == len(R) else 1)
asyncio.run(main())
