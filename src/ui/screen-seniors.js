'use strict';
// 先輩選択の画面（T-206。企画書11節「先輩（ジムのチームメイト）」、17節「画面一覧」の先輩選択。D-072）。
// 上の行に「戻る」（階級選択へ）。保存した選手のカードの一覧（view.choices）と並べ替え、選んだ先輩と「合計 +N%」、
// いちばん下に主ボタン（選んでいなければ「先輩なしで進む」、選んでいれば人数を入れた言い方）。
//
// - カードの中身（完了条件2）：名前、評価ランク（view.choices の rank）、最高位（bestTitle。表示名は config の王座の label）、
//   戦績（保存の記録 record の w・l・d・ko。view.choices にないので、進行が持つ保存の記録 game.saved を id で引く）、
//   特殊能力（perks。表示名は config.perks の label）、相性（affinity・affinityLabel。倍率は config.seniors.affinity の rate）、
//   相性をかけたあとのボーナス（bonus）。どれも view・保存の記録・config の値をそのまま出す（K5）
// - カードを押すと選ばれ、もう一度押すと外れる（完了条件3）。選べるのは config.seniors.max 人まで。上限まで選ぶと、ほかのカードは
//   押せない見た目（aria-disabled）になり、押しても何も起きない
// - 「合計 +N%」は view.seniorBonus をそのまま出す（docs/api.md 7節 E3）。選んでいるときは、進行の game.peek で chooseSeniors を
//   試しにかけた view の seniorBonus（上限の計算を画面でしない）。選んでいなければ、いまの view.seniorBonus
// - 一覧（.scroll）だけが中で縦に動き、見出し・並べ替え・合計・主ボタンは動かない（完了条件6）。選んだ先輩の名前は合計の欄に出す
// - 重くしない（完了条件7）：カードは最初に1度だけ作り、id で取っておく。押したときは、押したカードの印と合計の欄だけを替える
//   （一覧は描き直さない。apply・view は合計のための1回ずつ）。並べ替えは、作ってあるカードを並べ直すだけ（一覧の描き直しは1度）。
//   かかった時間と描き直しの回数を ui.seniorsStats に残す（自己テストと e2e が読む）
// - 並べ替え（完了条件9）：評価・最高位・防衛回数・作成日・ボーナスの5つ（部品は src/ui/sortbar.js）。最初はボーナスの高い順。
//   押し直すと逆の順。選んだ印と合計は残る
// - 保存した選手が0人でも、この画面は出す（完了条件5）：先輩がまだいないことの1行と「先輩なしで進む」
//
// ui.seniorsStats = { firstMs, lastMs, lastOp, listRenders, cards }
//   firstMs：初めて描くのにかかった時間（ms。render の始めから、#app に入れて配置を計算し終えるまで）。lastMs・lastOp：最後の操作（'pick' / 'unpick' / 'sort'）に
//   かかった時間。listRenders：一覧を並べた回数（最初の1回を含む。押して選ぶ・外すでは増えない、並べ替えで1つ増える）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: '先輩選択',
    lead: (max) => max + '人まで選べます。もう一度押すと外れます',
    cap: (cap) => '（上限 +' + pct(cap) + '%）',
    empty: 'まだ先輩がいません',
    emptyNote: '引退した選手が、ここに先輩として並びます',
    total: '合計',
    pickedNone: 'まだ選んでいません',
    pickedHead: '選んだ先輩',
    count: (n, max) => n + '/' + max + '人',
    goNone: '先輩なしで進む',
    go: (n) => '先輩' + n + '人と進む',
    rank: '評価',
    best: '最高位',
    record: '戦績',
    affinity: '相性',
    perks: '特殊能力',
    perksNone: '特殊能力なし',
    bonus: 'ボーナス',
    times: '×',
    plus: '+',
    percent: '%',
    sep: '・',
    win: '勝',
    lose: '敗',
    draw: '分',
    ko: 'KO',
    noRecord: '—',
    // 最高位の表示名（王座は config.career.titles の label。王座に届かなかった選手の言い方。企画書11節の表）
    ranked: '国内ランカー',
    none: 'ランカーに届かず',
    // 並べ替えのボタン
    sort: {
      rank: { label: '評価', desc: '高い順', asc: '低い順' },
      best: { label: '最高位', desc: '高い順', asc: '低い順' },
      defenses: { label: '防衛回数', desc: '多い順', asc: '少ない順' },
      created: { label: '作成日', desc: '新しい順', asc: '古い順' },
      bonus: { label: 'ボーナス', desc: '高い順', asc: '低い順' },
    },
  };
  ui.seniorsText = TEXT;

  // 割合（0.135）→ 百分率の文字（「13.5」）。表示のためだけに小数2桁で丸める（浮動小数のずれを出さない）
  function pct(v) {
    return String(Number(((v || 0) * 100).toFixed(2)));
  }

  function signedPct(v) {
    return TEXT.plus + pct(v) + TEXT.percent;
  }

  function now() {
    return global.performance && typeof global.performance.now === 'function' ? global.performance.now() : Date.now();
  }

  // 最高位の並び（低い → 高い）：王座に届かず、国内ランカー、config の王座の並び（国内・環太平洋・世界）
  function bestOrder(config) {
    return ['none', 'ranked'].concat(((config.career && config.career.titles) || []).map((t) => t.key));
  }

  function bestLabel(config, key) {
    const t = ((config.career && config.career.titles) || []).filter((x) => x.key === key)[0];
    if (t) return t.label;
    return key === 'ranked' ? TEXT.ranked : TEXT.none;
  }

  function isTitle(config, key) {
    return ((config.career && config.career.titles) || []).some((t) => t.key === key);
  }

  // 特殊能力のキー → { label, kind }（config.perks の配列ごと。kind は talents / rare / minus）
  function perkTable(config) {
    const out = {};
    const perks = config.perks || {};
    Object.keys(perks).forEach((kind) => {
      if (!Array.isArray(perks[kind])) return;
      perks[kind].forEach((p) => {
        if (p && p.key) out[p.key] = { label: p.label, kind };
      });
    });
    return out;
  }

  function affinityRate(config, key) {
    const a = ((config.seniors && config.seniors.affinity) || []).filter((x) => x.key === key)[0];
    return a ? a.rate : null;
  }

  function recordText(rec) {
    const r = rec && rec.record;
    if (!r) return TEXT.noRecord;
    return r.w + TEXT.win + r.l + TEXT.lose + r.d + TEXT.draw + ' ' + r.ko + TEXT.ko;
  }

  // 並べ替えの5つ（比べる値は view.choices と保存の記録から）
  function sortKeys(config) {
    const ranks = (config.ranks || []).map((r) => r.rank);
    const best = bestOrder(config);
    const def = (key, value) => Object.assign({ key, value }, TEXT.sort[key]);
    return [
      def('rank', (it) => {
        const i = ranks.indexOf(it.choice.rank);
        return i < 0 ? null : ranks.length - i;
      }),
      def('best', (it) => {
        const i = best.indexOf(it.choice.bestTitle);
        return i < 0 ? null : i;
      }),
      def('defenses', (it) => it.choice.defenses || 0),
      def('created', (it) => (it.rec && typeof it.rec.createdAt === 'string' ? it.rec.createdAt : null)),
      def('bonus', (it) => it.choice.bonus),
    ];
  }

  // 1つの項目（見出し＋値）
  function fact(P, cls, head, value, attr) {
    const box = P.el('span', 'sc-fact ' + cls);
    box.setAttribute('data-nowrap', '');
    box.appendChild(P.el('span', 'sc-fact-head', head));
    const v = P.el('span', 'sc-fact-value', value);
    v.setAttribute('data-label', '');
    v.setAttribute(attr, '');
    box.appendChild(v);
    return box;
  }

  function buildCard(P, config, perks, it, onPress) {
    const c = it.choice;
    const card = P.button('btn-sub sc-card' + (isTitle(config, c.bestTitle) ? ' is-champ' : ''), null, onPress);
    card.setAttribute('data-senior', c.id);
    card.setAttribute('aria-pressed', 'false');

    const top = P.el('span', 'sc-top');
    const check = P.el('span', 'sc-check');
    check.setAttribute('aria-hidden', 'true');
    top.appendChild(check);
    const name = P.el('span', 'sc-name', c.name);
    name.setAttribute('data-name', '');
    top.appendChild(name);
    const bonus = P.el('span', 'sc-bonus');
    const bh = P.el('span', 'sc-bonus-head', TEXT.bonus);
    bh.setAttribute('data-nowrap', '');
    bonus.appendChild(bh);
    const bv = P.el('span', 'sc-bonus-value', signedPct(c.bonus));
    bv.setAttribute('data-nowrap', '');
    bv.setAttribute('data-label', '');
    bv.setAttribute('data-bonus', '');
    bonus.appendChild(bv);
    top.appendChild(bonus);
    card.appendChild(top);

    const facts = P.el('span', 'sc-facts');
    const rank = fact(P, 'sc-rank rank-' + c.rank, TEXT.rank, c.rank, 'data-rank');
    facts.appendChild(rank);
    facts.appendChild(fact(P, 'sc-best', TEXT.best, bestLabel(config, c.bestTitle), 'data-best'));
    facts.appendChild(fact(P, 'sc-record', TEXT.record, recordText(it.rec), 'data-record'));
    card.appendChild(facts);

    const aff = P.el('span', 'sc-affinity');
    aff.setAttribute('data-affinity', c.affinity);
    aff.appendChild(P.el('span', 'sc-fact-head', TEXT.affinity));
    const rate = affinityRate(config, c.affinity);
    const rv = P.el('span', 'sc-affinity-rate', rate === null ? TEXT.noRecord : TEXT.times + rate);
    rv.setAttribute('data-label', '');
    rv.setAttribute('data-affinity-rate', '');
    aff.appendChild(rv);
    aff.appendChild(P.el('span', 'sc-affinity-label', c.affinityLabel));
    card.appendChild(aff);

    const list = P.el('span', 'sc-perks');
    list.setAttribute('data-perks', '');
    if (!c.perks || !c.perks.length) {
      list.appendChild(P.el('span', 'sc-perks-none', TEXT.perksNone));
    } else {
      c.perks.forEach((key) => {
        const p = perks[key] || { label: key, kind: '' };
        const chip = P.el('span', 'sc-perk perk-' + p.kind, p.label);
        chip.setAttribute('data-perk', key);
        chip.setAttribute('data-nowrap', '');
        list.appendChild(chip);
      });
    }
    card.appendChild(list);
    return card;
  }

  function render(root, ctx) {
    const started = now();
    const P = ui.parts;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    if (view.phase !== 'seniors') throw new Error('先輩選択の局面ではありません: ' + view.phase);
    const max = config.seniors.max;

    // 保存の記録（戦績と作成日）を id で引く
    const recById = {};
    (game.saved || []).forEach((r) => {
      if (r && r.id) recById[r.id] = r;
    });
    const items = (view.choices || []).map((choice) => ({ choice, rec: recById[choice.id] || null }));
    const itemById = {};
    items.forEach((it) => {
      itemById[it.choice.id] = it;
    });
    // 見本が入れた「もう選んである先輩」（なければ空）
    let picks = (game.seniorPicks || []).filter((id) => itemById[id]).slice(0, max);
    game.seniorPicks = picks.slice();

    const stats = { firstMs: null, lastMs: null, lastOp: null, listRenders: 0, cards: items.length };
    ui.seniorsStats = stats;

    const page = P.el('div', 'screen seniors');
    page.appendChild(P.topRow(TEXT.head, () => game.back()));
    const lead = P.el('p', 'seniors-lead', TEXT.lead(max));
    page.appendChild(lead);

    const cards = {};
    let list = null;
    let bar = null;

    // 測る時間に、配置の計算（レイアウト）までを含める（大きさを1つ読むと、ブラウザがその場で配置を計算する）
    function flush() {
      return page.offsetHeight + (list ? list.scrollHeight : 0);
    }

    function placeCards() {
      const frag = global.document.createDocumentFragment();
      bar.order(items).forEach((it) => frag.appendChild(cards[it.choice.id]));
      list.appendChild(frag);
      stats.listRenders += 1;
    }

    if (items.length) {
      const perks = perkTable(config);
      bar = ui.sortBar.create({
        keys: sortKeys(config),
        initial: { key: 'bonus', desc: true },
        onChange: () => {
          const t = now();
          placeCards();
          list.scrollTop = 0;
          flush();
          stats.lastOp = 'sort';
          stats.lastMs = now() - t;
        },
      });
      page.appendChild(bar.node);

      list = P.el('div', 'scroll seniors-list');
      list.setAttribute('data-senior-list', '');
      items.forEach((it) => {
        cards[it.choice.id] = buildCard(P, config, perks, it, () => toggle(it.choice.id));
      });
      placeCards();
      page.appendChild(list);
    } else {
      const empty = P.el('div', 'seniors-empty');
      empty.setAttribute('data-empty', '');
      const line = P.el('p', 'seniors-empty-text', TEXT.empty);
      line.setAttribute('data-label', '');
      empty.appendChild(line);
      empty.appendChild(P.el('p', 'seniors-empty-note', TEXT.emptyNote));
      page.appendChild(empty);
      page.appendChild(P.el('div', 'screen-fill'));
    }

    // 合計と、選んだ先輩の名前（一覧の外。一覧を動かしても見える）
    const sum = P.el('div', 'seniors-sum');
    sum.setAttribute('data-summary', '');
    const sumTop = P.el('div', 'seniors-sum-top');
    const totalHead = P.el('span', 'seniors-total-head', TEXT.total);
    totalHead.setAttribute('data-label', '');
    sumTop.appendChild(totalHead);
    const total = P.el('span', 'seniors-total');
    total.setAttribute('data-total', '');
    total.setAttribute('data-nowrap', '');
    sumTop.appendChild(total);
    const cap = P.el('span', 'seniors-cap', TEXT.cap(config.seniors.totalCap));
    cap.setAttribute('data-nowrap', '');
    sumTop.appendChild(cap);
    const count = P.el('span', 'seniors-count');
    count.setAttribute('data-count', '');
    count.setAttribute('data-nowrap', '');
    sumTop.appendChild(count);
    sum.appendChild(sumTop);
    const names = P.el('div', 'seniors-picked');
    names.setAttribute('data-picked', '');
    sum.appendChild(names);
    page.appendChild(sum);

    const go = P.button('btn-primary seniors-go', '', () => game.send({ type: 'chooseSeniors', ids: picks.slice() }));
    go.setAttribute('data-primary', '');
    go.setAttribute('data-action', 'chooseSeniors');
    page.appendChild(go);

    // 合計の欄と主ボタンの文字を、いまの選び方に合わせる（apply・view は合計のための1回ずつ）
    function paintSummary() {
      const bonus = picks.length ? (game.peek({ type: 'chooseSeniors', ids: picks.slice() }) || view).seniorBonus : view.seniorBonus;
      total.textContent = signedPct(bonus);
      count.textContent = TEXT.count(picks.length, max);
      names.textContent = '';
      if (!picks.length) {
        names.appendChild(P.el('span', 'seniors-picked-none', TEXT.pickedNone));
      } else {
        const head = P.el('span', 'seniors-picked-head', TEXT.pickedHead);
        names.appendChild(head);
        picks.forEach((id) => {
          const n = P.el('span', 'seniors-picked-name', itemById[id].choice.name);
          n.setAttribute('data-name', '');
          n.setAttribute('data-picked-id', id);
          names.appendChild(n);
        });
      }
      go.textContent = picks.length ? TEXT.go(picks.length) : TEXT.goNone;
    }

    // 選んだ印と、上限まで選んだときの押せない見た目
    function paintCard(id) {
      const on = picks.indexOf(id) >= 0;
      cards[id].classList.toggle('is-picked', on);
      cards[id].setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    let lockedNow = false;
    function paintLock() {
      const full = picks.length >= max;
      if (full === lockedNow) return;
      lockedNow = full;
      list.classList.toggle('is-full', full);
      items.forEach((it) => {
        const id = it.choice.id;
        if (full && picks.indexOf(id) < 0) cards[id].setAttribute('aria-disabled', 'true');
        else cards[id].removeAttribute('aria-disabled');
      });
    }

    function toggle(id) {
      const t = now();
      const at = picks.indexOf(id);
      if (at >= 0) picks.splice(at, 1);
      else if (picks.length < max) picks.push(id);
      else return; // 上限まで選んでいる（その次は選べない）
      game.seniorPicks = picks.slice();
      paintCard(id);
      paintLock();
      paintSummary();
      flush();
      stats.lastOp = at >= 0 ? 'unpick' : 'pick';
      stats.lastMs = now() - t;
    }

    picks.forEach(paintCard);
    if (list) paintLock();
    paintSummary();
    root.appendChild(page);
    flush();
    stats.firstMs = now() - started;
  }

  ui.seniorsCards = { TEXT, pct, signedPct, bestLabel, recordText, perkTable, affinityRate, sortKeys };

  ui.registerScreen('seniors', { render, presets: ui.presets ? ui.presets.names('seniors') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
