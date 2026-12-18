(function () {
  'use strict';
  var S = window.SANA, esc = S.esc, pct = S.pct;
  var $ = function (id) { return document.getElementById(id); };
  var KEY_NAME = 'sana_key';
  var key = S.store.sget(KEY_NAME) || '';
  var params = new URLSearchParams(location.search);
  var current = params.get('c');

  // Safari وكل متصفحات iPhone/iPad لا تحترم هوامش الطباعة، فنستخدم تخطيطاً مرناً لها
  var ua = navigator.userAgent;
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isSafari = /^((?!chrome|chromium|crios|fxios|edg|android).)*safari/i.test(ua);
  if (isIOS || isSafari) document.documentElement.classList.add('wk');

  if (S.isDemo) { var f = document.createElement('div'); f.className = 'demo-flag'; f.textContent = 'نسخة تجريبية'; document.body.appendChild(f); }

  function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('show'); setTimeout(function () { t.classList.remove('show'); }, 2600); }
  function num(n) { return '<span class="num">' + n + '</span>'; }
  function gcls(g) { return { 'ممتاز': 'g4', 'جيد جداً': 'g3', 'جيد': 'g2', 'ضعيف': 'g1' }[g]; }
  function people(n) {
    if (n === 1) return 'مشارك واحد';
    if (n === 2) return 'مشاركان';
    if (n >= 3 && n <= 10) return num(n) + ' مشاركين';
    return num(n) + ' مشاركاً';
  }
  function today() {
    var d = new Date(); var iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return S.formatRange(iso, iso);
  }

  /* ---------- الدخول ---------- */
  function needLogin() { $('login').hidden = false; $('toolbar').hidden = true; $('doc').innerHTML = ''; }
  $('loginForm').onsubmit = function (e) {
    e.preventDefault();
    var k = $('key').value.trim(); if (!k) return;
    $('loginBtn').disabled = true; $('loginErr').textContent = '';
    S.api('login', { key: k }).then(function (r) {
      $('loginBtn').disabled = false;
      if (r.ok) { key = k; S.store.sset(KEY_NAME, k); $('login').hidden = true; start(); }
      else $('loginErr').textContent = S.errText(r.error);
    });
  };
  $('printBtn').onclick = function () { window.print(); };

  /* ---------- مشاركة PDF ---------- */
  var pdfFile = null, pdfName = '';
  function loadScript(src) {
    return new Promise(function (ok, bad) {
      var el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = bad; document.head.appendChild(el);
    });
  }
  function sheetState(which) {
    $('sheet').hidden = !which;
    $('sheetBusy').hidden = which !== 'busy';
    $('sheetReady').hidden = which !== 'ready';
    $('sheetErr').hidden = which !== 'err';
  }
  $('sheetClose').onclick = $('errClose').onclick = function () { sheetState(null); };

  $('shareBtn').onclick = function () {
    var pages = document.querySelectorAll('#doc .page');
    if (!pages.length) return;
    sheetState('busy');
    var libs = window.html2canvas && window.jspdf ? Promise.resolve()
      : Promise.all([loadScript('assets/vendor/html2canvas.min.js'), loadScript('assets/vendor/jspdf.umd.min.js')]);
    libs.then(function () { return document.fonts ? document.fonts.ready : null; }).then(function () {
      document.documentElement.classList.add('capturing');
      var pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
      var i = 0;
      function next() {
        if (i >= pages.length) return Promise.resolve();
        $('sheetProg').innerHTML = 'الصفحة ' + num(i + 1) + ' من ' + num(pages.length);
        var el = pages[i];
        return window.html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
                                        windowWidth: 1200, width: el.offsetWidth, height: el.offsetHeight })
          .then(function (cv) {
            if (i > 0) pdf.addPage('a4', 'portrait');
            pdf.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
            i++; return next();
          });
      }
      return next().then(function () {
        var title = ($('scope').selectedOptions[0] || {}).textContent || 'تقرير';
        title = title.replace(/\s*\(\d+\)\s*$/, '').replace(/[\\/:*?"<>|]/g, '').trim();
        pdfName = 'تقرير تقييم - ' + title + '.pdf';
        pdfFile = new File([pdf.output('blob')], pdfName, { type: 'application/pdf' });
        $('sheetName').textContent = pdfName;
        var canShare = navigator.canShare && navigator.canShare({ files: [pdfFile] });
        $('doShare').hidden = !canShare;
        $('doSave').className = canShare ? 'btn btn-line' : 'btn btn-gold';
        sheetState('ready');
      });
    }).catch(function (e) {
      if (window.console) console.error(e);
      sheetState('err');
    }).then(function () { document.documentElement.classList.remove('capturing'); });
  };

  $('doShare').onclick = function () {
    if (!pdfFile) return;
    navigator.share({ files: [pdfFile], title: pdfName }).then(function () { sheetState(null); }, function () {});
  };
  $('doSave').onclick = function () {
    if (!pdfFile) return;
    var url = URL.createObjectURL(pdfFile), a = document.createElement('a');
    a.href = url; a.download = pdfName; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('تم تنزيل الملف');
  };

  function start() {
    $('toolbar').hidden = false;
    $('doc').innerHTML = '<div class="state" style="padding:80px"><div class="spinner" style="margin:auto"></div></div>';
    S.api('courses', { key: key }).then(function (r) {
      if (!r.ok) { if (r.error === 'bad_key') { S.store.sdel(KEY_NAME); needLogin(); } else $('doc').innerHTML = '<p>' + esc(S.errText(r.error)) + '</p>'; return; }
      var list = r.courses || [];
      if (!list.length) { $('doc').innerHTML = emptyPage('لا توجد دورات بعد', 'أنشئ دورة من لوحة التقييمات أولاً.'); return; }
      if (!current || !list.some(function (c) { return c.id === current; })) current = list[0].id;
      $('scope').innerHTML = list.map(function (c) {
        return '<option value="' + esc(c.id) + '"' + (c.id === current ? ' selected' : '') + '>' + esc(c.title) + ' (' + (+c.count || 0) + ')</option>';
      }).join('');
      $('scope').onchange = function () { current = this.value; history.replaceState(null, '', '?c=' + encodeURIComponent(current)); loadReport(); };
      loadReport();
    });
  }

  function loadReport() {
    $('doc').innerHTML = '<div class="state" style="padding:80px"><div class="spinner" style="margin:auto"></div></div>';
    S.api('report', { key: key, id: current }).then(function (r) {
      if (!r.ok) { toast(S.errText(r.error)); return; }
      render(r.course, r.responses || []);
    });
  }

  function emptyPage(t, d) { return '<section class="page empty-page"><h2>' + esc(t) + '</h2><p>' + esc(d) + '</p></section>'; }

  /* ---------- بناء التقرير ---------- */
  function render(c, responses) {
    var A = S.analyze(responses);
    var dates = S.formatRange(c.from, c.to);
    document.title = 'تقرير تقييم - ' + c.title;
    var head = '<div class="ph"><span>تقرير تقييم دورة · ' + esc(c.title) + '</span><span class="org"><img src="assets/logo-mark.png" alt="">' + esc(S.CFG.ORG_SHORT) + '</span></div>';
    var foot = function (n) { return '<div class="pf"><span>' + esc(S.CFG.ORG) + '</span><span>' + num(n) + '</span></div>'; };

    var cover =
      '<section class="page cover">' +
        '<img class="mark" src="assets/logo-mark.png" alt="">' +
        '<img class="logo" src="assets/logo-full.png" alt="' + esc(S.CFG.ORG) + '">' +
        '<div class="eyebrow-r">تقرير تقييم الدورة</div>' +
        '<h1>' + esc(c.title) + '</h1>' +
        '<div class="meta-grid">' +
          '<div><small>المدرب</small><b>' + esc(c.trainer || '—') + '</b></div>' +
          '<div><small>تاريخ الدورة</small><b>' + esc(dates || '—') + '</b></div>' +
          '<div><small>طريقة التقديم</small><b>' + esc(c.mode || '—') + '</b></div>' +
          '<div><small>عدد المقيّمين</small><b>' + num(A.n) + '</b></div>' +
        '</div>' +
        '<div class="cover-foot"><div><small>تاريخ التقرير</small><b>' + esc(today()) + '</b></div><div style="text-align:left">' + esc(S.CFG.CONTACT_EMAIL || '') + '</div></div>' +
      '</section>';

    if (!A.n) { $('doc').innerHTML = cover + emptyPage('لم تصل تقييمات بعد', 'أرسل رابط التقييم للمتدربين من لوحة التقييمات، وستظهر النتائج هنا تلقائياً.'); return; }

    // ترتيب البنود
    var sorted = A.items.slice().sort(function (a, b) { return b.pct - a.pct || a.id.localeCompare(b.id, 'en', { numeric: true }); });
    var maxP = sorted[0].pct, minP = sorted[sorted.length - 1].pct;
    var tops = sorted.filter(function (i) { return Math.abs(i.pct - maxP) < 1e-9; });
    var lows = sorted.filter(function (i) { return Math.abs(i.pct - minP) < 1e-9; });
    var names = function (arr) { return arr.map(function (i) { return '«' + esc(i.text) + '»'; }).join('، '); };
    var sentence = 'قيّم ' + people(A.n) + ' دورة «' + esc(c.title) + '»' + (c.trainer ? ' مع ' + esc(c.trainer) : '') +
      '، وجاء التقييم العام بتقدير <b>' + S.grade(A.overall) + '</b>. ';
    if (maxP - minP < 0.05) {
      sentence += 'وتقاربت البنود كلها عند ' + num(pct(maxP)) + '.';
    } else {
      sentence += (tops.length > 3 ? 'وتصدّرت ' + num(tops.length) + ' بنود بنسبة ' : (tops.length > 1 ? 'وتصدّر البندان/البنود ' + names(tops) + ' بنسبة ' : 'وأبرز ما تميّزت به ' + names(tops) + ' بنسبة ')) + num(pct(maxP)) + '، ';
      sentence += (lows.length > 3 ? 'فيما تبقى ' + num(lows.length) + ' بنود عند ' : (lows.length > 1 ? 'وتبقى ' + names(lows) + ' الأقل تقديراً عند ' : 'ويبقى ' + names(lows) + ' أوسع مساحة للتطوير بنسبة ')) + num(pct(minP)) + '.';
    }
    sentence = sentence.replace('البندان/البنود', tops.length === 2 ? 'البندان' : 'البنود');

    var tone = function (p) { return p >= 75 ? '' : (p >= 60 ? 'mid' : 'low'); };
    var rank = sorted.map(function (i) {
      return '<div class="rank-row"><span>' + esc(i.text) + '</span><div class="track"><i class="' + tone(i.pct) + '" style="width:' + i.pct.toFixed(2) + '%"></i></div><b>' + num(pct(i.pct)) + '</b></div>';
    }).join('');
    var li = function (i) { return '<li><span>' + esc(i.text) + '</span><b>' + num(pct(i.pct)) + '</b></li>'; };
    var good = sorted.slice(0, 3), dev = sorted.slice(-3).reverse().filter(function (i) { return good.indexOf(i) < 0 && i.pct < maxP; });

    var summary =
      '<section class="page">' + head +
        '<div class="sec-n">01</div><h2 class="sec-t">خلاصة التقييم</h2><p class="sec-d">النتيجة العامة وأبرز ما قاله المشاركون بالأرقام.</p>' +
        '<div class="hero-row">' +
          '<div class="score"><div class="lbl">التقييم العام</div><div class="big num">' + pct(A.overall) + '</div><span class="gpill">' + S.grade(A.overall) + '</span><p>' + sentence + '</p></div>' +
          '<div class="kpis">' +
            '<div class="kpi hl"><span>ينصحون غيرهم بالدورة</span><b class="num">' + pct(A.recPct) + '</b></div>' +
            '<div class="kpi"><span>تقييم أداء المدرب</span><b class="num">' + pct(A.trainer) + '</b></div>' +
            '<div class="kpi"><span>الاستفادة من الدورة</span><b class="num">' + pct(A.benefit) + '</b></div>' +
            '<div class="kpi"><span>نسبة إجابات «ممتاز»</span><b class="num">' + pct(A.excellentShare) + '</b></div>' +
          '</div>' +
        '</div>' +
        '<h3 class="h3">البنود مرتّبة من الأعلى <small>النسبة من ' + num('100%') + '</small></h3>' +
        '<div class="rank">' + rank + '</div>' +
        '<div class="two">' +
          '<div class="box good"><h4><i></i>نقاط القوة</h4><ul>' + good.map(li).join('') + '</ul></div>' +
          '<div class="box dev"><h4><i></i>فرص التطوير</h4><ul>' + (dev.length ? dev.map(li).join('') : '<li><span>لا توجد بنود منخفضة بشكل لافت</span></li>') + '</ul></div>' +
        '</div>' +
        foot(2) +
      '</section>';

    // البنود
    function itemRow(i) {
      var segs = [4, 3, 2, 1].map(function (v) {
        var k = i.counts[v]; if (!k) return '';
        return '<div class="c' + v + '" style="flex:' + k + '">' + num(k) + '</div>';
      }).join('');
      return '<div class="item"><span>' + esc(i.text) + '</span><div class="stack">' + segs + '</div><b>' + num(pct(i.pct)) + '</b><span class="gtag ' + gcls(i.grade) + '">' + i.grade + '</span></div>';
    }
    var groups = S.SECTIONS.filter(function (s) { return s.id !== 'general'; }).map(function (s) {
      var its = A.items.filter(function (i) { return i.section === s.id; });
      var gp = s.id === 'trainer' ? A.trainer : A.benefit;
      return '<div class="grp">' + esc(s.title) + '<span>' + num(pct(gp)) + ' · ' + S.grade(gp) + '</span></div>' + its.map(itemRow).join('');
    }).join('');
    var R = A.rec, RN = A.recN || 1;
    var recBar = ['yes', 'maybe', 'no'].map(function (k) {
      if (!R[k]) return '';
      var lbl = { yes: 'نعم', maybe: 'ربما', no: 'لا' }[k], cls = { yes: 'y', maybe: 'm', no: 'n' }[k];
      return '<div class="' + cls + '" style="flex:' + R[k] + '">' + lbl + ' ' + num(R[k]) + '</div>';
    }).join('');

    var items =
      '<section class="page">' + head +
        '<div class="sec-n">02</div><h2 class="sec-t">قراءة في البنود</h2><p class="sec-d">توزيع إجابات المشاركين على كل بند، مع نسبته وتقديره.</p>' +
        '<div class="legend"><span><i class="c4"></i>ممتاز</span><span><i class="c3"></i>جيد جداً</span><span><i class="c2"></i>جيد</span><span><i class="c1"></i>ضعيف</span></div>' +
        groups +
        '<div class="grp" style="margin-top:8mm">هل تنصح غيرك بهذه الدورة؟<span>' + num(pct(A.recPct)) + ' نعم</span></div>' +
        '<div class="recbar">' + recBar + '</div>' +
        foot(3) +
      '</section>';

    // الملاحظات
    var voices = S.TEXTS.map(function (t) {
      var list = A.texts[t.id];
      var total = list.reduce(function (s, x) { return s + x.n; }, 0);
      return '<div class="voice"><h4>' + esc(t.label) + (total ? ' <span class="cnt">' + num(total) + '</span>' : '') + '</h4><ul>' +
        (list.length ? list.map(function (x) { return '<li><span>' + esc(x.text) + '</span>' + (x.n > 1 ? '<em>× ' + num(x.n) + '</em>' : '') + '</li>'; }).join('')
                     : '<li class="none">لم يكتب المشاركون شيئاً هنا.</li>') +
        '</ul></div>';
    }).join('');
    var words =
      '<section class="page flow">' + head +
        '<div class="sec-n">03</div><h2 class="sec-t">بكلمات المشاركين</h2><p class="sec-d">ما كتبه المشاركون كما هو، والعبارات المتكررة تظهر مرة واحدة مع عددها.</p>' +
        '<div class="voices">' + voices + '</div>' +
        foot(4) +
      '</section>';

    // الملحق
    var rows = A.items.map(function (i) {
      return '<tr><td>' + esc(i.text) + '</td>' + [4, 3, 2, 1].map(function (v) { return '<td><span class="num">' + i.counts[v] + '</span></td>'; }).join('') +
        '<td><b class="num">' + pct(i.pct) + '</b></td><td>' + i.grade + '</td></tr>';
    }).join('');
    var T = A.totals;
    var appendix =
      '<section class="page">' + head +
        '<div class="sec-n">04</div><h2 class="sec-t">ملحق: الأعداد التفصيلية</h2><p class="sec-d">عدد الإجابات لكل تقدير في كل بند.</p>' +
        '<table class="tbl"><thead><tr><th>البند</th><th>ممتاز</th><th>جيد جداً</th><th>جيد</th><th>ضعيف</th><th>النسبة</th><th>التقدير</th></tr></thead><tbody>' + rows + '</tbody>' +
        '<tfoot><tr><td>المجموع</td><td>' + num(T[4]) + '</td><td>' + num(T[3]) + '</td><td>' + num(T[2]) + '</td><td>' + num(T[1]) + '</td><td><span class="num">' + pct(A.overall) + '</span></td><td>' + S.grade(A.overall) + '</td></tr></tfoot></table>' +
        '<p class="note">طريقة الحساب: ممتاز = 4 نقاط، جيد جداً = 3، جيد = 2، ضعيف = 1. النسبة = مجموع النقاط ÷ أعلى مجموع ممكن. ' +
        'التقدير: ممتاز من 85% فأكثر، جيد جداً من 75%، جيد من 60%، وضعيف أقل من ذلك.</p>' +
        '<div class="thanks">شكراً للمشاركين على وقتهم وصدق آرائهم.<small>' + esc(S.CFG.ORG) + '</small></div>' +
        foot(5) +
      '</section>';

    $('doc').innerHTML = cover + summary + items + words + appendix;
  }

  if (key) {
    S.api('login', { key: key }).then(function (r) { if (r.ok) start(); else { S.store.sdel(KEY_NAME); needLogin(); } });
  } else needLogin();
})();
