'use strict';
// ジムの移籍の話の画面（T-213。企画書6節「ジムの移籍」。画面一覧には行がない）。
// プレイ中の画面（360×560 にも1画面で収める）。局面 transfer（docs/api.md 4節。プロ転向のときと A級に昇格したときに、
// 抽選で来ることがある）。上の行は見出しだけ（「戻る」はない）。形は知らせの画面と同じ（src/ui/notice.js）。
//
// - 中身は view.current（{ at, gym, label, name }）をそのまま出す。表示名と★は Dopa.config から引く（K5）
//   - どの節目の話か：current.at（きっかけの言い方は config.labels.transferAt。L12。文のひな形は下の TEXT.lead）
//   - 誘ってきたジム：名前（current.name）、種類（current.label）、ひとこと（config.gyms の note）、
//     ★4項目（config.gyms の stars。ジム選択の画面と同じ形。src/ui/screen-gym.js の ui.gymText.starRow）
//   - いまのジム（view.gym の name）
//   - 移ったときのこと：移った期の練習の伸び（config.gymTransfer.trainingRate）、序列が決め直しになること（誘ってきたジムに
//     序列があるとき。config.gyms の hasRank）
//   - 断っても何も失わないこと
// - ボタン（完了条件3）：「断って残る」（主ボタン、いちばん下。answer no）、「移籍する」（上の段、2回押し。answer yes）。
//   どちらも次の画面へ進む（進行が phase で選ぶ）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: '移籍の話',
    // きっかけの言い方は config.labels.transferAt（L12）。文のひな形だけを画面が持つ
    lead: (at) => at + 'を機に、移籍の誘いが来ました',
    leadPlain: '移籍の誘いが来ました',
    now: 'いまのジム',
    training: '移った期の練習',
    trainingRate: (r) => '伸び ×' + r,
    rank: '序列',
    rankRedo: 'エースから外れて決め直し',
    keep: '断っても、何も失いません',
    go: '移籍する',
    goArmed: 'もう一度押すと移籍',
    stay: '断って残る',
  };

  // 倍率（表示のためだけに小数2桁で丸める。1 は「1.0」）
  function rate(v) {
    const s = String(Number(Number(v).toFixed(2)));
    return s.indexOf('.') < 0 ? s + '.0' : s;
  }

  // 移ったときのことの行（{ key, head, value } の並び）
  function rows(config, view) {
    const cur = view.current || {};
    const out = [];
    const gym = view.gym || {};
    if (gym.name) out.push({ key: 'now', head: TEXT.now, value: gym.name });
    const tr = (config.gymTransfer || {}).trainingRate;
    if (typeof tr === 'number' && tr !== 1) out.push({ key: 'training', head: TEXT.training, value: TEXT.trainingRate(rate(tr)) });
    const def = ui.notice.find(config.gyms, cur.gym);
    if (def && def.hasRank) out.push({ key: 'rank', head: TEXT.rank, value: TEXT.rankRedo });
    return out;
  }

  ui.transferText = { TEXT, rate, rows };

  function card(P, config, cur) {
    const def = ui.notice.find(config.gyms, cur.gym) || {};
    const box = P.el('div', 'transfer-card');
    box.setAttribute('data-gym', String(cur.gym));
    const top = P.el('div', 'gym-top');
    const name = P.el('span', 'gym-name', cur.name);
    name.setAttribute('data-label', '');
    name.setAttribute('data-nowrap', '');
    name.setAttribute('data-gym-name', '');
    top.appendChild(name);
    top.appendChild(P.el('span', 'gym-top-fill'));
    const kind = P.el('span', 'gym-kind', cur.label);
    kind.setAttribute('data-label', '');
    kind.setAttribute('data-nowrap', '');
    kind.setAttribute('data-gym-kind', '');
    top.appendChild(kind);
    box.appendChild(top);
    if (def.note) {
      const note = P.el('p', 'gym-note transfer-gym-note', def.note);
      note.setAttribute('data-gym-note', '');
      box.appendChild(note);
    }
    if (ui.gymText) box.appendChild(ui.gymText.starRow(P, config, { key: cur.gym, stars: def.stars || null }));
    return box;
  }

  function render(root, ctx) {
    const P = ui.parts;
    const N = ui.notice;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    if (view.phase !== 'transfer') throw new Error('移籍の話の局面ではありません: ' + view.phase);
    const cur = view.current || {};

    const page = P.el('div', 'screen notice transfer');
    page.setAttribute('data-at', String(cur.at));
    page.appendChild(P.topRow(TEXT.head, null));

    const atName = ((config.labels && config.labels.transferAt) || {})[cur.at];
    const lead = P.el('p', 'notice-lead', atName ? TEXT.lead(atName) : TEXT.leadPlain);
    lead.setAttribute('data-nowrap', '');
    page.appendChild(lead);

    page.appendChild(card(P, config, cur));
    const list = rows(config, view);
    if (list.length) page.appendChild(N.facts(P, list));
    page.appendChild(N.note(P, TEXT.keep, 'keep'));

    page.appendChild(P.el('div', 'screen-fill'));

    if (game.find({ type: 'answer', yes: true })) {
      const go = P.confirmButton('btn-sub transfer-go', TEXT.go, TEXT.goArmed, () => game.send({ type: 'answer', yes: true }));
      go.setAttribute('data-action', 'transfer');
      go.setAttribute('data-label', '');
      page.appendChild(go);
    }
    const stay = P.button('btn-primary transfer-stay', TEXT.stay, () => game.send({ type: 'answer', yes: false }));
    stay.setAttribute('data-primary', '');
    stay.setAttribute('data-action', 'stay');
    stay.setAttribute('data-label', '');
    page.appendChild(stay);

    root.appendChild(page);
  }

  ui.registerScreen('transfer', { render, presets: ui.presets ? ui.presets.names('transfer') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
