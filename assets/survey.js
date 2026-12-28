(function () {
  'use strict';
  var S = window.SANA, esc = S.esc;
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('stage');

  var IC = {
    list: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>',
    clock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    lock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>',
    cal: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    pin: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    arrowL: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    arrowR: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    yes: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    maybe: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 12h12"/></svg>',
    no: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>',
    check: '<svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };

  var course = null, step = 0, dir = 1, busy = false;
  var answers = {};
  var QS = [];        // أسئلة هذه الدورة (العامة + الخاصة بها)، تُحدَّد بعد تحميل الدورة
  var TOTAL_Q = 0;    // عدد الأسئلة + سؤال التوصية
  var LAST = 0;       // شاشة الملاحظات

  // اسم المؤسسة في اللوحة
  document.querySelector('[data-org-short]').textContent = S.CFG.ORG_SHORT || '';
  document.querySelector('[data-org-tail]').textContent = (S.CFG.ORG || '').replace(S.CFG.ORG_SHORT || '', '').trim();
  if (S.isDemo) { var f = document.createElement('div'); f.className = 'demo-flag'; f.textContent = 'نسخة تجريبية'; document.body.appendChild(f); }

  function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('show'); }, 2600); }

  function paint(html) {
    stage.innerHTML = '<div class="screen' + (dir < 0 ? ' back' : '') + '">' + html + '</div>';
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    var first = stage.querySelector('[data-focus]');
    if (first) first.focus({ preventScroll: true });
  }

  function progress() {
    var done = Math.min(step, TOTAL_Q + 1);
    var p = step === 0 ? 0 : (step > LAST ? 100 : Math.round((step - 1) / (TOTAL_Q + 1) * 100));
    $('sFill').style.width = p + '%'; $('mFill').style.width = p + '%';
    $('sProg').hidden = step === 0;
    $('sProgTxt').innerHTML = step > TOTAL_Q ? 'الخطوة الأخيرة' : '<span class="num">' + done + '</span> من <span class="num">' + TOTAL_Q + '</span>';
  }

  function fillCourse() {
    var dates = S.formatRange(course.from, course.to);
    $('sTitle').textContent = course.title;
    var meta = '';
    if (dates) meta += '<span>' + IC.cal + esc(dates) + '</span>';
    if (course.mode) meta += '<span>' + IC.pin + esc(course.mode) + '</span>';
    $('sMeta').innerHTML = meta;
    if (course.trainer) {
      $('sTrainer').hidden = false;
      $('sTrainerName').textContent = course.trainer;
      $('sAvatar').innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
    }
    $('mHead').hidden = false;
    $('mTitle').textContent = course.title;
    $('mSub').textContent = [course.trainer, dates].filter(Boolean).join(' · ');
    document.title = 'قيّم دورة «' + course.title + '» | ' + (S.CFG.ORG_SHORT || '');
  }

  /* ---------- الشاشات ---------- */
  function welcome() {
    paint(
      '<div class="eyebrow">' + esc(S.CFG.ORG_SHORT) + ' · تقييم الدورة</div>' +
      '<h1 class="hero">شاركنا تجربتك،<br>لنقدّم لك الأفضل</h1>' +
      '<p class="lead">رأيك الصادق في دورة «' + esc(course.title) + '» يساعدنا على تطوير دوراتنا القادمة. لا نطلب اسمك، وإجاباتك تُستخدم للتطوير فقط.</p>' +
      '<div class="facts">' +
        '<span class="fact">' + IC.list + '<span><span class="num">' + TOTAL_Q + '</span> سؤالاً سريعاً</span></span>' +
        '<span class="fact">' + IC.clock + '<span>أقل من <span class="num">' + S.minutesFor(course) + '</span> دقائق</span></span>' +
        '<span class="fact">' + IC.lock + 'بدون اسم</span>' +
      '</div>' +
      '<button class="btn btn-primary btn-start" data-focus id="go">ابدأ التقييم ' + IC.arrowL + '</button>'
    );
    $('go').onclick = function () { go(1); };
  }

  function sectionTitle(id) { return S.SECTIONS.filter(function (s) { return s.id === id; })[0].title; }

  function head(n, sec) {
    return '<div class="q-head"><div class="q-count">السؤال <b class="num">' + n + '</b> من <span class="num">' + TOTAL_Q + '</span></div><span class="chip">' + esc(sectionTitle(sec)) + '</span></div>';
  }
  function navRow(hint) {
    return '<div class="nav"><button class="btn btn-ghost" id="back">' + IC.arrowR + ' السابق</button><span class="hint">' + (hint || '') + '</span></div>';
  }

  function rated(i) {
    var q = QS[i], cur = answers[q.id];
    var opts = (q.extra ? S.EXTRA_SCALE : S.SCALE).map(function (o, k) {
      return '<button class="opt' + (cur === o.v ? ' sel' : '') + '" data-v="' + o.v + '" aria-pressed="' + (cur === o.v) + '">' +
        '<span class="kbd num">' + o.v + '</span><span class="bars"><i></i><i></i><i></i><i></i></span><span class="lbl">' + o.label + '</span></button>';
    }).join('');
    paint(head(i + 1, q.section) + '<h2 class="q-title" tabindex="-1" data-focus>' + esc(q.text) + '</h2><div class="scale' + (q.extra ? ' long' : '') + '" role="group" aria-label="' + esc(q.text) + '">' + opts + '</div>' + navRow(cur ? '' : 'اختر تقديرك للمتابعة'));
    stage.querySelectorAll('.opt').forEach(function (b) {
      b.onclick = function () { pick(q.id, +b.dataset.v, b); };
    });
    $('back').onclick = function () { go(step - 1); };
  }

  function recommend() {
    var q = S.RECOMMEND, cur = answers.rec;
    var ch = q.options.map(function (o, k) {
      return '<button class="choice' + (cur === o.v ? ' sel' : '') + '" data-v="' + o.v + '"' + (k === 0 ? ' data-focus' : '') + '><span class="ic">' + IC[o.v] + '</span>' + o.label + '</button>';
    }).join('');
    paint(head(TOTAL_Q, 'general') + '<h2 class="q-title" tabindex="-1" data-focus>' + esc(q.text) + '</h2><div class="choices">' + ch + '</div>' + navRow());
    stage.querySelectorAll('.choice').forEach(function (b) { b.onclick = function () { pick('rec', b.dataset.v, b); }; });
    $('back').onclick = function () { go(step - 1); };
  }

  function comments() {
    var fields = S.TEXTS.map(function (t) {
      return '<label class="field"><span>' + esc(t.label) + '</span><textarea class="input" maxlength="600" data-id="' + t.id + '" placeholder="' + esc(t.ph) + '">' + esc(answers[t.id] || '') + '</textarea></label>';
    }).join('');
    paint(
      '<div class="q-head"><div class="q-count">خطوة أخيرة</div><span class="chip">اختياري</span></div>' +
      '<h2 class="q-title">هل تودّ إضافة شيء بكلماتك؟</h2>' +
      '<div class="comments">' + fields + '</div>' +
      '<input type="text" id="hp" tabindex="-1" autocomplete="off" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);opacity:0;border:0;padding:0" aria-hidden="true">' +
      '<div class="err" id="err" role="alert"></div>' +
      '<div class="nav"><button class="btn btn-ghost" id="back">' + IC.arrowR + ' السابق</button><button class="btn btn-gold" id="send">إرسال التقييم ' + IC.arrowL + '</button></div>'
    );
    stage.querySelectorAll('textarea').forEach(function (ta) { ta.oninput = function () { answers[ta.dataset.id] = ta.value; }; });
    $('back').onclick = function () { go(step - 1); };
    $('send').onclick = submit;
  }

  function thanks(already) {
    paint(
      '<div class="done"><div class="seal">' + IC.check + '</div>' +
      '<h1>' + (already ? 'وصلنا تقييمك مسبقاً' : 'شكراً لك، وصل تقييمك') + '</h1>' +
      '<p>' + (already ? 'سجّلت تقييمك لهذه الدورة من قبل. نقدّر وقتك ومشاركتك.' : 'نقدّر وقتك وصدق رأيك، وسنعمل به في دوراتنا القادمة بإذن الله.') + '</p></div>'
    );
    $('sProg').hidden = true; $('mFill').style.width = '100%';
  }

  function stateMsg(title, msg) {
    paint('<div class="state"><h2>' + esc(title) + '</h2><p>' + esc(msg) + '</p></div>');
  }

  /* ---------- التنقّل ---------- */
  function pick(id, v, btn) {
    if (busy) return;
    answers[id] = v;
    stage.querySelectorAll('.opt,.choice').forEach(function (b) { b.classList.toggle('sel', b === btn); b.setAttribute('aria-pressed', b === btn); });
    busy = true;
    setTimeout(function () { busy = false; go(step + 1); }, 320);
  }

  function go(n) {
    if (n < 0) n = 0;
    dir = n >= step ? 1 : -1;
    step = n;
    progress();
    if (step === 0) welcome();
    else if (step <= QS.length) rated(step - 1);
    else if (step === QS.length + 1) recommend();
    else comments();
  }

  function submit() {
    var missing = QS.filter(function (q) { return !answers[q.id]; });
    if (missing.length || !answers.rec) {
      var idx = missing.length ? QS.indexOf(missing[0]) + 1 : QS.length + 1;
      toast('فاتك سؤال — نعيدك إليه'); go(idx); return;
    }
    if ($('hp').value) { thanks(); return; } // حماية من الرسائل الآلية
    var btn = $('send'); btn.disabled = true; btn.innerHTML = '<span class="spinner" style="width:20px;height:20px;border-width:2.5px;border-color:rgba(0,0,0,.15);border-top-color:#2b2003"></span> جارٍ الإرسال';
    var payload = {};
    var ex = [];
    QS.forEach(function (q) { if (q.extra) ex[q.idx] = answers[q.id]; else payload[q.id] = answers[q.id]; });
    if (ex.length) payload.extra = ex;
    payload.rec = answers.rec;
    S.TEXTS.forEach(function (t) { payload[t.id] = String(answers[t.id] || '').trim().slice(0, 600); });
    S.api('submit', { course: course.id, answers: payload }).then(function (r) {
      if (r.ok) {
        S.store.set('sana_done_' + course.id, '1');
        step = LAST + 1; progress(); thanks();
      } else {
        btn.disabled = false; btn.innerHTML = 'إرسال التقييم ' + IC.arrowL;
        $('err').textContent = S.errText(r.error);
      }
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
    if (step >= 1 && step <= QS.length && /^[1-4]$/.test(e.key)) {
      var b = stage.querySelector('.opt[data-v="' + e.key + '"]'); if (b) b.click();
    }
  });

  /* ---------- البداية ---------- */
  var id = new URLSearchParams(location.search).get('c');
  if (!id && S.isDemo) id = 'nzm26';
  if (!id) { stateMsg('الرابط غير مكتمل', 'افتح رابط التقييم كما وصلك من ' + (S.CFG.ORG_SHORT || 'الجهة المنظمة') + '.'); return; }

  S.api('course', { id: id }).then(function (r) {
    if (!r.ok) { stateMsg('لم نجد هذه الدورة', S.errText(r.error)); return; }
    course = r.course;
    QS = S.questionsFor(course);
    TOTAL_Q = QS.length + 1;
    LAST = QS.length + 2;
    fillCourse();
    if (!course.active) { stateMsg('انتهى وقت التقييم', 'أُغلق استقبال التقييمات لهذه الدورة. شكراً لاهتمامك.'); return; }
    if (S.store.get('sana_done_' + course.id) && !/[?&]again/.test(location.search)) { thanks(true); return; }
    go(0);
  });
})();
