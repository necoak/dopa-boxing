'use strict';
// 保存した選手のカードの部品（T-216 で作った。選手名鑑 book と、保存がいっぱい savefull〔T-220〕が使い回す）。
// ゲームのルールは持たない。中身は保存の記録（Dopa.save.toRecord の形と、UI が足した作成日 createdAt。docs/api.md 8節）と
// Dopa.config の言い方をそのまま出す。
//
// 使い方
//   const card = ui.boxerCard.build(record, config, { tag: 'div' });   // tag は 'div'（名鑑）か 'button'（T-220 の押して選ぶカード）
//   card.node      カードの外枠（.bx-card[data-boxer="id"]。王座経験者は .is-champ）
//   card.body      中身（.bx-body）。名鑑はこの右に「削除」を足す（card.node.appendChild）
//
// カードの中身（docs/backlog.md T-216・T-220 の見本の表）：
//   1行目：名前（data-name）、王座経験者の印（data-champ。最高位が config.career.titles のどれか）
//   2行目：評価ランク（data-rank。record.rank）、最高位（data-best。王座は config.career.titles の label、ほかは
//          config.career.bestTitleLabels。L1）、戦績（data-record。ui.honorText.recordText と同じ「N勝N敗N分（NKO）」）
//   3行目：終わり方（data-ending。config.career.endings の label）、作成日（data-created。createdAt の日付の部分〔UTC〕。
//          なければ出さない）、作成モードの印（data-mode。通常でないときだけ。ui.resultText.modeMark と同じ考え方）
//   最高位の階級名（L17）は M2 では出さない（PO の決定。M4 の仕上げ）
// 見た目は src/styles/boxercard.css。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    rank: '評価',
    best: '最高位',
    record: '戦績',
    champ: '王座',
    created: '作成',
  };

  function find(list, key) {
    return (list || []).filter((x) => x && x.key === key)[0] || null;
  }

  function isChampion(config, rec) {
    return !!rec && !!find((config.career || {}).titles, rec.bestTitle);
  }

  function bestLabel(config, rec) {
    const career = config.career || {};
    const t = find(career.titles, rec && rec.bestTitle);
    if (t) return t.label;
    const labels = career.bestTitleLabels || {};
    return rec && rec.bestTitle === 'ranked' ? labels.ranked : labels.none;
  }

  function endingLabel(config, rec) {
    const e = find((config.career || {}).endings, rec && rec.ending);
    return e ? e.label : '';
  }

  function recordText(rec) {
    return ui.honorText ? ui.honorText.recordText(rec && rec.record) : '';
  }

  // 作成日（ISO の24文字）の日付の部分を「2026/11/01」に（時刻と時差は使わない。開くたびに同じ見た目）
  function dateText(rec) {
    const s = rec && typeof rec.createdAt === 'string' ? rec.createdAt : '';
    return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10).replace(/-/g, '/') : '';
  }

  // 作成モードの印（通常のモードには出さない）。出さないときは null
  function modeLabel(config, rec) {
    if (!ui.resultText || !ui.resultText.modeMark(config, rec)) return null;
    const m = find(config.modes, rec.mode);
    return m ? m.label : null;
  }

  function fact(P, cls, head, value, attr) {
    const box = P.el('span', 'bx-fact ' + cls);
    box.setAttribute('data-nowrap', '');
    box.appendChild(P.el('span', 'bx-fact-head', head));
    const v = P.el('span', 'bx-fact-value', value);
    v.setAttribute('data-label', '');
    v.setAttribute(attr, '');
    box.appendChild(v);
    return box;
  }

  function build(rec, config, opts) {
    const P = ui.parts;
    const o = opts || {};
    const champ = isChampion(config, rec);
    const node = o.tag === 'button' ? P.button('btn-sub bx-card') : P.el('div', 'bx-card');
    if (champ) node.classList.add('is-champ');
    node.setAttribute('data-boxer', rec.id);

    const body = P.el('span', 'bx-body');
    const top = P.el('span', 'bx-top');
    const name = P.el('span', 'bx-name', rec.name);
    name.setAttribute('data-name', '');
    top.appendChild(name);
    if (champ) {
      const mark = P.el('span', 'bx-champ', TEXT.champ);
      mark.setAttribute('data-champ', '');
      mark.setAttribute('data-nowrap', '');
      top.appendChild(mark);
    }
    body.appendChild(top);

    const facts = P.el('span', 'bx-facts');
    facts.appendChild(fact(P, 'bx-rank rank-' + rec.rank, TEXT.rank, rec.rank, 'data-rank'));
    facts.appendChild(fact(P, 'bx-best', TEXT.best, bestLabel(config, rec), 'data-best'));
    facts.appendChild(fact(P, 'bx-record', TEXT.record, recordText(rec), 'data-record'));
    body.appendChild(facts);

    const foot = P.el('span', 'bx-foot');
    const ending = P.el('span', 'bx-ending ending-' + rec.ending, endingLabel(config, rec));
    ending.setAttribute('data-ending', rec.ending);
    ending.setAttribute('data-nowrap', '');
    foot.appendChild(ending);
    const date = dateText(rec);
    if (date) {
      const d = P.el('span', 'bx-created', TEXT.created + ' ' + date);
      d.setAttribute('data-created', '');
      d.setAttribute('data-nowrap', '');
      foot.appendChild(d);
    }
    const mode = modeLabel(config, rec);
    if (mode) {
      const m = P.el('span', 'bx-mode', mode);
      m.setAttribute('data-mode', rec.mode);
      m.setAttribute('data-nowrap', '');
      foot.appendChild(m);
    }
    body.appendChild(foot);
    node.appendChild(body);
    return { node, body };
  }

  ui.boxerCard = { TEXT, build, isChampion, bestLabel, endingLabel, recordText, dateText, modeLabel };
})(typeof globalThis !== 'undefined' ? globalThis : this);
