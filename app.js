/* عالم التكنولوجيا الذكي: كل شاشة صورة، وكل زر مرسوم عليها هو منطقة لمس حقيقية (نسب مقاسة من الرسم نفسه) */
(function () {
  'use strict';
  var W = 1376, H = 768, KEY = 'stw_slides_v1';
  var BY = {}; window.SLIDES.forEach(function (s) { BY[s.id] = s; });
  var elFrame = document.getElementById('frame'), elImg = document.getElementById('slide'),
      elHot = document.getElementById('hot'), elMarks = document.getElementById('marks');

  /* ---------- الحفظ ---------- */
  function def() { return { name: '', lessons: {}, quiz: {}, games: {} }; }
  var S; try { S = Object.assign(def(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { S = def(); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function starsFor(p) { return p >= 0.85 ? 3 : p >= 0.6 ? 2 : 1; }
  function starStr(n, t) { t = t || 3; var h = ''; for (var i = 0; i < t; i++) h += i < n ? '\u2605' : '<span class="off">\u2605</span>'; return h; }
  function totals() {
    var pts = 0, st = 0, k;
    for (k in S.quiz) { pts += S.quiz[k].pts; st += S.quiz[k].stars; }
    for (k in S.games) { pts += S.games[k].pts; st += S.games[k].stars; }
    return { pts: pts, st: st, les: Object.keys(S.lessons).length };
  }
  function msgFor(p) {
    if (p >= 1) return 'ممتاز جداً! علامة كاملة';
    if (p >= 0.8) return 'رائع! أداء مميز';
    if (p >= 0.6) return 'جيد جداً! قليل من المراجعة وتصل للقمة';
    if (p >= 0.4) return 'محاولة جيدة، راجع الدرس وجرّب مرة أخرى';
    return 'لا تقلق، التعلم يحتاج محاولات. أعد المحاولة';
  }
  var OK = ['أحسنت!', 'إجابة صحيحة!', 'رائع!', 'ممتاز!', 'عظيم!'], NO = ['حاول مرة أخرى', 'ليست هذه الإجابة', 'لا بأس، تعلّم منها'];
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------- الصوت ---------- */
  var AC = null;
  function unlock() { try { if (!AC) { var C = window.AudioContext || window.webkitAudioContext; if (C) AC = new C(); } if (AC && AC.state === 'suspended') AC.resume(); } catch (e) {} }
  ['pointerdown', 'touchstart', 'click'].forEach(function (ev) { document.addEventListener(ev, unlock, { passive: true }); });
  function beep(seq, type, vol) {
    if (!AC) unlock(); if (!AC) return;
    var t0 = AC.currentTime + 0.01;
    seq.forEach(function (n) {
      var o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'sine';
      o.frequency.setValueAtTime(n[0], t0 + n[2]);
      g.gain.setValueAtTime(0.0001, t0 + n[2]); g.gain.exponentialRampToValueAtTime(vol || 0.22, t0 + n[2] + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[2] + n[1]);
      o.connect(g); g.connect(AC.destination); o.start(t0 + n[2]); o.stop(t0 + n[2] + n[1] + 0.03);
    });
  }
  function sRight() { beep([[784, 0.12, 0], [1046, 0.18, 0.11]], 'sine', 0.25); }
  function sWrong() { beep([[196, 0.18, 0], [147, 0.26, 0.13]], 'triangle', 0.22); }
  function sWin() { beep([[523, 0.14, 0], [659, 0.14, 0.14], [784, 0.14, 0.28], [1047, 0.3, 0.42]], 'sine', 0.22); }
  function sClick() { beep([[520, 0.05, 0]], 'sine', 0.1); }

  /* ---------- عرض ---------- */
  var cur = 'login';
  function layout() {
    var vw = window.innerWidth, vh = window.innerHeight, sc = Math.min(vw / W, vh / H);
    var w = Math.round(W * sc), h = Math.round(H * sc);
    elFrame.style.width = w + 'px'; elFrame.style.height = h + 'px';
    elFrame.style.left = Math.round((vw - w) / 2) + 'px'; elFrame.style.top = Math.round((vh - h) / 2) + 'px';
    elFrame.style.setProperty('--k', sc);
    document.getElementById('rotate').style.display = (vw < vh && sc * W < vw * 0.92) ? 'block' : 'none';
  }
  function px(r, cls, html, fs, extra) {
    var d = document.createElement('div'); d.className = cls;
    d.style.left = r[0] + '%'; d.style.top = r[1] + '%'; d.style.width = r[2] + '%'; d.style.height = r[3] + '%';
    if (fs) d.style.fontSize = 'calc(var(--k)*' + fs + 'px)';
    if (extra) d.style.cssText += extra;
    if (html != null) d.innerHTML = html;
    return d;
  }
  function hot(r, fn) { var d = px(r, 'hot'); d.addEventListener('click', function (e) { e.preventDefault(); fn(); }); elHot.appendChild(d); return d; }
  function mark(r, cls) { elMarks.appendChild(px(r, cls)); }
  function go(id) { if (!BY[id]) return; if (/(^q\d_1|^gq_1|^ge_1)$/.test(id) && id !== cur) M = null; sClick(); cur = id; render(); try { history.replaceState(null, '', '#' + id); } catch (e) {} }
  var timers = [];
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  /* ---------- حالات الجلسات ---------- */
  var M = null;      /* اختبار أو لعبة أسئلة */
  var R = null;      /* آخر نتيجة */
  var P = null, O = null;
  var CTX = {
    quick: { first: 'gq_1', n: 12, name: 'برق المعرفة' },
    errors: { first: 'ge_1', n: 8, name: 'اكتشف الخطأ' }
  };
  function ctxInfo(c) {
    var m = /^quiz(\d)$/.exec(c);
    if (m) return { first: 'q' + m[1] + '_1', L: +m[1], quiz: true };
    return CTX[c] || { first: 'games' };
  }
  function nextAfterResult() {
    if (!R) return 'home';
    var m = /^quiz(\d)$/.exec(R.ctx);
    if (m) return +m[1] < 6 ? 'l' + (+m[1] + 1) + 'a' : 'home';
    return 'games';
  }
  function finish(ctx, correct, total, pct, pts) {
    var stars = starsFor(pct), m = /^quiz(\d)$/.exec(ctx), prev;
    if (m) { prev = S.quiz[m[1]]; if (!prev || pts >= prev.pts) S.quiz[m[1]] = { correct: correct, total: total, stars: stars, pts: pts }; }
    else { prev = S.games[ctx]; if (!prev || pts >= prev.pts) S.games[ctx] = { stars: stars, pts: pts }; }
    save();
    R = { ctx: ctx, correct: correct, total: total, pct: pct, pts: pts, stars: stars };
    sWin(); cur = 'res'; render(); try { history.replaceState(null, '', '#res'); } catch (e) {}
  }

  function render() {
    clearTimers();
    var s = BY[cur];
    if (elImg.getAttribute('src') === s.src && elImg.complete && elImg.naturalWidth) {
      elImg.style.visibility = 'visible'; elMarks.style.visibility = 'visible';
    } else {
      elImg.style.visibility = 'hidden'; elMarks.style.visibility = 'hidden';
      elImg.removeAttribute('src');
      var shown = false;
      var reveal = function () {
        if (shown || cur !== s.id) return;
        shown = true; clearTimeout(fallback);
        elImg.style.visibility = 'visible'; elMarks.style.visibility = 'visible';
      };
      var fallback = setTimeout(reveal, 1200);
      elImg.onload = reveal;
      elImg.onerror = function () { later(function () { if (!shown && cur === s.id) { elImg.src = s.src + '?r=' + Date.now(); } }, 300); };
      elImg.src = s.src;
    }
    layout();
    elHot.innerHTML = ''; elMarks.innerHTML = '';
    var hs = s.hs, k = s.kind;
    function H_(name, fn) { if (hs[name]) hot(hs[name], fn); }
    function T(name, html, fs, cls, extra) { if (hs[name]) elMarks.appendChild(px(hs[name], 't ' + (cls || ''), html, fs, extra)); }

    if (k !== 'login') H_('home', function () { go('home'); });

    if (k === 'login') {
      var inp = document.createElement('input'); inp.type = 'text'; inp.className = 'namein'; inp.id = 'nameIn';
      inp.setAttribute('autocomplete', 'off'); inp.setAttribute('spellcheck', 'false'); inp.setAttribute('aria-label', 'اكتب اسمك'); inp.setAttribute('placeholder', 'اكتب اسمك');
      var r = hs.input; inp.style.left = r[0] + '%'; inp.style.top = r[1] + '%'; inp.style.width = r[2] + '%'; inp.style.height = r[3] + '%';
      inp.value = S.name || '';
      elHot.appendChild(inp);
      H_('enter', function () { S.name = (inp.value || '').trim() || 'صديقي'; save(); go('home'); });
    }

    if (k === 'home') {
      for (var i = 1; i <= 6; i++) (function (n) { H_('l' + n, function () { go('l' + n + 'a'); }); })(i);
      H_('games', function () { go('games'); });
      H_('progress', function () { go('progress'); });
      H_('exit', function () { S.name = ''; save(); go('login'); });
      var t = totals();
      if (!window.__pl) { window.__pl = 1; setTimeout(function () { window.SLIDES.forEach(function (q) { var i = new Image(); i.src = q.src; }); }, 1200); }
      T('greet', 'أهلاً ' + (S.name || 'صديقي') + ' &nbsp;<span style="font-size:.6em;color:#0f7a6e">' + t.pts + ' نقطة</span>', 38, 'r');
    }

    if (k === 'lesson') {
      var L = s.L, a = s.pg === 'a';
      if (!a) { S.lessons[L] = 1; save(); }
      H_('next', function () { go(a ? 'l' + L + 'b' : (L < 6 ? 'l' + (L + 1) + 'a' : 'home')); });
      H_('back', function () { go(a ? (L > 1 ? 'l' + (L - 1) + 'b' : 'home') : 'l' + L + 'a'); });
      H_('quiz', function () { go('q' + L + '_1'); });
    }

    if (k === 'mcq') {
      var ctx = s.ctx, inf = ctxInfo(ctx), q = s.i;
      if (q === 1 && (!M || M.ctx !== ctx || M.done)) M = { ctx: ctx, correct: 0, ans: {}, total: s.n, done: false };
      if (!M || M.ctx !== ctx) M = { ctx: ctx, correct: 0, ans: {}, total: s.n, done: false };
      var ans = M.ans[q];
      var prefix = inf.quiz ? 'q' + inf.L + '_' : (ctx === 'quick' ? 'gq_' : 'ge_');
      for (var j = 0; j < 4; j++) (function (j) {
        hot(hs['opt' + j], function () {
          if (M.ans[q] != null) return;
          M.ans[q] = j; var good = j === s.key; if (good) M.correct++;
          if (good) sRight(); else sWrong();
          render();
        });
      })(j);
      if (ans != null) {
        var good = ans === s.key;
        mark(hs['opt' + ans], good ? 'ok' : 'bad');
        if (!good) mark(hs['opt' + s.key], 'ok');
        var why = s.why ? ' ' + s.why : '';
        T('fb', good ? '<span>' + OK[q % OK.length] + why + '</span>' : '<span>' + NO[q % NO.length] + ' الإجابة الصحيحة مظللة بالأخضر.' + why + '</span>', 23, 'fb ' + (good ? 'fbok' : 'fbno'));
      } else {
        T('fb', 'اختر إجابة ثم اضغط «أكمل»', 24, 'fb', 'color:#5c8581');
      }
      H_('next', function () {
        if (M.ans[q] == null) { sWrong(); return; }
        if (q < s.n) go(prefix + (q + 1));
        else { M.done = true; finish(ctx, M.correct, s.n, M.correct / s.n, M.correct * 10); }
      });
      H_('back', function () { M = null; go(inf.quiz ? 'l' + inf.L + 'b' : 'games'); });
    }

    if (k === 'result' && R) {
      T('score', R.ctx === 'pairs' || R.ctx === 'orders' ? 'أخطاؤك: ' + R.errs : R.correct + ' من ' + R.total, 96);
      T('stars', starStr(R.stars), 78, '', 'color:#f2a413');
      T('msg', msgFor(R.pct), 30);
      T('pts', '+' + R.pts + ' نقطة', 30, '', 'color:#e67a1f');
      H_('retry', function () {
        var inf = ctxInfo(R.ctx); M = null;
        if (R.ctx === 'pairs') { initPairs(); go('pairs'); }
        else if (R.ctx === 'orders') { initOrders(); go('orders'); }
        else go(inf.first);
      });
      H_('next', function () { go(nextAfterResult()); });
    }
    if (k === 'result' && !R) { H_('next', function () { go('home'); }); }

    if (k === 'games') {
      H_('back', function () { go('home'); });
      H_('quick', function () { M = null; go('gq_1'); });
      H_('errors', function () { M = null; go('ge_1'); });
      H_('pairs', function () { initPairs(); go('pairs'); });
      H_('orders', function () { initOrders(); go('orders'); });
      ['quick', 'pairs', 'errors', 'orders'].forEach(function (g) {
        var b = S.games[g];
        T('gs_' + g, b ? starStr(b.stars) + ' &nbsp;<span style="font-size:.7em">' + b.pts + ' نقطة</span>' : 'لم تُلعب بعد', 30, 'r', 'color:#e67a1f');
      });
    }

    if (k === 'progress') {
      H_('back', function () { go('home'); });
      var tt = totals();
      T('p_points', String(tt.pts), 46, 'l'); T('p_stars', String(tt.st), 46, 'l'); T('p_lessons', tt.les + ' / 6', 46, 'l');
      for (var q2 = 1; q2 <= 6; q2++) {
        var b = S.quiz[q2];
        T('pq' + q2, b ? starStr(b.stars) + ' &nbsp;<span style="font-size:.75em">' + b.correct + '/' + b.total + '</span>' : '<span style="opacity:.45">لم يُحلّ بعد</span>', 28, 'r', 'color:#e67a1f');
      }
      ['quick', 'pairs', 'errors', 'orders'].forEach(function (g) {
        var b = S.games[g];
        T('pg_' + g, b ? starStr(b.stars) + ' &nbsp;<span style="font-size:.75em">' + b.pts + ' نقطة</span>' : '<span style="opacity:.45">لم تُلعب بعد</span>', 28, 'r', 'color:#e67a1f');
      });
    }

    if (k === 'pairs') { if (!P) initPairs(); drawPairs(); H_('back', function () { go('games'); }); }
    if (k === 'orders') { if (!O) initOrders(); drawOrders(); H_('back', function () { go('games'); }); }
  }

  /* ---------- لعبة التوصيل ---------- */
  var PAIRS = [
    ['الشاشة', 'تعرض الصور والنصوص'], ['لوحة المفاتيح', 'إدخال الحروف والأرقام'], ['الفأرة', 'تحريك المؤشر والنقر'],
    ['الطابعة', 'طباعة المستندات على الورق'], ['السماعات', 'إخراج الصوت'], ['المعالج CPU', 'عقل الكمبيوتر ينفذ التعليمات'],
    ['الذاكرة RAM', 'تحفظ البرامج مؤقتاً أثناء العمل'], ['القرص الصلب', 'يحفظ الملفات بشكل دائم'], ['الميكروفون', 'التقاط الصوت وإدخاله']
  ];
  function initPairs() {
    var idx = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 5);
    P = { items: idx.map(function (i) { return PAIRS[i]; }), order: shuffle([0, 1, 2, 3, 4]), sel: null, done: {}, errs: 0, flash: null };
  }
  function drawPairs() {
    var s = BY.pairs, hs = s.hs;
    for (var i = 0; i < 5; i++) (function (i) {
      var pa = hs['pa' + i], fn = hs['fn' + i], fi = P.order[i];
      elMarks.appendChild(px(pa, 't cell', P.items[i][0], 32));
      elMarks.appendChild(px(fn, 't cell', P.items[fi][1], 27));
      if (P.done[i]) { mark(pa, 'ok'); }
      if (P.done[fi]) { mark(fn, 'ok'); }
      if (P.sel === i) mark(pa, 'sel');
      if (P.flash && P.flash === 'f' + i) mark(fn, 'bad');
      hot(pa, function () { if (P.done[i]) return; P.sel = i; P.flash = null; sClick(); render(); });
      hot(fn, function () {
        if (P.done[fi] || P.sel === null) return;
        if (P.sel === fi) { P.done[fi] = 1; P.sel = null; P.flash = null; sRight(); var n = Object.keys(P.done).length; render(); if (n === 5) later(function () { finishPO('pairs', 5, 5, Math.max(0, 50 - P.errs * 5), P.errs, 5 / (5 + P.errs)); }, 600); }
        else { P.errs++; P.flash = 'f' + i; sWrong(); render(); later(function () { P.flash = null; if (cur === 'pairs') render(); }, 600); }
      });
    })(i);
  }
  function finishPO(ctx, c, t, pts, errs, pct) { finish(ctx, c, t, pct, pts); R.errs = errs; render(); }

  /* ---------- لعبة الترتيب ---------- */
  var ORDERS = [
    ['إنشاء حساب آمن', ['أختار اسم مستخدم لا يكشف معلوماتي', 'أنشئ كلمة مرور قوية وطويلة', 'أفعّل التحقق بخطوتين', 'أضبط إعدادات الخصوصية', 'أحتفظ بكلمة المرور سراً']],
    ['التعامل مع رسالة مشبوهة', ['ألاحظ شيئاً مريباً في الرسالة', 'لا أضغط على الرابط', 'لا أرسل أي معلومات', 'أخبر والدي أو معلمي', 'أحذف الرسالة وأبلغ عنها']],
    ['إذا اختُرق حسابي', ['أخبر والدي فوراً', 'أغيّر كلمة المرور', 'أفعّل التحقق بخطوتين', 'أراجع نشاط الحساب', 'أحذّر أصدقائي من الرسائل الغريبة']]
  ];
  function initOrders() { O = { k: 0, errs: 0, next: 0, ord: shuffle([0, 1, 2, 3, 4]), done: {}, flash: null, lock: false }; }
  function drawOrders() {
    var hs = BY.orders.hs, sc = ORDERS[O.k];
    elMarks.appendChild(px(hs.ttl, 't', sc[0] + ' (' + (O.k + 1) + '/3)', 34));
    for (var i = 0; i < 5; i++) (function (i) {
      var r = hs['st' + i], si = O.ord[i];
      elMarks.appendChild(px(r, 't r', sc[1][si], 30, 'padding-right:calc(var(--k)*90px)'));
      if (O.done[si] != null) {
        mark(r, 'ok');
        var b = px([r[0] + r[2] - 6.4, r[1] + 1.6, 4.6, r[3] - 3.2], 'num', String(O.done[si] + 1), 32);
        b.style.aspectRatio = 'auto'; elMarks.appendChild(b);
      }
      if (O.flash === i) mark(r, 'bad');
      hot(r, function () {
        if (O.lock || O.done[si] != null) return;
        if (si === O.next) {
          O.done[si] = O.next; O.next++; sRight(); render();
          if (O.next === 5) { O.lock = true; later(function () { if (O.k < 2) { O.k++; O.next = 0; O.ord = shuffle([0, 1, 2, 3, 4]); O.done = {}; O.lock = false; O.flash = null; render(); } else { finishPO('orders', 15, 15, Math.max(0, 60 - O.errs * 4), O.errs, 15 / (15 + O.errs)); } }, 800); }
        } else { O.errs++; O.flash = i; sWrong(); render(); later(function () { O.flash = null; if (cur === 'orders') render(); }, 600); }
      });
    })(i);
  }

  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', function () { setTimeout(layout, 120); });
  var h0 = (location.hash || '').replace('#', '');
  cur = BY[h0] ? h0 : 'login';
  render();
})();
