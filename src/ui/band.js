'use strict';
// 上の帯（T-208・T-209。企画書8節「試合の演出」、12節「ランキング」、13節、9節「軽傷は帯だけで知らせる」）。
// 練習の画面（screen-practice.js）が使う。試合の画面（T-211 の完了条件2「上の帯を fight にも出す」）も使い回せるように、
// 画面のファイルから分けた。描くのは view の値だけ（ゲームのルールを持たない。K5）。見た目は src/styles/band.css。
//
//   ui.band.render(view, opts)  帯の要素（header.practice-band）を返す。opts.aside があれば、その要素（練習の「自分でやめる」）を
//                               1行目と2行目の右に置く（帯の高さをほとんど増やさずに、上の段に置くため。T-209 の完了条件5）
//   ui.band.TEXT           言い方（自己テストが同じ言い方で比べる）。序列の立場と次の期に効いていることの言い方は持たない
//                          （config の gymRank[立場].label と、view.condition の label。T-222。docs/api.md 7節 L2・L3・L15）
//   ui.band.rankLabel(key) 序列の立場の名前（Dopa.config.gymRank[key].label。知らない立場なら null）
//   ui.band.rows(view)     帯に出すもの（自己テストが読む。DOM に触らない）
//
// 行の並び（幅320で1行に収まるように分けた。出すものがない行は出さない。1行目と2行目は、右に opts.aside を置いても収まる長さ）
//   1. 期の呼び方（view.boxer.label）、年齢（呼び方に年齢が入っていない期だけ。PO の決定 2026-12-13）、級（career.classLabel）
//   2. 戦績（career.record。勝ちがあれば「うちNKO」）、連勝（career.streak が2以上のとき「N連勝」）
//   3. ジムの種類と名前（gym.label・name）、序列（gym.rank。あるジムだけ）
//   4. 王座（王座を保持しているときだけ）：王座名（boxer.weightClassLabel ＋ career.titleLabel）と防衛の回数（career.defenses）
//   5. ランキング（ランカーで王座がないとき「N位」）、王座までの距離の段階と次の目標（view.progress の stage・nextGoal）
//   6. 状態（あるときだけ）：年齢の印（boxer.agingLabel）、次の期に効いていること（view.condition。T-202 の E4）。
//      怪我は label（軽傷・中傷）だけを出す。具体的な言い方は出さない（CLAUDE.md、D-073）
//      この行だけは、状態が重なる期や補足が長い期に折り返す（札と補足のそれぞれは1行のまま。幅320で横にはみ出さない）
// 1戦以上して負けのない選手（record の l が 0）は、帯に data-undefeated を立てて色を変える（企画書8節）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    age: (n) => n + '歳',
    record: (r) => r.w + '勝' + r.l + '敗' + r.d + '分',
    ko: (n) => 'うち' + n + 'KO',
    streak: (n) => n + '連勝',
    rankPos: (n) => n + '位',
    title: (weightClassLabel, titleLabel) => (weightClassLabel ? weightClassLabel + ' ' : '') + titleLabel,
    defenses: (n) => '防衛' + n + '回',
    stageHead: '距離',
    goalHead: '次の目標',
    // 次の期に効いていることの言い方（config.labels.condition の写し。読むだけ。画面は view.condition の label を出す）
    get condition() {
      const c = Dopa.config;
      return (c && c.labels && c.labels.condition) || {};
    },
    trainingRate: (r) => '今期の練習×' + r,
    noFight: '今期は試合なし',
  };

  // 序列の立場の名前（config.gymRank の label。L2）
  function rankLabel(key) {
    const c = Dopa.config;
    const r = key && c && c.gymRank ? c.gymRank[key] : null;
    return r && typeof r === 'object' && typeof r.label === 'string' ? r.label : null;
  }

  // 戦績の数（record.fights があればそれ。なければ勝ち・負け・分けの和）
  function fights(r) {
    if (!r) return 0;
    return typeof r.fights === 'number' ? r.fights : (r.w || 0) + (r.l || 0) + (r.d || 0);
  }

  // 帯に出すもの（DOM に触らない）
  function rows(view) {
    const boxer = view.boxer || {};
    const career = view.career || {};
    const gym = view.gym || {};
    const progress = view.progress || {};
    const record = career.record || { w: 0, l: 0, d: 0, ko: 0 };
    const label = boxer.label || '';
    const age = TEXT.age(boxer.age);
    const conditions = (view.condition || []).map((c) => {
      const name = c.label || c.key;
      const notes = [];
      if (typeof c.trainingRate === 'number' && c.trainingRate !== 1) notes.push(TEXT.trainingRate(c.trainingRate));
      if (c.noFight) notes.push(TEXT.noFight);
      return { key: c.key, severity: c.severity || null, name, note: notes.join('、'), notes };
    });
    return {
      label,
      age: label.indexOf(age) >= 0 ? null : age,
      classLabel: career.classLabel,
      gymKind: gym.label,
      gymName: gym.name,
      gymRank: rankLabel(gym.rank) ? gym.rank : null,
      record: TEXT.record(record),
      ko: record.w > 0 ? TEXT.ko(record.ko || 0) : null,
      streak: career.streak > 1 ? TEXT.streak(career.streak) : null,
      title: career.title ? TEXT.title(boxer.weightClassLabel, career.titleLabel) : null,
      defenses: career.title ? TEXT.defenses(career.defenses || 0) : null,
      rankPos: !career.title && career.ranked && career.ranking > 0 ? TEXT.rankPos(career.ranking) : null,
      stage: progress.stage,
      nextGoal: progress.nextGoal,
      aging: boxer.agingLabel || null,
      conditions,
      undefeated: fights(record) > 0 && record.l === 0,
    };
  }

  function render(view, opts) {
    const P = ui.parts;
    const o = opts || {};
    const b = rows(view);
    const band = P.el('header', 'practice-band');
    if (b.undefeated) band.setAttribute('data-undefeated', '');
    if (b.title) band.setAttribute('data-champion', '');

    function item(row, cls, text, attr, isLabel) {
      const n = P.el('span', cls, text);
      if (attr) n.setAttribute(attr, '');
      if (isLabel) n.setAttribute('data-label', '');
      n.setAttribute('data-nowrap', '');
      row.appendChild(n);
      return n;
    }

    // 1. 期・年齢・級
    const r1 = P.el('div', 'band-row band-row-term');
    item(r1, 'band-term', b.label, 'data-term-label', true);
    if (b.age) item(r1, 'band-item', b.age, 'data-age');
    item(r1, 'band-item', b.classLabel, 'data-class');
    band.appendChild(r1);

    // 2. 戦績と連勝
    const rRec = P.el('div', 'band-row band-row-record');
    const rec = P.el('span', 'band-item band-record');
    rec.setAttribute('data-record', '');
    rec.setAttribute('data-nowrap', '');
    rec.appendChild(P.el('span', 'band-record-main', b.record));
    if (b.ko) {
      const ko = P.el('span', 'band-ko', b.ko);
      ko.setAttribute('data-ko', '');
      rec.appendChild(ko);
    }
    rRec.appendChild(rec);
    if (b.streak) item(rRec, 'band-chip band-streak', b.streak, 'data-streak', true);
    band.appendChild(rRec);

    // 1行目と2行目の右（練習の「自分でやめる」）
    if (o.aside) {
      o.aside.classList.add('band-aside');
      band.setAttribute('data-aside', '');
      band.appendChild(o.aside);
    }

    // 3. ジム
    const rGym = P.el('div', 'band-row band-row-gym');
    item(rGym, 'band-chip band-gym-kind', b.gymKind, 'data-gym-kind', true);
    item(rGym, 'band-item band-gym-name', b.gymName, 'data-gym-name');
    if (b.gymRank) {
      const rk = item(rGym, 'band-chip band-rank rank-' + b.gymRank, rankLabel(b.gymRank), null, true);
      rk.setAttribute('data-gym-rank', b.gymRank);
    }
    band.appendChild(rGym);

    // 4. 王座と防衛の回数
    if (b.title) {
      const r4 = P.el('div', 'band-row');
      item(r4, 'band-chip band-title', b.title, 'data-title', true);
      item(r4, 'band-item band-defenses', b.defenses, 'data-defenses');
      band.appendChild(r4);
    }

    // 5. ランキング、距離、次の目標
    const r5 = P.el('div', 'band-row');
    if (b.rankPos) item(r5, 'band-chip band-rankpos', b.rankPos, 'data-rank-pos', true);
    const stage = P.el('span', 'band-progress');
    stage.setAttribute('data-nowrap', '');
    stage.appendChild(P.el('span', 'band-head', TEXT.stageHead));
    const st = P.el('span', 'band-chip band-stage', b.stage);
    st.setAttribute('data-stage-label', '');
    st.setAttribute('data-label', '');
    stage.appendChild(st);
    r5.appendChild(stage);
    const goal = P.el('span', 'band-progress');
    goal.setAttribute('data-nowrap', '');
    goal.appendChild(P.el('span', 'band-head', TEXT.goalHead));
    const gl = P.el('span', 'band-goal', b.nextGoal);
    gl.setAttribute('data-next-goal', '');
    gl.setAttribute('data-label', '');
    goal.appendChild(gl);
    r5.appendChild(goal);
    band.appendChild(r5);

    // 6. 状態（年齢の印、次の期に効いていること）
    if (b.aging || b.conditions.length) {
      const r6 = P.el('div', 'band-row band-row-status');
      if (b.aging) item(r6, 'band-chip band-aging', b.aging, 'data-aging', true);
      b.conditions.forEach((c) => {
        // 札（名前）と補足は、それぞれ1行で見せる（data-nowrap）。札と補足のあいだ、補足どうしのあいだでは折り返してよい
        // （状態が重なる期や補足が長い期に、幅320〜390で横にはみ出さないように。T-218 で見つかった不具合）
        const box = P.el('span', 'band-condition');
        box.setAttribute('data-condition', c.key);
        const name = P.el('span', 'band-chip band-condition-name' + (c.key === 'injury' ? ' is-injury' : ''), c.name);
        name.setAttribute('data-label', '');
        name.setAttribute('data-nowrap', '');
        box.appendChild(name);
        c.notes.forEach((t, i) => {
          const n = P.el('span', 'band-condition-note', i < c.notes.length - 1 ? t + '、' : t);
          n.setAttribute('data-nowrap', '');
          box.appendChild(n);
        });
        r6.appendChild(box);
      });
      band.appendChild(r6);
    }
    return band;
  }

  ui.band = { TEXT, rows, render, rankLabel };
})(typeof globalThis !== 'undefined' ? globalThis : this);
