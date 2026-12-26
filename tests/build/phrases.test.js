'use strict';
// 説明の文の折れない箱（T-410。Dopa.ui.parts.phrases。docs/api.md 9節「共通の部品」）。
// src/ui/parts.js を、要素を作るだけの小さな document を置いた vm に読み込んで、
//   - 箱（.phrase）をつなぐと文のまま（言葉を変えない）で、読点・句点のあとで区切る（閉じ括弧などが行の頭に来る所では区切らない）
//   - 箱の中の語のまとまりの小箱（.phrase-word）が、語の途中で切れない（「その能/力の才」「ランカ/ー以降」「通らなかっ/た」を作らない）
//   - 「」でくくった名前の中では切らない、箱と箱・小箱と小箱のあいだに <wbr>、attrs は外側の span に付く（text は使わない）
// を確かめる。画面での折れ方（箱の中で2行に折れていないか）は、howto・sim の自己テスト（ui.phraseProblems）が見る。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..');

function fakeDocument() {
  function node(tag) {
    return {
      tag: tag,
      attrs: {},
      children: [],
      text: '',
      setAttribute(k, v) {
        this.attrs[k] = String(v);
      },
      appendChild(c) {
        this.children.push(c);
        return c;
      },
      set textContent(v) {
        this.text = String(v);
      },
      get textContent() {
        return this.text + this.children.map((c) => c.textContent).join('');
      },
    };
  }
  return { createElement: node };
}

function load() {
  const sandbox = { console, document: fakeDocument() };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'parts.js'), 'utf8'), sandbox, { filename: 'src/ui/parts.js' });
  return sandbox.Dopa.ui.parts;
}

const parts = load();

// 箱の並び：[[小箱の文字, ...], ...]。あいだの <wbr> の数も返す
function shape(span) {
  const boxes = [];
  let wbr = 0;
  for (const c of span.children) {
    if (c.tag === 'wbr') {
      wbr += 1;
      continue;
    }
    assert.equal(c.attrs.class, 'phrase');
    const words = [];
    for (const w of c.children) {
      if (w.tag === 'wbr') {
        wbr += 1;
        continue;
      }
      assert.equal(w.attrs.class, 'phrase-word');
      words.push(w.text);
    }
    boxes.push(words);
  }
  return { boxes, wbr };
}

const SAMPLES = [
  '超大以上が出たリールは、20.0%でその能力の才（「パンチの才」など）を得る',
  '早熟・普通・晩成。時期（高校・C級・B級・ランカー以降）ごとに倍率が変わる',
  '選んだ先輩の成長ボーナス。2人の合計で最大+20%',
  'プロテストに通らなかった',
  '次の期は試合がない。練習の伸び×0.5。ランキングが1つ下がる',
  '「やるなら今だ。」と言った。',
  '',
];

test('parts.phrases：箱をつなぐと文のまま（言葉を変えない）', () => {
  for (const t of SAMPLES) assert.equal(parts.phrases(t).textContent, t);
  assert.equal(parts.phrases(undefined).textContent, '');
});

test('parts.phrases：読点・句点のあとで箱を区切る。閉じ括弧が箱の頭に来る所では区切らない', () => {
  const join = (t) => shape(parts.phrases(t)).boxes.map((b) => b.join(''));
  assert.deepEqual(join('超大以上が出たリールは、20.0%でその能力の才（「パンチの才」など）を得る'), ['超大以上が出たリールは、', '20.0%でその能力の才（「パンチの才」など）を得る']);
  assert.deepEqual(join('次の期は試合がない。練習の伸び×0.5。ランキングが1つ下がる'), ['次の期は試合がない。', '練習の伸び×0.5。', 'ランキングが1つ下がる']);
  assert.deepEqual(join('「やるなら今だ。」と言った。'), ['「やるなら今だ。」と言った。']);
  assert.deepEqual(join('プロテストに通らなかった'), ['プロテストに通らなかった']);
});

test('parts.phrases：語のまとまりの小箱が語の途中で切れない', () => {
  const words = (t) => shape(parts.phrases(t)).boxes.flat();
  assert.deepEqual(words('超大以上が出たリールは、20.0%でその能力の才（「パンチの才」など）を得る'), ['超大以上が', '出た', 'リールは、', '20.0%でその', '能力の', '才', '（「パンチの才」など）を', '得る']);
  assert.deepEqual(words('早熟・普通・晩成。時期（高校・C級・B級・ランカー以降）ごとに倍率が変わる'), ['早熟・', '普通・', '晩成。', '時期', '（高校・', 'C級・', 'B級・', 'ランカー以降）ごとに', '倍率が', '変わる']);
  assert.deepEqual(words('プロテストに通らなかった'), ['プロテストに', '通らなかった']);
  assert.deepEqual(words('練習の伸び×0.5。'), ['練習の', '伸び×0.5。']);
  assert.deepEqual(words('選んだ先輩の成長ボーナス。2人の合計で最大+20%'), ['選んだ', '先輩の', '成長ボーナス。', '2人の', '合計で', '最大+20%']);
  // 行の頭に来てはいけない字（、。）」・ー 小さい字 % × +）で小箱が始まらない
  for (const t of SAMPLES) for (const w of words(t)) assert.ok(!/^[、。）」・ーっゃゅょッャュョ%×+]/.test(w), `「${w}」で小箱が始まる（${t}）`);
});

