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
    var A = S.analyze(responses, c);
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

    // كل قسم يُبنى من «كتل» داخل .flow-box، فإذا زاد عن صفحة A4 نُقلت الكتل الزائدة إلى صفحة «تابع»
    function section(n, title, desc, blocks, extraCls) {
      return '<section class="page' + (extraCls ? ' ' + extraCls : '') + '" data-n="' + n + '" data-t="' + esc(title) + '">' + head +
        '<div class="sec-n">' + n + '</div><h2 class="sec-t">' + esc(title) + '</h2>' + (desc ? '<p class="sec-d">' + esc(desc) + '</p>' : '') +
        '<div class="flow-box">' + blocks.join('') + '</div>' + foot('') + '</section>';
    }
    var blk = function (html, cls) { return '<div class="blk' + (cls ? ' ' + cls : '') + '">' + html + '</div>'; };

    var summary = section('01', 'خلاصة التقييم', 'النتيجة العامة وأبرز ما قاله المشاركون بالأرقام.', [
      blk('<div class="hero-row">' +
          '<div class="score"><div class="lbl">التقييم العام</div><div class="big num">' + pct(A.overall) + '</div><span class="gpill">' + S.grade(A.overall) + '</span><p>' + sentence + '</p></div>' +
          '<div class="kpis">' +
            '<div class="kpi hl"><span>ينصحون غيرهم بالدورة</span><b class="num">' + pct(A.recPct) + '</b></div>' +
            '<div class="kpi"><span>تقييم أداء المدرب</span><b class="num">' + pct(A.trainer) + '</b></div>' +
            '<div class="kpi"><span>' + (A.hasExtra ? 'تقييم الدورة وأسئلتها الخاصة' : 'تقييم الدورة') + '</span><b class="num">' + pct(A.hasExtra ? groupPct(A, ['benefit', 'course']) : A.benefit) + '</b></div>' +
            '<div class="kpi"><span>نسبة إجابات «ممتاز»</span><b class="num">' + pct(A.excellentShare) + '</b></div>' +
          '</div></div>'),
      blk('<h3 class="h3">البنود مرتّبة من الأعلى <small>النسبة من ' + num('100%') + '</small></h3>', 'keep-next'),
    ].concat(sorted.map(function (i) {
      return blk('<div class="rank-row"><span>' + esc(i.text) + '</span><div class="track"><i class="' + tone(i.pct) + '" style="width:' + i.pct.toFixed(2) + '%"></i></div><b>' + num(pct(i.pct)) + '</b></div>', 'rank-blk');
    })).concat([
      blk('<div class="two">' +
          '<div class="box good"><h4><i></i>نقاط القوة</h4><ul>' + good.map(li).join('') + '</ul></div>' +
          '<div class="box dev"><h4><i></i>فرص التطوير</h4><ul>' + (dev.length ? dev.map(li).join('') : '<li><span>لا توجد بنود منخفضة بشكل لافت</span></li>') + '</ul></div>' +
        '</div>', 'two-blk')
    ]));

    // البنود
    function itemRow(i) {
      var segs = [4, 3, 2, 1].map(function (v) {
        var k = i.counts[v]; if (!k) return '';
        return '<div class="c' + v + '" style="flex:' + k + '">' + num(k) + '</div>';
      }).join('');
      return blk('<div class="item"><span>' + esc(i.text) + '</span><div class="stack">' + segs + '</div><b>' + num(pct(i.pct)) + '</b><span class="gtag ' + gcls(i.grade) + '">' + i.grade + '</span></div>', 'row');
    }
    var itemBlocks = [blk('<div class="legend"><span><i class="c4"></i>ممتاز</span><span><i class="c3"></i>جيد جداً</span><span><i class="c2"></i>جيد</span><span><i class="c1"></i>ضعيف</span></div>', 'repeat')];
    S.SECTIONS.filter(function (s) { return s.id !== 'general'; }).forEach(function (s) {
      var its = A.items.filter(function (i) { return i.section === s.id; });
      if (!its.length) return;
      var gp = A[s.id];
      itemBlocks.push(blk('<div class="grp">' + esc(s.title) + '<span>' + num(pct(gp)) + ' · ' + S.grade(gp) + '</span></div>' +
        (s.id === 'course' ? '<p class="grp-note">المقياس: بدرجة كبيرة جداً (ممتاز) · بدرجة كبيرة (جيد جداً) · بدرجة متوسطة (جيد) · بدرجة ضعيفة (ضعيف)</p>' : ''), 'keep-next'));
      its.forEach(function (i) { itemBlocks.push(itemRow(i)); });
    });
    var R = A.rec;
    var recBar = ['yes', 'maybe', 'no'].map(function (k) {
      if (!R[k]) return '';
      var lbl = { yes: 'نعم', maybe: 'ربما', no: 'لا' }[k], cls = { yes: 'y', maybe: 'm', no: 'n' }[k];
      return '<div class="' + cls + '" style="flex:' + R[k] + '">' + lbl + ' ' + num(R[k]) + '</div>';
    }).join('');
    itemBlocks.push(blk('<div class="grp" style="margin-top:6mm">هل تنصح غيرك بهذه الدورة؟<span>' + num(pct(A.recPct)) + ' نعم</span></div><div class="recbar">' + recBar + '</div>'));
    var items = section('02', 'قراءة في البنود', 'توزيع إجابات المشاركين على كل بند، مع نسبته وتقديره.', itemBlocks);

    // الملاحظات
    var voiceBlocks = [];
    S.TEXTS.forEach(function (t) {
      var list = A.texts[t.id];
      var total = list.reduce(function (s, x) { return s + x.n; }, 0);
      voiceBlocks.push(blk('<h4 class="v-h">' + esc(t.label) + (total ? ' <span class="cnt">' + num(total) + '</span>' : '') + '</h4>', 'keep-next voice-h'));
      if (!list.length) voiceBlocks.push(blk('<div class="v-li none">لم يكتب المشاركون شيئاً هنا.</div>'));
      list.forEach(function (x) {
        voiceBlocks.push(blk('<div class="v-li"><span>' + esc(x.text) + '</span>' + (x.n > 1 ? '<em>× ' + num(x.n) + '</em>' : '') + '</div>'));
      });
    });
    var words = section('03', 'بكلمات المشاركين', 'ما كتبه المشاركون كما هو، والعبارات المتكررة تظهر مرة واحدة مع عددها.', voiceBlocks, 'voices-page');

    // الملحق
    var T = A.totals;
    var trow = function (cells, cls) { return '<div class="trow' + (cls ? ' ' + cls : '') + '">' + cells.map(function (c) { return '<div>' + c + '</div>'; }).join('') + '</div>'; };
    var apxBlocks = [blk(trow(['البند', 'ممتاز', 'جيد جداً', 'جيد', 'ضعيف', 'النسبة', 'التقدير'], 'thead'), 'repeat')];
    A.items.forEach(function (i) {
      apxBlocks.push(blk(trow([esc(i.text)].concat([4, 3, 2, 1].map(function (v) { return num(i.counts[v]); }))
        .concat(['<b class="num">' + pct(i.pct) + '</b>', i.grade])), 'row'));
    });
    apxBlocks.push(blk(trow(['المجموع', num(T[4]), num(T[3]), num(T[2]), num(T[1]), num(pct(A.overall)), S.grade(A.overall)], 'tfoot')));
    apxBlocks.push(blk('<p class="note">طريقة الحساب: ممتاز = 4 نقاط، جيد جداً = 3، جيد = 2، ضعيف = 1. النسبة = مجموع النقاط ÷ أعلى مجموع ممكن. ' +
        'التقدير: ممتاز من 85% فأكثر، جيد جداً من 75%، جيد من 60%، وضعيف أقل من ذلك.' +
        (A.hasExtra ? ' في الأسئلة الخاصة بالدورة: بدرجة كبيرة جداً = 4، بدرجة كبيرة = 3، بدرجة متوسطة = 2، بدرجة ضعيفة = 1.' : '') + '</p>'));
    apxBlocks.push(blk('<div class="thanks">شكراً للمشاركين على وقتهم وصدق آرائهم.<small>' + esc(S.CFG.ORG) + '</small></div>'));
    var appendix = section('04', 'ملحق: الأعداد التفصيلية', 'عدد الإجابات لكل تقدير في كل بند.', apxBlocks);

    $('doc').innerHTML = cover + summary + items + words + appendix;
    var fit = function () { paginate(); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit); else fit();
  }

  function groupPct(A, secs) {
    var s = 0, m = 0;
    A.items.forEach(function (i) { if (secs.indexOf(i.section) >= 0) { s += i.sum; m += i.n * 4; } });
    return m ? s / m * 100 : 0;
  }

  // يوزّع الكتل على صفحات A4: ما لا يتّسع ينتقل إلى صفحة «تابع» جديدة
  function paginate() {
    var over = function (pg) { return pg.scrollHeight > pg.clientHeight + 1; };
    Array.prototype.slice.call(document.querySelectorAll('#doc .page[data-n]')).forEach(function (pg) {
      var guard = 0, cur = pg;
      while (over(cur) && guard++ < 12) {
        var box = cur.querySelector('.flow-box');
        var nu = document.createElement('section');
        nu.className = cur.className.replace(/\bcont\b/, '') + ' cont';
        nu.setAttribute('data-n', pg.getAttribute('data-n'));
        nu.innerHTML = cur.querySelector('.ph').outerHTML +
          '<div class="sec-n">' + pg.getAttribute('data-n') + '</div><h2 class="sec-t">' + esc(pg.getAttribute('data-t')) + ' <small>(تابع)</small></h2>' +
          '<div class="flow-box"></div>' + cur.querySelector('.pf').outerHTML;
        cur.parentNode.insertBefore(nu, cur.nextSibling);
        var nbox = nu.querySelector('.flow-box');
        var moved = 0;
        while (over(cur) && box.children.length > 1) { nbox.insertBefore(box.lastElementChild, nbox.firstChild); moved++; }
        // لا نترك عنواناً وحيداً في آخر الصفحة
        while (box.children.length > 1 && box.lastElementChild.classList.contains('keep-next')) { nbox.insertBefore(box.lastElementChild, nbox.firstChild); moved++; }
        if (!moved) { nu.remove(); break; }
        // تكرار رأس الجدول أو مفتاح الألوان في الصفحة الجديدة
        var rep = box.querySelector('.blk.repeat');
        if (rep && nbox.querySelector('.blk.row') && !nbox.firstElementChild.classList.contains('repeat')) nbox.insertBefore(rep.cloneNode(true), nbox.firstChild);
        cur = nu;
      }
    });
    // ترقيم الصفحات
    Array.prototype.slice.call(document.querySelectorAll('#doc .page')).forEach(function (pg, i) {
      var n = pg.querySelector('.pf span:last-child'); if (n) n.innerHTML = num(i + 1);
    });
  }

  if (key) {
    S.api('login', { key: key }).then(function (r) { if (r.ok) start(); else { S.store.sdel(KEY_NAME); needLogin(); } });
  } else needLogin();
})();
