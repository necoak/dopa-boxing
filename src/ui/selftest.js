// 画面内の自己テスト。URL に ?selftest を付けたときだけ動く（src/ui/app.js の起動から呼ばれる）。
// 土台はドパ球（dopa-yakyu）の src/ui/selftest.js を移したもの（D-045）。全画面に共通の項目だけを置く。
// 画面ごとの項目は、画面のファイルか src/ui/selftest-*.js で ui.registerSelfTest を呼んで足す（T-208）。
//
// 結果の書き方（tools/shot.mjs と tests/e2e/support.mjs が読む約束。docs/api.md 9節）
// - 実行中は html[data-selftest="running"]、終わると "pass"（全項目合格）か "fail"（1つでも不合格）
// - pre#selftest-result（hidden 属性付き。なければ body の最後に作る）に JSON を書く:
//   { screen, viewport: {width, height}, passed, failed, results: [{ name, ok, detail }] }
//
// 項目の足し方は src/ui/testapi.js（登録口 ui.registerSelfTest。本番の1枚にも入る）。
// このファイルは検査用の1枚（dist/index.test.html）にだけ入り、登録された項目（ui.selfTests）を走らせる。
//
// 画面側の目印
//   data-primary        : その画面でふつうに進む主ボタン。どの画面にもちょうど1つ（T-203）
//   data-confirm        : 2回押しのボタン（引退する・勇退する・返上する・削除など取り返せない選択）。いちばん下には置かない（企画書 V1）
//   data-nowrap         : 1行で見せる文字（能力名など）。折れたら不合格
//   data-name           : 選手の名前。"clip" は末尾を「…」で省いてよい小さな枠
//   data-label          : ラベルと項目名（能力名、カードの見出し、項目名）。その要素と子孫の文字は --fs-label（13px）以上（U6）。
//                         ボタン（button と [role="button"]）の文字は、目印がなくても同じに見る（T-203）
//   data-allow-overflow : この要素とその子孫は「はみ出し」の検査から外す（意図した飾りなど）
//   data-allow-scroll   : #app の中にこの属性があれば「縦に1画面に収まる」の検査を外す（名鑑など、縦に長い画面）
//   .scroll             : 中だけが縦に動く箱。箱の中の要素は「縦に1画面に収まる」で比べない（箱そのものは比べる）
//   ui.screenBusy       : 画面が分けて計算している途中なら、終わると解決する Promise を置く。自己テストはそれを待ってから測る
//   ui.screenSettle     : 短い間だけ見た目が変わっている途中なら、落ち着くと解決する Promise を置く。
//                         自己テストは全部終わったあと、結果を書く前にそれを待つ（スクリーンショットを落ち着いた見た目で撮る）
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});

  // 登録された項目（src/ui/testapi.js の ui.registerSelfTest が溜める）
  var tests = (ui.selfTests = ui.selfTests || []);

  // 誤差の許し（サブピクセルの丸め）
  var EPSILON_PX = 1;
  // detail に並べる違反の数の上限
  var MAX_LISTED = 5;

  function describe(node) {
    var s = node.tagName.toLowerCase();
    if (node.id) s += '#' + node.id;
    if (typeof node.className === 'string' && node.className.trim()) {
      s += '.' + node.className.trim().split(/\s+/).join('.');
    }
    var text = (node.textContent || '').replace(/\s+/g, ' ').trim();
    if (text) s += ' "' + (text.length > 16 ? text.slice(0, 16) + '…' : text) + '"';
    return s;
  }

  function isVisible(node) {
    if (node.closest('[hidden]')) return false;
    var style = getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    var r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function listResult(bad, okDetail) {
    if (bad.length === 0) return { ok: true, detail: okDetail };
    var shown = bad.slice(0, MAX_LISTED).join(' / ');
    if (bad.length > MAX_LISTED) shown += ' ほか' + (bad.length - MAX_LISTED) + '件';
    return { ok: false, detail: shown };
  }

  // タップ領域の最小値は CSS の --tap-min から読む（数値を二か所に書かない）
  function tapMin() {
    var v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tap-min'));
    return isFinite(v) && v > 0 ? v : null;
  }

  // ---- 画面ごとの自己テスト（src/ui/selftest-*.js）が使う小さな道具 ----
  // 前は同じものを各ファイルに写していた（T-614c で1か所にまとめた。中身は前のまま）。
  // selftest-*.js は src/ui/order.json でこのファイルより後に読むので、読み込みのときに取り出してよい

  // 合格の戻り値（T-614d）：ui.ok(detail) は { ok: true, detail: detail } と同じ
  ui.ok = function (detail) {
    return { ok: true, detail: detail };
  };

  // 進行の data や view が読めないときの不合格の理由（T-614d。前は各項目に同じ文を書いていた）
  ui.NO_STATE = '画面の状態が読めません';

  // 要素を探す（T-614d）：ui.q(root, sel) は root.querySelector(sel)、ui.qa(root, sel) は root.querySelectorAll(sel) と同じ
  ui.q = function (root, sel) {
    return root.querySelector(sel);
  };
  ui.qa = function (root, sel) {
    return root.querySelectorAll(sel);
  };

  // 要素の文字（空白を1つにまとめ、前後を落とす）。要素がなければ空
  ui.textOf = function (node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  };

  // 配列（なければ空）から key の一致する最初の1つ。なければ null
  ui.findKey = function (list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  };

  // 知らせの画面（.nt）の演出の段（data-fx）の共通の確かめ（T-409。F1・F3。milestone の継承の瞬間と同じ見方。
  // honor・injury・promote・protest が使う）：draft.fx のない見本と既定の状態には data-fx・data-fx-live・style がない。
  // 進行が描いた画面は data-fx が段の名前か、ない。draft.fx の見本は data-fx が段の名前のまま立ち、動いていない
  // （data-fx-live がない）。終わりの結果は { done: 結果 }、draft.fx の見本で続きを見るときは { wrap }
  ui.ntFxStage = function (ctx, data, name) {
    var wrap = ctx.root.querySelector('.nt');
    if (!wrap) return { done: '画面の入れ物がありません' };
    var fx = data.draft && data.draft.fx;
    var stage = wrap.getAttribute('data-fx');
    if (!fx) {
      if (ui.game.live(data)) {
        if (stage !== null && stage !== name) return { done: 'data-fx が知らない段 ' + stage };
        return { done: { ok: true, detail: '進行が描いた画面（段 ' + (stage || 'なし') + '）' } };
      }
      if (stage !== null) return { done: 'draft.fx のない見本に data-fx="' + stage + '" があります' };
      if (wrap.hasAttribute('data-fx-live') || wrap.hasAttribute('style')) return { done: 'draft.fx のない見本が動いています' };
      if (ctx.root.querySelector('[data-fx-scene], [data-fx-pending]')) return { done: 'draft.fx のない見本に演出の要素があります' };
      return { done: { ok: true, detail: '演出なし' } };
    }
    if (fx.stage !== name) return { done: '知らない段 ' + fx.stage };
    if (stage !== name) return { done: 'data-fx が ' + stage + '（draft.fx.stage は ' + name + '）' };
    if (wrap.hasAttribute('data-fx-live')) return { done: '見本なのに動いています' };
    return { wrap: wrap };
  };

  // 進行の data（ui.game.current()）。局面（view.phase）が phase のときだけ。current が真なら view.current もあるときだけ。ほかは null
  ui.phaseData = function (phase, current) {
    var data = ui.game.current();
    return data && data.view && data.view.phase === phase && (!current || data.view.current) ? data : null;
  };

  // 主ボタン（data-primary）の並び。ちょうど1つでなければ「主ボタンが N個」の文字（自己テストの戻り値）
  ui.primaryOne = function (root) {
    var primary = root.querySelectorAll('[data-primary]');
    return primary.length !== 1 ? '主ボタンが ' + primary.length + '個' : primary;
  };

  // 主ボタンなど（p）より下に何もないか：#app の中で p の祖先・子孫でない要素のうち、高さがあって下端が p の上端より下
  // （誤差1px）のものを探し、最初の1つを「「文字」が○○より下にあります」の形で返す（what が ○○）。なければ空
  ui.belowProblem = function (root, p, what) {
    var top = p.getBoundingClientRect().top;
    for (var n of root.querySelectorAll('#app *')) {
      if (p.contains(n) || n.contains(p)) continue;
      var r = n.getBoundingClientRect();
      if (r.height > 0 && r.bottom > top + 1) return '「' + ui.textOf(n).slice(0, 12) + '」が' + what + 'より下にあります';
    }
    return '';
  };

  // 見えているか（visibility と display、祖先も含めた opacity、大きさ）。要素がなければ false
  ui.isShown = function (node) {
    if (!node) return false;
    var cs = getComputedStyle(node);
    if (cs.visibility === 'hidden' || cs.display === 'none') return false;
    for (var n = node; n && n.nodeType === 1; n = n.parentElement) if (parseFloat(getComputedStyle(n).opacity) < 0.99) return false;
    var r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  // ---- 全画面に共通の項目 ----

  ui.registerSelfTest('起動エラーなし', function () {
    var html = document.documentElement;
    if (html.getAttribute('data-ready') !== 'error') return true;
    return 'data-error=' + html.getAttribute('data-error');
  });

  ui.registerSelfTest('起動が終わった', function () {
    return document.documentElement.getAttribute('data-ready') === '1' || 'html[data-ready] が 1 になっていません';
  });

  ui.registerSelfTest('画面が描かれた', function (ctx) {
    var root = ctx.root;
    if (!root) return '#app がありません';
    var unknown = root.getAttribute('data-screen-unknown');
    if (unknown !== null) return '知らない画面名です: ' + unknown;
    var want = ctx.params && ctx.params.screen;
    var got = root.getAttribute('data-screen');
    if (want && got !== want) return '画面が違います: 求めた ' + want + '、出たのは ' + got;
    if (root.children.length === 0) return '#app が空です';
    return { ok: true, detail: got };
  });

  // 値の抜けを探す道具（M6 の T-612。回5 でエンジンが鍵を消したとき、mode の「能力の上限 undefined」と seniors の「上限 +NaN%」が、
  // どの自己テストにも落ちずに画面に出ていた）：画面の文字（textContent）と、文字を持つ属性（aria-label・title・alt）に
  // undefined・NaN・null・Infinity・[object …] が出ていれば、その場所の並び（なければ空）。画面の言葉に英字のこれらの語はない。
  // M6 の回22b（D-161 (4)）で全画面に共通の項目にした（下の「値の抜けがない」）。前に T-612 の画面（mode・created・seniors・howto）が
  // 同じ道具を呼んでいた画面ごとの項目は、共通の項目と同じものを見ていたので T-614c で消した
  var HOLE_WORDS = /\bundefined\b|\bNaN\b|\bnull\b|\bInfinity\b|\[object [A-Za-z]+\]/;
  ui.holeProblems = function (root) {
    var bad = [];
    if (!root) return ['#app がありません'];
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    for (var t = walker.nextNode(); t; t = walker.nextNode()) {
      if (HOLE_WORDS.test(t.nodeValue)) bad.push((t.parentNode && t.parentNode.tagName ? t.parentNode.tagName.toLowerCase() : '') + '「' + t.nodeValue.replace(/\s+/g, ' ').trim().slice(0, 30) + '」');
    }
    var nodes = root.querySelectorAll('[aria-label], [title], [alt]');
    var attrs = ['aria-label', 'title', 'alt'];
    for (var i = 0; i < nodes.length; i++) {
      for (var j = 0; j < attrs.length; j++) {
        var v = nodes[i].getAttribute(attrs[j]);
        if (v && HOLE_WORDS.test(v)) bad.push(nodes[i].tagName.toLowerCase() + ' の ' + attrs[j] + '「' + v.slice(0, 30) + '」');
      }
    }
    return bad;
  };
  // 自己テストの戻り値にする（なければ合格）
  ui.holeResult = function (root) {
    var bad = ui.holeProblems(root);
    return bad.length ? bad.slice(0, 5).join(' / ') + (bad.length > 5 ? ' ほか' + (bad.length - 5) + '件' : '') : { ok: true, detail: '抜けなし' };
  };
  ui.registerSelfTest('値の抜けがない（undefined・NaN など）', function (ctx) { return ui.holeResult(ctx.root); });

  // 高校を出たあとの言葉（T-727。D-198 (5)。docs/api.md 7節 E58）：「高4」以上の期の呼び方は、画面のどこにも（読み上げの文字も）出ない。
  // いまの級（[data-class]）は、高校を出たら「高校」（config.outlook.ladderLabels.highschool）にならない（道のりの済んだ段・経歴・成長型の表は別）
  var BAD_TERM = /高\s*(?:[4-9]|[1-9]\d)/;
  ui.schoolProblems = function (root, data) {
    var bad = [];
    if (!root) return ['#app がありません'];
    if (BAD_TERM.test(root.textContent)) bad.push('文字に「' + BAD_TERM.exec(root.textContent)[0] + '」');
    var nodes = root.querySelectorAll('[aria-label], [title], [alt]');
    for (var i = 0; i < nodes.length; i++) {
      ['aria-label', 'title', 'alt'].forEach(function (name) {
        var hit = BAD_TERM.exec(nodes[i].getAttribute(name) || '');
        if (hit) bad.push(nodes[i].tagName.toLowerCase() + ' の ' + name + ' に「' + hit[0] + '」');
      });
    }
    var config = Dopa.config;
    if (data && data.state && data.state.term >= config.career.highschoolTerms) {
      var school = config.outlook.ladderLabels.highschool;
      var cls = root.querySelectorAll('[data-class]');
      for (var j = 0; j < cls.length; j++) {
        if (cls[j].textContent.trim() === school) bad.push('高校を出たあとの級が「' + school + '」');
      }
    }
    return bad;
  };
  ui.registerSelfTest('高校を出たあとに「高4」と「高校」の級が出ない', function (ctx) {
    return listResult(ui.schoolProblems(ctx.root, ui.game && ui.game.current()), '出ていない');
  });

  ui.registerSelfTest('横スクロールなし', function () {
    var sw = document.documentElement.scrollWidth;
    var vw = window.innerWidth;
    return { ok: sw <= vw, detail: 'scrollWidth=' + sw + ' innerWidth=' + vw };
  });

  // 縦に1画面に収まっているかを調べ、問題の一覧を返す。
  // まず html の scrollHeight を表示領域の高さと比べる。画面の入れ物が高さを表示領域に合わせて
  // 中身を切る作り（overflow:hidden）だと、それだけでははみ出しが見えないので、
  // #app の中の要素の上端・下端も、#app の枠（と、表示領域から安全領域を除いた使える範囲。ui.area。T-701）と比べる。
  // .scroll（中だけが動く箱）と [data-allow-overflow] の中の要素は比べない（箱そのものは比べる）
  ui.fitProblems = function (root) {
    var bad = [];
    var html = document.documentElement;
    if (html.scrollHeight > window.innerHeight + EPSILON_PX) {
      bad.push('scrollHeight=' + html.scrollHeight + ' > innerHeight=' + window.innerHeight);
    }
    if (!root) return bad;
    var box = root.getBoundingClientRect();
    var style = getComputedStyle(root);
    var top = Math.max(ui.area().top, box.top + (parseFloat(style.borderTopWidth) || 0)) - EPSILON_PX;
    var bottom = Math.min(ui.area().bottom, box.bottom - (parseFloat(style.borderBottomWidth) || 0)) + EPSILON_PX;
    var nodes = root.querySelectorAll('*');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (node.parentElement && node.parentElement.closest('.scroll')) continue;
      if (node.closest('[data-allow-overflow]') || !isVisible(node)) continue;
      var r = node.getBoundingClientRect();
      if (r.bottom > bottom || r.top < top) {
        bad.push(describe(node) + ' 縦位置 ' + Math.round(r.top) + '〜' + Math.round(r.bottom) + '（枠 ' + Math.round(top) + '〜' + Math.round(bottom) + '）');
      }
    }
    return bad;
  };

  ui.registerSelfTest('縦に1画面に収まる', function (ctx) {
    var sh = document.documentElement.scrollHeight;
    var vh = window.innerHeight;
    var detail = 'scrollHeight=' + sh + ' innerHeight=' + vh;
    if (ctx.root && ctx.root.querySelector('[data-allow-scroll]')) return { ok: true, detail: detail + '（スクロール許可の画面）' };
    // 安全領域（T-701）：画面のいちばん上の部品が上の安全領域より下、主ボタンの下の端が下の安全領域より上、#app が表示領域より高くない
    var a = ui.area();
    var bad = ui.fitProblems(ctx.root);
    var tall = ctx.root.getBoundingClientRect().height;
    if (tall > a.view + EPSILON_PX) bad.unshift('#app の高さ ' + Math.round(tall) + ' > 表示領域 ' + a.view);
    for (var n of ctx.root.querySelectorAll('#app > * > *')) {
      var r = n.getBoundingClientRect();
      if (isVisible(n) && r.top < a.top - EPSILON_PX) bad.unshift(describe(n) + ' の上の端 ' + Math.round(r.top) + ' が上の安全領域（' + a.top + '）にかかっています');
    }
    var p = ctx.root.querySelector('[data-primary]');
    var low = p ? p.getBoundingClientRect().bottom : 0;
    if (low > a.bottom + EPSILON_PX) bad.unshift('主ボタンの下の端 ' + Math.round(low) + ' が下の安全領域（' + a.bottom + ' から下）にかかっています');
    return listResult(bad, detail + '、要素はすべて #app の枠の中、使える範囲 ' + a.top + '〜' + a.bottom);
  });

  ui.registerSelfTest('はみ出しなし', function (ctx) {
    var root = ctx.root;
    var box = root.getBoundingClientRect();
    var left = Math.max(0, box.left) - EPSILON_PX;
    var right = Math.min(window.innerWidth, box.right) + EPSILON_PX;
    var bad = [];
    var nodes = root.querySelectorAll('*');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (node.closest('[data-allow-overflow]') || !isVisible(node)) continue;
      var r = node.getBoundingClientRect();
      if (r.left < left || r.right > right) {
        bad.push(describe(node) + ' 横位置 ' + Math.round(r.left) + '〜' + Math.round(r.right));
        continue;
      }
      // 中身（文字など）が要素の幅に収まっていない（名前を「…」で省いたものは除く）
      if (node instanceof HTMLElement && node.clientWidth > 0 && node.scrollWidth > node.clientWidth + EPSILON_PX && !nameClipped(node)) {
        bad.push(describe(node) + ' 中身の幅 ' + node.scrollWidth + ' > ' + node.clientWidth);
      }
    }
    return listResult(bad, '枠 ' + Math.round(box.left) + '〜' + Math.round(box.right));
  });

  // 小さな枠の選手の名前（[data-name="clip"]）を末尾の「…」で省いている（入れ物の中に収めている）か。
  // 大きな見出し（fit）は全部を見せる約束なので、省いていたら問題として数える
  function nameClipped(node) {
    if (node.getAttribute('data-name') !== 'clip') return false;
    var cs = getComputedStyle(node);
    return cs.textOverflow === 'ellipsis' && cs.overflowX !== 'visible';
  }

  // 折れているか：行の箱が2つ以上ある（インライン）か、中身の高さ（枠と余白を除く）が1行分（line-height。normal は字の大きさの
  // 1.25倍とみなす）の LINE_SLACK 倍を超える。折れていれば「高さ Npx（1行 Mpx）」、折れていなければ ''
  function broken(node, cs) {
    var line = parseFloat(cs.lineHeight);
    if (!isFinite(line)) line = (parseFloat(cs.fontSize) || 16) * 1.25;
    var inner = node.getBoundingClientRect().height;
    ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].forEach(function (k) { inner -= parseFloat(cs[k]) || 0; });
    var boxes = cs.display === 'inline' ? node.getClientRects().length : 1;
    return boxes > 1 || inner > line * LINE_SLACK + EPSILON_PX ? ' 高さ ' + Math.round(inner) + 'px（1行 ' + Math.round(line) + 'px）' : '';
  }

  // 名前の折れ（?name=long の見本で確かめる。docs/api.md 9節）：[data-name] の要素のうち、2行以上になっているもの・
  // 枠（親の要素）からはみ出しているもの・中身が要素の幅に収まっていないもの（「…」で省いたものは除く）の一覧
  ui.nameFitProblems = function (root) {
    var bad = [];
    var nodes = root ? root.querySelectorAll('[data-name]') : [];
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (!isVisible(node)) continue;
      var cs = getComputedStyle(node);
      var b = broken(node, cs);
      if (b) bad.push(describe(node) + ' 2行' + b);
      var r = node.getBoundingClientRect();
      var box = node.parentElement.getBoundingClientRect();
      if (r.left < box.left - EPSILON_PX || r.right > box.right + EPSILON_PX) bad.push(describe(node) + ' 枠の外');
      else if (cs.display !== 'inline' && node.scrollWidth > node.clientWidth + EPSILON_PX && !nameClipped(node)) {
        bad.push(describe(node) + ' 中身の幅 ' + node.scrollWidth + ' > ' + node.clientWidth);
      }
    }
    return bad;
  };

  ui.registerSelfTest('名前が1行で枠に収まる', function (ctx) {
    var n = ctx.root ? ctx.root.querySelectorAll('[data-name]').length : 0;
    return listResult(ui.nameFitProblems(ctx.root), n + '個');
  });

  // 1行で見せるべき文字（能力名など。目印は data-nowrap）が折り返していないかを調べ、問題の一覧を返す。
  // 「はみ出しなし」は枠の外に出たものしか見つけられず、狭い枠で1文字ずつ折れた崩れを見逃すので、別に調べる。
  // 折れたかどうかは broken（上）
  var NOWRAP_SELECTOR = '[data-nowrap]';
  var LINE_SLACK = 1.5;
  ui.nowrapProblems = function (root) {
    var bad = [];
    if (!root) return bad;
    var nodes = root.querySelectorAll(NOWRAP_SELECTOR);
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (!isVisible(node)) continue;
      var b = broken(node, getComputedStyle(node));
      if (b) bad.push(describe(node) + b);
    }
    return bad;
  };

  // 説明の文の折れない箱（T-410。Dopa.ui.parts.phrases の .phrase と、その中の語のまとまりの小箱 .phrase-word）が、
  // 箱の中で2行以上に折れていないかを調べ、問題の一覧を返す（ふつうの検査ではなく、画面ごとの自己テストが呼ぶ。howto・sim・gym・seniors・protest・injury から）。
  // 箱が1行の幅（箱を入れている欄の中身の幅）より長いときは、箱の中で折れてよいので数えない。長さは、同じ字の形で1行に並べた
  // 幅を測って決める（測るための span を一時的に置いて、すぐ外す）。箱が inline-block でない（CSS が効いていない）のも問題。
  // 行を詰める形（.phrases-fill。T-411。gym・protest から）では、読点・句点の箱は折れてよい（display: inline であることだけを見る）。
  // 返す：{ bad: [...], boxes: 調べた箱の数, long: 1行より長くて数えなかった箱の数 }
  function lineBox(node) {
    var cur = node.parentElement;
    while (cur && cur.closest && (cur.classList.contains('phrase') || cur.classList.contains('phrase-word') || cur.classList.contains('phrases') || getComputedStyle(cur).display === 'inline')) cur = cur.parentElement;
    return cur;
  }

  function contentWidth(box) {
    var cs = getComputedStyle(box);
    return box.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
  }

  function oneLineWidth(node, cs) {
    var probe = node.ownerDocument.createElement('span');
    probe.textContent = node.textContent;
    probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;display:inline-block;max-width:none';
    probe.style.font = cs.font;
    probe.style.letterSpacing = cs.letterSpacing;
    node.parentElement.appendChild(probe);
    var w = probe.getBoundingClientRect().width;
    probe.parentElement.removeChild(probe);
    return w;
  }

  // 2つの箱（getBoundingClientRect の結果）が同じ行にあるか。縦の重なりが、低いほうの箱の高さの半分より大きければ同じ行とみなす。
  // 上端（top）の差では比べない：inline（いまの値 .ij-now など）と inline-block（.phrase-word）は同じ行でも上端がずれ、そのずれが
  // ブラウザで違う（T-412 の差し戻し：WebKit 1.42px、Chromium 1.00px。上端の差を EPSILON_PX と比べると WebKit で別の行と読んだ）。
  // 次の行の箱は上端が1行分（line-height）下がり、重なりはほとんど残らないので、ずれの大きさに左右されずに分けられる
  function sameLine(a, b) {
    var overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return overlap > Math.min(a.height, b.height) / 2;
  }

  function isFill(node) {
    var ph = node.closest('.phrases');
    return !!(ph && ph.classList.contains('phrases-fill'));
  }

  ui.phraseProblems = function (root) {
    var out = { bad: [], boxes: 0, long: 0 };
    if (!root) return out;
    var nodes = root.querySelectorAll('.phrase, .phrase-word');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      // 行を詰める形（.phrases-fill。T-411）の読点・句点の箱は、折れてよい箱（display: inline）。折れない箱はその中の小箱だけ
      if (isFill(node) && node.classList.contains('phrase')) {
        if (getComputedStyle(node).display !== 'inline') out.bad.push(describe(node) + ' 行を詰める形なのに display が ' + getComputedStyle(node).display);
        continue;
      }
      if (!isVisible(node)) continue;
      out.boxes += 1;
      var cs = getComputedStyle(node);
      if (cs.display !== 'inline-block') {
        out.bad.push(describe(node) + ' display が ' + cs.display);
        continue;
      }
      var b = broken(node, cs);
      if (!b) continue;
      var box = lineBox(node);
      var room = box ? contentWidth(box) : Infinity;
      if (oneLineWidth(node, cs) > room - EPSILON_PX) {
        out.long += 1;
        continue;
      }
      out.bad.push(describe(node) + ' 箱の中で折れた' + b);
    }
    return out;
  };

  // 説明の文の折れない箱が、行の手前で早く折れていないか（T-411。持ち越しの4：WebKit で説明の文が欄の幅より手前で折れて右が余った）。
  // 文（.phrases）ごとに、折れない箱を並びの順に見て（行が変わったかは sameLine で比べる）、行の頭に来た箱が、1つ前の行の残りに入ったはずなのに次の行へ回っていたら問題。
  // 折れない箱は、ふつうの形では読点・句点の箱（.phrase）、行を詰める形（.phrases-fill）では語のまとまりの小箱（.phrase-word）。
  // 箱の中で折れた長い箱（1行の幅より長い）は、行の頭に回ってよいので数えない。行の幅は、文を入れている欄の中身の幅（lineBox）。
  // 返す：{ bad: [...], texts: 調べた文の数, breaks: 見た行の折れの数 }
  ui.phraseFillProblems = function (root) {
    var out = { bad: [], texts: 0, breaks: 0 };
    if (!root) return out;
    var texts = root.querySelectorAll('.phrases');
    for (var i = 0; i < texts.length; i++) {
      var ph = texts[i];
      if (!isVisible(ph)) continue;
      out.texts += 1;
      var box = lineBox(ph);
      if (!box) continue;
      var room = contentWidth(box);
      var fill = ph.classList.contains('phrases-fill');
      var units = fill ? ph.querySelectorAll('.phrase-word') : ph.querySelectorAll('.phrases > .phrase');
      var prev = null;
      var lineLeft = 0;
      for (var k = 0; k < units.length; k++) {
        var r = units[k].getBoundingClientRect();
        if (!prev) {
          lineLeft = r.left;
        } else if (!sameLine(r, prev)) {
          out.breaks += 1;
          var single = !broken(units[k], getComputedStyle(units[k]));
          if (single && prev.right - lineLeft + r.width <= room - EPSILON_PX) {
            out.bad.push(describe(units[k]) + ' 前の行に入るのに次の行へ（前の行 ' + Math.round(prev.right - lineLeft) + 'px＋箱 ' + Math.round(r.width) + 'px ≦ 欄 ' + Math.round(room) + 'px）');
          }
          lineLeft = r.left;
        }
        prev = r;
      }
    }
    return out;
  };

  // 説明の文（sel に当たる要素）が行を詰める形の折れない箱（phrases-fill。文のまま）で、語のまとまりの小箱の中で折れていないか
  // （T-506。WebKit で語の途中で折れていた gymrank・classchange の文）。問題の文か ui.ok。この2画面の文は text-wrap: pretty で
  // 最後の行を短くしないように、わざと行の手前で折る（前からの見た目）ので、phraseFillProblems（早く折れたか）は見ない
  // T-506b（D-174 (3)）で、入れ物の中の文が語のまとまりの小箱（.phrase-word）に分かれていることも見る：外側だけ phrases-fill で
  // 中が素の文字のとき、1つの小箱に文をまるごと入れたときに通さない。小箱をつなぐと文のままで、小箱の分け方が分け方の決まり
  // （Dopa.ui.parts.phrases が同じ文から作る小箱。数の前で分けない形〔joinNumbers〕も認める）と同じであること。
  // 小箱が1つだけの文は、決まりで分けても1つになる短い文のときだけよい
  function wordSplit(node) {
    return Array.prototype.map.call(node.querySelectorAll('.phrase-word'), function (w) { return w.textContent; });
  }
  function wordCoverage(ph) {
    var got = wordSplit(ph);
    if (!got.length) return '語の小箱（phrase-word）がない文';
    if (got.join('') !== ph.textContent) return '語の小箱の外に字がある文';
    var parts = Dopa.ui.parts;
    var plain = wordSplit(parts.phrases(ph.textContent)).join('|');
    var joined = wordSplit(parts.phrases(ph.textContent, null, { joinNumbers: true })).join('|');
    var g = got.join('|');
    if (g !== plain && g !== joined) return '語の小箱の分け方が決まりと違う文（' + got.length + '個。決まりでは ' + plain.split('|').length + '個）';
    return '';
  }

  // ui.phraseText（T-506c）：同じ確かめの、ふつうの形（読点・句点の箱のあいだで折る。phrases-fill を付けない）の文の向け。
  // 短い1行（book の0人の文の各行）に使う。入れ物の中の文が1つの .phrases（行を詰める形でない）で、語の小箱の分け方が決まりと同じか
  function phraseCheck(root, sel, fill) {
    var texts = root.querySelectorAll(sel);
    if (!texts.length) return '説明の文がありません：' + sel;
    var words = 0;
    for (var i = 0; i < texts.length; i++) {
      var ph = texts[i].querySelector('.phrases');
      var form = fill ? ph && ph.classList.contains('phrases-fill') : ph && !ph.classList.contains('phrases-fill');
      if (!ph || !form || ph.textContent !== texts[i].textContent) return (fill ? '折れない箱（phrases-fill）でない文：' : '折れない箱（phrases のふつうの形）でない文：') + ui.textOf(texts[i]).slice(0, 20);
      var cov = wordCoverage(ph);
      if (cov) return cov + '：' + ui.textOf(texts[i]).slice(0, 20);
      words += ph.querySelectorAll('.phrase-word').length;
    }
    var r = ui.phraseProblems(root);
    if (r.bad.length) return r.bad.slice(0, 3).join(' / ');
    return ui.ok('文' + texts.length + '・小箱' + words + '・箱' + r.boxes + '（1行より長い箱 ' + r.long + '）');
  }
  ui.phraseFill = function (root, sel) { return phraseCheck(root, sel, true); };
  ui.phraseText = function (root, sel) { return phraseCheck(root, sel, false); };

  // ui.phraseArmed（T-506d）：2回押しのボタン（button[data-confirm]）を1つずつ押して構え、替わった注意の文（noteSel。data-armed-text）も
  // check（ui.phraseFill か ui.phraseText）に合格するかを見る。見たあとは押す前に戻す（文の中身・文とボタンの構えの印）。
  // もう構えてあるボタンは押すと先へ進むので、押す前に全部のボタンの構えの印を外す（titlechoice:confirm）。問題の文か ui.ok
  ui.phraseArmed = function (root, noteSel, check) {
    var note = root.querySelector(noteSel);
    var buttons = Array.prototype.slice.call(root.querySelectorAll('button[data-confirm]'));
    if (!note || !buttons.length) return ui.ok('2回押しなし');
    var keep = Array.prototype.slice.call(note.childNodes);
    var keepText = note.hasAttribute('data-armed-text');
    var keepArmed = buttons.filter(function (b) { return b.hasAttribute('data-armed'); });
    var bad = '';
    var seen = [];
    for (var i = 0; i < buttons.length && !bad; i++) {
      buttons.forEach(function (b) { b.removeAttribute('data-armed'); });
      note.removeAttribute('data-armed-text');
      buttons[i].click();
      var name = ui.textOf(buttons[i]);
      if (!note.hasAttribute('data-armed-text')) { bad = name + 'を1回押しても注意の文が替わりません'; break; }
      var r = check(root, noteSel);
      if (typeof r === 'string') bad = name + 'で構えたとき：' + r;
      else seen.push(name + ' ' + r.detail);
    }
    buttons.forEach(function (b) { b.removeAttribute('data-armed'); });
    keepArmed.forEach(function (b) { b.setAttribute('data-armed', ''); });
    note.replaceChildren.apply(note, keep);
    if (keepText) note.setAttribute('data-armed-text', '');
    else note.removeAttribute('data-armed-text');
    return bad || ui.ok('構えたとき ' + seen.join('／'));
  };

  // いくつかの確かめ（関数の並び）を順に回し、最初の問題の文か、合格の detail をつないだ ui.ok を返す（T-506d）
  ui.allOk = function (checks) {
    var details = [];
    for (var i = 0; i < checks.length; i++) {
      var r = checks[i]();
      if (typeof r === 'string') return r;
      if (r && r.detail) details.push(r.detail);
    }
    return ui.ok(details.join('／'));
  };

  // 文の終わりに置いた折れない箱（目印 data-phrase-tail。T-412：protest の注意の文の括弧書き「（名鑑に残る）」、injury の回復力の
  // 1行のいまの値「（いま A 72）」）が、前の行の残りに入るのに次の行へ回っていないか。文の本体（1つ前の兄弟の要素。<wbr> は飛ばす）の
  // 最後の字の行と、箱の行が違う（sameLine で比べる）ときに、前の行の使った幅（その行のいちばん左の小箱から最後の小箱の右端まで。中寄せの文でも測れる）
  // ＋箱の幅が、欄の中身の幅（lineBox）に入るなら問題。箱そのものが2行に折れているときは数えない（行の頭に回ってよい）。
  // 返す：{ bad: [...], tails: 調べた箱の数, wrapped: 次の行に回っていた箱の数 }
  ui.phraseTailProblems = function (root) {
    var out = { bad: [], tails: 0, wrapped: 0 };
    if (!root) return out;
    var tails = root.querySelectorAll('[data-phrase-tail]');
    for (var i = 0; i < tails.length; i++) {
      var tail = tails[i];
      if (!isVisible(tail)) continue;
      out.tails += 1;
      var prev = tail.previousElementSibling;
      while (prev && prev.tagName === 'WBR') prev = prev.previousElementSibling;
      if (!prev) {
        out.bad.push(describe(tail) + ' 前に文の本体がない');
        continue;
      }
      var words = prev.querySelectorAll('.phrase-word');
      var rects = words.length ? Array.prototype.map.call(words, function (w) { return w.getBoundingClientRect(); }) : Array.prototype.slice.call(prev.getClientRects());
      if (!rects.length) continue;
      var last = rects[rects.length - 1];
      var t = tail.getBoundingClientRect();
      if (sameLine(t, last)) continue;
      out.wrapped += 1;
      if (broken(tail, getComputedStyle(tail))) continue;
      var lineLeft = last.left;
      rects.forEach(function (r) { if (sameLine(r, last) && r.left < lineLeft) lineLeft = r.left; });
      var box = lineBox(tail);
      if (!box) continue;
      var room = contentWidth(box);
      if (last.right - lineLeft + t.width <= room - EPSILON_PX) {
        out.bad.push(describe(tail) + ' 前の行に入るのに次の行へ（前の行 ' + Math.round(last.right - lineLeft) + 'px＋箱 ' + Math.round(t.width) + 'px ≦ 欄 ' + Math.round(room) + 'px）');
      }
    }
    return out;
  };

  ui.registerSelfTest('1行の文字が折れていない', function (ctx) {
    var count = ctx.root ? ctx.root.querySelectorAll(NOWRAP_SELECTOR).length : 0;
    return listResult(ui.nowrapProblems(ctx.root), count + '個');
  });

  // 企画書 V1：いちばん下のボタンは「2回押しの確かめが要らない、その画面でふつうに進むボタン」。
  // 片手でスマホの下を連打していると最下段を踏むので、そこに引退・勇退・返上・削除のような取り返せない行動を置かない。
  //
  // 数え方：いまの画面の、表示領域に入っていて押せるボタンのうち、いちばん下の行にあるものを見る
  // （スクロールする箱の中のカードは、表示領域からはみ出していれば見ない）。それが2回押しのボタン（[data-confirm]）なら問題。
  // ただし、その画面の主ボタン（[data-primary]）自身の確かめは数えない。
  // 2回押しのボタンには必ず [data-confirm] を付ける
  var BTN_SELECTOR = 'button, [role="button"]';

  // 箱（box。node の祖先）が node を切るか（T-217）。箱の overflow-y が visible なら切らない。
  // node から箱まで祖先をたどり、position:fixed があれば切られない（表示領域が基準）。position:absolute なら、基準の祖先
  // （position が static でないいちばん近い祖先）が箱そのものか箱の中にあるときだけ切られ（box.contains は箱そのものも真）、
  // その祖先からたどり直す
  function clippedBy(node, box) {
    if (getComputedStyle(box).overflowY === 'visible') return false;
    var cur = node;
    while (cur && cur !== box) {
      var pos = getComputedStyle(cur).position;
      if (pos === 'fixed') return false;
      if (pos === 'absolute') {
        var base = cur.parentElement;
        while (base && getComputedStyle(base).position === 'static') base = base.parentElement;
        if (!base || !box.contains(base)) return false;
        cur = base;
        continue;
      }
      cur = cur.parentElement;
    }
    return cur === box;
  }

  ui.bottomActionProblems = function (root) {
    var bad = [];
    if (!root) return bad;
    var nodes = root.querySelectorAll(BTN_SELECTOR);
    var lowest = null;
    var list = [];
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (!isVisible(node) || node.disabled || node.getAttribute('aria-disabled') === 'true') continue;
      var r = node.getBoundingClientRect();
      // 画面に出ていない（スクロールする箱の中で切れている）ボタンは、指が届く「いちばん下」ではない
      if (r.bottom > window.innerHeight + EPSILON_PX || r.top < -EPSILON_PX) continue;
      // 中だけが縦に動く箱（.scroll）の中のボタンは、箱の枠で切って見る（T-216）。箱の外にはみ出して隠れている部分は
      // 指が届かない（箱の下の主ボタンの裏にある）。全部が箱の外なら見ない。一部が見えていれば、見えている部分の下端で比べる。
      // 切るのは、箱が本当に中身を切っているときだけ（T-217）：箱の計算された overflow-y が visible でなく（.scroll は目印のクラスで、
      // overflow は各画面の CSS が持つ）、ボタンが箱の切る範囲に入っている（position:fixed のもの、箱の外の祖先を基準にした
      // position:absolute のものは、箱に切られない。clippedBy）
      var bottom = r.bottom;
      var hidden = false;
      for (var box = node.parentElement ? node.parentElement.closest('.scroll') : null; box; box = box.parentElement ? box.parentElement.closest('.scroll') : null) {
        if (!clippedBy(node, box)) continue;
        var b = box.getBoundingClientRect();
        if (r.top >= b.bottom - EPSILON_PX || r.bottom <= b.top + EPSILON_PX) { hidden = true; break; }
        if (b.bottom < bottom) bottom = b.bottom;
      }
      if (hidden) continue;
      list.push({ node: node, bottom: bottom });
      if (lowest === null || bottom > lowest) lowest = bottom;
    }
    if (lowest === null) return bad;
    list.forEach(function (x) {
      if (x.bottom < lowest - EPSILON_PX) return; // いちばん下の行だけを見る
      if (!x.node.hasAttribute('data-confirm')) return;
      if (x.node.hasAttribute('data-primary')) return; // 主ボタン自身の確かめ
      bad.push('いちばん下が2回押しのボタン: ' + describe(x.node));
    });
    return bad;
  };

  // 「前回」の印（T-309。weight・seniors・gym の画面の自己テストが使う。全画面に共通の項目ではない）。
  // cards：カードの要素の配列、keyOf(card)：カードのキー、want：印があるべきキーの配列（画面の自己テストが data.last と view から作る）。
  // 印のあるカード（[data-last]）が want とちょうど同じか、印のカードに札（[data-last-mark]、文字は「前回」）が1つだけあり、
  // 印のないカードに札がないか、印のカードが選んだ状態・構えた状態（[data-selected]・[data-armed]・aria-pressed="true"）でないか、
  // 札がカードの左右の内側にあり、ほかのカードとも others（列の見出しなど）とも重ならないか、札の上端と1つ前のカードの下端の
  // あいだのすき間が0より大きいか（T-413）。問題の一覧を返す
  ui.lastMarkProblems = function (cards, keyOf, want, others) {
    var bad = [];
    var got = [];
    var marks = [];
    cards.forEach(function (card) {
      var key = keyOf(card);
      var marked = card.hasAttribute('data-last');
      var inner = card.querySelectorAll('[data-last-mark]');
      if (marked) got.push(key);
      if (marked !== (inner.length > 0)) bad.push(key + ' の印（data-last）と札の有無が合いません');
      if (inner.length > 1) bad.push(key + ' に札が ' + inner.length + '個');
      if (!marked) return;
      var mark = inner[0];
      if (mark && (mark.textContent || '').trim() !== '前回') bad.push(key + ' の札の文字が「' + (mark.textContent || '').trim() + '」');
      if (card.hasAttribute('data-selected') || card.hasAttribute('data-armed') || card.getAttribute('aria-pressed') === 'true') bad.push(key + ' が選んだ状態か構えた状態です');
      if (mark) marks.push({ key: key, card: card, mark: mark });
    });
    if (got.slice().sort().join(',') !== want.slice().sort().join(',')) bad.push('印のカードが [' + got.join(',') + ']（狙いは [' + want.join(',') + ']）');
    var hit = function (a, b) {
      return a.left < b.right - EPSILON_PX && b.left < a.right - EPSILON_PX && a.top < b.bottom - EPSILON_PX && b.top < a.bottom - EPSILON_PX;
    };
    marks.forEach(function (m) {
      var r = m.mark.getBoundingClientRect();
      var c = m.card.getBoundingClientRect();
      if (!isVisible(m.mark) || r.width <= 0) bad.push(m.key + ' の札が見えません');
      if (r.left < c.left - EPSILON_PX || r.right > c.right + EPSILON_PX) bad.push(m.key + ' の札がカードの左右からはみ出しています');
      cards.concat(others || []).forEach(function (o) {
        if (o === m.card || o.contains(m.mark) || !isVisible(o)) return;
        if (hit(r, o.getBoundingClientRect())) bad.push(m.key + ' の札が ' + describe(o) + ' に重なっています');
      });
      // 札の上端と1つ前のカード（札の上にあって、札と左右が重なるカード）の下端のあいだにすき間がある（T-413。持ち越しの14。
      // weight・gym は札のあるカードの上に余白 --last-mark-room を足す。D-100 (9) の案(a)。seniors の札は行の右端なのでいつも離れている）
      cards.forEach(function (o) {
        if (o === m.card || !isVisible(o)) return;
        var b = o.getBoundingClientRect();
        if (b.left >= r.right - EPSILON_PX || r.left >= b.right - EPSILON_PX) return; // 左右が重ならない（横に並ぶカード）
        if (b.top >= r.top) return; // 札より下のカード
        if (!(r.top - b.bottom > 0)) bad.push(m.key + ' の札の上端と1つ前のカード ' + describe(o) + ' の下端のすき間が ' + Math.round((r.top - b.bottom) * 10) / 10 + 'px（0より大きく）');
      });
      // カードの中身（札のほかの子）とも重ならない
      Array.prototype.forEach.call(m.card.querySelectorAll('*'), function (n) {
        if (n === m.mark || m.mark.contains(n) || n.contains(m.mark) || !isVisible(n)) return;
        if (!(n.firstChild && n.firstChild.nodeType === 3 && n.firstChild.nodeValue.trim())) return; // 文字を持つ要素だけ
        if (hit(r, n.getBoundingClientRect())) bad.push(m.key + ' の札が ' + describe(n) + ' に重なっています');
      });
    });
    return bad;
  };

  ui.registerSelfTest('いちばん下のボタンが主ボタン（V1）', function (ctx) {
    var problems = ui.bottomActionProblems(ctx.root);
    if (problems.length) return listResult(problems, '');
    var nodes = ctx.root ? ctx.root.querySelectorAll(BTN_SELECTOR) : [];
    var low = null;
    for (var i = 0; i < nodes.length; i++) {
      if (!isVisible(nodes[i]) || nodes[i].disabled) continue;
      var r = nodes[i].getBoundingClientRect();
      if (r.bottom > window.innerHeight + EPSILON_PX || r.top < -EPSILON_PX) continue;
      if (low === null || r.bottom > low.bottom) low = { bottom: r.bottom, node: nodes[i] };
    }
    return { ok: true, detail: low ? 'いちばん下は「' + (low.node.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 20) + '」' : 'ボタンなし' };
  });

  ui.registerSelfTest('タップ領域が最小値以上', function (ctx) {
    var min = tapMin();
    if (min === null) return 'CSS 変数 --tap-min が読めません';
    var sel = 'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [data-tap]';
    var nodes = ctx.root.querySelectorAll(sel);
    var bad = [];
    var count = 0;
    for (var i = 0; i < nodes.length; i++) {
      if (!isVisible(nodes[i])) continue;
      count++;
      var r = nodes[i].getBoundingClientRect();
      if (r.width + EPSILON_PX < min || r.height + EPSILON_PX < min) {
        bad.push(describe(nodes[i]) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
      }
    }
    return listResult(bad, count + '個、最小 ' + min + 'px');
  });

  // 文字の大きさ（企画書 U6）：最小は CSS の --fs-min（12px）。じかに文字を持つ見えている要素を全部見る
  function fsMin() {
    var v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs-min'));
    return isFinite(v) && v > 0 ? v : null;
  }

  ui.registerSelfTest('文字が最小の大きさ以上（U6）', function (ctx) {
    var min = fsMin();
    if (min === null) return 'CSS 変数 --fs-min が読めません';
    var nodes = ctx.root.querySelectorAll('*');
    var bad = [];
    var count = 0;
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      var hasText = false;
      for (var c = node.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3 && c.nodeValue.trim()) { hasText = true; break; }
      }
      if (!hasText || !isVisible(node)) continue;
      count++;
      var size = parseFloat(getComputedStyle(node).fontSize);
      if (size + 0.01 < min) bad.push(describe(node) + ' ' + size + 'px');
    }
    return listResult(bad, count + '個、最小 ' + min + 'px');
  });

  // 主ボタン（企画書 V1、docs/backlog.md M2 の K7）：どの画面にも、ふつうに進む主ボタン（[data-primary]）がちょうど1つある。
  // 0個だと進み方がわからず、2個以上だと「主ボタンを押し続ければ先へ進める」（流れのテストの前提）が崩れる。見えているものを数える
  ui.registerSelfTest('主ボタンがちょうど1つある', function (ctx) {
    var nodes = ctx.root ? ctx.root.querySelectorAll('[data-primary]') : [];
    var shown = [];
    for (var i = 0; i < nodes.length; i++) if (isVisible(nodes[i])) shown.push(nodes[i]);
    if (shown.length === 1) return { ok: true, detail: describe(shown[0]) };
    return { ok: false, detail: '見えている主ボタンが ' + shown.length + '個' + (shown.length ? ': ' + shown.slice(0, MAX_LISTED).map(describe).join(' / ') : '') };
  });

  // ラベルと項目名の文字の大きさ（企画書 U6「ラベルと項目名は13px以上」）：最小は CSS の --fs-label（13px）。
  // 目印は data-label（能力名、カードの見出し、項目名など。src/ui/parts.js）。ボタン（button と [role="button"]）の文字は
  // 目印がなくてもラベルとして見る。目印の要素とその子孫のうち、じかに文字を持つ見えている要素を全部見る
  var LABEL_SELECTOR = '[data-label], button, [role="button"]';
  function fsLabel() {
    var v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs-label'));
    return isFinite(v) && v > 0 ? v : null;
  }

  function hasOwnText(node) {
    for (var c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3 && c.nodeValue.trim()) return true;
    }
    return false;
  }

  ui.labelSizeProblems = function (root, min) {
    var bad = [];
    var seen = [];
    var marks = root ? root.querySelectorAll(LABEL_SELECTOR) : [];
    for (var i = 0; i < marks.length; i++) {
      var group = [marks[i]].concat(Array.prototype.slice.call(marks[i].querySelectorAll('*')));
      for (var j = 0; j < group.length; j++) {
        var node = group[j];
        if (seen.indexOf(node) >= 0) continue;
        seen.push(node);
        if (!hasOwnText(node) || !isVisible(node)) continue;
        var size = parseFloat(getComputedStyle(node).fontSize);
        if (size + 0.01 < min) bad.push(describe(node) + ' ' + size + 'px');
      }
    }
    return { bad: bad, count: seen.filter(function (n) { return hasOwnText(n) && isVisible(n); }).length };
  };

  ui.registerSelfTest('ラベルと項目名が13px以上（U6）', function (ctx) {
    var min = fsLabel();
    if (min === null) return 'CSS 変数 --fs-label が読めません';
    var r = ui.labelSizeProblems(ctx.root, min);
    return listResult(r.bad, r.count + '個、最小 ' + min + 'px');
  });

  // ---- 縦の空き（T-513。ユーザーの意見 D-138 (2)「画面が上に寄りすぎて、全体がスカスカに見える」。D-139 (e)・D-140 (5)）----
  // 縦に長い画面（高さ VGAP_FROM 以上）で、画面の中のいちばん大きい縦の空き（何も描かれていない横の帯の高さ）が、
  // 画面の高さの上限の割合以下か。上限は下の表 VGAP_LIMITS（画面の名前 → 割合）。表にない画面は既定の VGAP_DEFAULT（20%）で検査する
  // （T-516b。あとで足す画面も既定で検査される）。外す画面（上限を決めない。合格として「対象外」）は VGAP_SKIP の5つだけ：
  // 中が縦に動く result・book・howto・sim と、ロゴの title（D-140 (5)）。満たせない画面は上限を緩めずに報告する。
  //
  // 測り方（ui.verticalGaps）：#app の中の見えている要素のうち、描かれているものの縦の範囲を集め、表示領域の上端から
  // 下端（どちらも安全領域を除く。ui.area）までのうち、どれにも覆われていない帯を空きとして数える（上端の上・下端の下の空きも数える）。描かれているもの：
  //   - 自分の文字（空白でない文字の子）を持つ要素、svg・img・canvas・input・button などの置き換えの要素 → 要素の箱
  //   - 地の色か地の絵（background-color が透明でない・background-image がある）を持つ要素 → 要素の箱
  //   - 枠の線：左右どちらかの線があれば箱の高さ全部、上の線・下の線はその線の太さだけ
  // #app そのもの（画面の地）は数えない。#app の直下の画面の入れ物（.nt・.fi・.pr など）の地の色・地の絵も、画面の地なので数えない
  // （T-514。知らせの画面の入れ物は画面いっぱいの地の絵〔.nt-promote の放射のグラデーション〕を持つので、数えると空きがいつも0になり、
  // 検査が何も見なくなる。入れ物の文字と線は数える）。見えていないもの（hidden・display:none・visibility:hidden・大きさ0）も数えない。
  // 影（box-shadow）・疑似要素（::before・::after）・outline は数えない（地や線のない入れ物が広がっただけでは空きは埋まらない）
  // 背景の飾り（下の表 VGAP_DECOR に名前を書いた要素）の地の色・地の絵も数えない（T-518）
  var VGAP_FROM = 700;
  var VGAP_LIMITS = {
    practice: 0.15,
    // T-514（D-140 (5)）
    fight: 0.15,
    promote: 0.2,
    // T-515a（D-140 (5)。知らせの画面）
    protest: 0.2,
    milestone: 0.2,
    injury: 0.2,
    gymrank: 0.2,
    honor: 0.2,
    // T-515b（D-140 (5)。知らせの画面の残りと階級の変更）
    transfer: 0.2,
    advice: 0.2,
    titlechoice: 0.2,
    classchange: 0.2,
    // T-516a・T-516b（D-140 (5)。選ぶ画面。ロゴの title は外したまま。seniors は中が縦に動く箱を持つが、検査する）
    mode: 0.2,
    create: 0.2,
    created: 0.2,
    weight: 0.2,
    seniors: 0.2,
    gym: 0.2,
  };
  // 表にない画面の上限（T-516b）と、上限を決めない画面（名前で書いた5つだけ。広く外さない）
  var VGAP_DEFAULT = 0.2;
  var VGAP_SKIP = ['result', 'book', 'howto', 'sim', 'title'];
  // 縦の空きの検査から外す、演出の途中の見本（'画面:見本' の名前で並べる。D-141）。
  // どれも演出の途中で、決まり（fight:rounds は T-402・D-109、promote:rise は T-409、protest:reveal と gymrank:announce は
  // T-515a・D-167。札のあとに出る項目〔data-fx-pending〕）どおり、これから出る中身を
  // visibility で伏せたまま場所を取っている。伏せた中身は描かれていないので空きに数えられるが、演出が終われば埋まる。
  // 外すのはここに名前を書いた見本だけ（印や条件で広く外さない）。同じ画面の落ち着いた見本（fight・promote など）は上限のまま検査する。
  // 外した見本も空きは測り、結果に「対象外（演出の途中）」として値を出す（合格として扱う）
  // honor:walk は T-518（D-168 (2)。花道の演出の途中で、通算の記録の後ろの半分を伏せている）
  var VGAP_MID_EFFECT = ['fight:rounds', 'promote:rise', 'protest:reveal', 'gymrank:announce', 'honor:walk'];
  // 地の色・地の絵を塗りと数えない背景の飾り（T-518。D-168 (2)）。勇退の花道の入れ物 .hn-walk と、その中の光の道 .hn-aisle と
  // 花びら .hn-petal（中身の後ろに敷く絵で、数えると空きがいつも0になり、検査が何も見なくなる）。名前で書いた要素だけ
  // （印や条件で広く外さない）。飾りの文字と枠の線は今までどおり数える
  var VGAP_DECOR = ['.hn-walk', '.hn-aisle', '.hn-petal'];
  var REPLACED = { svg: 1, img: 1, canvas: 1, input: 1, button: 1, select: 1, textarea: 1, video: 1 };

  function painted(node, cs, ground) {
    var tag = node.tagName.toLowerCase();
    if (REPLACED[tag]) return 'box';
    var bg = cs.backgroundColor;
    if (!ground && ((bg && bg !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(bg)) || (cs.backgroundImage && cs.backgroundImage !== 'none'))) return 'box';
    for (var c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3 && /\S/.test(c.nodeValue)) return 'box';
    }
    return null;
  }

  function borderSide(cs, side) {
    var w = parseFloat(cs['border' + side + 'Width']) || 0;
    var st = cs['border' + side + 'Style'];
    var col = cs['border' + side + 'Color'];
    if (w <= 0 || st === 'none' || st === 'hidden' || !col || col === 'transparent' || /^rgba\(.*,\s*0\)$/.test(col)) return 0;
    return w;
  }

  // 描かれているものの縦の範囲を集めて、空きの帯の一覧（大きい順）を返す。{ gaps: [{ top, bottom, size }], height, spans }
  ui.verticalGaps = function (root) {
    var area = ui.area();
    var spans = [];
    var nodes = root ? root.querySelectorAll('*') : [];
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (!isVisible(node)) continue;
      var cs = getComputedStyle(node);
      if (parseFloat(cs.opacity) === 0) continue;
      var r = node.getBoundingClientRect();
      if (painted(node, cs, node.parentNode === root || node.matches(VGAP_DECOR.join(',')))) {
        spans.push([r.top, r.bottom]);
        continue;
      }
      if (borderSide(cs, 'Left') || borderSide(cs, 'Right')) {
        spans.push([r.top, r.bottom]);
        continue;
      }
      var bt = borderSide(cs, 'Top');
      var bb = borderSide(cs, 'Bottom');
      if (bt) spans.push([r.top, r.top + bt]);
      if (bb) spans.push([r.bottom - bb, r.bottom]);
    }
    spans.sort(function (a, b) { return a[0] - b[0]; });
    var gaps = [];
    var at = area.top;
    for (var j = 0; j < spans.length; j++) {
      var top = Math.max(area.top, spans[j][0]);
      var bottom = Math.min(area.bottom, spans[j][1]);
      if (bottom <= top) continue;
      if (top > at) gaps.push({ top: at, bottom: top, size: top - at });
      if (bottom > at) at = bottom;
    }
    if (area.bottom > at) gaps.push({ top: at, bottom: area.bottom, size: area.bottom - at });
    gaps.sort(function (a, b) { return b.size - a.size; });
    return { gaps: gaps, height: area.height, spans: spans.length };
  };

  // 表を読む口（画面の自己テストや e2e が上限を引けるように。値を2か所に書かない）
  ui.verticalGapLimit = function (screen) {
    if (VGAP_SKIP.indexOf(screen) >= 0) return null;
    return Object.prototype.hasOwnProperty.call(VGAP_LIMITS, screen) ? VGAP_LIMITS[screen] : VGAP_DEFAULT;
  };
  ui.verticalGapFrom = VGAP_FROM;
  // 外す見本の表を読む口（写しを返す。tests/build と e2e が中身を確かめられるように）
  ui.verticalGapMidEffect = function () {
    return VGAP_MID_EFFECT.slice();
  };

  ui.registerSelfTest('縦の空きが上限以下（高さ700以上。D-138 (e)）', function (ctx) {
    var limit = ui.verticalGapLimit(ctx.screen);
    var g = ui.verticalGaps(ctx.root);
    var height = g.height;
    var big = g.gaps[0] || { top: 0, bottom: 0, size: 0 };
    var ratio = height > 0 ? big.size / height : 0;
    var where = 'いちばん大きい空き ' + Math.round(big.size) + 'px（' + (ratio * 100).toFixed(1) + '%。縦位置 ' + Math.round(big.top) + '〜' + Math.round(big.bottom) + '）';
    if (limit === null) return { ok: true, detail: '対象外の画面（' + where + '）' };
    if (height < VGAP_FROM) return { ok: true, detail: '高さ ' + height + ' は ' + VGAP_FROM + ' 未満で対象外（' + where + '）' };
    var max = limit * height;
    var preset = document.documentElement.getAttribute('data-preset');
    if (preset && VGAP_MID_EFFECT.indexOf(ctx.screen + ':' + preset) >= 0) {
      return { ok: true, detail: '対象外（演出の途中。D-141）：' + where + '、上限 ' + Math.round(limit * 100) + '%（' + Math.round(max) + 'px）' };
    }
    if (big.size > max + EPSILON_PX) return where + ' が上限 ' + Math.round(limit * 100) + '%（' + Math.round(max) + 'px）を越えています';
    return { ok: true, detail: where + '、上限 ' + Math.round(limit * 100) + '%（' + Math.round(max) + 'px）' };
  });

  // ---- 実行 ----

  // 画面が分けて計算している途中なら（ui.screenBusy に Promise を置く。バランス検証など）、終わるのを待ってから測る。
  // 待つのは BUSY_WAIT_MS まで（それを過ぎたら待たずに測り、画面の自己テストが「終わっていない」と書く）
  var BUSY_WAIT_MS = 8000;
  function waitBusy() {
    var busy = ui.screenBusy;
    if (!busy || typeof busy.then !== 'function') return null;
    return Promise.race([busy, new Promise(function (resolve) { setTimeout(resolve, BUSY_WAIT_MS); })]).then(nextFrame);
  }

  // 終わりの見た目に落ち着くのを待つ（ui.screenSettle：選択のボタンの受け付け待ちなど、短い間だけ見た目が変わるもの）。
  // 自己テストが描き直したあとに待ってから結果を書くので、スクリーンショットは落ち着いた見た目で撮れる。待つのは SETTLE_WAIT_MS まで
  var SETTLE_WAIT_MS = 2000;
  function waitSettle() {
    var settle = ui.screenSettle;
    if (!settle || typeof settle.then !== 'function') return null;
    return Promise.race([settle, new Promise(function (resolve) { setTimeout(resolve, SETTLE_WAIT_MS); })]).then(nextFrame);
  }

  function nextFrame() {
    return new Promise(function (resolve) {
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(function () { resolve(); });
      else setTimeout(resolve, 16);
    });
  }

  function normalize(value) {
    if (value === true) return { ok: true, detail: '' };
    if (value === false || value === undefined || value === null) return { ok: false, detail: '' };
    if (typeof value === 'string') return { ok: false, detail: value };
    if (typeof value === 'object' && 'ok' in value) {
      return { ok: !!value.ok, detail: value.detail === undefined ? '' : String(value.detail) };
    }
    return { ok: false, detail: '戻り値の形が違います: ' + String(value) };
  }

  function write(state, summary) {
    var html = document.documentElement;
    html.setAttribute('data-selftest', state);
    if (!summary) return;
    var pre = document.getElementById('selftest-result');
    if (!pre) {
      pre = document.createElement('pre');
      pre.id = 'selftest-result';
      pre.hidden = true;
      document.body.appendChild(pre);
    }
    pre.textContent = JSON.stringify(summary);
  }

  ui.runSelfTest = function () {
    write('running');
    var root = document.getElementById('app');
    var ctx = { screen: root ? root.getAttribute('data-screen') : null, root: root, params: ui.params || {} };
    var results = [];

    // 文字の読み込みと配置が落ち着いてから測る
    var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return ready
      .then(nextFrame)
      .then(nextFrame)
      .then(waitBusy)
      .then(function () {
        var chain = Promise.resolve();
        tests.forEach(function (t) {
          if (t.screen && t.screen !== ctx.screen) return;
          chain = chain.then(function () {
            return Promise.resolve()
              .then(function () { return t.fn(ctx); })
              .then(normalize, function (e) {
                return { ok: false, detail: '例外: ' + (e && e.message ? e.message : String(e)) };
              })
              .then(function (r) {
                results.push({ name: t.name, ok: r.ok, detail: r.detail });
              });
          });
        });
        return chain;
      })
      .then(waitSettle)
      .then(function () {
        var failed = results.filter(function (r) { return !r.ok; }).length;
        var summary = {
          screen: ctx.screen,
          viewport: { width: window.innerWidth, height: window.innerHeight },
          passed: results.length - failed,
          failed: failed,
          results: results,
        };
        write(failed === 0 && results.length > 0 ? 'pass' : 'fail', summary);
        return summary;
      })
      .catch(function (e) {
        var summary = {
          screen: ctx.screen,
          viewport: { width: window.innerWidth, height: window.innerHeight },
          passed: 0,
          failed: 1,
          results: results.concat([{ name: '自己テストの実行', ok: false, detail: String(e && e.message ? e.message : e) }]),
        };
        write('fail', summary);
        return summary;
      });
  };
})();
