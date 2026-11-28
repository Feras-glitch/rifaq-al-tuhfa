/* حالات التقدير وبنك الملاحظات الجاهزة */
var RATING_STATES = {mastered: '✅ متقن', good: '👍 جيد', needs: '🔁 يحتاج تدريبًا'};
var RATING_UNUSABLE = '🔇 لا يصلح للتقييم';
var NOTE_BANK = ['الغنة قصيرة', 'المد أقل من المطلوب', 'الإدغام غير واضح', 'الإظهار غير واضح', 'الإقلاب يحتاج تكرارًا', 'الإخفاء ثقيل، خفّف الغنة', 'المخرج غير دقيق', 'أحسنت، والحكم يحتاج تركيزًا أكبر'];
/* ===== مراجعة المعلم: التقييم والملاحظات وعرض الطفل لها ===== */
function handleReviewTeacherPhoto(event){
  var file = event.target.files && event.target.files[0]; if (!file) return;
  if (!imageFileLooksValid(file)){ alert('اختر ملف صورة صحيحًا.'); event.target.value=''; return; }
  var reader = new FileReader();
  reader.onerror=function(){ alert('تعذرت قراءة الصورة.'); event.target.value=''; };
  reader.onload=function(ev){
    var img=new Image(); img.onerror=function(){ alert('تعذر قراءة الصورة في هذا المتصفح.'); event.target.value=''; };
    img.onload=function(){ try{ var out=compressCanvasImage(img,480,300*1024,.82); PACK_DATA.teacherPhoto=out; var im=$('review-teacher-photo-img'); var ph=$('review-teacher-photo-placeholder'); im.src=out; im.classList.remove('hidden'); ph.classList.add('hidden'); var av=document.querySelector('#review-people-strip .review-person-card:nth-child(2) .mini-avatar'); if(av) av.innerHTML='<img data-media="'+mediaRef('img', out)+'" alt="صورة المعلم">'; }catch(e){ alert('تعذر تجهيز الصورة.'); } };
    img.src=ev.target.result;
  };
  reader.readAsDataURL(file);
}
function showTeacherReview(){
  var previousScroll = window.scrollY || document.documentElement.scrollTop || 0;
  var teacherInput = $('review-teacher-name');
  if (teacherInput && !teacherInput.value) teacherInput.value = TEACHER_STATE.name || PACK_DATA.teacherName || '';
  var teacherPhotoImg = $('review-teacher-photo-img'), teacherPhotoPh = $('review-teacher-photo-placeholder');
  if (teacherPhotoImg && PACK_DATA.teacherPhoto){ teacherPhotoImg.src=PACK_DATA.teacherPhoto; teacherPhotoImg.classList.remove('hidden'); if(teacherPhotoPh) teacherPhotoPh.classList.add('hidden'); }
  if (!PACK_DATA.studentName){ alert('لا يوجد ملف طالب.'); return; }
  $('review-student-name').textContent = 'تسجيلات الطالب: ' + (PACK_DATA.studentName || '');
  (function(){ // 9.39.11 (ق1-ب)
    var rs = refStatusLine(), rb = document.getElementById('review-ref-line');
    if (!rs){ if (rb) rb.remove(); return; }
    if (!rb){ rb = document.createElement('div'); rb.id = 'review-ref-line'; rb.style.cssText = 'margin:8px 0;padding:8px 12px;border-radius:12px;font-size:.9rem;line-height:1.8'; var rl0 = $('review-list'); if (rl0 && rl0.parentNode) rl0.parentNode.insertBefore(rb, rl0); }
    rb.style.background = rs.ok ? '#e8f5e9' : '#ffebee'; rb.style.color = rs.ok ? '#1b5e20' : '#b71c1c'; rb.textContent = rs.text;
  })();
  teacherSigningStatus().then(function(st){
    var sb = document.getElementById('review-sign-line');
    if (!sb){ sb = document.createElement('div'); sb.id = 'review-sign-line'; sb.style.cssText = 'margin:8px 0;padding:8px 12px;border-radius:12px;font-size:.9rem'; var rl2 = $('review-list'); if (rl2 && rl2.parentNode) rl2.parentNode.insertBefore(sb, rl2); }
    sb.style.background = st.ok ? '#e8f5e9' : '#fff3e0'; sb.style.color = st.ok ? '#1b5e20' : '#e65100'; sb.textContent = st.text;
  }).catch(function(){});
  (function(){
    var ab = document.getElementById('review-assess-line');
    if (!ab){ ab = document.createElement('div'); ab.id = 'review-assess-line'; ab.style.cssText = 'margin:8px 0;padding:8px 12px;border-radius:12px;font-size:.9rem;background:#eef4ff;color:#1a3a6b'; var rl3 = $('review-list'); if (rl3 && rl3.parentNode) rl3.parentNode.insertBefore(ab, rl3); }
    var sa = PACK_DATA.studentAssessment;
    var overdue = PACK_DATA.submittedAt && assessTeacherReplyOverdue(PACK_DATA.submittedAt, new Date().toISOString()) && !PACK_DATA.teacherRepliedAt;
    var chSel = document.getElementById('review-reply-channel');
    if (!chSel){ chSel = document.createElement('select'); chSel.id = 'review-reply-channel'; chSel.setAttribute('data-change', 'setReplyChannel'); chSel.style.cssText = 'width:100%;padding:8px;border-radius:10px;border:1px solid #cfd8dc;margin:6px 0'; var rl4 = $('review-list'); if (rl4 && rl4.parentNode) rl4.parentNode.insertBefore(chSel, rl4); }
    chSel.innerHTML = Object.keys(REPLY_CHANNELS).map(function(k){ return '<option value="' + k + '"' + ((PACK_DATA.replyChannel || 'text') === k ? ' selected' : '') + '>قناة الرد: ' + REPLY_CHANNELS[k] + '</option>'; }).join('');
    rosterSaveCurrent();
    var rbtn = document.getElementById('btn-roster');
    if (!rbtn){ rbtn = document.createElement('button'); rbtn.id = 'btn-roster'; rbtn.type = 'button'; rbtn.className = 'btn ghost block'; rbtn.textContent = '📋 لوحة المتابعة'; rbtn.setAttribute('data-call', '["openRoster"]'); var rl5 = $('review-list'); if (rl5 && rl5.parentNode) rl5.parentNode.insertBefore(rbtn, rl5); }
    var pendingCount = Object.keys(PACK_DATA.studentAudios || {}).filter(function(k){ return (PACK_DATA.studentAudios[k] || {}).status === 'pending'; }).length;
    var alertLine = (overdue ? ' ⏰ تجاوز الرد مهلة 48 ساعة.' : '') + (pendingCount > 10 ? ' ⚠️ التسجيلات المعلقة ' + pendingCount + ' (الحد الموصى به 10): راجع دفعة أولًا.' : '');
    var _secT = function(id){ var s = CURRICULUM.find(function(x){ return x.id === id; }); return s ? s.title : id; };
    var _le = sa && sa.lastExam, _leTxt = _le ? ' · آخر اختبار: ' + _le.correct + '/' + _le.total + (_le.wrong && _le.wrong.length ? ' (أخطاء في ' + _le.wrong.length + ' سؤالًا)' : '') : '';
    if (sa && sa.restored) _leTxt += ' · ' + restoredNote(sa.restored); // 9.39.13 (D12)
    ab.textContent = (sa ? ('📊 الاختبار النظري: متقن ' + sa.mastered.length + '، قيد التدريب ' + sa.pending.length + (sa.escalated.length ? '، محالة للمعلم: ' + sa.escalated.map(_secT).join('، ') : '') + _leTxt) : '📊 لا توجد نتائج اختبار نظري مرسلة بعد.') + alertLine;
  })();
  (function(){
    var box = document.getElementById('review-consent-line');
    if (!box){ box = document.createElement('div'); box.id = 'review-consent-line'; box.style.cssText = 'margin:8px 0;padding:8px 12px;border-radius:12px;font-size:.9rem'; var rl = $('review-list'); if (rl && rl.parentNode) rl.parentNode.insertBefore(box, rl); }
    var c = PACK_DATA.studentConsent;
    if (c && (c.v === 1 || c.v === 2) && c.guardian){
      var when = c.at ? new Date(c.at).toLocaleDateString('ar') : '';
      box.style.background = '#e8f5e9'; box.style.color = '#1b5e20';
      box.textContent = '🛡️ موافقة ولي الأمر: ' + c.guardian + (when ? ' (بتاريخ ' + when + ')' : '');
    } else {
      box.style.background = '#fff3e0'; box.style.color = '#e65100';
      box.textContent = '⚠️ لا توجد موافقة ولي أمر مسجّلة لهذا الملف. لا تعتمد تسجيلات الطفل قبل التأكد منها.';
    }
  })();
  var reviewHeader = document.getElementById('review-people-strip');
  if (!reviewHeader){
    reviewHeader = document.createElement('div'); reviewHeader.id='review-people-strip'; reviewHeader.className='review-person-strip';
    var stats = document.querySelector('#view-teacher-review .review-stats');
    stats.parentNode.insertBefore(reviewHeader, stats.nextSibling);
  }
  var studentAvatar = PACK_DATA.studentPhoto ? '<img data-media="'+mediaRef('img', PACK_DATA.studentPhoto)+'" alt="صورة الطالب">' : '<span>'+((PACK_DATA.studentGender==='girl')?'🧚‍♀️':'🦸‍♂️')+'</span>';
  var teacherAvatar = PACK_DATA.teacherPhoto ? '<img data-media="'+mediaRef('img', PACK_DATA.teacherPhoto)+'" alt="صورة المعلم">' : '<span>'+((PACK_DATA.teacherGender==='girl')?'👩‍🏫':'👨‍🏫')+'</span>';
  reviewHeader.innerHTML = '<div class="review-person-card"><div class="mini-avatar">'+studentAvatar+'</div><div><div class="mini-label">'+(PACK_DATA.studentGender==='girl' ? 'الطالبة صاحبة التسجيلات' : 'الطالب صاحب التسجيلات')+'</div><div class="mini-name">'+escapeHTML(PACK_DATA.studentName || '—')+'</div></div></div><div class="review-person-card"><div class="mini-avatar">'+teacherAvatar+'</div><div><div class="mini-label">المعلم المراجع</div><div class="mini-name">'+escapeHTML(PACK_DATA.teacherName || 'لم يُحدد بعد')+'</div></div></div>';

  var items = [];
  CURRICULUM.forEach(function(sec){
    (sec.items || []).forEach(function(it){
      if (PACK_DATA.studentAudios && PACK_DATA.studentAudios[it.id]) items.push({id: it.id, text: it.text, qpc: it.qpc, type: detectTextType({text: it.text})});
    });
    (sec.questions || []).forEach(function(q){
      if (PACK_DATA.studentAudios && PACK_DATA.studentAudios[q.id]) items.push({id: q.id, text: q.text, qpc: q.qpc, type: detectTextType(q)});
    });
  });
  /* 9.43: رسالة الطالب الصوتية لأصدقائه تمر على المعلم قبل أن تدخل الإهداء */
  if (PACK_DATA.studentAudios && PACK_DATA.studentAudios[GIFT_MSG_ID]) items.push({id: GIFT_MSG_ID, text: 'رسالة الطالب الصوتية لأصدقائه. يسمعها الصديق في أول شاشة من الإهداء. اعتمدها إن كانت لائقة.', type: 'text', giftMsg: true});

  var approved = 0;
  var h = '';
  /* 9.42: ملف فيه تسجيلات كثيرة يُعرض قائمة مطوية: سطر لكل تسجيل، وواحد مفتوح في كل مرة، وبعد القرار يُفتح التالي غير المراجَع.
     (كان ملف 30 تسجيلًا 33 شاشة تمرير و480 زرًا، وكل مشغّلات الصوت تُنشأ عند الفتح.) المطوي لا يُرسم محتواه ولا صوته. */
  var compact = items.length >= REVIEW_COMPACT_MIN, pendingIds = items.filter(function(x){ return (PACK_DATA.studentAudios[x.id].status || 'pending') === 'pending'; }).map(function(x){ return x.id; });
  if (compact){
    if (!REVIEW_OPEN || !items.some(function(x){ return x.id === REVIEW_OPEN; })) REVIEW_OPEN = pendingIds[0] || items[0].id;
    h += '<div id="review-tools"><b id="review-progress">روجع ' + (items.length - pendingIds.length) + ' من ' + items.length + '</b>' +
      '<button type="button" class="btn ghost' + (REVIEW_FILTER === 'all' ? ' on' : '') + '" ' + ACT('reviewFilter', 'all') + '>الكل</button>' +
      '<button type="button" class="btn ghost' + (REVIEW_FILTER === 'pending' ? ' on' : '') + '" ' + ACT('reviewFilter', 'pending') + '>غير المراجَع (' + pendingIds.length + ')</button></div>';
  }
  items.forEach(function(it){
    var rec = PACK_DATA.studentAudios[it.id];
    var status = rec.status || 'pending';
    if (status === 'approved') approved++;
    var isOpen = !compact || it.id === REVIEW_OPEN;
    if (compact && !isOpen && REVIEW_FILTER === 'pending' && status !== 'pending') return;
    h += '<div class="review-item ' + (status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : '') + (isOpen ? '' : ' collapsed') + '" data-item="' + escapeHTML(it.id) + '">';
    h += '<div class="head"' + (compact ? ACT('reviewOpen', it.id) + ' role="button" tabindex="0" aria-expanded="' + (isOpen ? 'true' : 'false') + '"' : '') + '><div class="dot"></div><div class="label">' + escapeHTML(itemLabelById(it.id)) + '</div>';
    h += '<div class="status ' + status + '">' + (status === 'approved' ? '✅ معتمد' : status === 'rejected' ? '❌ مرفوض' : '⏳ قيد المراجعة') + '</div></div>';
    if (!isOpen){ h += '</div>'; return; }
    h += '<div class="text' + (it.type === 'quran' ? ' quran' : '') + '">' + (it.type === 'quran' ? quranHTML(it.text, it, it.id) : highlightPivot(it.text, it.id)) + '</div>'; // 9.39.15 (ق6-ب)، 9.39.17
    h += audioPersonBlock(PACK_DATA.studentPhoto, PACK_DATA.studentGender || 'boy', PACK_DATA.studentName || '', '🎙️ تسجيل الطالب / الطالبة', rec.audio, 'review-student-audio');
    if (PACK_DATA.studentAudios && PACK_DATA.studentAudios[it.id] && PACK_DATA.studentAudios[it.id].partial) h += '<div class="notice warn" data-style="font-size:.85rem">⚠️ هذا التسجيل ناقص: انقطع الميكروفون أو خرج الطفل من التطبيق أثناءه.</div>';
    if (PACK_DATA.teacherNotes && PACK_DATA.teacherNotes[it.id]) h += '<div class="teacher-comment"><b>📝 ملاحظتك المكتوبة:</b><div>' + escapeHTML(String(PACK_DATA.teacherNotes[it.id])) + '</div></div>';
    if (!it.giftMsg) h += ratingBlockHTML(it); // 9.39.15 (ق6)
    if (!it.giftMsg) h += '<select class="note-bank" data-change="applyNoteCode" data-change-arg="' + it.id + '" data-style="width:100%;padding:8px;border-radius:10px;border:1px solid #cfd8dc;margin-bottom:6px"><option value="">— اختر ملاحظة جاهزة —</option>' + NOTE_BANK.map(function(n){ return '<option value="' + n + '">' + n + '</option>'; }).join('') + '</select>';
    h += '<div class="review-actions">';
    h += '<button class="btn success" ' + ACT('setReview', it.id, 'approved') + ' type="button">✅ اعتماد</button>';
    h += '<button class="btn danger" ' + ACT('setReview', it.id, 'rejected') + ' type="button">❌ رفض</button>';
    h += '</div></div>';
  });
  if (!items.length) h = '<div class="notice warn">لا توجد تسجيلات للمراجعة.</div>';
  $('review-list').innerHTML = h;
  $('review-approved-count').textContent = approved;
  show('view-teacher-review');
  var goTo = REVIEW_SCROLL_TO; REVIEW_SCROLL_TO = null;
  requestAnimationFrame(function(){
    var el = goTo ? document.querySelector('#review-list .review-item[data-item="' + String(goTo).replace(/["\\]/g, '') + '"]') : null;
    if (el && el.scrollIntoView){ el.scrollIntoView({block: 'start'}); window.scrollBy(0, -60); } else window.scrollTo(0, previousScroll);
  });
}
var REVIEW_COMPACT_MIN = 7, REVIEW_OPEN = null, REVIEW_FILTER = 'all', REVIEW_SCROLL_TO = null;
function reviewItemIds(){
  var ids = [];
  CURRICULUM.forEach(function(sec){ (sec.items || []).concat(sec.questions || []).forEach(function(x){ if (PACK_DATA.studentAudios && PACK_DATA.studentAudios[x.id]) ids.push(x.id); }); });
  if (PACK_DATA.studentAudios && PACK_DATA.studentAudios[GIFT_MSG_ID]) ids.push(GIFT_MSG_ID);
  return ids;
}
function reviewOpen(id){ if (!PACK_DATA.studentAudios || !PACK_DATA.studentAudios[id]) return; REVIEW_OPEN = id; REVIEW_SCROLL_TO = id; showTeacherReview(); }
function reviewFilter(f){ REVIEW_FILTER = f === 'pending' ? 'pending' : 'all'; showTeacherReview(); }
/* بعد قرار على تسجيل: يُفتح التالي الذي لم يُراجَع (يدور إلى أول القائمة)، وإن رُوجع الكل يبقى الحالي مفتوحًا */
function reviewAdvance(id){
  var ids = reviewItemIds(); if (ids.length < REVIEW_COMPACT_MIN) return;
  var i = ids.indexOf(id), order = ids.slice(i + 1).concat(ids.slice(0, i));
  var next = order.filter(function(x){ return (PACK_DATA.studentAudios[x].status || 'pending') === 'pending'; })[0];
  REVIEW_OPEN = next || id; REVIEW_SCROLL_TO = REVIEW_OPEN;
}
/* يُستدعى أثناء تعقيم الملف عند الإقلاع، قبل تعريف RATING_STATES، فلا يعتمد عليه */
function normRating(v){ v = String(v || ''); if (v === 'notapplied') return 'needs'; return ({mastered: 1, good: 1, needs: 1, unusable: 1})[v] ? v : ''; }
function setRating(id, state){
  if ((!RATING_STATES[state] && state !== 'unusable') || !PACK_DATA.studentAudios || !PACK_DATA.studentAudios[id]) return;
  PACK_DATA.teacherRatings = PACK_DATA.teacherRatings || {};
  PACK_DATA.teacherRatings[id] = state;
  rerenderReviewKeepingAudio();
}
/* 9.41.1: إعادة رسم القائمة توقف الصوت؛ فالتسجيل الذي كان يُسمع يكمل من موضعه في العنصر الجديد */
function rerenderReviewKeepingAudio(){
  var playing = null;
  Array.prototype.forEach.call(document.querySelectorAll('#review-list audio'), function(a){ if (!a.paused && !a.ended && a.currentSrc) playing = {src: a.currentSrc, t: a.currentTime}; });
  showTeacherReview();
  if (!playing) return;
  setTimeout(function(){
    var b = Array.prototype.filter.call(document.querySelectorAll('#review-list audio'), function(a){ return a.src === playing.src; })[0];
    if (!b) return;
    var go = function(){ try { b.currentTime = playing.t; } catch(e){} var p = b.play(); if (p && p.catch) p.catch(function(){}); };
    if (b.readyState >= 1) go(); else b.addEventListener('loadedmetadata', go, {once: true});
  }, 0);
}
function applyNoteCode(ev, id){
  var code = ev.target.value; if (!code) return;
  PACK_DATA.teacherNotes = PACK_DATA.teacherNotes || {};
  PACK_DATA.teacherNotes[id] = ((PACK_DATA.teacherNotes[id] ? PACK_DATA.teacherNotes[id] + ' — ' : '') + code).slice(0, 400);
  rerenderReviewKeepingAudio();
}
function setReview(id, status){
  if (!PACK_DATA.studentAudios[id]) return;
  var reviewScroll = window.scrollY || document.documentElement.scrollTop || 0;
  PACK_DATA.teacherName = ($('review-teacher-name') && $('review-teacher-name').value.trim()) || TEACHER_STATE.name || PACK_DATA.teacherName || '';
  TEACHER_STATE.name = PACK_DATA.teacherName;
  if (!PACK_DATA.teacherName){ alert('اكتب اسم المعلم المراجع أولاً.'); return; }
  if (status === 'rejected'){ beginTeacherFeedback(id); return; }
  PACK_DATA.studentAudios[id].status = 'approved';
  delete PACK_DATA.studentAudios[id].feedback;
  if (PACK_DATA.teacherNotes) delete PACK_DATA.teacherNotes[id];
  if (PACK_DATA.teacherFeedbacks) delete PACK_DATA.teacherFeedbacks[id];
  reviewAdvance(id); var jumped = !!REVIEW_SCROLL_TO; // 9.42
  showTeacherReview();
  if (!jumped) requestAnimationFrame(function(){ window.scrollTo(0, reviewScroll); });
}
