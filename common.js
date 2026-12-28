/* ============================================================
   سنا الإبداع — الأسئلة، والاتصال بالخادم، وأدوات مشتركة
   ============================================================ */
(function () {
  'use strict';
  var CFG = window.SANA_CONFIG || {};

  /* ---------- الأسئلة ---------- */
  var SECTIONS = [
    { id: 'trainer', title: 'تقييم المدرب' },
    { id: 'benefit', title: 'تقييم الدورة' },
    { id: 'course', title: 'أسئلة خاصة بالدورة' },
    { id: 'general', title: 'رأيك العام' }
  ];

  var RATED = [
    { id: 'q1',  section: 'trainer', text: 'إلمام المدرب بمحتوى الدورة' },
    { id: 'q2',  section: 'trainer', text: 'التزام المدرب بمواعيد الدورة' },
    { id: 'q3',  section: 'trainer', text: 'الاستجابة للأسئلة' },
    { id: 'q4',  section: 'trainer', text: 'التفاعل بين المدرب والمتدربين' },
    { id: 'q5',  section: 'trainer', text: 'مدى تغطية موضوع الدورة' },
    { id: 'q6',  section: 'trainer', text: 'أسلوب عرض المادة' },
    { id: 'q7',  section: 'trainer', text: 'تبسيط المادة وتقديمها بطريقة مناسبة' },
    { id: 'q8',  section: 'trainer', text: 'قدرة المدرب على جذب الانتباه' },
    { id: 'q9',  section: 'trainer', text: 'إدارة وقت الدورة' },
    { id: 'q10', section: 'benefit', text: 'إمكانية تطبيق ما تعلّمته في عملك' },
    // q11 أُلغي في 28 ديسمبر 2026: لا يظهر في التقييم، ويبقى في تقارير الدورات القديمة التي أجابت عنه
    { id: 'q11', section: 'benefit', text: 'مدى استفادتك من الدورة بشكل عام', retired: true }
  ];

  var SCALE = [
    { v: 4, label: 'ممتاز' },
    { v: 3, label: 'جيد جداً' },
    { v: 2, label: 'جيد' },
    { v: 1, label: 'ضعيف' }
  ];

  // مقياس الأسئلة الخاصة بكل دورة (تُحسب مثل البنود: 4 → 1)
  var EXTRA_SCALE = [
    { v: 4, label: 'بدرجة كبيرة جداً' },
    { v: 3, label: 'بدرجة كبيرة' },
    { v: 2, label: 'بدرجة متوسطة' },
    { v: 1, label: 'بدرجة ضعيفة' }
  ];
  var MAX_EXTRA = 15;

  function cleanExtra(list) {
    if (typeof list === 'string') list = list.split(/\r?\n/);
    return (list || []).map(function (s) { return String(s || '').replace(/^\s*[\d٠-٩]+\s*[-–.)ـ]\s*/, '').trim().slice(0, 200); })
      .filter(Boolean).slice(0, MAX_EXTRA);
  }
  // أسئلة الدورة كاملة: البنود العامة ثم الأسئلة الخاصة بها
  // تقدير مدة التقييم بالدقائق حسب عدد الأسئلة
  function minutesFor(course) { return Math.max(3, Math.ceil((questionsFor(course).length + 1) / 4)); }
  function questionsFor(course) {
    var asked = RATED.filter(function (q) { return !q.retired; });
    var extra = cleanExtra(course && course.extra).map(function (t, i) {
      return { id: 'x' + (i + 1), idx: i, section: 'benefit', text: t, extra: true };
    });
    return asked.concat(extra);
  }

  var RECOMMEND = {
    id: 'rec', section: 'general', text: 'هل تنصح غيرك بهذه الدورة؟',
    options: [
      { v: 'yes',   label: 'نعم، بكل تأكيد' },
      { v: 'maybe', label: 'ربما' },
      { v: 'no',    label: 'لا' }
    ]
  };

  var TEXTS = [
    { id: 't1', label: 'أكثر ما أعجبك في الدورة', ph: 'اكتب ما استفدت منه أو أحببته…' },
    { id: 't2', label: 'ما الذي تقترح تحسينه؟', ph: 'ملاحظة تساعدنا على تطوير الدورة القادمة…' },
    { id: 't3', label: 'دورات تحب أن نقدّمها مستقبلاً', ph: 'مثال: مهارات التواصل، تربية الأبناء…' }
  ];

  /* ---------- أدوات ---------- */
  var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

  function parseDate(s) {
    if (!s) return null;
    var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    return { y: +m[1], m: +m[2], d: +m[3] };
  }
  function formatRange(from, to) {
    var a = parseDate(from), b = parseDate(to);
    if (!a && !b) return '';
    if (a && !b) return a.d + ' ' + MONTHS[a.m - 1] + ' ' + a.y;
    if (!a) a = b;
    if (a.y === b.y && a.m === b.m && a.d === b.d) return a.d + ' ' + MONTHS[a.m - 1] + ' ' + a.y;
    if (a.y === b.y && a.m === b.m) return a.d + ' – ' + b.d + ' ' + MONTHS[a.m - 1] + ' ' + a.y;
    if (a.y === b.y) return a.d + ' ' + MONTHS[a.m - 1] + ' – ' + b.d + ' ' + MONTHS[b.m - 1] + ' ' + a.y;
    return a.d + ' ' + MONTHS[a.m - 1] + ' ' + a.y + ' – ' + b.d + ' ' + MONTHS[b.m - 1] + ' ' + b.y;
  }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pct(n) {
    var r = Math.round(n * 10) / 10;
    return (r % 1 === 0 ? r.toFixed(0) : r.toFixed(1)) + '%';
  }
  function grade(p) {
    if (p >= 85) return 'ممتاز';
    if (p >= 75) return 'جيد جداً';
    if (p >= 60) return 'جيد';
    return 'ضعيف';
  }
  function siteBase() {
    var u = location.href.split('#')[0].split('?')[0];
    return u.replace(/[^\/]*$/, '');
  }
  function surveyLink(id) { return siteBase() + (location.protocol === 'file:' ? 'index.html' : '') + '?c=' + encodeURIComponent(id); }

  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    sget: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    sset: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} },
    sdel: function (k) { try { sessionStorage.removeItem(k); } catch (e) {} }
  };

  /* ---------- النسخة التجريبية (بدون خادم) ---------- */
  var DEMO_KEY = 'sana_demo_v1';
  var DEMO_PASSWORD = '1234';

  function demoSeed() {
    var c1 = { id: 'nzm26', title: 'نحو حياة زوجية مطمئنة', trainer: 'د. إبراهيم شقلوف',
      from: '2026-12-01', to: '2026-12-02', mode: 'أون لاين', active: true, created: '2026-11-25' };
    var c2 = { id: 'tw8k3', title: 'مهارات التواصل الفعّال', trainer: 'أ. سارة المبروك',
      from: '2026-11-10', to: '2026-11-12', mode: 'حضوري', active: false, created: '2026-11-05' };
    var sample = [
      [4,4,4,3,4,3,4,3,4,4,4,'yes','الأمثلة الواقعية وربطها بالحياة اليومية','زيادة وقت الأسئلة','تربية الأبناء'],
      [4,4,3,4,3,4,4,4,3,3,4,'yes','أسلوب المدرب الهادئ والواضح','',''],
      [3,4,4,3,3,3,3,2,3,3,3,'maybe','','تقسيم الوقت بين المحاور كان غير متوازن','إدارة الخلافات الأسرية'],
      [4,4,4,4,4,4,4,4,4,4,4,'yes','كل شيء كان ممتازاً، جزاكم الله خيراً','',''],
      [4,3,3,3,3,3,4,3,3,3,3,'yes','','إرسال ملخص مكتوب بعد الدورة','مهارات التواصل'],
      [3,4,3,2,3,3,3,3,4,2,3,'maybe','المحور الخاص بفهم الطرف الآخر','مزيد من التمارين العملية','']
    ];
    var resp = sample.map(function (r, i) {
      var o = { id: 'd' + i, course: c1.id, time: '2026-12-02T2' + i + ':00:00' };
      RATED.forEach(function (q, j) { o[q.id] = r[j]; });
      o.rec = r[11]; o.t1 = r[12]; o.t2 = r[13]; o.t3 = r[14];
      return o;
    });
    return { courses: [c1, c2], responses: resp };
  }
  function demoDB() {
    var raw = store.get(DEMO_KEY);
    if (raw) { try { return JSON.parse(raw); } catch (e) {} }
    var db = demoSeed(); store.set(DEMO_KEY, JSON.stringify(db)); return db;
  }
  function demoSave(db) { store.set(DEMO_KEY, JSON.stringify(db)); }
  function newId() {
    var a = 'abcdefghjkmnpqrstuvwxyz23456789', s = '';
    for (var i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)];
    return s;
  }
  function withCounts(db) {
    return db.courses.map(function (c) {
      var n = db.responses.filter(function (r) { return r.course === c.id; }).length;
      return Object.assign({}, c, { count: n });
    }).sort(function (a, b) { return String(b.created).localeCompare(String(a.created)); });
  }

  function demoCall(p) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        var db = demoDB(), out;
        var authed = p.key === DEMO_PASSWORD;
        switch (p.action) {
          case 'course':
            var c = db.courses.filter(function (x) { return x.id === p.id; })[0];
            out = c ? { ok: true, course: c } : { ok: false, error: 'not_found' };
            break;
          case 'submit':
            var cc = db.courses.filter(function (x) { return x.id === p.course; })[0];
            if (!cc) { out = { ok: false, error: 'not_found' }; break; }
            if (!cc.active) { out = { ok: false, error: 'closed' }; break; }
            var r = Object.assign({ id: newId(), time: new Date().toISOString() }, p.answers, { course: p.course });
            db.responses.push(r); demoSave(db); out = { ok: true };
            break;
          case 'login':
            out = authed ? { ok: true } : { ok: false, error: 'bad_key' }; break;
          case 'courses':
            out = authed ? { ok: true, courses: withCounts(db) } : { ok: false, error: 'bad_key' }; break;
          case 'addCourse':
            if (!authed) { out = { ok: false, error: 'bad_key' }; break; }
            var nc = Object.assign({ id: newId(), active: true, created: new Date().toISOString() }, p.course, { extra: cleanExtra(p.course && p.course.extra) });
            db.courses.push(nc); demoSave(db); out = { ok: true, course: nc };
            break;
          case 'updateCourse':
            if (!authed) { out = { ok: false, error: 'bad_key' }; break; }
            if (p.patch && 'title' in p.patch && !String(p.patch.title).trim()) { out = { ok: false, error: 'missing' }; break; }
            if (p.patch && 'extra' in p.patch) {
              if (db.responses.some(function (r) { return r.course === p.id; })) { out = { ok: false, error: 'has_answers' }; break; }
              p.patch.extra = cleanExtra(p.patch.extra);
            }
            db.courses = db.courses.map(function (x) { return x.id === p.id ? Object.assign({}, x, p.patch) : x; });
            demoSave(db); out = { ok: true };
            break;
          case 'report':
            if (!authed) { out = { ok: false, error: 'bad_key' }; break; }
            var rc = db.courses.filter(function (x) { return x.id === p.id; })[0];
            out = rc ? { ok: true, course: rc, responses: db.responses.filter(function (x) { return x.course === p.id; }) }
                     : { ok: false, error: 'not_found' };
            break;
          default: out = { ok: false, error: 'bad_action' };
        }
        resolve(JSON.parse(JSON.stringify(out)));
      }, 260);
    });
  }

  /* ---------- الاتصال بالخادم الحقيقي ---------- */
  function liveCall(p) {
    // نرسل كل الطلبات بطريقة POST بنص عادي لتجنّب قيود المتصفح مع Google Apps Script
    return fetch(CFG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(p),
      redirect: 'follow'
    }).then(function (r) { return r.json(); });
  }

  function api(action, payload) {
    var p = Object.assign({ action: action }, payload || {});
    var call = CFG.API_URL ? liveCall(p) : demoCall(p);
    return call.catch(function () { return { ok: false, error: 'network' }; });
  }

  var ERRORS = {
    network: 'تعذّر الاتصال. تأكّد من الإنترنت ثم حاول مجدداً.',
    bad_key: 'كلمة السر غير صحيحة.',
    locked: 'محاولات كثيرة خاطئة. انتظر 10 دقائق ثم حاول مجدداً.',
    not_found: 'لم نجد هذه الدورة. تأكّد من الرابط.',
    closed: 'انتهى استقبال التقييمات لهذه الدورة.',
    missing: 'يرجى تعبئة الحقول المطلوبة.',
    has_answers: 'وصلت تقييمات لهذه الدورة، فلا يمكن تغيير أسئلتها الآن.'
  };
  function errText(code) { return ERRORS[code] || 'حدث خطأ غير متوقّع. حاول مجدداً.'; }

  /* ---------- الحساب ---------- */
  function analyze(responses, course) {
    var n = responses.length;
    var extraQs = questionsFor(course).filter(function (q) { return q.extra; });
    var items = RATED.concat(extraQs).map(function (q) {
      var counts = { 4: 0, 3: 0, 2: 0, 1: 0 }, sum = 0, k = 0;
      responses.forEach(function (r) {
        var v = q.extra ? +((r.extra || [])[q.idx]) : +r[q.id];
        if (v >= 1 && v <= 4) { counts[v]++; sum += v; k++; }
      });
      var p = k ? sum / (k * 4) * 100 : 0;
      return { id: q.id, text: q.text, section: q.section, counts: counts, n: k, sum: sum, pct: p, grade: grade(p), retired: !!q.retired, extra: !!q.extra };
    }).filter(function (i) { return !i.retired || i.n > 0; });
    function group(sec) {
      var its = items.filter(function (i) { return !sec || i.section === sec; });
      var s = 0, m = 0;
      its.forEach(function (i) { s += i.sum; m += i.n * 4; });
      return m ? s / m * 100 : 0;
    }
    var totals = { 4: 0, 3: 0, 2: 0, 1: 0 };
    items.forEach(function (i) { [4, 3, 2, 1].forEach(function (v) { totals[v] += i.counts[v]; }); });
    var allAns = totals[4] + totals[3] + totals[2] + totals[1];
    var rec = { yes: 0, maybe: 0, no: 0 };
    responses.forEach(function (r) { if (rec[r.rec] != null) rec[r.rec]++; });
    var recN = rec.yes + rec.maybe + rec.no;
    var texts = {};
    TEXTS.forEach(function (t) {
      var seen = {}, list = [];
      responses.forEach(function (r) {
        var s = String(r[t.id] || '').trim();
        if (!s) return;
        var key = s.replace(/\s+/g, ' ');
        if (seen[key]) seen[key].n++; else { seen[key] = { text: s, n: 1 }; list.push(seen[key]); }
      });
      texts[t.id] = list;
    });
    return {
      n: n, items: items, totals: totals,
      overall: group(null), trainer: group('trainer'), benefit: group('benefit'), course: group('course'),
      hasExtra: items.some(function (i) { return i.extra; }),
      excellentShare: allAns ? totals[4] / allAns * 100 : 0,
      rec: rec, recN: recN, recPct: recN ? rec.yes / recN * 100 : 0,
      texts: texts
    };
  }

  window.SANA = {
    CFG: CFG, SECTIONS: SECTIONS, RATED: RATED, EXTRA_SCALE: EXTRA_SCALE, MAX_EXTRA: MAX_EXTRA, questionsFor: questionsFor, minutesFor: minutesFor, cleanExtra: cleanExtra, SCALE: SCALE, RECOMMEND: RECOMMEND, TEXTS: TEXTS,
    api: api, errText: errText, analyze: analyze, grade: grade, pct: pct, esc: esc,
    formatRange: formatRange, todayISO: todayISO, surveyLink: surveyLink, siteBase: siteBase,
    store: store, isDemo: !CFG.API_URL, DEMO_PASSWORD: DEMO_PASSWORD
  };
})();
