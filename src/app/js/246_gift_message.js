/* ===== 9.43: رسالة الإهداء الصوتية، ومشاركة ملف الإهداء =====
   الطفل يسجّل في «ملفي» رسالة قصيرة لأصدقائه (حتى 30 ثانية). تُرسل مع تسجيلاته إلى المعلم، فإن اعتمدها دخلت الإهداء،
   فيسمعها الصديق في أول شاشة وأعلى خريطته. ولا تدخل الإهداء إلا معتمدةً وبإذن ولي الأمر بالمشاركة، كسائر التسجيلات. */
var GIFT_MSG_ID = 'gift_msg', GIFT_MSG_MAX_MS = 30000, giftMsgRec = null;
function giftMessageAudio(){
  try {
    var groups = trustedPeerGroups();
    for (var i = groups.length - 1; i >= 0; i--){
      var r = groups[i].audios && groups[i].audios[GIFT_MSG_ID];
      if (r && r.audio && r.status === 'approved') return {audio: r.audio, name: groups[i].name || '', gender: groups[i].gender || 'boy', photo: groups[i].photo || null};
    }
  } catch(e){}
  return null;
}
function renderGiftMsgCard(){
  var card = document.getElementById('gift-msg-card'); if (!card) return;
  var isGiftFile = PACK_DATA.packageType === 'approved_gift' || PACK_DATA.approved === true;
  if (STATE.role === 'teacher' || (isGiftFile && !STATE.recipientOnboarded)){ card.classList.add('hidden'); return; }
  card.classList.remove('hidden');
  var girl = STATE.student && STATE.student.gender === 'girl', rec = (STATE.studentAudios || {})[GIFT_MSG_ID];
  var st = !rec ? '' : rec.status === 'approved' ? '✅ اعتمدها المعلم، وستدخل الإهداء' : rec.status === 'rejected' ? '🔁 طلب المعلم إعادتها' : (rec.sentAt ? '⏳ بانتظار المعلم' : '💾 محفوظة، أرسلها مع تسجيلاتك');
  card.innerHTML = '<h2 data-style="margin-top:0;color:var(--primary);font-size:1rem">💌 رسالتي لأصدقائي</h2>' +
    '<p data-style="margin:0 0 8px;font-size:.9rem;line-height:1.8">' + (girl ? 'سجّلي' : 'سجّل') + ' رسالة قصيرة (حتى 30 ثانية) لمن ' + (girl ? 'ستهدينه' : 'ستهديه') + ' تسجيلاتك، مثل: «السلام عليكم يا صديقي، هذه هديتي لك، تعلّم معي أحكام التجويد». يسمعها صديقك في أول الإهداء بعد أن يعتمدها المعلم.</p>' +
    (st ? '<div class="pill" data-style="margin-bottom:8px;display:inline-block">' + st + '</div>' : '') +
    '<div id="gift-msg-player"></div>' +
    '<div data-style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn primary" id="gift-msg-rec" ' + ACT('recordGiftMsg') + '>' + (giftMsgRec ? '⏹️ إيقاف' : (rec ? '🎙️ إعادة التسجيل' : '🎙️ سجّل رسالتك')) + '</button>' +
    (rec && !giftMsgRec ? '<button type="button" class="btn ghost" id="gift-msg-del" ' + ACT('deleteGiftMsg') + '>🗑️ حذف</button>' : '') + '</div>';
  if (rec && !giftMsgRec) dbGet(GIFT_MSG_ID).then(function(b){ var p = document.getElementById('gift-msg-player'); if (!b || !p) return; var a = document.createElement('audio'); a.controls = true; a.preload = 'none'; a.style.cssText = 'width:100%;margin-bottom:8px'; a.src = URL.createObjectURL(b); p.appendChild(a); }).catch(function(){});
}
async function recordGiftMsg(){
  if (giftMsgRec){ try { giftMsgRec.stop(); } catch(e){} return; }
  var cur = (STATE.studentAudios || {})[GIFT_MSG_ID];
  if (cur && cur.status === 'approved' && !confirm('رسالتك معتمدة. إن أعدت تسجيلها تحتاج اعتمادًا جديدًا من المعلم. متابعة؟')) return;
  if (!hasConsent()){ ensureConsent(function(){ recordGiftMsg(); }); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof window.MediaRecorder === 'undefined'){ alert('لا يتاح تسجيل الميكروفون في هذا المتصفح.'); return; }
  var stream;
  try { stream = await navigator.mediaDevices.getUserMedia({audio: {channelCount: 1, echoCancellation: true, noiseSuppression: true}}); }
  catch(e){ alert('لم يُسمح باستعمال الميكروفون.'); return; }
  var mime = ['audio/webm;codecs=opus','audio/webm','audio/mp4'].find(function(m){ return typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(m); });
  var rec; try { rec = mime ? new MediaRecorder(stream, {mimeType: mime, audioBitsPerSecond: 24000}) : new MediaRecorder(stream, {audioBitsPerSecond: 24000}); } catch(_e){ rec = new MediaRecorder(stream); }
  var chunks = [], t0 = Date.now(), timer = null;
  rec.ondataavailable = function(e){ if (e.data && e.data.size) chunks.push(e.data); };
  rec.onstop = async function(){
    clearTimeout(timer); giftMsgRec = null;
    try { stream.getTracks().forEach(function(t){ t.stop(); }); } catch(e){}
    if (Date.now() - t0 < 1500){ toast('⏱️ الرسالة قصيرة جدًا.'); renderGiftMsgCard(); return; }
    try {
      await dbPut(GIFT_MSG_ID, new Blob(chunks, {type: rec.mimeType || 'audio/webm'}));
      STATE.studentAudios[GIFT_MSG_ID] = {status: 'pending', updatedAt: new Date().toISOString(), rid: newRecId()};
      save(); toast('✅ حُفظت رسالتك. أرسلها مع تسجيلاتك إلى المعلم.');
    } catch(e){ alert('فشل الحفظ: ' + e.message); }
    renderGiftMsgCard(); try { renderHomeExtras(); } catch(e){}
  };
  giftMsgRec = rec; rec.start(); timer = setTimeout(function(){ try { rec.stop(); } catch(e){} }, GIFT_MSG_MAX_MS);
  renderGiftMsgCard();
}
async function deleteGiftMsg(){
  if (!confirm('حذف رسالتك لأصدقائك؟')) return;
  try { await dbDel(GIFT_MSG_ID); } catch(e){}
  delete STATE.studentAudios[GIFT_MSG_ID]; save(); renderGiftMsgCard();
}
/* مشاركة ملف الإهداء نفسه كما أصدره المعلم (بتوقيعه)، لا نسخة يبنيها التطبيق: داخل الموقع أو تطبيق أندرويد تتولاها الصفحة المضيفة */
function shareGiftFile(){
  if (window.parent && window.parent !== window){
    try { window.parent.postMessage({type: 'rifaq-share-gift'}, '*'); return; } catch(e){}
  }
  showModal('🎁 أهدِ لصديق', 'أرسل لصديقك الملف نفسه الذي وصلك من المعلم (اسمه يبدأ بـ«إهداء_من»)، بواتساب أو أي وسيلة. يفتحه فيبدأ رحلته باسمه، ومعه تسجيلات صاحب الإهداء.', [{label: 'حسنًا', class: 'primary', action: closeModal}]);
}
