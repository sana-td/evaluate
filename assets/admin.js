(function () {
  'use strict';
  var S = window.SANA, esc = S.esc;
  var $ = function (id) { return document.getElementById(id); };
  var KEY_NAME = 'sana_key';
  var key = S.store.sget(KEY_NAME) || '';
  var courses = [];

  document.querySelector('[data-org]').textContent = S.CFG.ORG || '';
  if (S.isDemo) {
    var f = document.createElement('div'); f.className = 'demo-flag'; f.textContent = 'نسخة تجريبية'; document.body.appendChild(f);
    var hint = document.createElement('p'); hint.className = 'login-demo'; hint.textContent = 'كلمة السر في النسخة التجريبية: ' + S.DEMO_PASSWORD;
    $('loginForm').appendChild(hint);
  }

  var IC = {
    wa: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2a8.2 8.2 0 01-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1112 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.3-.4.2-.4.7-1.3a.5.5 0 000-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 001.8-1.2 2.2 2.2 0 00.1-1.2c0-.2-.2-.2-.5-.3z"/></svg>',
    copy: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/></svg>',
    qr: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h3v-3"/></svg>',
    chart: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    edit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
    eye: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>'
  };

  function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('show'); }, 2400); }

  /* ---------- الدخول ---------- */
  function showAdmin() { $('login').hidden = true; $('admin').hidden = false; load(); }
  $('loginForm').onsubmit = function (e) {
    e.preventDefault();
    var k = $('key').value.trim(); if (!k) return;
    $('loginBtn').disabled = true; $('loginErr').textContent = '';
    S.api('login', { key: k }).then(function (r) {
      $('loginBtn').disabled = false;
      if (r.ok) { key = k; S.store.sset(KEY_NAME, k); showAdmin(); }
      else $('loginErr').textContent = S.errText(r.error);
    });
  };
  $('logout').onclick = function () { S.store.sdel(KEY_NAME); location.reload(); };

  /* ---------- القائمة ---------- */
  function load() {
    S.api('courses', { key: key }).then(function (r) {
      if (!r.ok) { if (r.error === 'bad_key') { $('logout').click(); return; } $('list').innerHTML = '<div class="empty">' + esc(S.errText(r.error)) + '</div>'; return; }
      courses = r.courses || []; render();
    });
  }

  function render() {
    var total = courses.reduce(function (s, c) { return s + (+c.count || 0); }, 0);
    $('countTxt').innerHTML = courses.length ? '<span class="num">' + courses.length + '</span> دورة · <span class="num">' + total + '</span> تقييم' : '';
    if (!courses.length) { $('list').innerHTML = '<div class="empty">لا توجد دورات بعد. أنشئ أول دورة من الأعلى.</div>'; return; }
    $('list').innerHTML = courses.map(function (c) {
      var meta = [c.trainer, S.formatRange(c.from, c.to), c.mode].filter(Boolean).map(esc).join(' · ');
      var nx = (c.extra || []).length;
      if (nx) meta += '<span class="xq">+ <span class="num">' + nx + '</span> أسئلة خاصة</span>';
      return '<article class="course' + (c.active ? '' : ' closed') + '" data-id="' + esc(c.id) + '">' +
        '<div><h3 class="c-title">' + esc(c.title) + ' <span class="pill ' + (c.active ? 'open">يستقبل التقييمات' : 'shut">مغلق') + '</span></h3><div class="c-meta">' + meta + '</div></div>' +
        '<div class="count"><b class="num">' + (+c.count || 0) + '</b><small>تقييم</small></div>' +
        '<div class="c-actions">' +
          '<button class="btn btn-wa btn-sm" data-act="wa"' + (c.active ? '' : ' disabled') + '>' + IC.wa + 'واتساب</button>' +
          '<button class="btn btn-line btn-sm" data-act="copy">' + IC.copy + 'نسخ الرابط</button>' +
          '<button class="btn btn-line btn-sm" data-act="qr">' + IC.qr + 'رمز QR</button>' +
          '<a class="btn btn-line btn-sm" href="report.html?c=' + encodeURIComponent(c.id) + '">' + IC.chart + 'التقرير</a>' +
          '<button class="btn btn-line btn-sm" data-act="edit">' + IC.edit + 'تعديل الدورة</button>' +
          '<span class="sp"></span>' +
          '<button class="btn btn-ghost btn-sm" data-act="toggle">' + (c.active ? 'إيقاف التقييم' : 'إعادة فتح التقييم') + '</button>' +
        '</div></article>';
    }).join('');
  }

  $('list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var id = b.closest('[data-id]').dataset.id;
    var c = courses.filter(function (x) { return x.id === id; })[0]; if (!c) return;
    act(b.dataset.act, c, b);
  });

  function act(a, c, btn) {
    if (a === 'wa') window.open('https://wa.me/?text=' + encodeURIComponent(waText(c)), '_blank', 'noopener');
    else if (a === 'copy') copy(S.surveyLink(c.id));
    else if (a === 'qr') openQR(c);
    else if (a === 'edit') openEdit(c);
    else if (a === 'toggle') {
      var to = !c.active;
      if (!to && !btn.dataset.armed) {
        btn.dataset.armed = '1'; btn.textContent = 'اضغط مرة أخرى للتأكيد'; btn.classList.add('armed');
        setTimeout(function () { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = 'إيقاف التقييم'; btn.classList.remove('armed'); } }, 3500);
        return;
      }
      btn.disabled = true;
      S.api('updateCourse', { key: key, id: c.id, patch: { active: to } }).then(function (r) {
        if (r.ok) { c.active = to; render(); toast(to ? 'عاد التقييم مفتوحاً' : 'أُوقف استقبال التقييمات'); }
        else { btn.disabled = false; toast(S.errText(r.error)); }
      });
    }
  }

  function waText(c) {
    return 'السلام عليكم ورحمة الله وبركاته 🌿\n' +
      'شكراً لحضوركم دورة «' + c.title + '»' + (c.trainer ? ' مع ' + c.trainer : '') + '.\n' +
      'يسعدنا سماع رأيكم لنطوّر دوراتنا القادمة — التقييم بدون اسم ويستغرق أقل من ' + S.minutesFor(c) + ' دقائق:\n' +
      S.surveyLink(c.id) + '\n\n' + (S.CFG.ORG_SHORT || '');
  }

  function copy(text) {
    function ok() { toast('نُسخ الرابط ✓'); }
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(text).then(ok, fallback); }
    else fallback();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); ok(); } catch (e) { prompt('انسخ الرابط:', text); }
      ta.remove();
    }
  }

  /* ---------- رمز QR ---------- */
  var logoImg = new Image(); logoImg.src = 'assets/logo-full.png';
  function openQR(c) {
    var cv = $('qrCanvas'), x = cv.getContext('2d'), W = cv.width, H = cv.height;
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    // شريط علوي
    var g = x.createLinearGradient(0, 0, 0, 150); g.addColorStop(0, '#0f7254'); g.addColorStop(1, '#073a2c');
    x.fillStyle = g; x.fillRect(0, 0, W, 150);
    x.direction = 'rtl'; x.textAlign = 'center'; x.fillStyle = '#e2b93b';
    x.font = '600 26px "Readex Pro", sans-serif'; x.fillText('قيّم الدورة', W / 2, 58);
    x.fillStyle = '#fff'; x.font = '700 ' + (c.title.length > 26 ? 30 : 38) + 'px "Readex Pro", sans-serif';
    x.fillText(c.title, W / 2, 112, W - 60);
    var q = qrcode(0, 'M'); q.addData(S.surveyLink(c.id)); q.make();
    var n = q.getModuleCount(), size = 470, cell = Math.floor(size / n), off = (W - cell * n) / 2, top = 190;
    x.fillStyle = '#073a2c';
    for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(off + k * cell, top + r * cell, cell, cell);
    var by = top + cell * n + 46;
    x.fillStyle = '#6f7c76'; x.font = '400 22px "Readex Pro", sans-serif';
    x.fillText('امسح الرمز بكاميرا الجوال · بدون اسم · أقل من ' + S.minutesFor(c) + ' دقائق', W / 2, by);
    if (logoImg.complete && logoImg.naturalWidth) {
      var lh = 120, lw = logoImg.naturalWidth / logoImg.naturalHeight * lh; x.drawImage(logoImg, (W - lw) / 2, H - lh - 26, lw, lh);
    }
    $('qrTitle').textContent = c.title;
    $('qrModal').hidden = false;
    $('qrDl').onclick = function () {
      var a = document.createElement('a'); a.download = 'QR - ' + c.title.replace(/[\\/:*?"<>|]/g, '') + '.png'; a.href = cv.toDataURL('image/png'); a.click();
    };
  }
  $('qrClose').onclick = function () { $('qrModal').hidden = true; };
  $('qrModal').onclick = function (e) { if (e.target === this) this.hidden = true; };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { $('qrModal').hidden = true; $('edModal').hidden = true; } });

  /* ---------- تعديل الدورة ---------- */
  var edCourse = null, edLocked = false;
  function setSeg(el, v) { el.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x.dataset.v === v); }); }
  $('eMode').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setSeg(this, b.dataset.v); });
  $('eFrom').addEventListener('change', function () { if (!$('eTo').value || $('eTo').value < this.value) $('eTo').value = this.value; });
  function openEdit(c) {
    edCourse = c; edLocked = +c.count > 0;
    $('eTitle').value = c.title || '';
    $('eTrainer').value = c.trainer || '';
    $('eFrom').value = c.from || '';
    $('eTo').value = c.to || '';
    setSeg($('eMode'), c.mode === 'حضوري' ? 'حضوري' : 'أون لاين');
    $('eExtra').value = (c.extra || []).join('\n');
    $('eExtra').readOnly = edLocked;
    $('eExtraHint').className = edLocked ? 'locked' : '';
    $('eExtraHint').textContent = edLocked
      ? 'وصلت تقييمات لهذه الدورة، فلا يمكن تغيير أسئلتها الآن. يمكنك تعديل باقي البيانات.'
      : 'تظهر ضمن «تقييم الدورة» بعد السؤال العاشر، ويُجاب عنها بـ: ممتاز · جيد جداً · جيد · ضعيف.';
    $('edErr').textContent = '';
    $('edModal').hidden = false;
    $('eTitle').focus();
  }
  $('edClose').onclick = function () { $('edModal').hidden = true; };
  $('edModal').onclick = function (e) { if (e.target === this) this.hidden = true; };
  $('edForm').onsubmit = function (e) {
    e.preventDefault();
    var patch = {
      title: $('eTitle').value.trim(),
      trainer: $('eTrainer').value.trim(),
      from: $('eFrom').value, to: $('eTo').value || $('eFrom').value,
      mode: $('eMode').querySelector('.on').dataset.v
    };
    if (!patch.title) { $('edErr').textContent = 'اكتب اسم الدورة.'; $('eTitle').focus(); return; }
    if (patch.from && patch.to && patch.to < patch.from) { $('edErr').textContent = 'تاريخ النهاية قبل تاريخ البداية.'; return; }
    var lines = $('eExtra').value.split(/\r?\n/).filter(function (l) { return l.trim(); }).length;
    if (!edLocked && lines > S.MAX_EXTRA) { $('edErr').textContent = 'الحد الأقصى ' + S.MAX_EXTRA + ' سؤالاً خاصاً.'; return; }
    if (!edLocked) patch.extra = S.cleanExtra($('eExtra').value);
    var btn = $('edSave'); btn.disabled = true; $('edErr').textContent = '';
    S.api('updateCourse', { key: key, id: edCourse.id, patch: patch }).then(function (r) {
      btn.disabled = false;
      if (!r.ok) { $('edErr').textContent = S.errText(r.error); return; }
      Object.assign(edCourse, patch); render(); $('edModal').hidden = true;
      toast('حُفظت التعديلات ✓');
    });
  };

  /* ---------- إنشاء دورة ---------- */
  $('fMode').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); });
  });
  $('fFrom').addEventListener('change', function () { if (!$('fTo').value || $('fTo').value < this.value) $('fTo').value = this.value; });

  $('createForm').onsubmit = function (e) {
    e.preventDefault();
    var c = {
      title: $('fTitle').value.trim(),
      trainer: $('fTrainer').value.trim(),
      from: $('fFrom').value, to: $('fTo').value || $('fFrom').value,
      mode: $('fMode').querySelector('.on').dataset.v,
      extra: S.cleanExtra($('fExtra').value)
    };
    if (!c.title) { $('createErr').textContent = 'اكتب اسم الدورة.'; $('fTitle').focus(); return; }
    if (c.from && c.to && c.to < c.from) { $('createErr').textContent = 'تاريخ النهاية قبل تاريخ البداية.'; return; }
    $('createErr').textContent = ''; $('createBtn').disabled = true;
    S.api('addCourse', { key: key, course: c }).then(function (r) {
      $('createBtn').disabled = false;
      if (!r.ok) { $('createErr').textContent = S.errText(r.error); return; }
      var nc = Object.assign({ count: 0 }, r.course);
      courses.unshift(nc); render();
      $('createForm').reset();
      $('fMode').querySelectorAll('button').forEach(function (x, i) { x.classList.toggle('on', i === 0); });
      showCreated(nc);
    });
  };

  function showCreated(c) {
    var box = $('created');
    box.innerHTML =
      '<h3><i>✓</i> جاهز! رابط تقييم «' + esc(c.title) + '»</h3>' +
      '<p>أرسله للمتدربين في آخر يوم من الدورة. كل تقييم يصلك تلقائياً.</p>' +
      '<div class="linkbox"><code>' + esc(S.surveyLink(c.id)) + '</code></div>' +
      '<div class="actions">' +
        '<button class="btn btn-wa" data-a="wa">' + IC.wa + 'إرسال عبر واتساب</button>' +
        '<button class="btn btn-line" data-a="copy">' + IC.copy + 'نسخ الرابط</button>' +
        '<button class="btn btn-line" data-a="qr">' + IC.qr + 'رمز QR</button>' +
        '<a class="btn btn-ghost" href="' + esc(S.surveyLink(c.id)) + '" target="_blank" rel="noopener">' + IC.eye + 'معاينة</a>' +
      '</div>';
    box.hidden = false;
    $('createForm').hidden = true;
    box.querySelectorAll('[data-a]').forEach(function (b) { b.onclick = function () { act(b.dataset.a, c, b); }; });
    var again = document.createElement('button'); again.className = 'btn btn-ghost'; again.textContent = '+ دورة أخرى';
    again.onclick = function () { box.hidden = true; $('createForm').hidden = false; $('fTitle').focus(); };
    box.querySelector('.actions').appendChild(again);
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  if (key) {
    S.api('login', { key: key }).then(function (r) { if (r.ok) showAdmin(); else S.store.sdel(KEY_NAME); });
  }
})();
