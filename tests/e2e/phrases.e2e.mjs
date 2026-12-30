// 説明の文が語の途中で折れない（T-410 の完了条件と見本の表。T-410 の検証の回で書いた。持ち主：e2e）
// T-411 の検証の回で、gym（5つの見本）・seniors（4つの見本）を足し、gym の「行を詰める形」（.phrases-fill。D-122）が
// 欄の幅より手前で折れて右が余っていないかの確かめ（下の「行を詰める形の右の余り」）を足した。
// T-412 の検証の回で、protest（5つの見本と、fail で「あきらめる」を構えたあとの文）・injury（4つの見本）を足し、
// 文の終わりに置いた折れない箱（[data-phrase-tail]。protest の括弧書き、injury のいまの値）の確かめ（下の「終わりの箱」）を足した。
// T-412 の差し戻しの検証の回で、自己テストの終わりの箱の読み（「いまの値 同じ行／次の行」「括弧書き N（次の行 M）」）を、ここで求めた行と突き合わせる確かめを足した。
// M5 の回34b（T-506 の検証。D-169・D-172）で、gymrank（4つの見本）・classchange（2つの見本と、vacate で階級のカードを1回押して構えたときの文）を足した。
// この2画面の文は、文の入れ物（[data-rank-note]・[data-rule]・[data-reason]）ごと見る（下の「文の入れ物」）。
// 基準画像は撮らない（見た目は screens.e2e.mjs の howto・sim・sim:done・gym・seniors・protest・injury・gymrank・classchange）。
// 書き始めは T-410 の検証の1代目の e2e（コンテナの作り直しで止まった）。2代目が中身を確かめ、自己テストの不合格と横スクロールの確かめを足して置いた。
//
// 画面の自己テスト（Dopa.ui.phraseProblems）は「折れない箱が箱の中で折れていない」を見るが、1行より長い箱は数えない。
// ここでは、実際に描かれた文の1字ずつの位置（Range の矩形）から行の変わり目を求め、変わり目の前後の字が語の途中でないかを、
// 画面の部品（Dopa.ui.parts.phrases の分け方）を使わずに確かめる。WebKit（iPhone の見え方の代わり）では、環境の 390×844 に加えて、
// 360×640 と 320×568 にも広げ直して見る（企画書の幅と、崩さない下限の V10）。
//
// 語の途中とみなす変わり目（a｜b）：
//   - b が行の頭に来てはいけない字（、。）」・ー 小さい字 % など）
//   - b がひらがなで、a が読点・句点・閉じ括弧・中黒・コロンでない（送りがな・助詞を前の語から離さない。「通らなかっ｜た」）
//   - a が開き括弧
//   - 同じ折れない箱（.phrase-word・.sm-col-part）の中で、a と b がどちらも漢字・どちらもカタカナ・どちらも数字か英字
//     （「その能｜力」「ランカ｜ー」「環太平｜洋」。箱と箱の境の漢字どうし〔「環太平洋｜王座」〕は、画面が決めた切れ目なのでよい）
//   - 見本の表に名前の出た語（FORBIDDEN）をまたぐ
// 行を詰める形の右の余り（T-411。持ち越しの4。D-122）：外側の箱が .phrases-fill の文では、行の変わり目ごとに、
//   次の行の頭の折れない小箱（行の頭の字を含む、同じ箱の字の並び）が、前の行の残り（欄の中身の右端 − 前の行のいちばん右の字の右端）に
//   入るのに次の行へ回っていたら「右が余る」とする。欄は、文の外側から上へたどって最初の inline でない要素の中身の幅。
//   画面の自己テスト（Dopa.ui.phraseFillProblems）とは別に、描かれた字の矩形から求める（小箱が2行にまたがるときは数えない）。
//   欄が中寄せ（text-align: center。protest のここで引退の文）のときは、前の行の残りを「欄の中身の幅 − 前の行の字の左端から右端まで」で求める
// 終わりの箱（T-412。[data-phrase-tail]。D-122 と同じ持ち越しの3・4）：文の終わりに置いた折れない箱（protest の「（名鑑に残る）」
//   「（プロテストの再受験）」、injury の「（いま A 72）」）が、(1) 箱の中で行が変わっていない（括弧の中で折れない）、(2) 本体と箱の境が
//   語の途中の折れでない、(3) 箱が次の行へ回ったとき、本体の最後の行の残り（欄の中身の幅 − 最後の行の字の左端から右端まで）に箱が
//   入るのに回っていない、を描かれた字の矩形から見る（画面の自己テスト Dopa.ui.phraseTailProblems とは別に求める）
// 文の入れ物（回34b。T-506）：gymrank の立場のひとことと決まりの1文、classchange の理由の文は、入れ物の要素を外側の箱として
//   走査する（SCOPE に足す）。入れ物の中が parts.phrases の小箱でも素の文でも同じように字の位置から行の変わり目を求めるので、
//   直す前の形（小箱に分けない文。WebKit で「相手｜が」「返上しま｜す」）でも語の途中の折れとして見つかる。
//   入れ物の中が行を詰める形（.phrases-fill。文のまま）になっていることも別に見る。右の余りは見ない（外側の箱が .phrases-fill で
//   ないので fillCheck はかからない）：この2画面の文は text-wrap: pretty でわざと行の手前で折る（src/ui/selftest.js の ui.phraseFill の注）
// 束C（M5 の回41。T-506c・T-506d。D-174 (4)・D-177 の8）：book:full と、束C で小箱にした文の見本（create・created・weight・classchange の
//   ペナルティ・result:not-saved・book・milestone・transfer・titlechoice・advice・honor）を BUNDLE_C に足し、別のテスト（選ぶ画面・知らせの画面）で見る
//   （1つのテストに入れると WebKit の5つの大きさで時間切れ〔120秒〕に近づくため）。どれも文の入れ物ごと見る：text は行を詰める形の入れ物、
//   plain は parts.phrases のふつうの形（.phrases-fill でない）の入れ物。入れ物の中が素の文でも字の位置から行の変わり目を求めるので、
//   直す前の形（4b95f97。WebKit の「半分にならな｜い」「世界の壁｜が高く」「選手｜を名鑑に」）でも語の途中の折れとして見つかる。
//   confirm は2回押しのボタン（button[data-confirm]）を1つずつ1回押して構え、替わった文（data-armed-text）も同じように見る
//   （classchange:vacate のカードの確かめ（前の cards）を、transfer・titlechoice・advice にも広げた。もう構えてあるボタンは押すと先へ進むので押さない）。
//   WebKit の広げ直す大きさに、回35b の qa が折れを見つけた 375×812・414×896 を足した。
// 測り方そのものが働くことも、毎回確かめる（同じページに、細い欄に入れた長い文を一時的に置き、行の変わり目が見つかること）。
// WebKit の広げ直した大きさでは screens.e2e.mjs が回らないので、自己テストと横スクロールもここで見て、証拠の画像を attempt の screenshots/ に撮る（比べない）。
// 下の howto injury table columns は、howto の基準画像に写らない怪我の表の3列のそろいを測る。
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { guard, pathOf, readSelftest } from './support.mjs';

