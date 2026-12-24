'use strict';
// 結果カードの画面（企画書12節「引退」・15節「記録と称号」・17節「画面一覧」の結果カード。T-215）。
// 縦に動いてよい画面（docs/backlog.md M2 の PM が決めたこと2）。カードは中の箱（.res-scroll.scroll）だけが縦に動き、
// 画面の下の「タイトルへ」（上の段）と「もう一度遊ぶ」（主ボタン、いちばん下）はいつも見えている（企画書 V1）。
// 中身は view.result（エンジンが引退のときに作った結果カードの形。src/engine/record.js の toResult）からそのまま出す。
// 年齢・順位・戦績などを画面で足し引きしない（ドクターストップの期は view.boxer.term が進まないので、view.boxer からは作らない）。
// 並び（上から。経歴は能力より上。企画書17節）：
//   1. 名前と二つ名（view.result.name・nickname）、評価のランクの札（view.result.seniorRank。名鑑・先輩選択と同じ札）、
//      作成モード（view.result.mode を Dopa.save.modeLabel で。前の接待は「旧接待」。M6-1）と天才型の印（view.result.genius のときだけ）
//   2. 終わり方（view.result.endingLabel）と、名鑑に残るか（view.result.saved。目印 data-saved は終わり方の行に置く。T-405）。
//      名鑑に残る形の選手なのに保存できなかったとき（data.saveStatus が 'seed'〔?seed= で保存しない〕か 'failed'〔保存が使えない・
//      書けなかった〕。T-302）だけ、「この選手は名鑑に残る」を出さず、その代わりに名鑑に残らないわけの1行
//      （config.storage.notSavedLabels のそのキーの言葉。data-save-note）を出す（T-405。D-096 (2)）。
//      'saved'・null（保存できた・見本と既定の状態）は「名鑑に残る」のまま。保存するのは進行（src/ui/game.js）で、この画面は結果を出すだけ
//   3. 経歴：スタイル、階級（変更の履歴があれば「→」でつなぐ。階級名は config.weightClasses）、ジム（移籍の履歴があればジムの名前を
//      「→」でつなぐ）、引退時の年齢、通算戦績（Dopa.ui.seniorCard.recordText）、最高位（view.result.bestTitleLabel）、通算の防衛の回数
//   4. 称号の小札（view.result.titles の label。条件を満たしたものだけエンジンが入れる）
//   4b. 必殺技（view.result.skills。覚えた順。系統 line の色の小札に config.skillLines の label を添える。なければ「なし」。T-613）
//   ここまでが最初の1画面（幅390×高さ844）に入る。下は中の箱を動かして読む（基準画像には写らない。自己テストが「項目が全部ある」を見る）
//   5. 能力：総合（view.result.total・totalRank）と全能力（view.result.abilities の label・rank・value）
//   6. 特殊能力（view.result.perks の label。種類は kind。種類ごとの色は先輩選択のカードと同じ形）
//   7. 素質：成長型（view.result.growthTypeLabel）と天才型か
//   8. ランキングの推移（view.result.rankHistory の pos をそのまま「N位」。0 は圏外〔config.career.ranking.unrankedLabel〕。
//      王座のある行は王座の表示名〔config.career.titles の label〕を添える。pos は足し引きしない。
//      各行の頭に期の呼び方〔行の termLabel。docs/api.md 7節 E28。T-308〕）
//   9. 王座戦と防衛戦の結果（view.result.fights のうち titleAtStake のある試合。期の呼び方〔行の termLabel〕・試合の名前・結果・
//      ラウンド・相手。勝ち負けの色は config.fight.results の outcome）
// ボタン：
//   「もう一度遊ぶ」（主ボタン、いちばん下）→ 新しいゲームのモード選択（Dopa.ui.game.begin。M2 の PM が決めたこと6）
//   「タイトルへ」（上の段。1回押し）→ タイトル（Dopa.ui.game.toTitle）
//   どちらも1回だけ（画面がもう入れ替わっていたら何もしない）。保存は局面 result に着いた操作のあとで進行がもう済ませている
//   （T-302。ボタンを待たない）
//
// 言葉と数は view と config から取る（D-059。画面に言葉の表を持たない）。内部の点数（試合力・評価の数）と「ライン」、傷病名は出さない（K9）。
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  const ARROW = ' → ';

  // ランキングの推移の1行の言い方（pos をそのまま。0 は圏外の言い方 config.career.ranking.unrankedLabel。E29）
  function posText(config, pos) {
    return pos > 0 ? pos + '位' : config.career.ranking.unrankedLabel;
  }

  // 試合の勝ち負けの色（config.fight.results の outcome。'loss' は 'lose' と書く。fight の画面と同じ）
  function toneOf(config, key) {
    const row = findKey(config.fight.results, key);
    const outcome = row && row.outcome;
    return outcome === 'loss' ? 'lose' : outcome || '';
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const r = view.result || {};
    const card = ui.seniorCard;

    const section = (name, attrs, children) =>
      el('section', Object.assign({ class: 'res-sec' }, attrs || {}), [el('h2', { class: 'res-sec-head', 'data-label': '', 'data-nowrap': '', text: name })].concat(children));
    // value は文字列か、折れない箱の並び（配列。chips が作る。折れてよい欄だけ）
    const fact = (key, name, value, wrap) => {
      const attrs = Object.assign({ class: 'res-fact-value' + (wrap ? ' res-fact-wrap' : ''), 'data-fact-value': '' }, wrap ? {} : { 'data-nowrap': '' });
      const node = Array.isArray(value) ? el('span', attrs, value) : el('span', Object.assign(attrs, { text: value }));
      return el('div', { class: 'res-fact', 'data-fact': key }, [label(name, { class: 'res-fact-name', 'data-nowrap': '' }), node]);
    };
    // 折れてよい欄（階級とジムの履歴、ジムの名前と種類）を、名前ごとの折れない箱（.res-chip）に分ける（T-217。WebKit で
    // 「曙プロモ｜ーション」のように名前の途中で折れないように。折れるのは箱と箱の間だけ）。履歴は「A → B」の「→ B」を1つの箱にし、
    // 箱の間に空白を置く（文字は「A → B」のまま）。見せ方だけ
    const chips = (pieces, history) => {
      const out = [];
      pieces.forEach((p, i) => {
        if (history && i) out.push(global.document.createTextNode(' '));
        out.push(el('span', { class: 'res-chip', text: (history && i ? ARROW.trim() + ' ' : '') + p }));
      });
      return out;
    };

    // 1. 名前と二つ名、評価のランク、作成モードと天才型
    const marks = el('div', { class: 'res-marks' }, [el('span', { class: 'res-mark res-mark-mode', 'data-mode': r.mode || '', 'data-nowrap': '', text: Dopa.save.modeLabel(r.mode) })]);
    if (r.genius) marks.appendChild(el('span', { class: 'res-mark res-mark-genius', 'data-genius': '', 'data-nowrap': '', text: '天才型' }));
    const who = el('div', { class: 'res-who' }, [
      el('div', { class: 'res-names' }, [
        el('span', { class: 'res-nickname', 'data-nickname': r.nickname || '', 'data-nowrap': '', text: r.nickname ? '“' + r.nickname + '”' : '' }),
        el('span', { class: 'res-name', 'data-name': '', text: r.name || '' }),
        marks,
      ]),
      el('span', { class: 'res-rank res-rank-' + (r.seniorRank || ''), 'data-senior-rank': r.seniorRank || '' }, [
        label('評価', { class: 'res-rank-name', 'data-nowrap': '' }),
        el('span', { class: 'res-rank-value', 'data-nowrap': '', text: r.seniorRank || '' }),
      ]),
    ]);
    if (!r.nickname) who.setAttribute('data-no-nickname', '');

    // 2. 終わり方と、名鑑に残るか。目印 data-saved（view.result.saved の yes／no）は終わり方の行（data-ending）に置く（T-405）
    const end = el('div', { class: 'res-end', 'data-ending': r.ending || '', 'data-saved': r.saved ? 'yes' : 'no' }, [
      el('span', { class: 'res-end-label', 'data-ending-label': '', 'data-nowrap': '', text: r.endingLabel || '' }),
    ]);
    // 名鑑に残る形の選手なのに保存できなかったとき（T-302。data-save-note。言葉は config.storage.notSavedLabels）は、
    // 緑の「この選手は名鑑に残る」を出さず、名鑑に残らないわけの1行だけにする（T-405。D-096 (2)。並べると読んで矛盾する）
    const saveStatus = data.saveStatus;
    const notSaved = r.saved && (saveStatus === 'seed' || saveStatus === 'failed') ? config.storage.notSavedLabels[saveStatus] : '';
    // わけの1行は parts.phrases の行を詰める形（T-506c。WebKit で語の途中で折らない。D-172 (2)）
    if (notSaved) end.appendChild(el('p', { class: 'res-save-note', 'data-save-note': saveStatus }, [ui.parts.phrases(notSaved, { class: 'phrases-fill' })]));
    else end.appendChild(el('span', { class: 'res-saved', 'data-nowrap': '', text: r.saved ? 'この選手は名鑑に残る' : 'この選手は名鑑に残らない' }));

    // 3. 経歴（階級とジムは履歴があれば「→」でつなぐ）
    const classes = (r.classHistory && r.classHistory.length ? r.classHistory : [r.weightClass]).map((key) => {
      const def = findKey(config.weightClasses, key);
      return def ? def.label : key;
    });
    const gyms = r.gymHistory && r.gymHistory.length > 1 ? r.gymHistory.map((g) => g.name) : null;
    const gym = r.gym || {};
    const career = section('経歴', { class: 'res-sec res-career', 'data-career': '' }, [
      el('div', { class: 'res-facts' }, [
        fact('style', 'スタイル', r.styleLabel || ''),
        fact('weight', '階級', classes.length > 1 ? chips(classes, true) : classes.join(ARROW), classes.length > 1),
        fact('gym', 'ジム', gyms ? chips(gyms, true) : chips([gym.name || '', '（' + (gym.label || '') + '）'], false), true),
        fact('age', '引退時の年齢', r.age + '歳'),
        fact('record', '通算戦績', card.recordText(r.record)),
        fact('best', '最高位', r.bestTitleLabel || ''),
        fact('defenses', '通算の防衛', (r.defenses || 0) + '回'),
      ]),
    ]);
    if (classes.length > 1) career.setAttribute('data-class-history', String(classes.length));
    if (gyms) career.setAttribute('data-gym-history', String(gyms.length));

    // 4. 称号の小札
    const titles = r.titles || [];
    const badges = el('div', { class: 'res-badges', 'data-badges': String(titles.length) });
    for (const t of titles) badges.appendChild(el('span', { class: 'res-badge res-badge-' + t.key, 'data-badge': t.key, 'data-nowrap': '', text: t.label }));
    if (!titles.length) badges.appendChild(el('span', { class: 'res-none', 'data-badge-none': '', 'data-nowrap': '', text: 'なし' }));
    const honors = section('称号', { class: 'res-sec res-honors', 'data-honors': '' }, [badges]);

    // 4b. 必殺技（覚えた順。目印 data-skills〔数〕・data-skill〔キー〕・data-skill-line）
    const skills = r.skills || [];
    const skillList = el('div', { class: 'res-skills' });
    for (const k of skills) {
      const line = findKey(config.skillLines, k.line);
      skillList.appendChild(
        el('span', { class: 'res-skill res-line-' + k.line, 'data-skill': k.key, 'data-skill-line': k.line || '', 'data-nowrap': '' }, [
          el('span', { class: 'res-skill-line', text: line ? line.label : '' }),
          el('span', { class: 'res-skill-name', text: k.label }),
        ])
      );
    }
    if (!skills.length) skillList.appendChild(el('span', { class: 'res-none', 'data-skill-none': '', 'data-nowrap': '', text: 'なし' }));
    const skillSec = section(config.skillLabels.label, { class: 'res-sec res-skill-sec', 'data-skills': String(skills.length) }, [skillList]);

    // 5. 能力（総合と全能力）
    const abilities = el('div', { class: 'res-abilities' });
    for (const a of r.abilities || []) {
      abilities.appendChild(
        el('div', { class: 'res-ability', 'data-ability': a.key }, [
          label(a.label, { class: 'res-ability-name', 'data-nowrap': '' }),
          el('span', { class: 'res-ability-rank res-grade-' + a.rank, 'data-rank': a.rank, 'data-nowrap': '', text: a.rank }),
          el('span', { class: 'res-ability-value', 'data-value': String(a.value), 'data-nowrap': '', text: String(a.value) }),
        ])
      );
    }
    const total = el('div', { class: 'res-total', 'data-total': String(r.total) }, [
      label('総合', { class: 'res-total-name', 'data-nowrap': '' }),
      el('span', { class: 'res-total-rank res-grade-' + r.totalRank, 'data-rank': r.totalRank || '', 'data-nowrap': '', text: r.totalRank || '' }),
      el('span', { class: 'res-total-value', 'data-nowrap': '', text: String(r.total) }),
    ]);
    const abilitySec = section('能力', { class: 'res-sec res-ability-sec', 'data-abilities': String((r.abilities || []).length) }, [total, abilities]);

    // 6. 特殊能力
    const perks = r.perks || [];
    const perkList = el('div', { class: 'res-perks' });
    for (const p of perks) perkList.appendChild(el('span', { class: 'res-perk res-perk-' + p.kind, 'data-perk': p.key, 'data-kind': p.kind, 'data-nowrap': '', text: p.label }));
    if (!perks.length) perkList.appendChild(el('span', { class: 'res-none', 'data-perk-none': '', 'data-nowrap': '', text: 'なし' }));
    // 見出しは企画書の言い方「特殊能力」（T-217 で戻した。数は札の数で見える）
    const perkSec = section('特殊能力', { class: 'res-sec res-perk-sec', 'data-perks': String(perks.length) }, [perkList]);

    // 7. 素質（成長型と天才型か。項目名は企画書の言い方「成長型」。T-217 で戻した）
    const nature = section('素質', { class: 'res-sec res-nature', 'data-nature': '' }, [
      el('div', { class: 'res-facts' }, [
        fact('growth', '成長型', r.growthTypeLabel || ''),
        fact('genius', '天才型', r.genius ? 'あり' : 'なし'),
      ]),
    ]);

    // 8. ランキングの推移（期の呼び方と、pos をそのまま。王座のある行は王座の表示名を添える）
    const history = r.rankHistory || [];
    const steps = el('ol', { class: 'res-steps' });
    history.forEach((h, i) => {
      const title = h.title ? findKey(config.career.titles, h.title) : null;
      const item = el('li', { class: 'res-step' + (title ? ' res-step-title' : ''), 'data-step': String(i), 'data-pos': String(h.pos) }, [
        el('span', { class: 'res-step-term', 'data-term-label': '', 'data-nowrap': '', text: h.termLabel || '' }),
      ]);
      if (title) {
        item.setAttribute('data-title', h.title);
        item.appendChild(el('span', { class: 'res-step-belt', 'data-nowrap': '', text: title.label }));
      }
      item.appendChild(el('span', { class: 'res-step-pos', 'data-nowrap': '', text: posText(config, h.pos) }));
      steps.appendChild(item);
    });
    const rankSec = section('ランキングの推移', { class: 'res-sec res-rank-sec', 'data-rank-history': String(history.length) }, [steps]);

    // 9. 王座戦と防衛戦の結果（王座の懸かった試合）
    const titleFights = (r.fights || []).filter((f) => !!f.titleAtStake);
    const fightList = el('ol', { class: 'res-fights' });
    titleFights.forEach((f, i) => {
      fightList.appendChild(
        el('li', { class: 'res-fight', 'data-title-fight': String(i), 'data-kind': f.kind, 'data-result': f.result, 'data-tone': toneOf(config, f.result) }, [
          el('span', { class: 'res-fight-term', 'data-term-label': '', 'data-nowrap': '', text: f.termLabel || '' }),
          el('span', { class: 'res-fight-kind', 'data-nowrap': '', text: f.label || '' }),
          el('span', { class: 'res-fight-result', 'data-nowrap': '', text: (f.resultLabel || '') + ' ' + f.rounds + 'R' }),
          el('span', { class: 'res-fight-opponent', 'data-nowrap': '', text: f.opponent || '' }),
        ])
      );
    });
    if (!titleFights.length) fightList.appendChild(el('li', { class: 'res-none', 'data-fight-none': '', 'data-nowrap': '', text: 'なし' }));
    const fightSec = section('王座戦と防衛戦', { class: 'res-sec res-fight-sec', 'data-title-fights': String(titleFights.length) }, [fightList]);

    const scroll = el('div', { class: 'res-scroll scroll', 'data-card': '' }, [
      el('div', { class: 'res-card' + (r.saved ? '' : ' res-card-lost') }, [who, end, career, honors, skillSec, abilitySec, perkSec, nature, rankSec, fightSec]),
    ]);

    // ボタン：上の段に「タイトルへ」、いちばん下に「もう一度遊ぶ」（主ボタン）。どちらも1回だけ
    let done = false;
    let wrap = null;
    const once = (fn) => () => {
      if (done || (wrap && !wrap.isConnected)) return;
      done = true;
      fn();
    };
    const toTitle = el('button', { type: 'button', class: 'res-sub', 'data-action': 'title' }, [el('span', { 'data-nowrap': '', text: 'タイトルへ' })]);
    toTitle.addEventListener('click', once(() => game.toTitle()));
    const again = el('button', { type: 'button', class: 'res-again', 'data-primary': '', 'data-action': 'again' }, [el('span', { 'data-nowrap': '', text: 'もう一度遊ぶ' })]);
    again.addEventListener('click', once(() => game.begin()));
    const foot = el('div', { class: 'res-foot', 'data-foot': '' }, [toTitle, again]);

    wrap = el('div', { class: 'res' + (r.saved ? '' : ' res-is-lost') }, [ui.parts.header('結果カード', null), scroll, foot]);
    root.appendChild(wrap);
  }

  ui.addScreen('result', {
    data: ui.presets.defaultFor('result'),
    presets: ui.presets.forScreen('result'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
