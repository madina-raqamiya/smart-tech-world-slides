/* عالم التكنولوجيا الذكي: نسخة عمودية، نصوص حقيقية وأزرار لمس حقيقية، بلا تمرير */
(function () {
  'use strict';
  var C = window.CONTENT, KEY = 'stw_slides_v1';
  var elHdr = document.getElementById('hdr'), elTtl = document.getElementById('ttl'),
      elSub = document.getElementById('sub'), elChip = document.getElementById('chip'),
      elScr = document.getElementById('scr'), elFtr = document.getElementById('ftr'),
      btnB = document.getElementById('btnBack'), btnN = document.getElementById('btnNext'),
      probe = document.getElementById('probe');

  /* ---------- الحفظ ---------- */
  function def() { return { name: '', lessons: {}, quiz: {}, games: {} }; }
  var S; try { S = Object.assign(def(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { S = def(); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function starsFor(p) { return p >= 0.85 ? 3 : p >= 0.6 ? 2 : 1; }
  function totals() {
    var pts = 0, st = 0, k;
    for (k in S.quiz) { pts += S.quiz[k].pts || 0; st += S.quiz[k].stars || 0; }
    for (k in S.games) { pts += S.games[k].pts || 0; st += S.games[k].stars || 0; }
    return { pts: pts, st: st, les: Object.keys(S.lessons).length };
  }
  function starStr(n) {
    var h = '', i;
    for (i = 0; i < 3; i++) h += i < n ? '\u2605' : '<span class="off">\u2605</span>';
    return h;
  }
  function msgFor(p) {
    if (p >= 1) return 'ممتاز جداً! علامة كاملة';
    if (p >= 0.8) return 'رائع! أداء مميز';
    if (p >= 0.6) return 'جيد جداً! قليل من المراجعة وتصل للقمة';
    if (p >= 0.4) return 'محاولة جيدة، راجع الدرس وجرّب مرة أخرى';
    return 'لا تقلق، التعلم يحتاج محاولات. أعد المحاولة';
  }
  var OK = ['أحسنت!', 'إجابة صحيحة!', 'رائع!', 'ممتاز!', 'عظيم!'],
      NO = ['حاول مرة أخرى.', 'ليست هذه الإجابة.', 'لا بأس، تعلّم منها.'];
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ---------- الصوت ---------- */
  var AC = null;
  function unlock() {
    try {
      if (!AC) { var K = window.AudioContext || window.webkitAudioContext; if (K) AC = new K(); }
      if (AC && AC.state === 'suspended') AC.resume();
    } catch (e) {}
  }
  ['pointerdown', 'touchstart', 'click'].forEach(function (ev) { document.addEventListener(ev, unlock, { passive: true }); });
  function beep(seq, type, vol) {
    if (!AC) unlock(); if (!AC) return;
    var t0 = AC.currentTime + 0.01;
    seq.forEach(function (n) {
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(n[0], t0 + n[2]);
      g.gain.setValueAtTime(0.0001, t0 + n[2]);
      g.gain.exponentialRampToValueAtTime(vol || 0.22, t0 + n[2] + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[2] + n[1]);
      o.connect(g); g.connect(AC.destination); o.start(t0 + n[2]); o.stop(t0 + n[2] + n[1] + 0.03);
    });
  }
  function sRight() { beep([[784, 0.12, 0], [1046, 0.18, 0.11]], 'sine', 0.25); }
  function sWrong() { beep([[196, 0.18, 0], [147, 0.26, 0.13]], 'triangle', 0.22); }
  function sWin() { beep([[523, 0.14, 0], [659, 0.14, 0.14], [784, 0.14, 0.28], [1047, 0.3, 0.42]], 'sine', 0.22); }
  function sClick() { beep([[520, 0.05, 0]], 'sine', 0.1); }

  /* ---------- أدوات ---------- */
  function E(tag, cls, html) { var d = document.createElement(tag); if (cls) d.className = cls; if (html != null) d.innerHTML = html; return d; }
  function clear() { elScr.innerHTML = ''; elScr.className = ''; }
  function chrome(o) {
    o = o || {};
    elHdr.hidden = !!o.hideHdr;
    elTtl.textContent = o.title || '';
    elSub.textContent = o.sub || '';
    elChip.hidden = !o.chip;
    btnB.hidden = !o.back; btnN.hidden = !o.next;
    if (o.back) { btnB.textContent = o.back.label; btnB.onclick = o.back.fn; }
    if (o.next) { btnN.textContent = o.next.label; btnN.onclick = o.next.fn; }
    elFtr.hidden = !(o.back || o.next);
  }
  function fits(node, H, W) {
    probe.style.width = W + 'px'; probe.innerHTML = ''; probe.appendChild(node);
    return node.getBoundingClientRect().height <= H;
  }

  /* ---------- تقسيم صفحات الدروس ---------- */
  function sentences(t) {
    var out = [], buf = '', parts = String(t).split(/([.؟!؛])/);
    for (var i = 0; i < parts.length; i++) {
      buf += parts[i];
      if (/^[.؟!؛]$/.test(parts[i])) { if (buf.trim()) out.push(buf.trim()); buf = ''; }
    }
    if (buf.trim()) out.push(buf.trim());
    return out.length ? out : [String(t)];
  }
  function words(t) { return String(t).split(/\s+/).filter(Boolean); }
  function buildBlock(b) {
    var d;
    if (b.t === 'card') {
      d = E('div', 'card');
      var t = E('p', 'ct');
      if (b.num) t.appendChild(E('span', 'num', String(b.num)));
      t.appendChild(E('span', null, b.title || ''));
      d.appendChild(t);
      d.appendChild(E('p', 'cb', b.body || ''));
      return d;
    }
    d = E('div', 'card');
    d.appendChild(E('p', 'ct', b.title || ''));
    var ul = E('ul', 'list');
    (b.items || []).forEach(function (x) { ul.appendChild(E('li', null, x)); });
    d.appendChild(ul);
    return d;
  }
  function packUnits(title, num, units, H, W, kind) {
    function mk(list) {
      return kind === 'list' ? { t: 'list', title: title, items: list } : { t: 'card', title: title, num: num, body: list.join(' ') };
    }
    var parts = [], acc = null;
    units.forEach(function (u) {
      var cand = mk(acc ? acc.concat([u]) : [u]);
      if (acc && !fits(buildBlock(cand), H, W)) { parts.push(mk(acc)); acc = [u]; }
      else acc = acc ? acc.concat([u]) : [u];
    });
    if (acc) parts.push(mk(acc));
    var out = [];
    parts.forEach(function (p) {
      if (fits(buildBlock(p), H, W)) { out.push(p); return; }
      var us = kind === 'list' ? words(p.items.join(' ')) : words(p.body);
      var sub = [], a2 = null;
      us.forEach(function (w) {
        var cand2 = mk(a2 ? a2.concat([w]) : [w]);
        if (a2 && !fits(buildBlock(cand2), H, W)) { sub.push(mk(a2)); a2 = [w]; }
        else a2 = a2 ? a2.concat([w]) : [w];
      });
      if (a2) sub.push(mk(a2));
      sub.forEach(function (x) { out.push(x); });
    });
    return out;
  }
  function lessonBlocks(id) {
    var L = C.lessons[id], out = [];
    if (L.cards) {
      L.cards.forEach(function (c) { out.push({ t: 'card', title: c.title, num: c.n, body: c.body }); });
    } else {
      out.push({ t: 'card', title: L.note.title, body: L.note.body });
      out.push({ t: 'list', title: L.list.title, items: L.list.items });
    }
    return out;
  }
  function paginate(id, H, W) {
    var blocks = [], node, parts, gap = 8;
    lessonBlocks(id).forEach(function (b) {
      node = buildBlock(b);
      if (fits(node, H, W)) blocks.push(b);
      else {
        parts = b.t === 'list'
          ? packUnits(b.title, null, b.items, H, W, 'list')
          : packUnits(b.title, b.num, sentences(b.body), H, W, 'card');
        parts.forEach(function (p) { blocks.push(p); });
      }
    });
    var pages = [], curp = [], h = 0;
    blocks.forEach(function (b) {
      node = buildBlock(b);
      probe.style.width = W + 'px'; probe.innerHTML = ''; probe.appendChild(node);
      var bh = node.getBoundingClientRect().height;
      if (curp.length && h + gap + bh > H) { pages.push(curp); curp = []; h = 0; }
      curp.push(b); h += (curp.length > 1 ? gap : 0) + bh;
    });
    if (curp.length) pages.push(curp);
    return pages.length ? pages : [[]];
  }

  /* ---------- الجلسات ---------- */
  var M = null, R = null, P = null, O = null, PG = null, CURP = 0;
  function quizList(ctx) {
    var a = [], i, m = /^quiz(\d)$/.exec(ctx);
    if (m) { for (i = 1; i <= 5; i++) a.push('q' + m[1] + '_' + i); return a; }
    if (ctx === 'quick') { for (i = 1; i <= 12; i++) a.push('gq_' + i); return a; }
    for (i = 1; i <= 8; i++) a.push('ge_' + i);
    return a;
  }
  function ctxName(ctx) {
    var m = /^quiz(\d)$/.exec(ctx);
    if (m) return 'الدرس ' + m[1];
    return ctx === 'quick' ? 'برق المعرفة' : 'اكتشف الخطأ';
  }
  function finish(ctx, correct, total, pct, pts) {
    var stars = starsFor(pct), m = /^quiz(\d)$/.exec(ctx), prev;
    if (m) { prev = S.quiz[m[1]]; if (!prev || pts >= prev.pts) S.quiz[m[1]] = { correct: correct, total: total, stars: stars, pts: pts }; }
    else { prev = S.games[ctx]; if (!prev || pts >= prev.pts) S.games[ctx] = { stars: stars, pts: pts }; }
    save();
    R = { ctx: ctx, correct: correct, total: total, pct: pct, pts: pts, stars: stars, errs: 0 };
    sWin(); go('result');
  }
  function nextAfterResult() {
    if (!R) return 'home';
    var m = /^quiz(\d)$/.exec(R.ctx);
    if (m) return +m[1] < 6 ? 'l' + (+m[1] + 1) + 'a' : 'home';
    return 'games';
  }

  /* ---------- الشاشات ---------- */
  function scrLogin() {
    clear(); elScr.classList.add('login');
    var b = E('div', 'brand');
    b.appendChild(E('h2', null, 'عالم التكنولوجيا الذكي'));
    b.appendChild(E('p', null, 'Smart Technology World'));
    elScr.appendChild(b);
    var inp = E('input', 'namein'); inp.type = 'text'; inp.placeholder = 'اكتب اسمك';
    inp.setAttribute('autocomplete', 'off'); inp.setAttribute('spellcheck', 'false');
    inp.setAttribute('aria-label', 'اكتب اسمك'); inp.value = S.name || '';
    elScr.appendChild(inp);
    var btn = E('button', 'big', 'هيا نبدأ'); btn.type = 'button';
    btn.onclick = function () { S.name = (inp.value || '').trim() || 'صديقي'; save(); sClick(); go('home'); };
    elScr.appendChild(btn);
    chrome({ hideHdr: true });
  }

  var LESSONS = ['مفهوم التكنولوجيا', 'مكونات الكمبيوتر', 'وحدات الإدخال والإخراج', 'الإنترنت', 'الأمان الرقمي', 'الذكاء الاصطناعي'];

  function scrHome() {
    clear();
    var t = totals();
    var g = E('div', 'greet');
    g.appendChild(E('span', null, 'أهلاً ' + (S.name || 'صديقي')));
    g.appendChild(E('b', null, t.pts + ' نقطة'));
    elScr.appendChild(g);
    var rows = E('div', 'rows');
    for (var i = 1; i <= 6; i++) (function (n) {
      var r = E('button', 'row'); r.type = 'button';
      r.appendChild(E('span', 'num', String(n)));
      r.appendChild(E('span', null, LESSONS[n - 1]));
      r.onclick = function () { sClick(); go('lesson', { L: n, pg: 0 }); };
      rows.appendChild(r);
    })(i);
    [['ساحة التحدي', 'games'], ['تقدّمي ونجومي', 'progress'], ['تسجيل الخروج', 'exit']].forEach(function (x) {
      var r = E('button', 'row wide' + (x[1] === 'exit' ? ' exit' : ''), x[0]); r.type = 'button';
      r.onclick = function () {
        sClick();
        if (x[1] === 'exit') { S.name = ''; save(); go('login'); } else go(x[1]);
      };
      rows.appendChild(r);
    });
    elScr.appendChild(rows);
    chrome({ title: 'رحلتك في عالم التكنولوجيا' });
  }

  function scrLesson(L, pg) {
    clear();
    var id = 'l' + L + (pg === 'b' ? 'b' : 'a');
    var back = { label: 'رجوع', fn: function () { sClick(); go('lesson', { L: L, pg: Math.max(0, CURP - 1) }); } };
    var next = { label: 'أكمل', fn: function () { sClick(); go('lesson', { L: L, pg: CURP + 1 }); } };
    chrome({ title: C.lessons[id].header, chip: true, back: back, next: next });
    var H = elScr.clientHeight - 2, W = elScr.clientWidth;
    if (!PG || PG.id !== id || PG.H !== H || PG.W !== W) PG = { id: id, H: H, W: W, pages: paginate(id, H, W) };
    var pages = PG.pages, i = Math.min(Math.max(0, pg | 0), pages.length - 1);
    CURP = i;
    pages[i].forEach(function (b) { elScr.appendChild(buildBlock(b)); });
    if (i === pages.length - 1) { S.lessons[L] = 1; save(); }
    elSub.textContent = (i + 1) + ' / ' + pages.length;
    if (i === pages.length - 1) {
      btnN.textContent = 'ابدأ التحدي';
      btnN.onclick = function () { sClick(); startQuiz('quiz' + L); };
    }
  }

  function startQuiz(ctx) { M = { ctx: ctx, i: 0, correct: 0, ans: {} }; go('quiz'); }

  function scrQuiz() {
    clear();
    var list = quizList(M.ctx), item = C.quiz[list[M.i]], ans = M.ans[M.i];
    var q = E('div', 'card qcard');
    q.appendChild(E('p', 'qtext', item.q));
    elScr.appendChild(q);
    var opts = E('div', 'opts'), L = ['أ', 'ب', 'ج', 'د'];
    for (var j = 0; j < 4; j++) (function (j) {
      var o = E('button', 'opt'); o.type = 'button';
      o.appendChild(E('span', 'lt', L[j]));
      o.appendChild(E('span', null, item.opts[j]));
      if (ans != null) {
        if (j === ans && ans === item.key) o.classList.add('ok');
        else if (j === ans) o.classList.add('bad');
        else if (j === item.key) o.classList.add('ok');
      }
      o.onclick = function () {
        if (M.ans[M.i] != null) return;
        M.ans[M.i] = j;
        if (j === item.key) { M.correct++; sRight(); } else sWrong();
        render();
      };
      opts.appendChild(o);
    })(j);
    elScr.appendChild(opts);
    var fb;
    if (ans == null) fb = E('div', 'fb hint', 'اختر إجابة ثم اضغط «أكمل»');
    else if (ans === item.key) fb = E('div', 'fb ok', OK[M.i % OK.length] + ' ' + (item.why || ''));
    else fb = E('div', 'fb no', NO[M.i % NO.length] + ' الإجابة الصحيحة مظللة بالأخضر. ' + (item.why || ''));
    elScr.appendChild(fb);
    var last = M.i === list.length - 1;
    chrome({
      title: item.header, sub: 'سؤال ' + (M.i + 1) + ' من ' + list.length, chip: true,
      back: {
        label: 'رجوع', fn: function () {
          sClick();
          var m = /^quiz(\d)$/.exec(M.ctx);
          if (m) { PG = null; go('lesson', { L: +m[1], pg: 99 }); } else go('games');
        }
      },
      next: {
        label: last ? 'أنهِ التحدي' : 'أكمل', fn: function () {
          if (M.ans[M.i] == null) { sWrong(); return; }
          if (last) finish(M.ctx, M.correct, list.length, M.correct / list.length, M.correct * 10);
          else { M.i++; sClick(); go('quiz'); }
        }
      }
    });
  }

  function scrGames() {
    clear();
    var tiles = E('div', 'tiles');
    [['quick', 'برق المعرفة', 'أسئلة سريعة متتابعة'],
     ['pairs', 'وضّل الأجزاء', 'اربط كل جزء بوظيفته'],
     ['errors', 'اكتشف الخطأ', 'ابحث عن العبارة الخاطئة'],
     ['orders', 'رتّب الخطوات', 'رتّب خطوات الأمان الرقمي']].forEach(function (g) {
      var t = E('button', 'tile'); t.type = 'button';
      t.appendChild(E('b', null, g[1]));
      t.appendChild(E('span', null, g[2]));
      var b = S.games[g[0]];
      t.appendChild(E('i', null, b ? starStr(b.stars) + ' ' + b.pts + ' نقطة' : 'لم تُلعب بعد'));
      t.onclick = function () {
        sClick();
        if (g[0] === 'quick') startQuiz('quick');
        else if (g[0] === 'errors') startQuiz('errors');
        else if (g[0] === 'pairs') { initPairs(); go('pairs'); }
        else { initOrders(); go('orders'); }
      };
      tiles.appendChild(t);
    });
    elScr.appendChild(tiles);
    chrome({ title: 'ساحة التحدي', chip: true, back: { label: 'رجوع', fn: function () { sClick(); go('home'); } } });
  }

  var PAIRS = [
    ['الشاشة', 'تعرض الصور والنصوص'], ['لوحة المفاتيح', 'إدخال الحروف والأرقام'], ['الفأرة', 'تحريك المؤشر والنقر'],
    ['الطابعة', 'طباعة المستندات على الورق'], ['السماعات', 'إخراج الصوت'], ['المعالج CPU', 'عقل الكمبيوتر ينفذ التعليمات'],
    ['الذاكرة RAM', 'تحفظ البرامج مؤقتاً أثناء العمل'], ['القرص الصلب', 'يحفظ الملفات بشكل دائم'], ['الميكروفون', 'التقاط الصوت وإدخاله']
  ];
  function initPairs() {
    var idx = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 5);
    P = { items: idx.map(function (i) { return PAIRS[i]; }), order: shuffle([0, 1, 2, 3, 4]), sel: null, done: {}, errs: 0, flash: null };
  }
  function scrPairs() {
    clear();
    var wrap = E('div', 'pairs'), c1 = E('div', 'col'), c2 = E('div', 'col');
    for (var i = 0; i < 5; i++) (function (i) {
      var a = E('button', 'pcell', P.items[i][0]); a.type = 'button';
      if (P.done[i]) a.classList.add('ok');
      if (P.sel === i) a.classList.add('sel');
      a.onclick = function () { if (P.done[i]) return; P.sel = i; P.flash = null; sClick(); render(); };
      c1.appendChild(a);
      var fi = P.order[i];
      var f = E('button', 'pcell', P.items[fi][1]); f.type = 'button';
      if (P.done[fi]) f.classList.add('ok');
      if (P.flash === fi) f.classList.add('bad');
      f.onclick = function () {
        if (P.done[fi] || P.sel === null) return;
        if (P.sel === fi) {
          P.done[fi] = 1; P.sel = null; P.flash = null; sRight();
          if (Object.keys(P.done).length === 5) {
            setTimeout(function () { finish('pairs', 5, 5, 5 / (5 + P.errs), Math.max(0, 50 - P.errs * 5)); }, 500);
          } else render();
        } else { P.errs++; P.flash = fi; sWrong(); render(); setTimeout(function () { P.flash = null; render(); }, 600); }
      };
      c2.appendChild(f);
    })(i);
    wrap.appendChild(c1); wrap.appendChild(c2);
    elScr.appendChild(wrap);
    chrome({
      title: 'وضّل الأجزاء', sub: 'أخطاء: ' + P.errs, chip: true,
      back: { label: 'رجوع', fn: function () { sClick(); go('games'); } }
    });
  }

  var ORDERS = [
    ['إنشاء حساب آمن', ['أختار اسم مستخدم لا يكشف معلوماتي', 'أنشئ كلمة مرور قوية وطويلة', 'أفعّل التحقق بخطوتين', 'أضبط إعدادات الخصوصية', 'أحتفظ بكلمة المرور سراً']],
    ['التعامل مع رسالة مشبوهة', ['ألاحظ شيئاً مريباً في الرسالة', 'لا أضغط على الرابط', 'لا أرسل أي معلومات', 'أخبر والدي أو معلمي', 'أحذف الرسالة وأبلغ عنها']],
    ['إذا اختُرق حسابي', ['أخبر والدي فوراً', 'أغيّر كلمة المرور', 'أفعّل التحقق بخطوتين', 'أراجع نشاط الحساب', 'أحذّر أصدقائي من الرسائل الغريبة']]
  ];
  function initOrders() { O = { k: 0, errs: 0, next: 0, ord: shuffle([0, 1, 2, 3, 4]), done: {}, flash: null, lock: false }; }
  function scrOrders() {
    clear();
    var sc = ORDERS[O.k];
    elScr.appendChild(E('p', 'otitle', sc[0] + ' (' + (O.k + 1) + '/3)'));
    var box = E('div', 'osteps');
    for (var i = 0; i < 5; i++) (function (i) {
      var si = O.ord[i];
      var b = E('button', 'ostep');
      b.type = 'button';
      var nb = E('span', 'nb', O.done[si] != null ? String(O.done[si] + 1) : '');
      if (O.done[si] == null) nb.style.visibility = 'hidden';
      b.appendChild(nb);
      b.appendChild(E('span', null, sc[1][si]));
      if (O.done[si] != null) b.classList.add('done');
      if (O.flash === i) b.classList.add('bad');
      b.onclick = function () {
        if (O.lock || O.done[si] != null) return;
        if (si === O.next) {
          O.done[si] = O.next; O.next++; sRight(); render();
          if (O.next === 5) {
            O.lock = true;
            setTimeout(function () {
              if (O.k < 2) { O.k++; O.next = 0; O.ord = shuffle([0, 1, 2, 3, 4]); O.done = {}; O.lock = false; O.flash = null; render(); }
              else finish('orders', 15, 15, 15 / (15 + O.errs), Math.max(0, 60 - O.errs * 4));
            }, 700);
          }
        } else { O.errs++; O.flash = i; sWrong(); render(); setTimeout(function () { O.flash = null; render(); }, 600); }
      };
      box.appendChild(b);
    })(i);
    elScr.appendChild(box);
    chrome({
      title: 'رتّب الخطوات', sub: 'أخطاء: ' + O.errs, chip: true,
      back: { label: 'رجوع', fn: function () { sClick(); go('games'); } }
    });
  }

  function scrProgress() {
    clear();
    var t = totals(), chips = E('div', 'chips');
    [['النقاط', t.pts], ['النجوم', t.st], ['دروس أنهيتها', t.les + ' / 6']].forEach(function (c) {
      var d = E('div', 'stat');
      d.appendChild(E('b', null, String(c[1])));
      d.appendChild(E('span', null, c[0]));
      chips.appendChild(d);
    });
    elScr.appendChild(chips);
    var p1 = E('div', 'panel');
    p1.appendChild(E('h3', null, 'اختبارات الدروس'));
    var NAMES = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس'];
    for (var i = 1; i <= 6; i++) {
      var b = S.quiz[i], row = E('div', 'pline');
      row.appendChild(E('span', null, 'الدرس ' + NAMES[i - 1]));
      row.appendChild(b ? E('em', null, starStr(b.stars) + ' ' + b.correct + '/' + b.total) : E('em', 'dim', 'لم يُحلّ بعد'));
      p1.appendChild(row);
    }
    elScr.appendChild(p1);
    var p2 = E('div', 'panel');
    p2.appendChild(E('h3', null, 'ألعاب التحدي'));
    [['quick', 'برق المعرفة'], ['pairs', 'وضّل الأجزاء'], ['errors', 'اكتشف الخطأ'], ['orders', 'رتّب الخطوات']].forEach(function (g) {
      var b2 = S.games[g[0]], row = E('div', 'pline');
      row.appendChild(E('span', null, g[1]));
      row.appendChild(b2 ? E('em', null, starStr(b2.stars) + ' ' + b2.pts + ' نقطة') : E('em', 'dim', 'لم تُلعب بعد'));
      p2.appendChild(row);
    });
    elScr.appendChild(p2);
    chrome({ title: 'تقدّمي ونجومي', chip: true, back: { label: 'رجوع', fn: function () { sClick(); go('home'); } } });
  }

  function scrResult() {
    clear();
    var card = E('div', 'rcard');
    card.appendChild(E('h2', null, 'أنهيت التحدي'));
    if (R.ctx === 'pairs' || R.ctx === 'orders') card.appendChild(E('div', 'rscore', 'أخطاؤك: ' + R.errs));
    else card.appendChild(E('div', 'rscore', R.correct + ' من ' + R.total));
    card.appendChild(E('div', 'rstars', starStr(R.stars)));
    card.appendChild(E('div', 'rmsg', msgFor(R.pct)));
    card.appendChild(E('div', 'rpts', '+' + R.pts + ' نقطة'));
    elScr.appendChild(card);
    var again = E('button', 'big alt', 'جولة جديدة'); again.type = 'button';
    again.onclick = function () {
      sClick();
      if (R.ctx === 'pairs') { initPairs(); go('pairs'); }
      else if (R.ctx === 'orders') { initOrders(); go('orders'); }
      else startQuiz(R.ctx);
    };
    elScr.appendChild(again);
    chrome({
      title: 'نتيجتك', sub: ctxName(R.ctx), chip: true,
      next: { label: 'أكمل', fn: function () { sClick(); go(nextAfterResult()); } }
    });
  }

  /* ---------- التنقل ---------- */
  function fitScreen() {
    elScr.classList.remove('tight');
  }
  function fitCheck() {
    if (elScr.scrollHeight > elScr.clientHeight) {
      elScr.classList.add('tight');
      if (elScr.scrollHeight > elScr.clientHeight) {
        try { console.warn('STW overflow', cur.s, elScr.scrollHeight - elScr.clientHeight); } catch (e) {}
      }
    }
  }
  var cur = { s: 'login' };
  function go(s, opt) { cur = { s: s, o: opt || {} }; render(); }
  function render() {
    var s = cur.s;
    fitScreen();
    if (s === 'login') return scrLogin();
    if (s === 'home') return scrHome();
    if (s === 'lesson') return scrLesson(cur.o.L, cur.o.pg | 0);
    if (s === 'quiz') return scrQuiz();
    if (s === 'games') return scrGames();
    if (s === 'pairs') return scrPairs();
    if (s === 'orders') return scrOrders();
    if (s === 'progress') return scrProgress();
    if (s === 'result') return scrResult();
    scrHome();
  }
  var _render = render;
  render = function () { _render(); fitCheck(); };
  elChip.onclick = function () { sClick(); go('home'); };
  window.addEventListener('resize', function () {
    PG = null;
    if (cur.s === 'lesson') render();
  });
  window.addEventListener('orientationchange', function () { setTimeout(function () { PG = null; render(); }, 150); });
  var h0 = (location.hash || '').replace('#', '');
  if (h0 === 'home') go('home'); else go('login');
})();