// 見る画面（T-410 で折れない箱にしたもの。T-411 で gym・seniors を足した。T-412 で protest・injury を足した）。
// none：折れない箱の文がない見本（protest の合格・免除には注意の文がない）。tail：終わりの箱がある見本。
// arm：開いたあと「あきらめる」を1回押して構え、替わった文（「もう一度押すと、あきらめて引退します」）を見る
const SCREENS = [
  { screen: 'howto', preset: null },
  { screen: 'sim', preset: null },
  { screen: 'sim', preset: 'done' },
  { screen: 'gym', preset: null },
  { screen: 'gym', preset: 'special' },
  { screen: 'gym', preset: 'confirm' },
  { screen: 'gym', preset: 'town-confirm' },
  { screen: 'gym', preset: 'last' },
  { screen: 'seniors', preset: null },
  { screen: 'seniors', preset: 'three' },
  { screen: 'seniors', preset: 'full' },
  { screen: 'seniors', preset: 'last' },
  { screen: 'protest', preset: null, none: true },
  { screen: 'protest', preset: 'reveal', none: true },
  { screen: 'protest', preset: 'exempt', none: true },
  { screen: 'protest', preset: 'fail', tail: true },
  { screen: 'protest', preset: 'fail', arm: true },
  { screen: 'protest', preset: 'last', tail: true },
  { screen: 'injury', preset: null, tail: true },
  { screen: 'injury', preset: 'stop' },
  { screen: 'injury', preset: 'stop-fade' },
  { screen: 'injury', preset: 'training', tail: true },
  // 回34b（T-506）。text：文の入れ物（上の「文の入れ物」）。confirm（回41 で cards から改めた）：開いたあと、2回押しの階級のカード（button[data-confirm]）を
  // 1枚ずつ1回押して構え、替わった文（「もう一度押すと、〇〇級に変えて…を返上します」）も見る
  { screen: 'gymrank', preset: null, text: '[data-rank-note], [data-rule]' },
  { screen: 'gymrank', preset: 'second', text: '[data-rank-note], [data-rule]' },
  { screen: 'gymrank', preset: 'buried', text: '[data-rank-note], [data-rule]' },
  { screen: 'gymrank', preset: 'announce', text: '[data-rank-note], [data-rule]' },
  // 回41（T-506c）：classchange のカードのペナルティ（.wc-penalty。weight と同じ部品）も入れ物として見る
  { screen: 'classchange', preset: null, text: '[data-reason], .wc-penalty' },
  { screen: 'classchange', preset: 'vacate', text: '[data-reason], .wc-penalty', confirm: { note: '[data-reason]', text: /^もう一度押すと、.+に変えて.+を返上します$/ } },
];
// 束C の見本（回41。上の説明の「束C」。見本の名前は Dopa.ui.listPresets() と tests/e2e/targets.json で確かめた）。
// 説明の文が出ない見本（created・created:drawing・milestone・result）は入れない（文の入れ物がない）
const BUNDLE_C_CHOOSE = [
  { screen: 'create', preset: null, text: '.create-style-note' },
  { screen: 'create', preset: 'filled', text: '.create-style-note' },
  { screen: 'created', preset: 'genius', text: '.created-perk-note' },
  { screen: 'created', preset: 'perks', text: '.created-perk-note' },
  { screen: 'created', preset: 'genius-gold', text: '.created-perk-note' },
  { screen: 'weight', preset: null, text: '.weight-legend, .wc-penalty' },
  { screen: 'weight', preset: 'single', text: '.weight-legend, .wc-penalty' },
  { screen: 'weight', preset: 'last', text: '.weight-legend, .wc-penalty' },
  { screen: 'result', preset: 'not-saved', text: '.res-save-note' },
  { screen: 'book', preset: null, plain: '.bk-empty-line' },
  { screen: 'book', preset: 'full', text: '.bk-full' }, // D-174 (4)
  { screen: 'book', preset: 'no-storage', text: '.bk-no-storage', plain: '.bk-empty-line' },
];
const BUNDLE_C_NOTICE = [
  { screen: 'milestone', preset: 'many', text: '.ms-note' },
  { screen: 'milestone', preset: 'inherit', text: '.ms-note' },
  // T-729（D-201）で作り直した形：おすすめの理由・見込みのことわり・注意の文が行を詰める形。話が来たわけ（.tr-reason）は短い1行で、箱に分けない
  ...[null, 'spirit', 'stay', 'rich'].map((preset) => ({ screen: 'transfer', preset, text: '.tr-advice-reason, .tr-note, .tr-confirm-note', confirm: { note: '.tr-confirm-note', text: /^もう一度押すと、.+に移る$/ } })),
  ...[null, 'three', 'confirm'].map((preset) => ({ screen: 'titlechoice', preset, text: '.tc-note', confirm: { note: '.tc-note', text: /^もう一度押すと、.+/ } })),
  ...[null, 'last', 'hopeless', 'champion'].map((preset) => ({ screen: 'advice', preset, text: '.ad-note', plain: preset === 'hopeless' ? '.ad-hopeless, .ad-reason-text' : '.ad-reason-text', confirm: { note: '.ad-note', text: /^もう一度押すと、引退する/ } })),
  { screen: 'honor', preset: null, plain: '.hn-farewell' },
  { screen: 'honor', preset: 'walk', plain: '.hn-farewell' },
];
// 行を詰める形（.phrases-fill）の文があるはずの画面（D-122 (1)。gym の説明の1行とジムのひとこと。T-412 の protest の注意の文の本体）
const FILL_SCREENS = ['gym', 'protest'];
// 見本の表（docs/backlog.md の T-410・T-411）に、語の途中の折れとして名前の出た語（「受け皿」は T-411 の dev-ui の報告と D-122 (2)：
// 小箱の分け方は「受け｜皿」を割るので、行の変わり目がそこに来ていないかを見る。T-412 の見本の表の「プロ/テスト」と、protest・injury の文の語）
// 回34b で、D-169 の見本（gymrank の「相手／が」、classchange:vacate の「返上しま／す」）の語を足した。
// 回41 で、D-174 (1) の見本（created の「素／質の天井」）の語を足した
const FORBIDDEN = ['能力', 'ランカー', 'ボーナス', '環太平洋', '通らなかった', 'ふつう', '練習', '受け皿', 'プロテスト', '再受験', '名鑑', '回復力', '怪我', '引退', 'ドクターストップ', '相手が', '返上します', '素質'];
// 終わりの箱（T-412）
const TAIL = '[data-phrase-tail]';
// WebKit で広げ直して見る大きさ（環境の 390×844 のあと）。回41 で、回35b の qa が折れを見つけた 375×812・414×896 を足した（D-177 の8）
const WEBKIT_MORE = [{ width: 360, height: 640 }, { width: 320, height: 568 }, { width: 375, height: 812 }, { width: 414, height: 896 }];
// 箱として見る要素（文の外側と、王座の列の見出しの切れ目）
const SCOPE = '.phrases, [data-sim-col]';

