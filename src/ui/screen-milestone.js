'use strict';
// 節目のまとめの画面（T-212。企画書10節「手に入れ方」、11節「特殊能力の継承」、3節「成長型」、17節 V3）。
// プレイ中の画面（360×560 にも1画面で収める）。局面 milestone（docs/api.md 4節。克服・開眼・継承・成長型の判明のどれかが
// あるときだけエンジンが入れる）。上の行は見出しだけ（「戻る」はない）。形は知らせの3画面で同じ（完了条件1）。
//
// - 中身は view.current（エンジンの enqueue('milestone', …) のデータ）をそのまま出す。表示名は Dopa.config から引く（K5）
//   - どの節目か：current.at（言い方は下の TEXT.at。config に言い方がないので画面が持つ。報告に書いた）
//   - 行の並びはエンジンの抽選の順（克服 → 開眼 → 継承）。種類ごとに札の色と文字を変えて見分けられるようにする（完了条件4）
//     - 克服（current.overcome）：消えたマイナス能力（config.perks.minus の label と note。名前に「消えた」、説明に打ち消し線）
//     - 開眼（current.gained）：得た特殊能力（config.perks の talents・rare の label と note）
//     - 継承（current.inherited）：得た特殊能力と、先輩の名前（row.from）
//   - 成長型の判明（current.growthType）：成長型の名前（config.growthTypes の label）と、どの時期に伸びる型か
//     （config.growthTypes の byStage の倍率を、時期ごとにそのまま並べる。1より上は赤、下は灰。1行の言い方は TEXT.growthNote。
//     config に言い方がないので画面が持つ。報告に書いた）
// - 「次へ」は next（完了条件2）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: '節目のまとめ',
    at: {
      highschoolEnd: '高校卒業',
      proTestPass: 'プロテスト合格',
      classB: 'B級昇格',
      classA: 'A級昇格',
      ranked: 'ランカー入り',
      titleWin: '王座獲得',
    },
    lead: (at) => at + 'の節目',
    leadPlain: '節目',
    tag: { overcome: '克服', gained: '開眼', inherited: '継承', growth: '成長型' },
    gone: '消えた',
    from: '先輩',
    growthHead: '成長型が分かりました',
    growthNote: {
      early: '高校で伸び、A級から伸びが落ちる型',
      normal: 'C級・B級でいちばん伸びる型',
      late: 'A級とランカーで巻き返す型',
    },
    // 時期（config.growthTypes の byStage の key）の並びと言い方
    stages: [
      { key: 'highschool', label: '高校' },
      { key: 'cb', label: 'C級・B級' },
      { key: 'a', label: 'A級' },
      { key: 'ranked', label: 'ランカー' },
    ],
    times: '×',
    next: '次へ',
  };

  // 倍率（表示のためだけに小数2桁で丸める）
  function rate(v) {
    const s = String(Number(Number(v).toFixed(2)));
    return s.indexOf('.') < 0 ? s + '.0' : s;
  }

  // 行の並び（克服 → 開眼 → 継承）。{ kind, perk（config の定義）, from（継承の先輩の名前） }
  function rows(config, cur) {
    const out = [];
    const def = (key) => ui.notice.perkDef(config, key) || { key, label: String(key), note: '', kind: 'unknown' };
    (cur.overcome || []).forEach((key) => out.push({ kind: 'overcome', perk: def(key), from: null }));
    (cur.gained || []).forEach((key) => out.push({ kind: 'gained', perk: def(key), from: null }));
    (cur.inherited || []).forEach((r) => out.push({ kind: 'inherited', perk: def(r.perk), from: r.from }));
    return out;
  }

  ui.milestoneText = { TEXT, rate, rows };

  function perkRow(P, row) {
    const li = P.el('li', 'ms-row ms-' + row.kind);
    li.setAttribute('data-kind', row.kind);
    li.setAttribute('data-perk', row.perk.key);
    const top = P.el('div', 'ms-row-top');
    const tag = P.el('span', 'ms-tag', TEXT.tag[row.kind]);
    tag.setAttribute('data-tag', row.kind);
    tag.setAttribute('data-label', '');
    tag.setAttribute('data-nowrap', '');
    top.appendChild(tag);
    const name = P.el('span', 'ms-perk', row.perk.label);
    name.setAttribute('data-perk-name', '');
    name.setAttribute('data-label', '');
    name.setAttribute('data-nowrap', '');
    top.appendChild(name);
    if (row.kind === 'inherited') {
      const from = P.el('span', 'ms-from');
      const head = P.el('span', 'ms-from-head', TEXT.from);
      head.setAttribute('data-label', '');
      from.appendChild(head);
      const who = P.el('span', 'ms-from-name', row.from);
      who.setAttribute('data-name', '');
      who.setAttribute('data-senior-name', '');
      who.setAttribute('data-label', '');
      from.appendChild(who);
      top.appendChild(from);
    }
    if (row.kind === 'overcome') {
      const gone = P.el('span', 'ms-gone', TEXT.gone);
      gone.setAttribute('data-gone', '');
      gone.setAttribute('data-label', '');
      gone.setAttribute('data-nowrap', '');
      top.appendChild(gone);
    }
    li.appendChild(top);
    const note = P.el('p', 'ms-note', row.perk.note);
    note.setAttribute('data-perk-note', '');
    note.setAttribute('data-nowrap', '');
    li.appendChild(note);
    return li;
  }

  function growthBlock(P, config, key) {
    const def = ui.notice.find(config.growthTypes, key);
    const box = P.el('div', 'ms-growth');
    box.setAttribute('data-kind', 'growth');
    box.setAttribute('data-growth-type', String(key));
    const top = P.el('div', 'ms-row-top');
    const tag = P.el('span', 'ms-tag', TEXT.tag.growth);
    tag.setAttribute('data-tag', 'growth');
    tag.setAttribute('data-label', '');
    tag.setAttribute('data-nowrap', '');
    top.appendChild(tag);
    const head = P.el('span', 'ms-growth-head', TEXT.growthHead);
    head.setAttribute('data-label', '');
    head.setAttribute('data-nowrap', '');
    top.appendChild(head);
    box.appendChild(top);
    const line = P.el('p', 'ms-growth-line');
    const name = P.el('span', 'ms-growth-name', def ? def.label : String(key));
    name.setAttribute('data-growth-name', '');
    name.setAttribute('data-label', '');
    name.setAttribute('data-nowrap', '');
    line.appendChild(name);
    const note = P.el('span', 'ms-growth-note', TEXT.growthNote[key] || '');
    note.setAttribute('data-growth-note', '');
    note.setAttribute('data-nowrap', '');
    line.appendChild(note);
    box.appendChild(line);
    const by = (def && def.byStage) || {};
    const list = P.el('ul', 'ms-stages');
    TEXT.stages.forEach((s) => {
      if (typeof by[s.key] !== 'number') return;
      const li = P.el('li', 'ms-stage' + (by[s.key] > 1 ? ' is-up' : by[s.key] < 1 ? ' is-down' : ''));
      li.setAttribute('data-stage', s.key);
      const l = P.el('span', 'ms-stage-label', s.label);
      l.setAttribute('data-nowrap', '');
      li.appendChild(l);
      const v = P.el('span', 'ms-stage-rate', TEXT.times + rate(by[s.key]));
      v.setAttribute('data-label', '');
      v.setAttribute('data-nowrap', '');
      li.appendChild(v);
      list.appendChild(li);
    });
    box.appendChild(list);
    return box;
  }

  function render(root, ctx) {
    const P = ui.parts;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    if (view.phase !== 'milestone') throw new Error('節目のまとめの局面ではありません: ' + view.phase);
    const cur = view.current || {};

    const page = P.el('div', 'screen notice milestone');
    page.setAttribute('data-at', String(cur.at));
    page.appendChild(P.topRow(TEXT.head, null));

    const at = TEXT.at[cur.at];
    const lead = P.el('p', 'notice-lead', at ? TEXT.lead(at) : TEXT.leadPlain);
    lead.setAttribute('data-nowrap', '');
    page.appendChild(lead);

    const list = rows(config, cur);
    if (list.length) {
      const ul = P.el('ul', 'ms-list');
      list.forEach((r) => ul.appendChild(perkRow(P, r)));
      page.appendChild(ul);
    }
    if (cur.growthType) page.appendChild(growthBlock(P, config, cur.growthType));

    page.appendChild(P.el('div', 'screen-fill'));

    const next = P.button('btn-primary milestone-next', TEXT.next, () => game.send({ type: 'next' }));
    next.setAttribute('data-primary', '');
    next.setAttribute('data-action', 'next');
    next.setAttribute('data-label', '');
    page.appendChild(next);

    root.appendChild(page);
  }

  ui.registerScreen('milestone', { render, presets: ui.presets ? ui.presets.names('milestone') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
