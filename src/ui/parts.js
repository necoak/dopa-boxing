'use strict';
// 画面に共通の部品（T-203 で screen-title.js の el() をここへ出した）。
// どの画面からも Dopa.ui.parts.el などで使う。ゲームのルールは持たない。
//
//   el(tag, attrs, children)  要素を作る。attrs の text は textContent、ほかは属性。children は要素の配列
//   label(text, attrs)        ラベル・項目名の span（data-label を付ける。13px 以上か自己テストが見る）
//   backButton(onTap)         画面の上の行に置く「戻る」（主ボタンではない）
//   header(title, onBack)     画面の上の行（「戻る」と見出し）。onBack がなければ「戻る」を出さない
//   confirmGroup(onArm)       2回押しの組（T-207 で screen-classchange.js から出した。ジム選択と階級の変更が使う）。下の説明
//   notice(opts)              知らせの画面の形（T-212。見出し・中身・上の段・いちばん下の主ボタン）。下の説明
//   noticeFx(wrap, opts)      知らせの画面の演出の進め方（T-409。止まる画面の1つの段）。下の説明
//   once(fn)                  fn を1回だけ呼ぶ関数（T-409。演出の締めくくりの音を1回だけ鳴らす）
//   phrases(text, attrs, opts) 説明の文を、読点・句点のあとで区切った折れない箱に分けた span（T-410。持ち越しの3）。下の説明
//
// 13px の目印（企画書 U6「ラベルと項目名は13px以上」。src/ui/selftest.js の「ラベルと項目名が13px以上（U6）」が読む）
//   data-label を付けた要素と、その中で文字を持つ要素は、CSS の --fs-label（13px）以上にする。
//   ボタン（button と [role="button"]）の文字は、目印がなくてもラベルとして同じ検査をする。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;

  function el(tag, attrs, children) {
    const node = doc.createElement(tag);
    for (const k of Object.keys(attrs || {})) {
      if (k === 'text') node.textContent = attrs[k];
      else node.setAttribute(k, attrs[k]);
    }
    for (const c of children || []) node.appendChild(c);
    return node;
  }

  function label(text, attrs) {
    return el('span', Object.assign({ 'data-label': '', text: text }, attrs || {}));
  }

  function backButton(onTap) {
    const node = el('button', { type: 'button', class: 'parts-back', 'data-action': 'back' }, [
      el('span', { class: 'parts-back-arrow', 'aria-hidden': 'true', text: '‹' }),
      el('span', { 'data-nowrap': '', text: '戻る' }),
    ]);
    node.addEventListener('click', onTap);
    return node;
  }

  function header(title, onBack) {
    const children = [];
    if (onBack) children.push(backButton(onBack));
    children.push(el('h1', { class: 'parts-head-title', 'data-label': '', 'data-nowrap': '', text: title }));
    return el('div', { class: 'parts-head' }, children);
  }

  // 2回押しの組（企画書 V1「取り返せない選択は2回押し」。docs/backlog.md M2 の PM が決めたこと7）。
  //   const group = confirmGroup(onArm);
  //   group.add(button, fire, confirm)  ボタンを組に入れる。confirm が真なら data-confirm を付ける（2回押しの印）。
  //                                     押すと：confirm でなければすぐ fire()。confirm なら、構えて（data-armed）いれば fire()、
  //                                     構えていなければ、組のほかのボタンの構えを外してこのボタンを構え、onArm(button) を呼ぶ
  //   group.arm(button)                 押さずに構えた状態にする（見本で「1回押したところ」を描くとき）。onArm(button) も呼ぶ
  //   group.disarm()                    組の構えを全部外す
  //   group.armed()                     構えているボタン（なければ null）
  // 構えても見た目の高さは変えない（注意の文を替えるときは、画面の側で高さを取っておく）。ゲームのルールは持たない
  // （どれを2回押しにするかは、画面が view を見て confirm で渡す）。
  function confirmGroup(onArm) {
    const members = [];
    let current = null;

    function disarm() {
      for (const b of members) b.removeAttribute('data-armed');
      current = null;
    }

    function arm(button) {
      disarm();
      button.setAttribute('data-armed', '');
      current = button;
      if (onArm) onArm(button);
    }

    function add(button, fire, confirm) {
      if (confirm) button.setAttribute('data-confirm', '');
      members.push(button);
      button.addEventListener('click', () => {
        if (!confirm || button.hasAttribute('data-armed')) {
          fire();
          return;
        }
        arm(button);
      });
      return button;
    }

    return { add: add, arm: arm, disarm: disarm, armed: () => current };
  }

  // 知らせの画面の形（T-212。プロテスト・昇格とランキング・節目のまとめが同じ形を使う。あとの知らせの画面も使える）。
  //   const n = notice({ name, title, tone, lead, body, upper, primaryText, primaryAction });
  //   n.wrap     画面の入れ物（.nt と .nt-<name>。tone があれば .nt-tone-<tone>。#app に入れるのは画面の側）
  //   n.primary  いちばん下の主ボタン（data-primary、data-action は primaryAction）。押したときの動きは画面の側で付ける
  //   goal       選手の1行の下に置く目標の1行（noticeGoal の戻り。省略可。高さ 700 以上だけ見せる。T-515a）
  // 並び（上から）：見出し（header。「戻る」はない）→ lead（選手の名前と級などの1行。省略可）→ goal → body（中身。上下のまん中）→
  //   upper（主ボタンの上の段のボタンと注意の文。省略可。2回押しのボタンはここに置く。企画書 V1）→ 主ボタン。
  // ゲームのルールは持たない（中身は画面が view と config から作って渡す）。見た目は src/styles/parts.css の .nt-*
  function notice(opts) {
    const o = opts || {};
    const children = [header(o.title || '', null)];
    if (o.lead && o.lead.length) children.push(el('div', { class: 'nt-lead', 'data-lead': '' }, o.lead));
    if (o.goal) children.push(o.goal);
    children.push(el('div', { class: 'nt-body', 'data-body': '' }, o.body || []));
    if (o.upper && o.upper.length) children.push(el('div', { class: 'nt-upper', 'data-upper': '' }, o.upper));
    const primary = el('button', { type: 'button', class: 'nt-next', 'data-primary': '', 'data-action': o.primaryAction || 'next' }, [
      el('span', { 'data-nowrap': '', text: o.primaryText || '' }),
    ]);
    children.push(primary);
    const cls = 'nt' + (o.name ? ' nt-' + o.name : '') + (o.tone ? ' nt-tone-' + o.tone : '');
    return { wrap: el('div', { class: cls }, children), primary: primary };
  }

  // キーごとに決まった言葉の表（config の reasonLabels・introLabels など。D-059）から、key の言葉を引く。
  // key がないとき・表にない値のときは none のキーの言葉（docs/api.md 7節 E30。E8 の belowTitleLabels.none と同じ使い方）
  function keyLabel(labels, key) {
    const table = labels || {};
    if (key !== undefined && key !== null && key !== 'none' && Object.prototype.hasOwnProperty.call(table, key)) return table[key];
    return table.none === undefined ? '' : table.none;
  }

  // 知らせの画面の演出の進め方（T-409。docs/api.md 9節「演出（M4）」・docs/backlog.md M4 の F1〜F9。止まる画面の1つの段）。
  // T-408 の継承の瞬間（screen-milestone.js の inheritFx）と同じ形を、ドクターストップ・勇退の花道・プロテスト・昇格で使う。
  //   const fx = noticeFx(wrap, { stage, cssVar, enter(frozen), leave() })
  //     stage  段の名前（data-fx の値。Dopa.ui.timing の場面の名前と同じ）
  //     cssVar 長さを渡す CSS 変数の名前（'--fx-…'。CSS はこれで keyframes の長さを受ける）
  //     enter  段の DOM を足す（frozen は見本〔draft.fx〕で止めて描くときに真、進行が動かすときに偽）。省略可
  //     leave  enter で足したものを外す（演出のない描き方と同じ DOM に戻す。F3）。省略可
  //   fx.show()      見本：段で止めた見た目にして data-fx を立てる（時間で動かない。K3）
  //   fx.play(done)  進行が描いた画面：Dopa.ui.timing.wait(stage) のあいだ演出を見せ、終わったら finish() して done() を呼ぶ。
  //                  長さが 0（動きを減らす設定・setScale(0)）なら何もせず false（演出を出さない）
  //   fx.finish()    演出を終えた見た目にする（data-fx・data-fx-live・style を外す）。演出の途中で押したとき（F6）
  //   fx.running()   演出の途中か
  // 入れ物の style 属性は、演出のあいだだけ長さの CSS 変数を持つ（終わったら外す。もとの入れ物は style を持たない）
  function noticeFx(wrap, opts) {
    const o = opts || {};
    let timer = null;
    let running = false;
    let entered = false;

    function enter(frozen) {
      if (entered) return;
      entered = true;
      if (typeof o.enter === 'function') o.enter(frozen);
    }

    function show() {
      enter(true);
      wrap.setAttribute('data-fx', o.stage);
    }

    function finish() {
      if (timer !== null) global.clearTimeout(timer);
      timer = null;
      running = false;
      if (entered && typeof o.leave === 'function') o.leave();
      entered = false;
      wrap.removeAttribute('data-fx');
      wrap.removeAttribute('data-fx-live');
      wrap.removeAttribute('style');
    }

    function play(done) {
      const ms = ui.timing.wait(o.stage);
      if (!(ms > 0)) return false;
      running = true;
      wrap.setAttribute('data-fx-live', '');
      // style 属性の文字で渡す（演出が終わった DOM を、演出のない描き方と同じにするため。milestone・fight と同じ）
      wrap.setAttribute('style', o.cssVar + ': ' + ms + 'ms');
      enter(false);
      wrap.setAttribute('data-fx', o.stage);
      timer = global.setTimeout(() => {
        timer = null;
        if (!running || !wrap.isConnected) return;
        finish();
        if (typeof done === 'function') done();
      }, ms);
      return true;
    }

    return { show: show, play: play, finish: finish, running: () => running };
  }

  function once(fn) {
    let called = false;
    return function () {
      if (called) return;
      called = true;
      fn();
    };
  }

  // 説明の文の折れ（T-410。持ち越しの3。docs/api.md 9節「共通の部品」）。
  //   phrases(text, attrs, opts) -> span.phrases（attrs は外側の span の属性。text は使わない。opts.joinNumbers は下の joinNumbers）
  // 文を読点・句点（「、」「。」）のあとで区切った箱（.phrase。display:inline-block で箱の中では折れない）に分ける。
  // 箱と箱のあいだでだけ折れる（どのブラウザでも折れるように、あいだに <wbr> を置く。textContent は文のまま）。
  // 箱が1行の幅より長いときだけ、箱の中で折れる。そのときも語の途中で折れないように、箱の中を語のまとまりの小箱
  // （.phrase-word。これも inline-block）に分けておき、小箱と小箱のあいだで折れる（WebKit は word-break: auto-phrase が
  // 効かないので、「その能/力の才」「ランカ/ー以降」のように語の途中で折れる。それを防ぐ）。
  // 言葉の表は持たず、字の種類だけで小箱に分ける（screen-practice.js の指標名の箱と同じ考え方。文の向けに括弧と「」を足した）：
  //   - ひらがな（「の」「が」、送りがな）と、行の頭に来てはいけない字（、。）」・ー 小さい字 % × + など）は前の小箱に付ける
  //   - ひらがなのあと、閉じ括弧・中黒・コロン・読点・句点のあとで小箱を分ける（「その｜能力の｜才」「高校・｜C級・」）
  //   - 開き括弧（「（」「「」）の前で分け、開き括弧は次の字と同じ小箱にする
  //   - 「」でくくった名前の中では分けない（特殊能力の名前などを折らない）
  //   - 漢字・カタカナ・数字の並び（「ランカー以降」「最大+20%」）の中では分けない
  //   - 前に漢字のない1字の漢字＋1字のひらがな（助詞を除く）のあとの漢字の前では分けない（「受け皿」「効き方」。T-506b。D-124 (3)・D-172 (2)）
  //   - 片仮名と片仮名のあいだの中黒のあとでは分けない（海外の相手の名前「レナト・オカンポ」を折らない。T-708 の回13d2）
  // 行を詰める形（T-411）：attrs.class に 'phrases-fill' を足すと（phrases(text, { class: 'phrases-fill' })）、分け方は同じまま、
  // CSS が読点・句点の箱を折れてよい箱（display: inline）にし、語のまとまりの小箱のあいだで折る。行の数を増やせない狭い欄
  // （gym のカードのひとこと）で、箱の区切りだけで折ると行が欄の幅より手前で終わって行が増える。そのときに使う
  // 見せ方だけで、ゲームのルールは持たない。見た目は src/styles/parts.css の .phrase・.phrase-word・.phrases-fill
  const PHRASE_NO_START = /[、。，．,.)）」』】〕・：:；;！？!?%％×+＋ーぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ々〜~]/;
  const PHRASE_OPEN = /[（(「『【〔]/;
  const PHRASE_AFTER = /[)）」』】〕・：:、。]/;
  const HIRAGANA = /\p{Script=Hiragana}/u;
  const KANJI = /\p{Script=Han}/u;
  const KATAKANA = /[ァ-ヶー]/;
  const PARTICLE = /[のがをにはともでへや]/;

  function phraseSplit(text) {
    const chars = Array.from(String(text === undefined || text === null ? '' : text));
    const out = [];
    let cur = '';
    for (let i = 0; i < chars.length; i++) {
      cur += chars[i];
      const next = chars[i + 1];
      if ((chars[i] === '、' || chars[i] === '。') && next !== undefined && !PHRASE_NO_START.test(next)) {
        out.push(cur);
        cur = '';
      }
    }
    if (cur) out.push(cur);
    return out;
  }

  function phraseWords(text) {
    const out = [];
    let cur = '';
    let quote = 0;
    const cs = Array.from(text);
    cs.forEach((ch, i) => {
      if (cur && quote === 0 && phraseBreak(cs[i - 1], ch) && !(KANJI.test(ch) && okurigana(cs, i)) && !(cs[i - 1] === '・' && KATAKANA.test(cs[i - 2]) && KATAKANA.test(ch))) {
        out.push(cur);
        cur = '';
      }
      cur += ch;
      if (ch === '「' || ch === '『') quote++;
      else if ((ch === '」' || ch === '』') && quote > 0) quote--;
    });
    if (cur) out.push(cur);
    return out;
  }

  // cs[i] の前が「前に漢字のない1字の漢字＋助詞でない1字のひらがな」か（「受け｜皿」を作らない）
  function okurigana(cs, i) {
    return i >= 2 && HIRAGANA.test(cs[i - 1]) && !PARTICLE.test(cs[i - 1]) && KANJI.test(cs[i - 2]) && !(i >= 3 && KANJI.test(cs[i - 3]));
  }

  function phraseBreak(a, b) {
    if (PHRASE_NO_START.test(b) || HIRAGANA.test(b)) return false;
    if (PHRASE_OPEN.test(a)) return false;
    if (PHRASE_OPEN.test(b)) return true;
    return HIRAGANA.test(a) || PHRASE_AFTER.test(a);
  }

  // opts.joinNumbers（T-513 の差し戻し。練習のピンチの1行）：数で始まる語のまとまりを前のまとまりに付ける（「あと｜1期」
  // 「あと｜2回断ると」のように、数の前で折らない）。省けば今までと同じ分け方
  const DIGIT_START = /^[0-9０-９]/;
  function joinNumbers(words) {
    const out = [];
    for (const w of words) {
      if (out.length && DIGIT_START.test(w)) out[out.length - 1] += w;
      else out.push(w);
    }
    return out;
  }

  function phrases(text, attrs, opts) {
    const a = Object.assign({}, attrs || {});
    delete a.text;
    a.class = 'phrases' + (a.class ? ' ' + a.class : '');
    const join = !!(opts && opts.joinNumbers);
    const boxes = [];
    phraseSplit(text).forEach((part, i) => {
      if (i) boxes.push(el('wbr'));
      const words = [];
      (join ? joinNumbers(phraseWords(part)) : phraseWords(part)).forEach((w, j) => {
        if (j) words.push(el('wbr'));
        words.push(el('span', { class: 'phrase-word', text: w }));
      });
      boxes.push(el('span', { class: 'phrase' }, words));
    });
    return el('span', a, boxes);
  }

  // ---- 目標と距離・道のり（T-514。docs/api.md 7節 E36 の view.goal。D-138 (a)・D-140 (1)）----
  // 練習の帯の4行目（screen-practice.js。T-513）と、試合の「このあと」・昇格の画面の「次の目標」（T-514）で同じ書き方にする。
  //   goalLeft(goal, config, opts) -> 距離の文字（なければ ''）。値は view.goal のまま並べるだけで、画面で数え直さない（K5）。
  //     - steps（どれか1つを満たせば届く）：「あと2勝か2KO」（数は left、単位は config.outlook.stepUnits）。more が真なら「など」を添える
  //       （数で出していない条件〔評価〕でも届く・評価も要る。評価の言葉と数は出さない。U9）
  //     - termsLeft（プロテストまで）：「あと6期」
  //     - chance（挑戦の声を待つ）：「25%」（期の終わりに挑戦の声がかかる確率の目安。見せ方の丸めだけ）。opts.noChance なら出さない。
  //       （昇格の画面は挑戦の声の確率を出さない。T-212）。再起戦のあいだ（goal.comeback）は「再起戦 あと1勝」（comebackText。T-611）
  //     - nextChoiceIn（王者）：「選択まで あと2期」
  //     つなぎの字（「あと」「か」「など」「選択まで」）は画面が持つ（docs/api.md 7節「言葉」：つなぎの字と単位の付け方は画面が持ってよい）
  //   goalPanel(goal, config, opts) -> 目標の欄（goal が null なら null）。opts.tag は名札の言葉（「このあと」「次の目標」）、
  //     opts.ladder が真なら道のり（goal.ladder）も描く（高さ 700 以上だけ見せる。CSS。src/styles/parts.css の .gl-*）。
  //     目印：data-goal-panel・data-goal（目標のキー）・data-goal-left・data-goal-ladder・data-ladder-step（段のキー）・data-state
  //   fitLadder(root) -> 道のりが幅を越えていれば、済みの段の名前、次に先の段の名前を省く（data-ladder-short 1・2。棒は残す）
  function goalLeft(goal, config, opts) {
    if (!goal) return '';
    const o = opts || {};
    const units = (config.outlook && config.outlook.stepUnits) || {};
    const steps = goal.steps || [];
    if (steps.length) return 'あと' + steps.map((s) => s.left + (units[s.kind] || '')).join('か') + (goal.more ? 'など' : '');
    if (typeof goal.termsLeft === 'number') return 'あと' + goal.termsLeft + (units.terms || '');
    if (typeof goal.chance === 'number') {
      // 再起戦のあいだ（goal.comeback。T-611。docs/api.md 7節 E47）は挑戦の声の抽選がない（chance は 0）ので、%の代わりに残りの勝ち
      if (goal.comeback) return comebackText(goal, config);
      return o.noChance ? '' : Math.round(goal.chance * 100) + '%';
    }
    if (typeof goal.nextChoiceIn === 'number') return '選択まで あと' + goal.nextChoiceIn + (units.terms || '');
    return '';
  }

  // 再起戦の言い方（T-611）：「再起戦 あと1勝」（goal.comeback.left と config.outlook.stepUnits.wins）。再起戦でなければ ''。
  // 「再起戦」は config.career.comebackLabel（回17b。D-157 (3)）
  function comebackText(goal, config) {
    const cb = goal && goal.comeback;
    if (!cb) return '';
    const units = (config.outlook && config.outlook.stepUnits) || {};
    return config.career.comebackLabel + ' あと' + cb.left + (units.wins || '');
  }

  function goalLadder(goal) {
    const steps = (goal && goal.ladder) || [];
    if (!steps.length) return null;
    return el(
      'div',
      { class: 'gl-ladder', 'data-goal-ladder': '' },
      steps.map((s) =>
        el('div', { class: 'gl-step gl-step-' + s.state, 'data-ladder-step': s.key, 'data-state': s.state }, [
          el('span', { class: 'gl-step-bar', 'aria-hidden': 'true' }),
          el('span', { class: 'gl-step-name', 'data-nowrap': '', text: s.label || '' }),
        ])
      )
    );
  }

  function goalPanel(goal, config, opts) {
    if (!goal) return null;
    const o = opts || {};
    const row = [
      label(o.tag || '', { class: 'gl-tag', 'data-nowrap': '' }),
      el('span', { class: 'gl-label', 'data-goal': goal.key || '', 'data-nowrap': '', text: goal.label || '' }),
    ];
    const left = goalLeft(goal, config, o);
    if (left) row.push(el('span', { class: 'gl-left', 'data-goal-left': '', 'data-nowrap': '', text: left }));
    const children = [el('div', { class: 'gl-row' }, row)];
    const ladder = o.ladder ? goalLadder(goal) : null;
    if (ladder) children.push(ladder);
    return el('section', { class: 'gl' + (o.class ? ' ' + o.class : ''), 'data-goal-panel': '' }, children);
  }

  // 知らせの画面の目標の1行（T-515a。D-138 (e)）：選手の1行の下に view.goal の目標と距離と道のり（昇格の画面の「次の目標」と同じ形）。
  // 欄ごと高さ 700 以上だけ見せる（CSS。src/styles/parts.css の .nt-goal）。引退に向かう画面は画面の側で渡さない。目印 data-notice-goal。
  // 画面に入れたあと watchLadder で道のりの幅を測る。opts は goalPanel にそのまま渡す（noChance など。T-515b）
  function noticeGoal(goal, config, opts) {
    const g = goalPanel(goal, config, Object.assign({ tag: '次の目標', ladder: true, class: 'nt-goal' }, opts));
    if (g) g.setAttribute('data-notice-goal', '');
    return g;
  }

  // 画面に入れたあと、道のりの幅を測って段の名前を省く（fitLadder）。表示領域の大きさが変わったら測り直す（T-515a。promote と同じ形）
  function watchLadder(wrap) {
    fitLadder(wrap);
    if (typeof global.addEventListener !== 'function' || !wrap.querySelector('[data-goal-ladder]')) return;
    const onResize = () => {
      if (!wrap.isConnected) {
        global.removeEventListener('resize', onResize);
        return;
      }
      fitLadder(wrap);
    };
    global.addEventListener('resize', onResize);
  }

  function fitLadder(root) {
    const lad = root && root.querySelector('[data-goal-ladder]');
    if (!lad) return;
    lad.removeAttribute('data-ladder-short');
    const over = () => lad.scrollWidth > lad.clientWidth + 0.5;
    if (over()) lad.setAttribute('data-ladder-short', '1');
    if (over()) lad.setAttribute('data-ladder-short', '2');
  }

  // ---- 対戦カード（T-610。docs/api.md 7節 E43・E44。企画書8節「試合の前の対戦カード」。D-142 (6)(7)。T-611 も使う）----
  //   matchCard(card, opts) -> section.mc
  //     card：fightStarted.card か view.nextFight.card（{ own: { power, bars }, opponent: { power, bars }, odds, commentary, before? }）
  //     opts.own・opts.opponent：{ name, styleLabel, role }（名前・スタイル・呼び方。own を省くと相手の側だけ）
  //     opts.before：練習の前の下馬評（fightStarted.card.before）。比が違えば「6:4 → 7:3」と動きを見せる
  //     opts.bars：攻・守・体の3本の棒を描くか（既定 true）。opts.commentary：解説の一言を描くか（既定 true）
  //     opts.ownPower：自分の側（名前・スタイル）を描かずに、自分の戦力だけを描く（練習の「次の試合」。T-611）
  //     opts.dark：暗い幕の上に置く見た目（試合の画面の段 card・stakes の重ね）。opts.class：足すクラス
  //   値はイベントのまま並べるだけ（戦力・棒・下馬評を計算し直さない。K5）。下馬評の色は odds.key（strengthBands のキー）で CSS が分ける。
  //   目印：data-match-card（odds.key）・data-mc-side（own・opponent）・data-mc-name・data-mc-style・data-opponent（相手の側。
  //   その中に data-opponent-role・data-opponent-name・data-opponent-style）・data-power（own・opponent）・data-mc-bars・data-bar（キー）・
  //   data-bar-own・data-bar-opp・data-mc-odds（odds.key）・data-odds-before・data-odds-text・data-odds-label（data-strength も）・
  //   data-mc-comment（commentary.key）。見た目は src/styles/parts.css の .mc-*
  //   言葉（戦力・下馬評・解説・VS と棒の名前）は config.fight.cardLabels（回17b。D-157 (3)）
  // 読み込みの時には config を見ない（parts.js だけを読むテストがある。tests/build/phrases.test.js）
  const mcWords = () => Dopa.config.fight.cardLabels;
  const MC_BARS = ['attack', 'defense', 'body'];

  function mcSide(side, who, cls) {
    const w = who || {};
    const children = [];
    const isOpp = side === 'opponent';
    if (w.role) children.push(label(w.role, Object.assign({ class: 'mc-role', 'data-nowrap': '' }, isOpp ? { 'data-opponent-role': '' } : {})));
    // --mc-len：名前の文字数。試合の画面の CSS が両者の名前の字を「枠÷文字数」まで縮めるのに使う（T-610 の回22b。D-162。T-708）
    const len = Array.from(w.name || '').length;
    children.push(el('span', Object.assign({ class: 'mc-name', 'data-mc-name': side, 'data-name': '', 'data-nowrap': '', style: '--mc-len:' + (len || 1), text: w.name || '' }, isOpp ? { 'data-opponent-name': '' } : {})));
    children.push(el('span', Object.assign({ class: 'mc-style', 'data-mc-style': side, 'data-nowrap': '', text: w.styleLabel || '' }, isOpp ? { 'data-opponent-style': '' } : {})));
    const attrs = { class: 'mc-side ' + cls, 'data-mc-side': side };
    if (isOpp) attrs['data-opponent'] = '';
    return el('div', attrs, children);
  }

  function mcPower(side, value) {
    return el('div', { class: 'mc-power mc-power-' + side }, [
      label(mcWords().power, { class: 'mc-power-name', 'data-nowrap': '' }),
      el('span', { class: 'mc-power-num', 'data-power': side, 'data-nowrap': '', text: String(value) }),
    ]);
  }

  // 下馬評の札（T-611 で matchCard から出した。挑戦の声・王者の選択も使う）：odds（E43〜E46 の { text, key, label }）の比と言葉。
  // 色は odds.key（strengthBands のキー）で CSS が分ける（.mc-odds-chip・.mc-odds-キー）。before（練習の前の下馬評）の比が違えば
  // 「6:4 → 7:3」。目印：data-odds-before・data-odds-text・data-odds-label（data-strength も）。attrs は札に足す目印
  function oddsChip(odds, before, attrs) {
    const d = odds || {};
    const b = before && before.text && before.text !== d.text ? before : null;
    const chip = [];
    if (b) {
      chip.push(el('span', { class: 'mc-odds-before', 'data-odds-before': b.key || '', 'data-nowrap': '', text: b.text }));
      chip.push(el('span', { class: 'mc-odds-arrow', 'aria-hidden': 'true', text: '→' }));
    }
    chip.push(el('span', { class: 'mc-odds-text', 'data-odds-text': '', 'data-nowrap': '', text: d.text || '' }));
    chip.push(el('span', { class: 'mc-odds-label', 'data-odds-label': '', 'data-strength': '', 'data-nowrap': '', text: d.label || '' }));
    return el('span', Object.assign({ class: 'mc-odds-chip mc-odds-' + (d.key || 'even'), 'data-nowrap': '' }, attrs || {}), chip);
  }

  function matchCard(card, opts) {
    const o = opts || {};
    const c = card || {};
    const own = c.own || {};
    const opp = c.opponent || {};
    const odds = c.odds || {};
    const withOwn = !!o.own;
    const children = [];
    // 名前とスタイル（自分 VS 相手）
    const sides = [];
    if (withOwn) sides.push(mcSide('own', o.own, 'mc-own'));
    // 真ん中の列：「VS」と、その下に下馬評の名前（下馬評の札は次の行のまん中。行を1つ減らすため名前だけ上の行に置く）
    sides.push(
      el('div', { class: 'mc-center' }, [
        el('span', { class: 'mc-vs', 'aria-hidden': 'true', 'data-nowrap': '', text: mcWords().vs }),
        label(mcWords().odds, { class: 'mc-odds-name', 'data-nowrap': '' }),
      ])
    );
    sides.push(mcSide('opponent', o.opponent, 'mc-opp'));
    children.push(el('div', { class: 'mc-sides' }, sides));
    // 戦力と下馬評（自分の戦力｜下馬評の札｜相手の戦力）
    const mid = el('div', { class: 'mc-odds', 'data-mc-odds': odds.key || '' }, [oddsChip(odds, o.before)]);
    // 自分の戦力：自分の側を描くときと、opts.ownPower（練習の「次の試合」。名前は帯にあるので側は描かない。T-611）
    const ownPower = withOwn || !!o.ownPower;
    const powerRow = [];
    if (ownPower) powerRow.push(mcPower('own', own.power));
    powerRow.push(mid, mcPower('opponent', opp.power));
    children.push(el('div', { class: 'mc-mid' + (ownPower ? '' : ' mc-mid-opp') }, powerRow));
    // 攻・守・体の3本の棒（自分の棒は右から左へ、相手の棒は左から右へ伸びる。値は 0〜100 の整数。E43）
    if (o.bars !== false && withOwn) {
      const ob = own.bars || {};
      const pb = opp.bars || {};
      children.push(
        el(
          'div',
          { class: 'mc-bars', 'data-mc-bars': '' },
          MC_BARS.map((k) =>
            el('div', { class: 'mc-bar', 'data-bar': k }, [
              el('span', { class: 'mc-bar-num', 'data-bar-own': String(ob[k]), 'data-nowrap': '', text: String(ob[k]) }),
              el('span', { class: 'mc-track mc-track-own', 'aria-hidden': 'true' }, [el('span', { class: 'mc-fill', style: '--v: ' + ob[k] + '%' })]),
              label(mcWords().bars[k], { class: 'mc-bar-name', 'data-nowrap': '' }),
              el('span', { class: 'mc-track mc-track-opp', 'aria-hidden': 'true' }, [el('span', { class: 'mc-fill', style: '--v: ' + pb[k] + '%' })]),
              el('span', { class: 'mc-bar-num', 'data-bar-opp': String(pb[k]), 'data-nowrap': '', text: String(pb[k]) }),
            ])
          )
        )
      );
    }
    // 解説の一言（commentary.text。読点・句点のあとで折る）
    if (o.commentary !== false && c.commentary && c.commentary.text) {
      children.push(
        el('div', { class: 'mc-comment', 'data-mc-comment': c.commentary.key || '' }, [
          label(mcWords().comment, { class: 'mc-comment-tag', 'data-nowrap': '' }),
          phrases(c.commentary.text, { class: 'mc-comment-text' }),
        ])
      );
    }
    return el('section', { class: 'mc' + (o.dark ? ' mc-dark' : '') + (o.class ? ' ' + o.class : ''), 'data-match-card': odds.key || '' }, children);
  }

  ui.parts = {
    matchCard: matchCard,
    oddsChip: oddsChip,
    el: el,
    label: label,
    backButton: backButton,
    header: header,
    confirmGroup: confirmGroup,
    notice: notice,
    keyLabel: keyLabel,
    noticeFx: noticeFx,
    once: once,
    phrases: phrases,
    goalLeft: goalLeft,
    comebackText: comebackText,
    goalPanel: goalPanel,
    noticeGoal: noticeGoal,
    watchLadder: watchLadder,
    fitLadder: fitLadder,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
