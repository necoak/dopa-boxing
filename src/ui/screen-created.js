'use strict';
// 選手作成（抽選の結果）の画面（企画書3節・17節「画面一覧」の選手作成。T-204）。
// 名前、スタイル、天才型の印（天才型のときだけ。金色）、身長とリーチ（cm）、適性階級（階級名）、7能力の数値とランク、総合、
// 特殊能力（名前と説明。マイナス能力は見分けがつく形）、「次へ」（主ボタン、いちばん下）、「戻る」（上の行）。
// - 成長型は出さない（プロテストまで伏せる。view.boxer.growthType は null）
// - 「戻る」は back をかけて入力（create）へ戻る。入れていた名前と選んでいたスタイルは、入力の画面が控えから出し直す
// - 「次へ」は next をかけて次の局面（階級選択）へ
// - 抽選の演出（T-408。docs/api.md 9節「演出（M4）」。docs/backlog.md M4 の F1〜F9）：
//   - 動くのは、進行が描いた画面（Dopa.ui.game.live(data)）で、その操作のイベントに boxerCreated があるときだけ（選手作成の
//     「決定」と「前回と同じ設定で」）。「戻る」で階級選択から戻ってきたとき（イベントに boxerCreated がない）と ?screen= の見本・
//     既定の状態は動かない（F4）
//   - 段 draw（step＝出た項目の数）：項目（身長・リーチ・適性階級・7能力・総合・特殊能力。[data-draw-item]）が、この順に1つずつ出る。
//     まだの項目は data-fx-pending（値は「？」に伏せ、特殊能力は行ごと伏せる。visibility なので場所は取ってあり、出たときに画面が
//     ずれない）。いちばん新しい項目に data-fx-new。天才型の札もまだ伏せる
//   - 段 genius（天才型のときだけ）：項目が出そろったあと、「天才型」の札が金色に光る（名前の枠に金色の重ね .created-gold。
//     目印 data-fx-scene="genius"）
//   - 長さは Dopa.ui.timing の場面 draw（項目が出終えるまで）・genius。画面と CSS に長さの数を書かない（CSS へは CSS 変数
//     --fx-draw-item〔項目が1つ出る間隔〕・--fx-genius で渡す）。動きを減らす設定・setScale(0) では 0 で、演出を出さない
//   - 止まる画面：演出の途中で「次へ」を押すと、演出を終えた見た目にして data-fx を外すだけ（画面は移らない。次の1回で進む。F6）。
//     「戻る」は演出の途中でもすぐ戻る
//   - 抽選の結果はエンジンが決めている（boxerCreated・view）。画面が持つのは見せる順と長さだけ（F5）
//   - 音（T-408。Dopa.ui.sound）：項目が1つ出るたびに draw、出そろったら drawDone（天才型でないとき）、金色の演出で genius。
//     演出のない描き方と、演出の途中で終えたときは、まだ鳴らしていない締めくくりの1音（genius か drawDone）を1回。振動はしない
//
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。
// 出す値は view と config から取る（画面で計算し直さない）。特殊能力の説明は view.perks[].note、
// 種類の名前は config.perks.kindLabels（T-221。D-059）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 適性階級を階級名で（config.weightClasses の label）
  function classLabels(config, keys) {
    return keys.map((k) => (findKey(config.weightClasses, k) || { label: k }).label).join('・');
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const boxer = view.boxer;

    const back = game.find(data, (a) => a.type === 'back');
    const head = ui.parts.header('抽選の結果', back ? () => game.act(data, back) : null);

    // 名前とスタイル、天才型の印
    const nameRow = el('div', { class: 'created-name-row' }, [el('span', { class: 'created-name', 'data-name': '', text: boxer.name })]);
    if (boxer.genius) nameRow.appendChild(el('span', { class: 'created-genius', 'data-genius': '', 'data-nowrap': '', 'data-label': '', text: '天才型' }));
    const profile = el('div', { class: 'created-profile' }, [
      nameRow,
      el('div', { class: 'created-style', 'data-style': boxer.style, 'data-nowrap': '', text: boxer.styleLabel }),
    ]);

    // 体格と適性階級
    const fact = (name, value, attrs) =>
      el('div', { class: 'created-fact', 'data-draw-item': '' }, [
        label(name, { class: 'created-fact-name', 'data-nowrap': '' }),
        el('span', Object.assign({ class: 'created-fact-value', 'data-draw-value': '', 'data-nowrap': '', text: value }, attrs || {})),
      ]);
    const facts = el('div', { class: 'created-facts' }, [
      el('div', { class: 'created-facts-row' }, [
        fact('身長', boxer.height + 'cm', { 'data-height': '' }),
        fact('リーチ', boxer.reach + 'cm', { 'data-reach': '' }),
      ]),
      fact('適性階級', classLabels(config, boxer.fitClasses), { 'data-fit': '' }),
    ]);

    // 7能力と総合
    const grid = el('div', { class: 'created-abilities' });
    for (const a of view.abilities) {
      grid.appendChild(
        el('div', { class: 'created-ability', 'data-ability': a.key, 'data-draw-item': '' }, [
          label(a.label, { class: 'created-ability-name', 'data-nowrap': '' }),
          el('span', { class: 'created-ability-value', 'data-value': '', 'data-draw-value': '', text: String(a.value) }),
          el('span', { class: 'created-rank created-rank-' + a.rank, 'data-rank': '', 'data-draw-value': '', text: a.rank }),
        ])
      );
    }
    grid.appendChild(
      el('div', { class: 'created-ability created-total', 'data-total': '', 'data-draw-item': '' }, [
        label('総合', { class: 'created-ability-name', 'data-nowrap': '' }),
        el('span', { class: 'created-ability-value', 'data-value': '', 'data-draw-value': '', text: String(view.total) }),
        el('span', { class: 'created-rank created-rank-' + view.totalRank, 'data-rank': '', 'data-draw-value': '', text: view.totalRank }),
      ])
    );

    const body = [profile, facts, grid];

    // 特殊能力（あれば）
    if (view.perks.length) {
      const perks = el('div', { class: 'created-perks' });
      for (const p of view.perks) {
        perks.appendChild(
          el('div', { class: 'created-perk created-perk-' + p.kind, 'data-perk': p.key, 'data-kind': p.kind, 'data-draw-item': '' }, [
            el('div', { class: 'created-perk-top' }, [
              el('span', { class: 'created-perk-kind', 'data-nowrap': '', text: config.perks.kindLabels[p.kind] || '' }),
              label(p.label, { class: 'created-perk-name', 'data-nowrap': '' }),
            ]),
            el('div', { class: 'created-perk-note', 'data-note': '', text: p.note }),
          ])
        );
      }
      body.push(perks);
    }

    const next = game.find(data, (a) => a.type === 'next');
    const nextBtn = el('button', { type: 'button', class: 'created-next', 'data-primary': '', 'data-action': 'next' }, [el('span', { 'data-nowrap': '', text: '次へ' })]);
    const wrap = el('div', { class: 'created' + (boxer.genius ? ' created-is-genius' : '') }, [head, el('div', { class: 'created-body' }, body), nextBtn]);

    // 抽選の演出（T-408）。見本は draft.fx の段で止めて描く。進行が描いた画面は、下で play() する
    const fx = drawFx(wrap, profile, !!boxer.genius);
    const cues = drawCues(!!boxer.genius);
    const fxDraft = data.draft && data.draft.fx;
    if (fxDraft && (fxDraft.stage === 'draw' || (fxDraft.stage === 'genius' && boxer.genius))) fx.show(fxDraft.stage, fxDraft.step);

    // 止まる画面（F6）：演出の途中で押したら、演出を終えた見た目にするだけ（画面は移らない。次の1回で進む）
    nextBtn.addEventListener('click', () => {
      if (fx.running()) {
        fx.finish();
        cues.settle();
        return;
      }
      if (next) game.act(data, next);
    });

    root.appendChild(wrap);

    // 動くのは、進行が描いた画面で、その操作のイベントに boxerCreated があるときだけ（F4。「戻る」で戻ってきたときは動かない）
    if (game.live(data) && !fxDraft && hasEvent(data.events, 'boxerCreated')) {
      const played = fx.play(() => {}, cues.cue);
      if (!played) cues.settle();
    }
  }

  function hasEvent(events, type) {
    for (const ev of events || []) if (ev && ev.type === type) return true;
    return false;
  }

  // 抽選の演出（T-408。docs/api.md 9節「演出（M4）」）。演出のない描き方（全部が出そろった見た目）の上で、段ごとの見た目に切り替える。
  // show(stage, step) で、その段で止まった見た目にする（見本はこれだけ。時間で動かない）。play() は進行が描いた画面で、
  // Dopa.ui.timing の長さで段を進め、終わったら done() を呼ぶ。finish() は演出のない描き方と同じ DOM に戻す（F3）。
  //   段 draw（step＝出た項目の数）：[data-draw-item] を DOM の順（身長・リーチ・適性階級・7能力・総合・特殊能力）に出す。まだの項目に
  //     data-fx-pending、いちばん新しい項目に data-fx-new。天才型の札（[data-genius]）も伏せる
  //   段 genius：全部の項目と天才型の札が出て、名前の枠に金色の重ね（.created-gold）が乗る
  // ゲームのルールは持たない（項目と天才型かは view、長さは timing）
  const FX_VARS = ['--fx-draw-item', '--fx-genius'];

  function drawFx(wrap, profile, genius) {
    const el = ui.parts.el;
    const items = Array.prototype.slice.call(wrap.querySelectorAll('[data-draw-item]'));
    const badge = wrap.querySelector('[data-genius]');
    let gold = null;
    let timers = [];
    let running = false;

    const mark = (node, name, on) => {
      if (!node) return;
      if (on) node.setAttribute(name, '');
      else node.removeAttribute(name);
    };

    function setGold(on) {
      if (on && !gold) gold = goldScene(el);
      if (on && !gold.parentNode) profile.appendChild(gold);
      else if (!on && gold && gold.parentNode) gold.parentNode.removeChild(gold);
    }

    function show(stage, step) {
      const n = stage === 'draw' ? Math.max(0, Math.min(items.length, Number(step) || 0)) : items.length;
      items.forEach((item, i) => {
        mark(item, 'data-fx-pending', i >= n);
        mark(item, 'data-fx-new', stage === 'draw' && i === n - 1);
      });
      mark(badge, 'data-fx-pending', stage === 'draw');
      setGold(stage === 'genius' && genius);
      wrap.setAttribute('data-fx', stage);
    }

    function stop() {
      for (const id of timers) global.clearTimeout(id);
      timers = [];
      running = false;
    }

    function finish() {
      stop();
      for (const item of items) {
        item.removeAttribute('data-fx-pending');
        item.removeAttribute('data-fx-new');
      }
      mark(badge, 'data-fx-pending', false);
      setGold(false);
      wrap.removeAttribute('data-fx');
      wrap.removeAttribute('data-fx-live');
      wrap.removeAttribute('style');
    }

    // 進行が描いた画面の演出。長さが 0（動きを減らす設定・setScale(0)）なら演出を出さずに false。
    // cue（省略可）は区切りごとに呼ぶ（音）：項目が1つ出るたびに cue('item', 出た数)、出そろった時に cue('drawn')、金色で cue('genius')
    function play(done, cue) {
      const say = (what, step) => {
        if (typeof cue === 'function') cue(what, step);
      };
      const drawMs = items.length ? ui.timing.wait('draw') : 0;
      const geniusMs = genius ? ui.timing.wait('genius') : 0;
      if (drawMs <= 0 && geniusMs <= 0) return false;
      running = true;
      wrap.setAttribute('data-fx-live', '');
      // 項目が1つ出る間隔（最後の項目のあと1間隔おいて段 draw が終わる）
      const beat = drawMs / (items.length + 1);
      // style 属性の文字で渡す（演出が終わった DOM を、演出のない描き方と同じにするため。fight・practice と同じ）
      wrap.setAttribute('style', FX_VARS.map((name, i) => name + ': ' + [beat, geniusMs][i] + 'ms').join('; '));
      const at = (ms, fn) => {
        timers.push(
          global.setTimeout(() => {
            if (!running || !wrap.isConnected) return;
            fn();
          }, ms)
        );
      };
      let t = 0;
      if (drawMs > 0) {
        show('draw', 0);
        for (let k = 1; k <= items.length; k++) {
          at(k * beat, () => {
            show('draw', k);
            say('item', k);
          });
        }
        t = drawMs;
        at(t, () => say('drawn'));
      } else {
        say('drawn');
      }
      if (geniusMs > 0) {
        at(t, () => {
          show('genius');
          say('genius');
        });
        t += geniusMs;
      }
      at(t, () => {
        finish();
        done();
      });
      return true;
    }

    return { show: show, play: play, finish: finish, stop: stop, running: () => running };
  }

  // 金色の重ね（T-408。名前の枠の上。光の帯と星。読み上げない飾り）。星は SVG（HTML の解析に任せて SVG の名前空間に入れる。
  // 名前空間の URL を成果物に書かない。tools/check.mjs。screen-fight.js のベルトの絵と同じ）
  const SPARKLE_SVG =
    '<svg class="created-gold-svg" viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
    '<path class="created-gold-star" d="M22 8L24.5 16L32 18.5L24.5 21L22 29L19.5 21L12 18.5L19.5 16Z"/>' +
    '<path class="created-gold-star" d="M96 36L97.6 41.4L103 43L97.6 44.6L96 50L94.4 44.6L89 43L94.4 41.4Z"/>' +
    '<path class="created-gold-star" d="M150 6L152 12L158 14L152 16L150 22L148 16L142 14L148 12Z"/>' +
    '<path class="created-gold-star" d="M186 34L187.4 38.6L192 40L187.4 41.4L186 46L184.6 41.4L180 40L184.6 38.6Z"/>' +
    '</svg>';

  function goldScene(el) {
    const node = el('div', { class: 'created-gold', 'data-fx-scene': 'genius', 'aria-hidden': 'true' }, [el('span', { class: 'created-gold-shine' })]);
    node.insertAdjacentHTML('beforeend', SPARKLE_SVG);
    return node;
  }

  // 音（T-408。docs/api.md 9節「効果音と振動」。鳴らすかは Dopa.ui.sound が決める。振動はしない）
  //   cue(what)：演出の区切り（drawFx の play が呼ぶ）。item：drawItem（試合の引き分けの draw と分ける。D-121）、drawn：drawDone（天才型でないとき）、genius：genius
  //   settle()：演出のない描き方と、演出を途中で終えたとき。まだ鳴らしていない締めくくりの1音（genius か drawDone）を1回
  function drawCues(genius) {
    const done = { drawn: false, genius: false };
    const play = (name) => {
      if (ui.sound && name) ui.sound.play(name);
    };
    function cue(what) {
      if (what === 'item') play('drawItem');
      else if (what === 'drawn') {
        done.drawn = true;
        if (!genius) play('drawDone');
      } else if (what === 'genius') {
        done.genius = true;
        play('genius');
      }
    }
    function settle() {
      const name = genius ? (done.genius ? null : 'genius') : done.drawn ? null : 'drawDone';
      done.drawn = done.genius = true;
      play(name);
    }
    return { cue: cue, settle: settle };
  }

  ui.addScreen('created', {
    data: ui.presets.defaultFor('created'),
    presets: ui.presets.forScreen('created'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