// 前に漢字のない1字の漢字＋1字のひらがな（助詞を除く）のあとの漢字の前では分けない（T-506b。D-124 (3)。「受け/皿」を作らない）
test('parts.phrases：送りがなの付いた複合語（受け皿・効き方・選び方）を分けない。助詞のあとと、2字の漢字のあとは分ける', () => {
  const words = (t) => shape(parts.phrases(t)).boxes.flat();
  assert.deepEqual(words('全部ふつうの安全な受け皿'), ['全部ふつうの', '安全な', '受け皿']);
  assert.deepEqual(words('怪我の効き方'), ['怪我の', '効き方']);
  assert.deepEqual(words('ジムの選び方'), ['ジムの', '選び方']);
  assert.deepEqual(words('回し終えると出ます'), ['回し終えると', '出ます']);
  assert.deepEqual(words('仲間と比べ直す'), ['仲間と', '比べ直す']);
  assert.deepEqual(words('上限を超え始め'), ['上限を', '超え始め']);
  // 分ける：助詞（の）のあと、2字の漢字＋ひらがなのあと
  assert.deepEqual(words('その能力の才'), ['その', '能力の', '才']);
  assert.deepEqual(words('出場し続ける'), ['出場し', '続ける']);
});

// T-708 の回13d2：決着の一言に入る海外の相手の名前を、中黒のあとで折らない。言葉の並び（「高校・C級・」）の分け方は変えない
test('parts.phrases：片仮名の名前の中黒では切らない', () => {
  const words = (t) => shape(parts.phrases(t)).boxes.flat();
  assert.deepEqual(words('9回、レナト・オカンポを仕留めた。'), ['9回、', 'レナト・オカンポを', '仕留めた。']);
  assert.deepEqual(words('9回、レー・クオンの前に沈んだ。'), ['9回、', 'レー・クオンの', '前に', '沈んだ。']);
  assert.deepEqual(words('B級・ランカー以降'), ['B級・', 'ランカー以降']);
});

test('parts.phrases：「」でくくった名前の中では切らない', () => {
  const words = shape(parts.phrases('名鑑の「削除」でいらない選手を消す。「高みへの伸び」があれば半分にならない')).boxes.flat();
  assert.ok(words.some((w) => w.includes('「削除」')));
  assert.ok(words.some((w) => w.includes('「高みへの伸び」')));
});

test('parts.phrases：箱と箱・小箱と小箱のあいだに <wbr>。attrs は外側の span に付き、text は使わない', () => {
  const span = parts.phrases('次の期は試合がない。練習の伸び×0.5', { class: 'x', 'data-a': '1', text: 'ちがう文' });
  assert.equal(span.tag, 'span');
  assert.equal(span.attrs.class, 'phrases x');
  assert.equal(span.attrs['data-a'], '1');
  assert.equal(span.textContent, '次の期は試合がない。練習の伸び×0.5');
  const s = shape(span);
  const words = s.boxes.reduce((n, b) => n + b.length, 0);
  assert.equal(s.wbr, (s.boxes.length - 1) + (words - s.boxes.length));
  assert.equal(parts.phrases('あ').attrs.class, 'phrases');
});

// 行を詰める形（T-411。gym のひとことなど）：attrs の class に 'phrases-fill' を付けると、外側の span の class が
// 'phrases phrases-fill' になり、箱と小箱の分け方は同じ。CSS（src/styles/parts.css）は、その中の読点・句点の箱を折れてよい箱
// （display: inline）にし、語のまとまりの小箱は折れない箱（inline-block）のまま
test('parts.phrases：行を詰める形（phrases-fill）は class が付くだけで、分け方は同じ。CSS は読点・句点の箱だけを inline にする', () => {
  const t = '近所の小さなジム。会長はまじめ。全部ふつうの安全な受け皿';
  const fill = parts.phrases(t, { class: 'phrases-fill' });
  assert.equal(fill.attrs.class, 'phrases phrases-fill');
  assert.equal(fill.textContent, t);
  assert.deepEqual(shape(fill), shape(parts.phrases(t)));
  assert.ok(shape(fill).boxes.flat().includes('全部ふつうの'), '「ふ/つう」を作らない');
  const css = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'parts.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = /\.phrases-fill\s+\.phrase\s*\{([^}]*)\}/.exec(css);
  assert.ok(rule, '.phrases-fill .phrase の決まりがない');
  assert.match(rule[1], /display:\s*inline\s*;/);
  assert.ok(!/\.phrases-fill\s+\.phrase-word/.test(css), '語のまとまりの小箱は折れない箱のまま');
});
