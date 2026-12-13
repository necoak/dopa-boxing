'use strict';
// 知らせの画面の小さな部品（T-212。プロテスト・昇格・節目のまとめが使う。T-213 の怪我・移籍も使い回してよい）。
// ゲームのルールは持たない。Dopa.config の一覧から key で表示名を引くことと、知らせの画面の同じ形（見出しの札、事実の行、
// 注意の1行）を作ることだけをする。
//   ui.notice.find(list, key)              一覧（config の配列）から key の項目。なければ null
//   ui.notice.classLabel(config, key)      級の表示名（config.career.classes の label。「B級（6回戦）」）
//   ui.notice.fightKind(config, key)       試合の種類（config.fight.kinds の項目。label と rounds）
//   ui.notice.titleName(config, wc, title) 王座名（階級名つき。「ライト級 国内王座」。config.weightClasses と config.career.titles）
//   ui.notice.perkDef(config, key)         特殊能力（config.perks の talents・rare・minus）。{ key, label, note, kind }。なければ null
//   ui.notice.stamp(P, text, kind)         見出しの札（data-stamp に kind）
//   ui.notice.facts(P, rows)               事実の行（rows は [{ key, head, value }]。dl。data-fact に key）
//   ui.notice.note(P, text, key)           注意の1行（data-note に key）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function find(list, key) {
    return (list || []).filter((x) => x && x.key === key)[0] || null;
  }

  function classLabel(config, key) {
    const c = find((config.career || {}).classes, key);
    return c ? c.label : String(key);
  }

  function fightKind(config, key) {
    return find((config.fight || {}).kinds, key);
  }

  function titleName(config, weightClass, title) {
    const wc = find(config.weightClasses, weightClass);
    const t = find((config.career || {}).titles, title);
    const name = t ? t.label : String(title);
    return wc ? wc.label + ' ' + name : name;
  }

  function perkDef(config, key) {
    const p = config.perks || {};
    const groups = [['talents', 'talent'], ['rare', 'rare'], ['minus', 'minus']];
    for (const [list, kind] of groups) {
      const d = find(p[list], key);
      if (d) return { key: d.key, label: d.label, note: d.note || '', kind };
    }
    return null;
  }

  function stamp(P, text, kind) {
    const s = P.el('p', 'notice-stamp notice-stamp-' + kind, text);
    s.setAttribute('data-stamp', kind);
    s.setAttribute('data-label', '');
    s.setAttribute('data-nowrap', '');
    return s;
  }

  function facts(P, rows) {
    const list = P.el('dl', 'notice-facts');
    rows.forEach((r) => {
      const row = P.el('div', 'notice-fact');
      row.setAttribute('data-fact', r.key);
      const dt = P.el('dt', '', r.head);
      dt.setAttribute('data-label', '');
      dt.setAttribute('data-nowrap', '');
      row.appendChild(dt);
      const dd = P.el('dd', '', r.value);
      dd.setAttribute('data-label', '');
      dd.setAttribute('data-nowrap', '');
      row.appendChild(dd);
      list.appendChild(row);
    });
    return list;
  }

  function note(P, text, key) {
    const n = P.el('p', 'notice-note', text);
    n.setAttribute('data-note', key);
    n.setAttribute('data-nowrap', '');
    return n;
  }

  ui.notice = { find, classLabel, fightKind, titleName, perkDef, stamp, facts, note };
})(typeof globalThis !== 'undefined' ? globalThis : this);
