'use strict';
// 長い相手の名前（T-708。docs/backlog.md M7 の回13d2。K8）。検査用の1枚だけに入る。
//
// ?name=long（tools/shot.mjs の --name long）は、見本の選手の名前を8文字にする（src/ui/presets.js）。相手の名前はエンジンが決めるので、
// ここで、見本の状態とイベントに出てくる相手の名前（試合・履歴・決着の一言の文の中）を全部、いちばん長い8文字の名前に置き換えてから
// 画面に渡す。乱数・数字・操作は変わらない（名前の字だけ）。?name=long でないときは何もしない。

(function (global) {
  const ui = global.Dopa.ui;
  // 海外の相手の名前のいちばん長い形（片仮名3字・「・」・片仮名4字。src/engine/fight.js の表にある組）
  const LONG_OPPONENT = 'レナト・オカンポ';

  // 相手の名前（鍵 opponent の、文字列か { name }）を集める
  function collect(v, out) {
    if (!v || typeof v !== 'object') return;
    for (const k of Object.keys(v)) {
      const name = k === 'opponent' && v[k] ? (typeof v[k] === 'string' ? v[k] : v[k].name) : null;
      if (typeof name === 'string' && name) out.add(name);
      collect(v[k], out);
    }
  }

  function rename(v, names) {
    if (typeof v === 'string') return names.reduce((s, n) => s.split(n).join(LONG_OPPONENT), v);
    if (Array.isArray(v)) return v.map((x) => rename(x, names));
    if (!v || typeof v !== 'object') return v;
    const out = {};
    for (const k of Object.keys(v)) out[k] = rename(v[k], names);
    return out;
  }

  const frame = ui.game.frame;
  ui.game.frame = function (state, events) {
    if (!ui.params || ui.params.name !== 'long') return frame(state, events);
    const found = new Set();
    collect([state, events], found);
    const names = Array.from(found).filter((n) => n !== LONG_OPPONENT);
    return frame(rename(state, names), rename(events, names));
  };

  // 相手の名前の出る所：対戦カードと「次の試合」、舞台、防衛の場面、結果カードの一覧
  const PLACES = '[data-opponent-name], .rg > span, .fi-cere-name, .res-fight-opponent';
  const MIN_FONT_PX = 12; // 字の下限（U6。--fs-min）
  ui.registerSelfTest('相手の名前が切れず、枠に収まり、12px 以上（name=long では8文字）', function (ctx) {
    if (!ctx.root) return ui.ok('0個');
    const long = ctx.params && ctx.params.name === 'long';
    const bad = [];
    const nodes = Array.from(ctx.root.querySelectorAll(PLACES)).filter((n) => n.getClientRects().length);
    for (const n of nodes) {
      const text = n.textContent;
      const cs = getComputedStyle(n);
      const r = n.getBoundingClientRect();
      const box = n.parentElement.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(n);
      const t = range.getBoundingClientRect();
      if (parseFloat(cs.fontSize) < MIN_FONT_PX) bad.push('「' + text + '」の字が ' + cs.fontSize);
      if (n.scrollWidth > n.clientWidth + 1 && cs.display !== 'inline') bad.push('「' + text + '」が切れています（中身 ' + n.scrollWidth + 'px・欄 ' + n.clientWidth + 'px）');
      if (Math.min(r.left, t.left) < box.left - 1 || Math.max(r.right, t.right) > box.right + 1) bad.push('「' + text + '」が枠の外に出ています');
      if (t.height > parseFloat(cs.fontSize) * 2) bad.push('「' + text + '」が2行になっています');
      if (long && Array.from(text).length !== 8) bad.push('name=long なのに「' + text + '」が8文字ではありません');
    }
    // 決着の一言：名前が語のまとまり1つの中にある（名前の途中で折れない）
    const after = ctx.root.querySelector('[data-after-comment]');
    if (long && after && after.textContent.includes(LONG_OPPONENT) && !Array.from(after.querySelectorAll('.phrase-word')).some((w) => w.textContent.includes(LONG_OPPONENT))) bad.push('決着の一言で名前が分かれています');
    return bad.length ? bad.join(' ／ ') : ui.ok(nodes.length + '個');
  });

  // 相手の名前の長さで、試合の画面の形が変わらない（T-708 の回13e3）：対戦カードの相手の名前を2〜8文字に替えて測り直しても、カードの
  // 高さと、省いたもの（data-omit）・詰め方の段（data-fit）が同じ。字が縮んでカードが低くなると、省き方の順が変わって攻守体の棒が消える
  const ROUND_PX = 0.1; // 箱の大きさの端数の丸め（1/64px）の許し
  const SWEEP = ['林優', '長谷川一郎', 'ダン・ロンド', 'イバン・ガリン', LONG_OPPONENT];
  ui.registerSelfTest('試合：相手の名前が2〜8文字のどれでも、カードの高さと省き方・詰め方が同じ（T-708）', function (ctx) {
    const wrap = ctx.root && ctx.root.querySelector('.fi[data-fight]');
    const names = wrap ? Array.from(wrap.querySelectorAll('[data-opponent-name]')) : [];
    if (!names.length) return ui.ok('対戦カードなし');
    // 演出の段で止めた見本は、測り直すと畳んだ行で測ってしまうので、カードの高さだけを見る（省き方は段のない同じ試合の見本が見る）
    const refit = !wrap.hasAttribute('data-fx');
    const set = (name, i) => {
      names[i].textContent = name;
      names[i].style.setProperty('--mc-len', Array.from(name).length);
    };
    const look = () => {
      if (refit) global.dispatchEvent(new Event('resize'));
      return {
        heights: names.map((n) => n.closest('.mc').getBoundingClientRect().height),
        form: '省き [' + (wrap.getAttribute('data-omit') || '') + ']・段 ' + (wrap.getAttribute('data-fit') || 0),
      };
    };
    const say = (x) => 'カード ' + x.heights.map((h) => h.toFixed(2)).join('・') + '・' + x.form;
    const was = names.map((n) => n.textContent);
    const first = look();
    const bad = [];
    try {
      for (const name of SWEEP) {
        names.forEach((n, i) => set(name, i));
        const now = look();
        if (now.form !== first.form || now.heights.some((h, k) => Math.abs(h - first.heights[k]) > ROUND_PX)) bad.push('「' + name + '」で ' + say(now));
      }
    } finally {
      was.forEach(set);
      look();
    }
    return bad.length ? '「' + was[0] + '」の ' + say(first) + ' が、' + bad.join('、') + ' に変わります' : ui.ok(say(first));
  }, { screen: 'fight' });
})(globalThis);
