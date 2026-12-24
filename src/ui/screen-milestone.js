'use strict';
// 節目のまとめの画面（企画書10節「手に入れ方」・11節「特殊能力の継承」・3節「成長型」・17節 V3。T-212）。
// プレイ中の画面（360×560 でも1画面に収める）。知らせの画面の形（Dopa.ui.parts.notice。見出し・中身・いちばん下に主ボタン）。
// 節目（高3の終わり、プロテスト合格、B級・A級昇格、ランカー入り、王座獲得）に、何かが起きたときだけエンジンが局面 milestone を積む
// （何も起きない節目は出さない。企画書 V3）。中身は view.current の4つを、種類ごとに見分けがつく行で出す。
//   - 成長型の判明（view.current.growthType。プロテスト合格のとき）：成長型の名前（config.growthTypes の label）と、
//     時期ごとの伸びの倍率（config.growthTypes の byStage）。時期の名前と並びは config.growthStages（T-226。E23）。
//     いちばん伸びる時期に印（data-peak）
//   - 克服（view.current.overcome）：消えたマイナス能力の名前・種類・説明
//   - 開眼（view.current.gained）：得た特殊能力の名前・種類・説明
//   - 継承（view.current.inherited）：受け継いだ特殊能力の名前・種類・説明と、先輩の名前（inherited[].from。エンジンが保存した選手の
//     記録から入れたもの）
//   特殊能力の名前・説明・種類は config.perks（talents・rare・minus）、種類の表示名は config.perks.kindLabels から引く。
// 主ボタン「次へ」（いちばん下）。【動き】押すと next をかけて次の画面へ（タップなしでは進まない）
// 【演出】継承の瞬間（T-408。企画書11節「継承の瞬間は、先輩の名前と顔を出す演出にする」。docs/api.md 9節「演出（M4）」・
// docs/backlog.md M4 の F1〜F9）：進行が描いた画面で、その操作のイベントに perkInherited があり（前に別の知らせがあって「次へ」で
// 着いたときは、進行が持ち越したきっかけ。Dopa.ui.game.cued。D-120）、view.current.inherited があるとき
// だけ、段 inherit の重ね（.ms-inherit。目印 data-fx-scene="inherit"）を、知らせの中身の上に重ねる。重ねには、受け継いだ1件ずつ、
// 先輩の顔（CSS と SVG の似顔の絵。先輩ごとに変えない）と名前、受け継いだ特殊能力の名前。重ねは position:absolute なので、下の
// 行の位置は変わらない。終わったら重ねは DOM から外れる（F3）。長さは Dopa.ui.timing の場面 inherit（CSS へは --fx-inherit）。
// 動きを減らす設定・setScale(0) では 0 で、演出を出さない。止まる画面：演出の途中で「次へ」を押すと、演出を終えた見た目にして
// data-fx を外すだけ（画面は移らない。次の1回で進む。F6）。音（Dopa.ui.sound）：重ねが出る時に inherit（演出のない描き方では、
// 描いたときに1回）。振動はしない
//
// 言葉と数は view と config から取る（D-059。画面に言葉の表を持たない）。確率・判定を計算し直さない（K5）。
// 【T-515a】縦の配り（高さ 700 以上。D-138 (e)）：選手の1行の下に目標の1行（parts.noticeGoal）、行を大きくし、成長型の判明1件だけの
//   節目は時期ごとの倍率を棒でも見せる。要素の間を高さに合わせて広げる（src/styles/milestone.css）
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 時期の名前の折れ方（見せ方だけ。config の言葉には区切りの印がない。docs/api.md 7節 E23）。
  // CSS の word-break: keep-all で語の途中では折らず、カタカナ（長音を含む）の語のすぐあとに漢字が続く所にだけ
  // \u200b（幅のない区切り）を入れて、狭い幅ではそこで2行に折れてよいことにする（「ランカー以降」なら「ランカー／以降」。
  // 「C級・B級」の中黒のあとは英字なので区切らない）。言葉そのものは変えない
  function breakable(label) {
    return String(label || '').replace(/([\u30a0-\u30ff])(?=[\u4e00-\u9fff])/g, '$1\u200b');
  }

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 特殊能力の定義（config.perks の talents・rare・minus から）と種類のキー
  function perkOf(config, key) {
    const kinds = [
      ['talent', config.perks.talents],
      ['rare', config.perks.rare],
      ['minus', config.perks.minus],
    ];
    for (const [kind, list] of kinds) {
      const def = findKey(list, key);
      if (def) return { key: key, label: def.label, note: def.note || '', kind: kind };
    }
    return { key: key, label: key, note: '', kind: '' };
  }

  // 倍率の書き方（1.4 → 「×1.4」。小数2桁まで）
  function times(rate) {
    return '×' + String(Number(Number(rate).toFixed(2)));
  }

  // 1行：左に種類の札、右に中身
  function row(type, tagText, children, attrs) {
    const el = ui.parts.el;
    return el('div', Object.assign({ class: 'ms-item ms-item-' + type, 'data-item': type }, attrs || {}), [
      // 札の列（行の高さいっぱいの色の帯）の中に、1行の札の言葉
      el('div', { class: 'ms-tag' }, [ui.parts.label(tagText, { class: 'ms-tag-text', 'data-tag': '', 'data-nowrap': '' })]),
      el('div', { class: 'ms-main' }, children),
    ]);
  }

  // 成長型の判明
  function growthRow(config, key) {
    const el = ui.parts.el;
    const def = findKey(config.growthTypes, key) || { label: '', byStage: {} };
    // 時期の並びは config.growthStages の順（byStage にある時期だけ）
    const stageDefs = (config.growthStages || []).filter((s) => def.byStage && s.key in def.byStage);
    const stages = stageDefs.map((s) => s.key);
    const top = Math.max.apply(null, stages.map((s) => def.byStage[s]));
    const cells = stageDefs.map((sd) => {
      const s = sd.key;
      const attrs = { class: 'ms-stage', 'data-stage': s, 'data-stage-rate': String(def.byStage[s]) };
      if (def.byStage[s] === top) {
        attrs.class += ' ms-stage-peak';
        attrs['data-peak'] = '';
      }
      return el('span', attrs, [
        // 時期の名前は、狭い幅では区切りの所で2行に折れてよい（D-055 (1)。倍率は1行のまま）
        el('span', { class: 'ms-stage-name', 'data-stage-name': '', text: breakable(sd.label) }),
        // 倍率の棒（T-515a。高さ 700 以上で、節目が成長型の判明1件のときだけ見せる。src/styles/milestone.css）。
        // 長さはいちばん伸びる時期を1とした割合（config の倍率をそのまま並べるだけ。見せ方の比）
        el('span', { class: 'ms-stage-bar', 'aria-hidden': 'true' }, [el('span', { class: 'ms-stage-fill', style: '--ms-rate: ' + (top > 0 ? def.byStage[s] / top : 0) })]),
        el('span', { class: 'ms-stage-rate', 'data-nowrap': '', text: times(def.byStage[s]) }),
      ]);
    });
    // 札の言葉は config.growthParts の成長型の行の名前（伸びの内訳と同じ言葉。画面に言葉を2か所持たない）
    const tag = findKey(config.growthParts, 'growthType');
    return row('growthType', tag ? tag.label : '', [
      el('div', { class: 'ms-head' }, [
        el('span', { class: 'ms-name', 'data-growth-type': key, 'data-growth-label': '', 'data-nowrap': '', text: def.label }),
        el('span', { class: 'ms-chip', 'data-nowrap': '', text: '判明' }),
      ]),
      el('div', { class: 'ms-stages', 'data-stages': '' }, cells),
    ]);
  }

  // 克服・開眼・継承（特殊能力の1行）
  function perkRow(config, type, tagText, key, extra) {
    const el = ui.parts.el;
    const p = perkOf(config, key);
    const kindLabel = (config.perks.kindLabels && config.perks.kindLabels[p.kind]) || '';
    const head = [el('span', { class: 'ms-name', 'data-perk-label': '', 'data-nowrap': '', text: p.label })];
    if (kindLabel) head.push(el('span', { class: 'ms-chip ms-chip-' + p.kind, 'data-perk-kind': p.kind, 'data-nowrap': '', text: kindLabel }));
    // 説明は parts.phrases の行を詰める形（T-506d。created の説明と同じ文。WebKit で語の途中で折らない。D-172 (2)）
    const children = [el('div', { class: 'ms-head' }, head), el('p', { class: 'ms-note', 'data-perk-note': '' }, [ui.parts.phrases(p.note, { class: 'phrases-fill' })])];
    if (extra) children.push(extra);
    return row(type, tagText, children, { 'data-perk': key });
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const c = view.current || {};

    const lead = [
      el('span', { class: 'nt-who', 'data-name': '', text: (view.boxer && view.boxer.name) || '' }),
      el('span', { class: 'nt-where', 'data-class': '', 'data-nowrap': '', text: (view.career && view.career.classLabel) || '' }),
    ];

    const items = [];
    if (c.growthType) items.push(growthRow(config, c.growthType));
    for (const key of c.overcome || []) {
      items.push(perkRow(config, 'overcome', '克服', key, null));
    }
    for (const key of c.gained || []) items.push(perkRow(config, 'gained', '開眼', key, null));
    for (const x of c.inherited || []) {
      const from = el('p', { class: 'ms-from' }, [
        el('span', { class: 'ms-from-lead', 'data-nowrap': '', text: '先輩の' }),
        el('span', { class: 'ms-from-name', 'data-from': x.seniorId || '', 'data-name': '', text: x.from || '' }),
        el('span', { class: 'ms-from-tail', 'data-nowrap': '', text: 'から受け継いだ' }),
      ]);
      items.push(perkRow(config, 'inherited', '継承', x.perk, from));
    }
    const list = el('div', { class: 'ms-list', 'data-items': String(items.length) }, items);

    const n = ui.parts.notice({
      name: 'milestone',
      title: '節目のまとめ',
      lead: lead,
      // 目標の1行（T-515a。高さ 700 以上だけ見せる）
      goal: ui.parts.noticeGoal(view.goal, config),
      body: [list],
      primaryText: '次へ',
      primaryAction: 'next',
    });
    if (items.length >= 4) n.wrap.classList.add('ms-many');
    const next = game.find(data, (a) => a.type === 'next');

    // 継承の瞬間（T-408）。見本は draft.fx の段で止めて描く。進行が描いた画面は、下で play() する
    const inherited = c.inherited || [];
    const fx = inherited.length ? inheritFx(n.wrap, config, inherited) : null;
    const fxDraft = data.draft && data.draft.fx;
    if (fx && fxDraft && fxDraft.stage === 'inherit') fx.show('inherit');
    let sounded = false;
    const chime = () => {
      if (sounded) return;
      sounded = true;
      if (ui.sound) ui.sound.play('inherit');
    };

    // 止まる画面（F6）：演出の途中で押したら、演出を終えた見た目にするだけ（画面は移らない。次の1回で進む）
    n.primary.addEventListener('click', () => {
      if (fx && fx.running()) {
        fx.finish();
        chime();
        return;
      }
      if (next) game.act(data, next);
    });
    root.appendChild(n.wrap);
    ui.parts.watchLadder(n.wrap); // 目標の欄の道のり（T-515a）

    // 動くのは、進行が描いた画面で、きっかけ perkInherited があるときだけ（F4。「戻る」・見本・描き直しでは動かない）
    // きっかけは game.cued（その画面に来た操作のイベントか、知らせの「次へ」で着いたときに進行が持ち越したもの。D-120）
    if (fx && !fxDraft && game.cued(data, 'perkInherited')) {
      const played = fx.play(() => {}, chime);
      if (!played) chime();
    }
  }

  // 先輩の似顔の絵（T-408。企画書18節「絵柄は CSS と SVG」）。先輩ごとに変えない。色は CSS（src/styles/milestone.css の
  // 「継承の瞬間」）。読み上げない飾り。HTML の解析に任せて SVG の名前空間に入れる（名前空間の URL を成果物に書かない。tools/check.mjs）
  const FACE_SVG =
    '<svg class="ms-face-svg" viewBox="0 0 80 80" aria-hidden="true" focusable="false">' +
    '<circle class="ms-face-bg" cx="40" cy="40" r="39"/>' +
    '<path class="ms-face-body" d="M10 80C12 64 24 58 40 58C56 58 68 64 70 80Z"/>' +
    '<path class="ms-face-towel" d="M20 66C26 60 33 59 40 62C47 59 54 60 60 66L56 74C50 68 45 68 40 71C35 68 30 68 24 74Z"/>' +
    '<rect class="ms-face-neck" x="33" y="46" width="14" height="14" rx="5"/>' +
    '<ellipse class="ms-face-ear" cx="22.5" cy="36" rx="3.5" ry="5"/>' +
    '<ellipse class="ms-face-ear" cx="57.5" cy="36" rx="3.5" ry="5"/>' +
    '<ellipse class="ms-face-head" cx="40" cy="34" rx="17" ry="19"/>' +
    '<path class="ms-face-hair" d="M23 30C22 18 30 12 40 12C50 12 58 18 57 30C54 24 49 21 40 22C31 21 26 24 23 30Z"/>' +
    '<path class="ms-face-band" d="M23.5 26.5C29 23.5 34.5 22.5 40 22.5C45.5 22.5 51 23.5 56.5 26.5L56.8 30.5C51 27.6 45.5 26.6 40 26.6C34.5 26.6 29 27.6 23.2 30.5Z"/>' +
    '<path class="ms-face-brow" d="M29 32L36 30.5M44 30.5L51 32"/>' +
    '<circle class="ms-face-eye" cx="33" cy="36.5" r="2"/>' +
    '<circle class="ms-face-eye" cx="47" cy="36.5" r="2"/>' +
    '<path class="ms-face-nose" d="M40 38.5L38.5 43.5H41.5"/>' +
    '<path class="ms-face-mouth" d="M35 47.5C38 49.5 42 49.5 45 47.5"/>' +
    '</svg>';

  function face() {
    const holder = global.document.createElement('span');
    holder.className = 'ms-inh-face';
    holder.setAttribute('data-face', '');
    holder.setAttribute('aria-hidden', 'true');
    holder.innerHTML = FACE_SVG;
    return holder;
  }

  // 継承の瞬間の重ね（T-408）。show('inherit') で重ねを出して data-fx を立てる（見本はこれだけ。時間で動かない）。play() は進行が
  // 描いた画面で、Dopa.ui.timing の長さ inherit のあいだ重ねを見せ、終わったら finish() して done() を呼ぶ。finish() は演出のない
  // 描き方と同じ DOM に戻す（F3）。言葉は view.current.inherited（先輩の名前 from、特殊能力の key）と config.perks から取る
  function inheritFx(wrap, config, inherited) {
    const el = ui.parts.el;
    let scene = null;
    let timer = null;
    let running = false;

    function build() {
      const rows = inherited.map((x, i) =>
        el('div', { class: 'ms-inh-row', 'data-inherit-row': '', 'data-inherit-from': x.seniorId || '', style: '--i: ' + i }, [
          face(),
          el('div', { class: 'ms-inh-text' }, [
            el('p', { class: 'ms-inh-who' }, [
              // 「先輩」は config.growthParts の先輩の行の名前（伸びの内訳と同じ言葉。画面に言葉を2か所持たない）
              el('span', { class: 'ms-inh-lead', 'data-nowrap': '', text: (findKey(config.growthParts, 'seniors') || { label: '' }).label }),
              el('span', { class: 'ms-inh-name', 'data-name': '', 'data-inherit-name': '', text: x.from || '' }),
            ]),
            el('p', { class: 'ms-inh-what' }, [
              el('span', { class: 'ms-inh-perk', 'data-inherit-perk': x.perk, 'data-nowrap': '', text: perkOf(config, x.perk).label }),
              el('span', { class: 'ms-inh-tail', 'data-nowrap': '', text: 'を受け継いだ' }),
            ]),
          ]),
        ])
      );
      return el('div', { class: 'ms-inherit' + (rows.length >= 3 ? ' ms-inherit-many' : ''), 'data-fx-scene': 'inherit', 'data-inherit-count': String(rows.length) }, [
        el('span', { class: 'ms-inh-rays', 'aria-hidden': 'true' }),
        ui.parts.label('継承', { class: 'ms-inh-tag', 'data-nowrap': '' }),
        el('div', { class: 'ms-inh-list' }, rows),
      ]);
    }

    function show(stage) {
      if (!scene) scene = build();
      if (!scene.parentNode) wrap.appendChild(scene);
      wrap.setAttribute('data-fx', stage);
    }

    function finish() {
      if (timer !== null) global.clearTimeout(timer);
      timer = null;
      running = false;
      if (scene && scene.parentNode) scene.parentNode.removeChild(scene);
      wrap.removeAttribute('data-fx');
      wrap.removeAttribute('data-fx-live');
      wrap.removeAttribute('style');
    }

    // 長さが 0（動きを減らす設定・setScale(0)）なら演出を出さずに false。cue は重ねが出る時に1回呼ぶ（音）
    function play(done, cue) {
      const ms = ui.timing.wait('inherit');
      if (!(ms > 0)) return false;
      running = true;
      wrap.setAttribute('data-fx-live', '');
      // style 属性の文字で渡す（演出が終わった DOM を、演出のない描き方と同じにするため。fight・practice と同じ）
      wrap.setAttribute('style', '--fx-inherit: ' + ms + 'ms');
      show('inherit');
      if (typeof cue === 'function') cue();
      timer = global.setTimeout(() => {
        timer = null;
        if (!running || !wrap.isConnected) return;
        finish();
        done();
      }, ms);
      return true;
    }

    return { show: show, play: play, finish: finish, running: () => running };
  }

  ui.addScreen('milestone', {
    data: ui.presets.defaultFor('milestone'),
    presets: ui.presets.forScreen('milestone'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