// ページの中で、SCOPE の要素ごとに行の変わり目を求めて、語の途中のものを返す。probe は測り方の確かめ
const scan = (browser, args) => browser.evaluate(({ scope, forbidden, tailScope }) => {
  const KANJI = /[\p{Script=Han}々〆]/u;
  const KATA = /[\p{Script=Katakana}ー]/u;
  const HIRA = /\p{Script=Hiragana}/u;
  const ALNUM = /[0-9A-Za-z０-９Ａ-Ｚａ-ｚ]/;
  const NO_START = /[、。，．,.)）」』】〕・：:；;！？!?%％×ーぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ々〜~]/;
  const OPEN = /[（(「『【〔]/;
  const AFTER = /[)）」』】〕・：:、。]/;
  const kind = (ch) => (KANJI.test(ch) ? 'kanji' : KATA.test(ch) ? 'kata' : ALNUM.test(ch) ? 'alnum' : 'other');
  const leaf = (node) => node.parentElement.closest('.phrase-word, .sm-col-part, .phrase') || node.parentElement;

  // 要素の中の字を、描かれた位置と、入っている箱と一緒に並べる（幅のない字・描かれていない字は除く）
  function chars(root) {
    const out = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const s = n.data;
      for (let i = 0; i < s.length; i++) {
        const code = s.codePointAt(i);
        const len = code > 0xffff ? 2 : 1;
        range.setStart(n, i);
        range.setEnd(n, i + len);
        const r = range.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && !/\s/.test(s[i])) out.push({ ch: s.slice(i, i + len), top: r.top, h: r.height, left: r.left, right: r.right, box: leaf(n) });
        i += len - 1;
      }
    }
    return out;
  }

  // 行の変わり目の位置（字の並びの添え字。その字から次の行）
  function breaks(cs) {
    const at = [];
    for (let i = 1; i < cs.length; i++) if (cs[i].top > cs[i - 1].top + cs[i - 1].h * 0.5) at.push(i);
    return at;
  }

  function why(a, b, sameBox) {
    if (NO_START.test(b.ch)) return '行の頭に来てはいけない字';
    if (HIRA.test(b.ch) && !AFTER.test(a.ch)) return 'ひらがなの前';
    if (OPEN.test(a.ch)) return '開き括弧のあと';
    const k = kind(a.ch);
    if (sameBox && k !== 'other' && k === kind(b.ch)) return '同じ箱の中の' + (k === 'kanji' ? '漢字' : k === 'kata' ? 'カタカナ' : '数字・英字') + 'どうし';
    return null;
  }

  // 測り方の確かめ：細い欄（3字ぶん）に入れた長い文は、何行にも分かれる
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;left:0;top:0;width:3em;visibility:hidden;font-size:16px;line-height:1.5';
  probe.textContent = '環太平洋王座決定戦のテスト';
  document.body.appendChild(probe);
  const probeBreaks = breaks(chars(probe)).length;
  probe.remove();

  // 欄の中身の左右の端と寄せ方：文の外側から上へたどって、最初の inline でない要素
  function room(root) {
    let c = root;
    while (c && c !== document.body) {
      const d = getComputedStyle(c).display;
      if (!d.startsWith('inline') && d !== 'contents') break;
      c = c.parentElement;
    }
    const cs = getComputedStyle(c);
    const r = c.getBoundingClientRect();
    const left = r.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
    const right = r.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth);
    return { left, right, center: cs.textAlign === 'center' };
  }
  // 行の残り：左寄せなら欄の右端 − 行のいちばん右の字の右端、中寄せなら欄の幅 − 行の字の左端から右端まで
  const restOf = (rm, line) => (rm.center ? rm.right - rm.left - (Math.max(...line.map((c) => c.right)) - Math.min(...line.map((c) => c.left))) : rm.right - Math.max(...line.map((c) => c.right)));

  // 行を詰める形の右の余り（上の説明）。見つけたものを返す
  function fillCheck(root, cs, at, text) {
    const found = [];
    const rm = room(root);
    let start = 0;
    for (const i of at) {
      const a = cs[i - 1];
      const b = cs[i];
      const rest = restOf(rm, cs.slice(start, i));
      start = i;
      if (a.box === b.box) continue; // 小箱の中の折れ（語の途中の折れの確かめが見る）
      let j = i;
      while (j + 1 < cs.length && cs[j + 1].box === b.box && Math.abs(cs[j + 1].top - b.top) < b.h * 0.5) j += 1;
      if (j + 1 < cs.length && cs[j + 1].box === b.box) continue; // 小箱が2行にまたがる（1行より長い）
      const unit = cs[j].right - b.left;
      if (unit <= rest - 1) {
        found.push(`「${text.slice(Math.max(0, i - 8), i)}／${text.slice(i, i + 8)}」（前の行の残り ${Math.round(rest)}px に次の小箱 ${Math.round(unit)}px が入る）`);
      }
    }
    return found;
  }

  let fillProbeFound = 0;
  // 右の余りの測り方の確かめ：広い欄（10字ぶん）で、2つ目の小箱を <br> で次の行へ回すと、右の余りが1つ見つかる
  const fillProbe = document.createElement('div');
  fillProbe.style.cssText = 'position:absolute;left:0;top:0;width:10em;visibility:hidden;font-size:16px;line-height:1.5';
  fillProbe.innerHTML = '<span class="phrases phrases-fill"><span class="phrase-word">ふつうの</span><br><span class="phrase-word">受け皿</span></span>';
  document.body.appendChild(fillProbe);
  {
    const root = fillProbe.firstChild;
    const cs = chars(root);
    fillProbeFound = fillCheck(root, cs, breaks(cs), cs.map((c) => c.ch).join('')).length;
  }
  fillProbe.remove();

  const fillBad = [];
  let fillTexts = 0;
  let fillBreaks = 0;
  const bad = [];
  let blocks = 0;
  let total = 0;
  let multi = 0;
  for (const root of document.querySelectorAll(scope)) {
    if (root.parentElement && root.parentElement.closest(scope)) continue; // 外側の箱で見る
    const cs = chars(root);
    if (!cs.length) continue;
    blocks += 1;
    const text = cs.map((c) => c.ch).join('');
    const at = breaks(cs);
    total += at.length;
    if (at.length) multi += 1;
    if (root.classList.contains('phrases-fill')) {
      fillTexts += 1;
      fillBreaks += at.length;
      fillBad.push(...fillCheck(root, cs, at, text));
    }
    for (const i of at) {
      const a = cs[i - 1];
      const b = cs[i];
      let reason = why(a, b, a.box === b.box);
      if (!reason) {
        const word = forbidden.find((w) => {
          for (let s = Math.max(0, i - w.length + 1); s < i; s++) if (text.startsWith(w, s)) return true;
          return false;
        });
        if (word) reason = '「' + word + '」をまたぐ';
      }
      if (reason) bad.push(`「${text.slice(Math.max(0, i - 8), i)}／${text.slice(i, i + 8)}」（${reason}）`);
    }
  }
  // 終わりの箱（上の説明）。本体は箱の1つ前の兄弟の要素（<wbr> と <br> は飛ばす。<br> で回したときも「入るのに次の行へ」として見つける）
  const tailBad = [];
  let tails = 0;
  let tailWrapped = 0;
  let tailBodyLines = 0;
  for (const tail of document.querySelectorAll(tailScope)) {
    const ts = chars(tail);
    if (!ts.length) continue;
    tails += 1;
    const ttext = ts.map((c) => c.ch).join('');
    let body = tail.previousElementSibling;
    while (body && (body.tagName === 'WBR' || body.tagName === 'BR')) body = body.previousElementSibling;
    const bs = body ? chars(body) : [];
    if (!bs.length) {
      tailBad.push(`「${ttext}」（前に文の本体がない）`);
      continue;
    }
    const btext = bs.map((c) => c.ch).join('');
    if (breaks(ts).length) tailBad.push(`「${ttext}」（終わりの箱の中で行が変わる）`);
    const a = bs[bs.length - 1];
    const b = ts[0];
    if (breaks(bs).length) tailBodyLines += 1;
    if (!(b.top > a.top + a.h * 0.5)) continue; // 本体の最後の字と同じ行
    tailWrapped += 1;
    const reason = why(a, b, false);
    if (reason) tailBad.push(`「${btext.slice(-8)}／${ttext}」（本体と終わりの箱の境：${reason}）`);
    if (breaks(ts).length) continue; // 箱が1行に入らない（行の頭に回ってよい）
    const line = bs.filter((c) => Math.abs(c.top - a.top) < a.h * 0.5);
    // 欄は箱の親からたどる（箱そのものが inline でなくなったとき〔display:block など〕に、箱を欄と取り違えて見逃さない。T-412 の差し戻しの検証の回）
    const rest = restOf(room(tail.parentElement), line);
    const unit = Math.max(...ts.map((c) => c.right)) - Math.min(...ts.map((c) => c.left));
    if (unit <= rest - 1) tailBad.push(`「${btext.slice(-8)}／${ttext}」（本体の最後の行の残り ${Math.round(rest)}px に終わりの箱 ${Math.round(unit)}px が入るのに次の行へ）`);
  }
  // 終わりの箱の測り方の確かめ：広い欄（20字ぶん）で、短い本体のあとの箱を <br> で次の行へ回すと1つ、箱の中に <br> を入れると1つ、
  // 箱を block（幅は中身のまま）にして次の行へ回すと1つ見つかる（3つ目は T-412 の差し戻しの検証の回で足した）
  let tailProbeFound = 0;
  for (const html of ['<span class="phrases">ふつうの</span><br><span data-phrase-tail>（名鑑に残る）</span>', '<span class="phrases">ふつうの</span><wbr><span data-phrase-tail>（名鑑に<br>残る）</span>', '<span class="phrases">ふつうの</span><wbr><span data-phrase-tail style="display:block;width:fit-content">（名鑑に残る）</span>']) {
    const tp = document.createElement('div');
    tp.style.cssText = 'position:absolute;left:0;top:0;width:20em;visibility:hidden;font-size:16px;line-height:1.5';
    tp.innerHTML = html;
    document.body.appendChild(tp);
    const tail = tp.querySelector('[data-phrase-tail]');
    const ts = chars(tail);
    const bs = chars(tp.firstChild);
    const a = bs[bs.length - 1];
    if (breaks(ts).length) tailProbeFound += 1;
    else if (ts[0].top > a.top + a.h * 0.5 && Math.max(...ts.map((c) => c.right)) - Math.min(...ts.map((c) => c.left)) <= restOf(room(tail.parentElement), bs) - 1) tailProbeFound += 1;
    tp.remove();
  }

  return { probeBreaks, blocks, total, multi, bad, fillProbeFound, fillTexts, fillBreaks, fillBad, tails, tailWrapped, tailBodyLines, tailBad, tailProbeFound, viewport: `${innerWidth}x${innerHeight}`, webkit: !/Chrome\//.test(navigator.userAgent) };
}, args);

