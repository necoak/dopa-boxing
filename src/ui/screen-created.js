'use strict';
// 選手作成（抽選の結果）の画面（企画書3節・17節「画面一覧」の選手作成。T-204）。
// 名前、スタイル、天才型の印（天才型のときだけ。金色）、身長とリーチ（cm）、適性階級（階級名）、7能力の数値とランクと伸びしろ
// （素質の天井のランク。view.abilities[].ceilingRank。数は出さない。M6 の T-612。企画書3節）、総合、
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
//     目印 data-fx-scene="genius"）。重ねの星（data-fx-star）は、描いたあとに名前の字・「天才型」の札・スタイルの字の箱を測って、
//     それらにかからない空いた所（名前と札のあいだ、スタイルの右の帯）に置く（T-415。下の placeStars）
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

  // 伸びしろと MAX の言葉（config.ceilings.label・maxLabel。回17b〔D-153・D-157 (3)〕。練習の画面と同じ）
  const CEIL_WORD = Dopa.config.ceilings.label;
  const MAX_WORD = Dopa.config.ceilings.maxLabel;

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

    // 7能力と総合。能力ごとに、いまのランク（塗りの札）と、その右にくっつけて伸びしろ（素質の天井のランク。枠の札。view.abilities[].ceilingRank。
    // 数は出さない。企画書3節「素質の天井」。M6 の T-612）。天井に着いている能力（atCeiling）は伸びしろの札が「MAX」（練習の画面と同じ言葉）。
    // 伸びしろの札も抽選の演出の項目の中（能力と一緒に出る）。総合には伸びしろがないので、同じ幅の空きの札で並びをそろえる。
    // 2つの札をくっつけた1つの箱（created-ranks）にするのは、幅320で「ディフェンス」の字と並べて2列に入れるため
    const grid = el('div', { class: 'created-abilities' });
    for (const a of view.abilities) {
      const ceil = a.atCeiling ? MAX_WORD : a.ceilingRank || '';
      grid.appendChild(
        el('div', { class: 'created-ability', 'data-ability': a.key, 'data-draw-item': '' }, [
          label(a.label, { class: 'created-ability-name', 'data-nowrap': '' }),
          el('span', { class: 'created-ability-value', 'data-value': '', 'data-draw-value': '', text: String(a.value) }),
          el('span', { class: 'created-ranks' }, [
            el('span', { class: 'created-rank created-rank-' + a.rank, 'data-rank': '', 'data-draw-value': '', text: a.rank }),
            el('span', Object.assign({ class: 'created-ceil' + (a.atCeiling ? ' created-ceil-max' : ''), 'data-ceil': ceil, 'data-draw-value': '', 'data-nowrap': '', text: ceil }, a.atCeiling ? { 'data-max': '' } : {})),
          ]),
        ])
      );
    }
    grid.appendChild(
      el('div', { class: 'created-ability created-total', 'data-total': '', 'data-draw-item': '' }, [
        label('総合', { class: 'created-ability-name', 'data-nowrap': '' }),
        el('span', { class: 'created-ability-value', 'data-value': '', 'data-draw-value': '', text: String(view.total) }),
        el('span', { class: 'created-ranks' }, [
          el('span', { class: 'created-rank created-rank-' + view.totalRank, 'data-rank': '', 'data-draw-value': '', text: view.totalRank }),
          el('span', { class: 'created-ceil created-ceil-none', 'aria-hidden': 'true' }),
        ]),
      ])
    );
    // 札の見方（凡例）：塗りの札がいまのランク、枠の札が伸びしろ。能力の欄のいちばん上の行（右寄せ）
    const legend = el('div', { class: 'created-legend', 'data-legend': '', 'aria-hidden': 'true' }, [
      el('span', { class: 'created-legend-item' }, [el('span', { class: 'created-legend-rank' }), label('ランク', { class: 'created-legend-name', 'data-nowrap': '' })]),
      el('span', { class: 'created-legend-item' }, [el('span', { class: 'created-legend-ceil' }), label(CEIL_WORD, { class: 'created-legend-name', 'data-nowrap': '' })]),
    ]);
    grid.insertBefore(legend, grid.firstChild);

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
            // 説明の文は parts.phrases の行を詰める形（T-506c。WebKit の「半分にならな｜い」「素｜質の天井」を作らない。D-174 (3)）
            el('div', { class: 'created-perk-note', 'data-note': '' }, [ui.parts.phrases(p.note, { class: 'phrases-fill' })]),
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
    // 見本（draft.fx の段 genius）は画面に付く前に描いたので、付いたいま重ねの星を置く（名前の字と札の箱を測るため）
    fx.place();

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
      place();
    }

    // 重ねの星を、いまの名前の字・札・スタイルの字の箱に合わせて置き直す（画面に付いていないときは何もしない。描いたあとにもう一度呼ぶ）
    function place() {
      if (gold && gold.parentNode && gold.isConnected) placeStars(gold, profile);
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

    return { show: show, play: play, finish: finish, stop: stop, place: place, running: () => running };
  }

  // 金色の重ね（T-408。名前の枠の上。光の帯と星。読み上げない飾り）。星は SVG（HTML の解析に任せて SVG の名前空間に入れる。
  // 名前空間の URL を成果物に書かない。tools/check.mjs。screen-fight.js のベルトの絵と同じ）。
  // 星は1つずつの小さな SVG（data-fx-star。正方形の箱いっぱいの4つの角の星）で、置き場所は placeStars が決める（T-415）
  const STAR_SVG =
    '<svg class="created-gold-star-svg" data-fx-star="" viewBox="0 0 20 20" aria-hidden="true" focusable="false">' +
    '<path class="created-gold-star" d="M10 0.5L12.2 7.8L19.5 10L12.2 12.2L10 19.5L7.8 12.2L0.5 10L7.8 7.8Z"/>' +
    '</svg>';

  function goldScene(el) {
    return el('div', { class: 'created-gold', 'data-fx-scene': 'genius', 'aria-hidden': 'true' }, [
      el('span', { class: 'created-gold-shine' }),
      el('span', { class: 'created-gold-stars' }),
    ]);
  }

  // 重ねの星の置き方（T-415。T-408 の qa の気づき：星を名前の枠の決まった4か所に置いていたので、名前が長いと名前の字と札にかかった）。
  // 名前の字（文字の箱）・「天才型」の札・スタイルの字の箱を測り、それらから STAR_GAP（札は STAR_BADGE_GAP。札は光ってふくらむので広め）
  // 離した空いた所に、名前の枠の縁から STAR_EDGE 内側に収めて置く。空いた所は2つ：
  //   (1) 名前の字と札のあいだ（名前が短いとき。星1つ）
  //   (2) 名前の行の下で、スタイルの字の右の帯（星を残りの数だけ、横に等分して互い違いの高さに）
  // 星の数は STAR_MAX まで（(1) に入らなければ (2) に全部）。どちらにも入らないときも、枠の右下の角に小さな星を1つ置く（星を0にしない）。
  // 大きさの数は見た目の飾りの寸法で、ゲームの数値ではない。演出の長さはここに書かない（timing の genius のまま）
  const STAR_MAX = 4;
  const STAR_SIZES = [18, 12, 15, 11]; // 帯に置く星の一辺（px。左から。帯の高さより大きければ縮める）
  const STAR_GAP_SIZE = 14; // 名前と札のあいだの星の一辺（px）
  const STAR_MIN = 8; // これより小さくしか入らない所には置かない（px）
  const STAR_GAP = 4; // 名前・スタイルの字からの間（px）
  const STAR_BADGE_GAP = 10; // 札からの間（px）
  const STAR_EDGE = 5; // 名前の枠（重ねの箱）の縁からの間（px。角の丸みで欠けない）

  // 文字の箱（文字そのものの外枠。要素の箱は余白や縮みを含むので、Range で測る）
  function textRect(node) {
    if (!node) return null;
    const doc = node.ownerDocument;
    if (doc && typeof doc.createRange === 'function') {
      const range = doc.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return r;
    }
    return node.getBoundingClientRect();
  }

  function placeStars(gold, profile) {
    const layer = gold.querySelector('.created-gold-stars');
    if (!layer) return;
    layer.textContent = '';
    const box = gold.getBoundingClientRect();
    const W = box.width;
    const H = box.height;
    if (!(W > 0 && H > 0)) return;
    const rel = (r) => (r ? { l: r.left - box.left, t: r.top - box.top, r: r.right - box.left, b: r.bottom - box.top } : null);
    const name = rel(textRect(profile.querySelector('[data-name]')));
    const style = rel(textRect(profile.querySelector('[data-style]')));
    const badgeNode = profile.querySelector('[data-genius]');
    const badge = badgeNode ? rel(badgeNode.getBoundingClientRect()) : null;
    const stars = [];

    // (1) 名前の字と札のあいだ（上下は名前の行の中。(2) の帯より上なので、帯の星と重ならない）
    if (name && badge) {
      const x0 = name.r + STAR_GAP;
      const x1 = badge.l - STAR_BADGE_GAP;
      const y0 = STAR_EDGE;
      const y1 = Math.min(H - STAR_EDGE, Math.max(name.b, badge.b), style && style.r > x0 ? style.t - STAR_GAP : Infinity);
      const size = Math.min(STAR_GAP_SIZE, x1 - x0, y1 - y0);
      if (size >= STAR_MIN) stars.push({ x: (x0 + x1 - size) / 2, y: (y0 + y1 - size) / 2, size: size });
    }

    // (2) 名前の行の下、スタイルの字の右の帯
    {
      const x0 = Math.max(STAR_EDGE, style ? style.r + STAR_GAP : STAR_EDGE);
      const x1 = W - STAR_EDGE;
      const y0 = Math.max(STAR_EDGE, name ? name.b + STAR_GAP : 0, badge ? badge.b + STAR_BADGE_GAP : 0);
      const y1 = H - STAR_EDGE;
      const h = y1 - y0;
      let n = Math.max(1, STAR_MAX - stars.length);
      // 帯の幅を n 等分した1区画に、その星が間をあけて入るまで数を減らす
      while (n > 1 && (x1 - x0) / n < Math.min(STAR_SIZES[0], h) + STAR_GAP * 2) n -= 1;
      const cell = (x1 - x0) / n;
      for (let i = 0; i < n; i++) {
        const size = Math.min(STAR_SIZES[i % STAR_SIZES.length], h, cell - STAR_GAP);
        if (size < STAR_MIN) continue;
        // 高さは互い違い（上・下・まんなか）
        const y = i % 3 === 0 ? y0 : i % 3 === 1 ? y1 - size : (y0 + y1 - size) / 2;
        stars.push({ x: x0 + cell * i + (cell - size) / 2, y: y, size: size });
      }
    }

    // どこにも入らないとき：枠の右下の角に小さな星を1つ（星を0にしない）
    if (!stars.length) stars.push({ x: W - STAR_EDGE - STAR_MIN, y: H - STAR_EDGE - STAR_MIN, size: STAR_MIN });

    for (const s of stars) {
      layer.insertAdjacentHTML('beforeend', STAR_SVG);
      const svg = layer.lastElementChild;
      svg.style.left = Math.round(s.x * 10) / 10 + 'px';
      svg.style.top = Math.round(s.y * 10) / 10 + 'px';
      svg.style.width = svg.style.height = Math.round(s.size * 10) / 10 + 'px';
    }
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
