'use strict';
// タイトルの画面（企画書17節「画面一覧」のタイトル。T-201）。
// ロゴ、選手名鑑、遊び方、（前回の設定があるときだけ）前回と同じ設定で、はじめる（主ボタン、いちばん下）、版の表示。
// ボタンの行き先：「はじめる」→ モード選択（T-203。新しいゲームを作る。src/ui/game.js）。
// 「選手名鑑」→ 選手名鑑（T-216。Dopa.ui.game.openOutside('book', data)。data は保存を読んだもの。T-302）。「遊び方」→ 遊び方（T-217。openOutside('howto')）。
// 「前回と同じ設定で」→ Dopa.ui.game.beginLast(Dopa.ui.storage.readLast())（T-309。前回のモード・名前・スタイルで抽選の結果まで進む。
// 前回の設定が読めない・形が違うときは「はじめる」と同じモード選択へ）。
// 選手名鑑・遊び方・前回と同じ設定では1回だけ（どれかで移ったら、ほかも効かない）。主ボタンは「はじめる」のまま。
// 版の表示は Dopa.config.version から出す。
// 13px の目印（data-label。src/ui/parts.js）：ボタンの文字と版の表示。見た目は T-201 と同じ。
//
// 状態（data）：{ hasLast: 前回の設定があるか }
// - ?screen= なしの起動と game.toTitle()：Dopa.ui.storage.readLast() が読めたときだけ hasLast が真（Dopa.ui.game.titleData。T-309）。
//   読む先は Dopa.ui.storage が URL で決める（?seed= のページは読まないので出ない。?screen= などのページはそのページのメモリ。D-089）
// - 既定（?screen=title）：初めての人。前回の設定はない（PM が決めたこと4：押せないボタンを置かない）
// - 見本 returning：前回の設定がある人（見た目だけの見本。押したとき、ページのメモリに前回の設定がなければ「はじめる」と同じ。D-092）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;

  const el = ui.parts.el;

  // リングの絵（赤コーナーと青コーナーの柱、ロープ3本）。飾りなので読み上げない。
  // HTML の解析に任せて SVG の名前空間に入れる（名前空間の URL を成果物に書かない。tools/check.mjs）
  function ring() {
    const shapes = [
      '<polygon class="title-ring-apron" points="22,92 178,92 174,108 26,108"/>',
      '<polygon class="title-ring-floor" points="22,92 178,92 152,56 48,56"/>',
      '<line class="title-ring-post" x1="48" y1="56" x2="48" y2="26"/>',
      '<line class="title-ring-post" x1="152" y1="56" x2="152" y2="26"/>',
    ];
    // ロープ（奥・左・右）を3段に
    for (const dy of [0, 9, 18]) {
      shapes.push('<line class="title-ring-rope" x1="48" y1="' + (28 + dy) + '" x2="152" y2="' + (28 + dy) + '"/>');
      shapes.push('<line class="title-ring-rope" x1="22" y1="' + (60 + dy) + '" x2="48" y2="' + (28 + dy) + '"/>');
      shapes.push('<line class="title-ring-rope" x1="178" y1="' + (60 + dy) + '" x2="152" y2="' + (28 + dy) + '"/>');
    }
    shapes.push('<line class="title-ring-post title-ring-red" x1="22" y1="92" x2="22" y2="56"/>');
    shapes.push('<line class="title-ring-post title-ring-blue" x1="178" y1="92" x2="178" y2="56"/>');
    const holder = doc.createElement('div');
    holder.innerHTML = '<svg class="title-ring" viewBox="0 0 200 112" aria-hidden="true" focusable="false">' + shapes.join('') + '</svg>';
    return holder.firstChild;
  }

  function button(label, attrs) {
    return el('button', Object.assign({ type: 'button', class: 'title-btn' }, attrs), [el('span', { 'data-nowrap': '', 'data-label': '', text: label })]);
  }

  function render(root, data, ctx) {
    const config = ctx.config;
    const hero = el('div', { class: 'title-hero' }, [
      ring(),
      el('h1', { class: 'title-logo', 'data-nowrap': '' }, [
        el('span', { class: 'title-logo-a', text: 'ドパ' }),
        el('span', { class: 'title-logo-b', text: '拳' }),
      ]),
      el('p', { class: 'title-sub', 'data-nowrap': '', text: 'ドーパミン・ボクシング' }),
    ]);

    // 選手名鑑は保存を読んだ data で開く（T-302。docs/api.md 8節「名鑑の開き方」）。読めたら { records, stored: true }、
    // 使えなければ { records: [], stored: false, unavailable: true }。localStorage には触らない（触るのは Dopa.ui.storage だけ）
    const bookData = () => {
      const got = ui.storage ? ui.storage.load() : { records: [], ok: false };
      return got.ok ? { records: got.records, stored: true } : { records: [], stored: false, unavailable: true };
    };
    const book = button('選手名鑑', { 'data-action': 'book' });
    const howto = button('遊び方', { 'data-action': 'howto' });
    const menu = el('div', { class: 'title-menu' }, [el('div', { class: 'title-row' }, [book, howto])]);
    const again = data && data.hasLast ? button('前回と同じ設定で', { 'data-action': 'last', class: 'title-btn title-btn-last' }) : null;
    if (again) menu.appendChild(again);
    const start = button('はじめる', { 'data-action': 'start', 'data-primary': '', class: 'title-btn title-btn-primary' });
    start.addEventListener('click', () => ui.game.begin());
    menu.appendChild(start);
    menu.appendChild(el('p', { class: 'title-version', 'data-version': '', 'data-nowrap': '', 'data-label': '', text: 'ver ' + config.version }));

    const wrap = el('div', { class: 'title' }, [hero, menu]);
    // 選手名鑑・遊び方へ（1回だけ。画面がもう入れ替わっていたら何もしない）
    let leaving = false;
    const leave = (name) => {
      if (leaving || !wrap.isConnected) return;
      leaving = true;
      ui.game.openOutside(name, name === 'book' ? bookData() : undefined);
    };
    book.addEventListener('click', () => leave('book'));
    howto.addEventListener('click', () => leave('howto'));
    // 前回と同じ設定で（T-309。1回だけ。押した時に読み直す。localStorage には触らない〔触るのは Dopa.ui.storage だけ〕）
    if (again) {
      again.addEventListener('click', () => {
        if (leaving || !wrap.isConnected) return;
        leaving = true;
        ui.game.beginLast(ui.storage ? ui.storage.readLast() : null);
      });
    }
    root.appendChild(wrap);
  }

  ui.addScreen('title', {
    // ?screen= なしの起動（知らない ?screen= で title を描くときは除く）は前回の設定を読む。?screen=title は初めての人（M2 のまま）
    data: function (ctx) {
      const screen = ctx && ctx.params ? ctx.params.screen : null;
      return screen === null || screen === undefined ? ui.game.titleData() : { hasLast: false };
    },
    presets: {
      returning: function () {
        return { hasLast: true };
      },
    },
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