// 画面の自己テストの「説明の文が折れない箱に分かれ…」の項目の合否と detail（T-412 の差し戻しの検証の回で足した）。
// 終わりの箱の見本では、自己テスト（Dopa.ui.phraseTailProblems。箱の矩形の縦の重なりで行を比べる）が読んだ「同じ行・次の行」が、
// ここで描かれた字の矩形から求めた次の行へ回った箱の数（scan の tailWrapped）と食い違わないことを見る。
// 自己テストの誤った不合格（WebKit で inline と inline-block の上端の差 1.42px を別の行と読んだ）は「自己テストの不合格」で見つかるが、
// 誤った合格（回っているのに「同じ行」と読んで、入るかを確かめない）は不合格に出ないので、ここで突き合わせる
const PHRASE_TEST = '説明の文が折れない箱に分かれ';
const phraseSelftest = (browser) => browser.evaluate((name) => {
  const pre = document.getElementById('selftest-result');
  const st = pre && pre.textContent ? JSON.parse(pre.textContent) : null;
  const hit = st ? st.results.filter((x) => x.name.includes(name)) : [];
  return hit.map((x) => ({ name: x.name, ok: x.ok, detail: x.detail }));
}, PHRASE_TEST);

// 「あきらめる」を1回押して構える（DOM の click。押した操作は confirmGroup の1回目で、game.act はかからない）。
// 返す：構えられたか、替わった文、文の欄の高さ（前と後）、横スクロール
const arm = (browser) => browser.evaluate(() => {
  const button = document.querySelector('[data-action="give-up"]');
  const note = document.querySelector('[data-giveup-note]');
  if (!button || !note) return { ok: false, button: !!button, note: !!note };
  const before = note.getBoundingClientRect().height;
  button.click();
  return {
    ok: button.hasAttribute('data-armed') && note.hasAttribute('data-armed-text'),
    text: note.textContent,
    before,
    after: note.getBoundingClientRect().height,
    scrollWidth: document.documentElement.scrollWidth,
  };
});

// 文の入れ物（回34b。上の「文の入れ物」）が、行を詰める形の折れない箱（.phrases-fill）で、箱の字が入れ物の文のまま（足し引きがない）か。
// fill が偽なら（回41。束C の plain）、parts.phrases のふつうの形（.phrases で .phrases-fill でない）で文のままか。
// 返す：入れ物の数と、そうでない入れ物の文
const formCheck = (browser, sel, fill = true) => browser.evaluate(({ s, f }) => {
  const list = [...document.querySelectorAll(s)];
  const bad = list.filter((e) => {
    const ph = e.querySelector(f ? '.phrases-fill' : '.phrases:not(.phrases-fill)');
    return !ph || ph.textContent !== e.textContent;
  }).map((e) => e.textContent.trim().slice(0, 24));
  return { count: list.length, bad };
}, { s: sel, f: fill });

// 2回押しのボタン（button[data-confirm]。classchange:vacate の階級のカード、transfer の「移籍する」、titlechoice の返上・勇退、
// advice の「引退する」）の i 番目を1回押して構える（DOM の click。1回目は ui.parts.confirmGroup が構えるだけで game.act はかからない。
// 別のボタンを押すと、そのボタンが構え直される）。もう構えてあるボタン（titlechoice:confirm）は、押すと先へ進むので押さずに skipped を返す。
// 返す：構えられたか、ボタンの名前、替わった文（noteSel）、文の欄の高さ（押す前と後。見るだけで合否にはしない）
const armCard = (browser, i, noteSel) => browser.evaluate(({ n, sel }) => {
  const cards = document.querySelectorAll('button[data-confirm]');
  const card = cards[n];
  const note = document.querySelector(sel);
  if (!card || !note) return { ok: false, card: !!card, note: !!note, cards: cards.length };
  const label = card.getAttribute('data-weight') || card.getAttribute('data-choice') || card.getAttribute('data-action');
  if (card.hasAttribute('data-armed')) return { skipped: true, label, text: note.textContent };
  const before = note.getBoundingClientRect().height;
  card.click();
  return {
    ok: card.hasAttribute('data-armed') && note.hasAttribute('data-armed-text'),
    label,
    text: note.textContent,
    before,
    after: note.getBoundingClientRect().height,
    scrollWidth: document.documentElement.scrollWidth,
  };
}, { n: i, sel: noteSel });

// 見る画面の一覧 list を、環境の大きさ（WebKit は WEBKIT_MORE にも広げ直して）で順に開いて見る。title は最後に出す detail の見出し
async function runScreens({ app, browser }, list, title) {
  const net = await guard(browser);
  await app.open(pathOf(list[0]));
  await readSelftest(browser);
  const webkit = await browser.evaluate(() => !/Chrome\//.test(navigator.userAgent));
  const sizes = [null, ...(webkit ? WEBKIT_MORE : [])];
  const problems = [];
  const details = [];
  for (const size of sizes) {
    if (size) await browser.setViewport(size);
    for (const t of list) {
      await app.open(pathOf(t));
      const st = await readSelftest(browser);
      problems.push(...st.problems);
      const own = t.arm ? null : await phraseSelftest(browser);
      let armed = null;
      if (t.arm) armed = await arm(browser);
      // 文の入れ物も外側の箱として見る（回34b。回41 で plain も）
      const scope = [SCOPE, t.text, t.plain].filter(Boolean).join(', ');
      const r = await scan(browser, { scope, forbidden: FORBIDDEN, tailScope: TAIL });
      const where = `${r.webkit ? 'webkit' : 'chromium'} ${r.viewport} ${t.screen}${t.preset ? ':' + t.preset : ''}${t.arm ? '（構えたあと）' : ''}`;
      if (t.arm) {
        // 構えたあと：文が替わり（data-armed-text）、文の欄の高さが変わらない（2行ぶんを取ってある。protest.css の .pt-note-giveup）
        expect.soft(armed && armed.ok, `${where}：「あきらめる」を構えられない（${JSON.stringify(armed)}）`).toBe(true);
        expect.soft(armed && armed.text, `${where}：構えたあとの文`).toBe('もう一度押すと、あきらめて引退します');
        expect.soft(armed && Math.abs(armed.after - armed.before) <= 0.5, `${where}：構えて文の欄の高さが変わる（${armed && armed.before}→${armed && armed.after}）`).toBe(true);
        expect.soft(armed && armed.scrollWidth, `${where}：構えたあとの横スクロール`).toBeLessThanOrEqual(st.innerWidth);
      }
      // 広げ直した大きさでは screens.e2e.mjs が回らないので、自己テスト（Dopa.ui.phraseProblems を含む）と横スクロールもここで見る
      expect.soft(st.failed, `${where}：自己テストの不合格`).toEqual([]);
      expect.soft(st.scrollWidth, `${where}：横スクロール`).toBeLessThanOrEqual(st.innerWidth);
      expect.soft(r.probeBreaks, `${where}：測り方の確かめ（細い欄の長い文に行の変わり目が見つかる）`).toBeGreaterThan(2);
      if (t.none) expect.soft(r.blocks, `${where}：注意の文がないはずの見本に折れない箱の文がある`).toBe(0);
      else expect.soft(r.blocks, `${where}：折れない箱の文が見つからない`).toBeGreaterThan(0);
      expect.soft(r.bad, `${where}：語の途中の折れ（文${r.blocks}・2行以上の文${r.multi}・変わり目${r.total}）`).toEqual([]);
      expect.soft(r.fillProbeFound, `${where}：右の余りの測り方の確かめ（<br> で回した小箱が見つかる）`).toBe(1);
      if (FILL_SCREENS.includes(t.screen) && !t.none) expect.soft(r.fillTexts, `${where}：行を詰める形（.phrases-fill）の文が見つからない`).toBeGreaterThan(0);
      expect.soft(r.fillBad, `${where}：行を詰める形の文が欄の幅より手前で折れて右が余る（文${r.fillTexts}・変わり目${r.fillBreaks}）`).toEqual([]);
      expect.soft(r.tailProbeFound, `${where}：終わりの箱の測り方の確かめ（<br> で回した箱、箱の中の <br>、block で回した箱が見つかる）`).toBe(3);
      if (t.tail) expect.soft(r.tails, `${where}：終わりの箱（${TAIL}）が見つからない`).toBeGreaterThan(0);
      // 自己テストの読んだ行と、ここで求めた行の突き合わせ（上の phraseSelftest の説明）
      if (own && ['protest', 'injury'].includes(t.screen)) {
        expect.soft(own.length, `${where}：自己テストに「${PHRASE_TEST}」の項目がない`).toBe(1);
        const d = own[0] && own[0].ok ? String(own[0].detail) : '';
        details.push(`${where}：${own[0] ? own[0].detail : '（項目なし）'}`);
        if (t.tail && t.screen === 'injury') expect.soft(d, `${where}：自己テストのいまの値の行が、描かれた字と食い違う（次の行へ回った箱 ${r.tailWrapped}）`).toContain(`いまの値 ${r.tailWrapped ? '次の行' : '同じ行'}`);
        if (t.tail && t.screen === 'protest') expect.soft(d, `${where}：自己テストの括弧書きの行が、描かれた字と食い違う（箱 ${r.tails}・次の行へ回った箱 ${r.tailWrapped}）`).toContain(`括弧書き ${r.tails}（次の行 ${r.tailWrapped}）`);
      }
      expect.soft(r.tailBad, `${where}：終わりの箱の折れ（箱${r.tails}・次の行へ回った箱${r.tailWrapped}・本体が2行以上${r.tailBodyLines}）`).toEqual([]);
      // 文の入れ物（回34b。T-506）：入れ物があり、中が行を詰める形の折れない箱で文のまま
      if (t.text) {
        const f = await formCheck(browser, t.text);
        expect.soft(f.count, `${where}：文の入れ物（${t.text}）が見つからない`).toBeGreaterThan(0);
        expect.soft(f.bad, `${where}：行を詰める形の折れない箱（.phrases-fill。文のまま）でない文`).toEqual([]);
      }
      // 文の入れ物（回41。束C の plain）：入れ物があり、中が parts.phrases のふつうの形で文のまま
      if (t.plain) {
        const f = await formCheck(browser, t.plain, false);
        expect.soft(f.count, `${where}：文の入れ物（${t.plain}）が見つからない`).toBeGreaterThan(0);
        expect.soft(f.bad, `${where}：ふつうの形の折れない箱（.phrases。文のまま）でない文`).toEqual([]);
      }
      // 証拠の画像（比べない）。WebKit の広げ直した大きさは基準画像がないので、目で見られるように撮る。sim:done は引退の形の表まで送って撮る
      if (size) {
        const name = `${t.screen}${t.preset ? '-' + t.preset : ''}${t.arm ? '-armed' : ''}-${where.split(' ')[1]}`;
        await app.screenshot(`phrases-${name}`);
        if (t.preset === 'done') {
          await browser.evaluate(() => { const e = document.querySelector('[data-sim-endings]'); if (e) e.scrollIntoView({ block: 'center' }); return true; });
          await app.screenshot(`phrases-${name}-endings`);
        }
      }
      // 2回押しの1回目の文（回34b。T-506。classchange:vacate。回41 で transfer・titlechoice・advice にも）：ボタンを1つずつ構え、替わった文を同じように見る
      if (t.confirm) {
        const n = await browser.evaluate(() => document.querySelectorAll('button[data-confirm]').length);
        expect.soft(n, `${where}：2回押しのボタン（button[data-confirm]）がない`).toBeGreaterThan(0);
        let pressed = 0;
        for (let i = 0; i < n; i++) {
          const c = await armCard(browser, i, t.confirm.note);
          const at = `${where}（${c.label || i + 1 + '番目'}を構えたあと）`;
          if (c.skipped) {
            details.push(`${at}：もう構えてあるので押さない（「${c.text}」は開いたときに見た）`);
            continue;
          }
          pressed += 1;
          const rc = await scan(browser, { scope, forbidden: FORBIDDEN, tailScope: TAIL });
          expect.soft(c.ok, `${at}：構えられない（${JSON.stringify(c)}）`).toBe(true);
          expect.soft(String(c.text), `${at}：構えたあとの文`).toMatch(t.confirm.text);
          expect.soft(c.scrollWidth, `${at}：構えたあとの横スクロール`).toBeLessThanOrEqual(st.innerWidth);
          expect.soft(rc.probeBreaks, `${at}：測り方の確かめ`).toBeGreaterThan(2);
          expect.soft(rc.blocks, `${at}：折れない箱の文が見つからない`).toBeGreaterThan(0);
          expect.soft(rc.bad, `${at}：語の途中の折れ（文${rc.blocks}・2行以上の文${rc.multi}・変わり目${rc.total}）`).toEqual([]);
          const f = await formCheck(browser, t.text);
          expect.soft(f.bad, `${at}：行を詰める形の折れない箱（.phrases-fill。文のまま）でない文`).toEqual([]);
          if (t.plain) expect.soft((await formCheck(browser, t.plain, false)).bad, `${at}：ふつうの形の折れない箱（.phrases。文のまま）でない文`).toEqual([]);
          details.push(`${at}：「${c.text}」文の欄の高さ ${c.before}→${c.after}`);
          if (size) await app.screenshot(`phrases-${t.screen}-${t.preset}-armed-${c.label || i}-${where.split(' ')[1]}`);
        }
        expect.soft(pressed, `${where}：構えて見た2回押しのボタンがない`).toBeGreaterThan(0);
      }
    }
  }
  console.log(`${title}：\n${details.join('\n')}`);
  expect.soft([...problems, ...net]).toEqual([]);
}

test('phrases no mid-word break', async ({ app, browser }) => {
  await runScreens({ app, browser }, SCREENS, `自己テストの「${PHRASE_TEST}」の detail と、classchange:vacate の構えたときの文`);
});

// 束C の見本（回41）。選ぶ画面・結果・名鑑（T-506c。book:full は D-174 (4)）と、知らせの画面（T-506d）
test('phrases bundle C choose screens', async ({ app, browser }) => {
  await runScreens({ app, browser }, BUNDLE_C_CHOOSE, '束C（選ぶ画面・結果・名鑑）');
});

test('phrases bundle C notice screens', async ({ app, browser }) => {
  await runScreens({ app, browser }, BUNDLE_C_NOTICE, '束C（知らせの画面）の構えたときの文');
});

// 遊び方の怪我の表（T-410 の見本の表の howto：見出しが3列〔重さ・確率・効き方〕にそろう）。
// howto の基準画像は1画面目だけで怪我の表が写らないので、ここで列の位置を測る：見出しが3つ、どの行も中身が3つ、
// 見出しと中身の同じ列の左右の端が1画素の内でそろい、列が左から重ならずに並ぶ。証拠の画像を attempt の screenshots/ に撮る（比べない）
const injuryColumns = (browser) => browser.evaluate(() => {
  const table = document.querySelector('[data-table="injury"]');
  if (!table) return null;
  table.scrollIntoView({ block: 'center' });
  const box = (e) => {
    const r = e.getBoundingClientRect();
    return { left: Math.round(r.left), right: Math.round(r.right), text: e.textContent.trim() };
  };
  const head = [...table.querySelectorAll('.hw-thead > .hw-th')].map(box);
  const rows = [...table.querySelectorAll('.hw-tr[data-row]')].map((r) => ({ key: r.dataset.row, cells: [...r.querySelectorAll(':scope > .hw-td')].map(box) }));
  return { head, rows, viewport: `${innerWidth}x${innerHeight}`, webkit: !/Chrome\//.test(navigator.userAgent) };
});

test('howto injury table columns', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(pathOf({ screen: 'howto', preset: null }));
  const problems = [...(await readSelftest(browser)).problems];
  const webkit = await browser.evaluate(() => !/Chrome\//.test(navigator.userAgent));
  const sizes = [null, ...(webkit ? WEBKIT_MORE : [])];
  for (const size of sizes) {
    if (size) {
      await browser.setViewport(size);
      await app.open(pathOf({ screen: 'howto', preset: null }));
      problems.push(...(await readSelftest(browser)).problems);
    }
    const t = await injuryColumns(browser);
    expect(t, '怪我の表（[data-table="injury"]）がない').not.toBeNull();
    const where = `${t.webkit ? 'webkit' : 'chromium'} ${t.viewport}`;
    expect.soft(t.head.map((h) => h.text), `${where}：怪我の表の見出し`).toEqual(['重さ', '確率', '効き方']);
    expect.soft(t.rows.length, `${where}：怪我の表の行の数`).toBeGreaterThan(0);
    const off = [];
    for (const r of t.rows) {
      if (r.cells.length !== t.head.length) {
        off.push(`${r.key}：中身が${r.cells.length}つ`);
        continue;
      }
      r.cells.forEach((c, i) => {
        const h = t.head[i];
        if (Math.abs(c.left - h.left) > 1 || Math.abs(c.right - h.right) > 1) off.push(`${r.key} の${i + 1}列目（${c.text}）：${c.left}〜${c.right}、見出し「${h.text}」は ${h.left}〜${h.right}`);
      });
    }
    for (let i = 1; i < t.head.length; i++) if (t.head[i].left < t.head[i - 1].right - 1) off.push(`見出しの${i}列目と${i + 1}列目が重なる`);
    expect.soft(off, `${where}：怪我の表の列がそろわない`).toEqual([]);
    await app.screenshot(`howto-injury-${where.replace(' ', '-')}`);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});
