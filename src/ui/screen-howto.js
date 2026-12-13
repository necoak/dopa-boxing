'use strict';
// 遊び方の画面（T-217。企画書17節「画面一覧」の遊び方、14節の最後の文、12節「引退」の保存の行）。
// 上の行は見出し「遊び方」だけ。中身は7つの節（役の表、倍率の説明、特殊能力の一覧、階級の選び方、ジムの違い、怪我、保存の注意）で、
// 中身の箱（.scroll）だけが中で縦に動く。いちばん下に主ボタン「戻る」（タイトルへ）。
//
// - 表の数字（役の伸びと確率、倍率、ジムの★、特殊能力の名前と説明、保存の人数）は、すべて Dopa.config から出す（K5。書き写さない。
//   企画書の表と config が違うときは config が正。D-026〜D-028）。画面が持つのは見出しと、数を入れるひな形の文だけ
// - 怪我の節は、軽傷・中傷・重傷の別とドクターストップだけを出す。config.injury.labels（具体的な傷病の言い方）は読まない（CLAUDE.md）
// - 内部の点数（相手の試合力、階級の壁、評価）は出さない（企画書 U9）
// - 進行（エンジンの state）は使わない。title から来ても、?screen=howto で開いても同じ見た目
//
// ui.howtoText = { heads }（自己テストが7つの見出しを確かめるのに読む）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 7つの節の見出し（企画書17節「画面一覧」の遊び方の行と同じ言葉、同じ順）
  const HEADS = {
    reel: '役の表',
    rate: '倍率の説明',
    perk: '特殊能力の一覧',
    weight: '階級の選び方',
    gym: 'ジムの違い',
    injury: '怪我',
    save: '保存の注意',
  };
  const ORDER = ['reel', 'rate', 'perk', 'weight', 'gym', 'injury', 'save'];

  const TEXT = {
    head: '遊び方',
    back: '戻る',
    sep: '・',
    // 役の表
    reelLead: (n) => '練習では、能力1つにリール1本（' + n + '本）が回り、止まった役の分だけ能力が伸びます',
    reelCols: ['役', '伸び', '確率（目安）'],
    reelNote: (mode) => '確率は' + mode + 'モードの目安です。モード、天才型、ドパゾーン、特殊能力で変わります',
    halfNote: (at, r) => '能力が' + at + '以上のリールは、伸びに' + r + 'がかかります',
    // 倍率の説明
    rateLead: '止まった役の伸びに、次の倍率をかけます。練習の画面の「伸び×」を押すと、その期の内訳が出ます',
    rates: {
      growthType: (types) => types + 'で、時期ごとに変わります',
      gym: (ranks) => 'ジムの種類と、ジムの中の序列（' + ranks + '）で変わります',
      seniors: (cap) => '1＋選んだ先輩のボーナスの合計（最大+' + cap + '）',
      mode: (list) => list,
      injury: (list) => list,
      classChange: (r) => '階級を変えた期だけ' + r,
      transfer: (r) => '移籍した期だけ' + r,
      age: (list) => '年をとると下がります。始まりは' + list,
      trust: (r) => '引退勧告を断るたびに' + r,
    },
    injuryNext: (label, r) => label + 'の翌期' + r,
    injuryMid: (label, r) => label + 'の期' + r,
    age: (label, n) => label + n + '歳',
    zone: (list, r) => 'ドパゾーン：毎期 ' + list + ' で入り、特大以上が' + r + 'で出やすくなります',
    huge: (list) => '特大以上の確率：' + list,
    modeNote: (a, b) => a + '・' + b + 'は王座を獲りやすい代わりに、もらえる経験値が少ない。育ち切ると通常よりやや弱いか同じくらい',
    // 特殊能力の一覧
    perkLead: (n) => '練習・試合・昇格に効きます。持てるのは1人' + n + 'つまで',
    perkGroups: { talents: '通常', rare: 'レア', minus: 'マイナス' },
    perkGet: (r) => '選手作成の抽選、超特大以上が出たリール（' + r + 'でその能力の才）、節目の開眼、先輩からの継承で手に入ります',
    perkOvercome: (r) => 'マイナスの能力は、節目ごとに' + r + 'で克服して消えます',
    // 階級の選び方
    weightLead: '軽い階級は国内の層が厚く、世界が近い。重い階級は国内の層が薄く、世界が遠い。狙う王座で選ぶ階級が変わります',
    weightCols: ['階級', '上限', 'KOの出やすさ'],
    kg: (v) => v + 'kg',
    weightPick: (n) => '選べるのは、適性の階級と、その前後' + n + 'つまで',
    weightShift: '適性より下げる（減量）と、スタミナとタフネスが試合で生きにくく、怪我もしやすくなります。上げる（増量）と、パンチ力が生きにくく、相手も強くなります',
    weightChange: (n, r) => '階級を変えられるのは、プロ転向、昇格、王座を返上して上に挑むとき。1プレイで' + n + '回まで。変えた期は練習の伸びが' + r,
    weightPerks: (a, b) => '特殊能力「' + a + '」は下げるときの不利がなくなり、「' + b + '」は不利が大きくなります',
    // ジムの違い
    gymLead: (n, town) => '入門のときに1回だけ選びます。候補は' + n + 'つで、' + town + 'が必ず1つ入ります',
    gymRank: (gyms, ranks) => gyms + 'は、毎期ジムの中の序列（' + ranks + '）が決まり、練習の伸びが変わります',
    // 怪我
    injuryLead: '試合のあとと、練習のあとに抽選します',
    injuryNextTraining: (r) => '次の期の練習の伸びが' + r,
    injuryNoFight: '次の期は試合がない',
    injuryTraining: (r) => '練習の伸びが' + r,
    injuryRank: (n) => 'ランキングが' + n + 'つ下がる',
    injuryStop: 'ドクターストップで引退。この引退だけは名鑑に保存されません',
    injuryNoSevere: (modes, label) => modes + 'モードでは' + label + 'が出ません',
    // 保存の注意
    save: [
      'ドクターストップ以外で引退した選手は、王座に届かなくても選手名鑑に保存され、次から先輩に選べます',
      (max) => '保存は' + max + '人まで。名鑑が' + max + '人のまま引退したら、名鑑の1人と入れ替えるかを選べます（保存しないで終えることもできます）',
      '名鑑の選手は、選手名鑑の画面で削除できます',
      '保存はこの端末のブラウザの中だけです。ブラウザのデータを消すと、名鑑も消えます',
    ],
  };
  ui.howtoText = { heads: ORDER.map((k) => HEADS[k]), keys: ORDER.slice() };

  // ---- 数の言い方（表示のためだけに丸める。数そのものは config から） ----

  // 確率 → 「20.2%」（小数1桁まで。0 で終わる桁は出さない）
  function pct(p) {
    return String(Number((Number(p) * 100).toFixed(1))) + '%';
  }

  // 倍率 → 「×0.85」「×1.0」
  function times(v) {
    const s = String(Number(Number(v).toFixed(2)));
    return '×' + (s.indexOf('.') < 0 ? s + '.0' : s);
  }

  // 伸びの幅 [a, b] → 「+2〜3」「+1」
  function growth(g) {
    const a = g[0];
    const b = g[1];
    return a === b ? '+' + a : '+' + a + '〜' + b;
  }

  function byKey(list, key) {
    return (list || []).filter((x) => x.key === key)[0] || null;
  }

  // ---- 部品 ----

  function para(P, cls, text) {
    return P.el('p', 'ht-p' + (cls ? ' ' + cls : ''), text);
  }

  function notes(P, lines) {
    const ul = P.el('ul', 'ht-notes');
    lines.forEach((t) => ul.appendChild(P.el('li', 'ht-note', t)));
    return ul;
  }

  // 表（cols は見出しの文字、rows は各行の文字の並び）。1列目は項目名（data-label）
  function table(P, cls, cols, rows) {
    const t = P.el('table', 'ht-table ' + cls);
    const thead = P.el('thead');
    const hr = P.el('tr');
    cols.forEach((c) => {
      const th = P.el('th', null, c);
      th.setAttribute('data-label', '');
      th.setAttribute('data-nowrap', '');
      hr.appendChild(th);
    });
    thead.appendChild(hr);
    t.appendChild(thead);
    const tbody = P.el('tbody');
    rows.forEach((r) => {
      const tr = P.el('tr');
      r.forEach((v, i) => {
        const td = P.el('td', null, v);
        if (i === 0) td.setAttribute('data-label', '');
        td.setAttribute('data-nowrap', '');
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    t.appendChild(tbody);
    return t;
  }

  // 項目名と説明の行（dl）
  function terms(P, cls, items) {
    const dl = P.el('dl', 'ht-terms ' + cls);
    items.forEach((it) => {
      const row = P.el('div', 'ht-term');
      if (it.attr) row.setAttribute(it.attr[0], it.attr[1]);
      const dt = P.el('dt', 'ht-term-name', it.name);
      dt.setAttribute('data-label', '');
      dt.setAttribute('data-nowrap', '');
      row.appendChild(dt);
      row.appendChild(P.el('dd', 'ht-term-desc', it.desc));
      dl.appendChild(row);
    });
    return dl;
  }

  // ---- 7つの節 ----

  function reelSection(P, config, box) {
    const tiers = config.reel.tiers;
    const modes = config.modes;
    box.appendChild(para(P, 'ht-lead', TEXT.reelLead(config.abilityKeys.length)));
    const t = table(P, 'ht-reel', TEXT.reelCols, tiers.map((x) => [x.label, growth(x.growth), pct(x.prob)]));
    t.setAttribute('data-reel-table', '');
    box.appendChild(t);
    box.appendChild(notes(P, [TEXT.reelNote(modes[0].label), TEXT.halfNote(config.halfGrowthAt, times(config.halfGrowthRate))]));
  }

  function rateSection(P, config, box) {
    const L = config.labels;
    const modes = config.modes;
    const sev = config.injury.severity;
    const light = byKey(sev, 'light');
    const mid = byKey(sev, 'mid');
    const rankLabels = ['ace', 'second', 'buried'].map((k) => config.gymRank[k].label).join(TEXT.sep);
    const R = TEXT.rates;
    const desc = {
      growthType: R.growthType(config.growthTypes.map((g) => g.label).join(TEXT.sep)),
      gym: R.gym(rankLabels),
      seniors: R.seniors(pct(config.seniors.totalCap)),
      mode: R.mode(modes.map((m) => m.label + times(m.growthRate)).join(TEXT.sep)),
      injury: R.injury(TEXT.injuryNext(light.label, times(light.nextTrainingRate)) + TEXT.sep + TEXT.injuryMid(mid.label, times(mid.trainingRate))),
      classChange: R.classChange(times(config.classShift.changeTrainingRate)),
      transfer: R.transfer(times(config.gymTransfer.trainingRate)),
      age: R.age(modes.map((m) => TEXT.age(m.label, m.declineStartAge)).join(TEXT.sep)),
      trust: R.trust(times(config.training.distrustRate)),
    };
    box.appendChild(para(P, 'ht-lead', TEXT.rateLead));
    box.appendChild(terms(P, 'ht-rates', L.growthPartOrder.filter((k) => desc[k]).map((k) => ({ name: L.growthParts[k], desc: desc[k], attr: ['data-part', k] }))));
    const zone = modes.map((m) => m.label + pct(m.zoneRate)).join(TEXT.sep);
    const huge = modes.map((m) => m.label + times(m.hugeMultiplier)).join(TEXT.sep);
    box.appendChild(notes(P, [TEXT.zone(zone, times(config.zone.hugeMultiplier)), TEXT.huge(huge)]));
    const note = para(P, 'ht-mode-note', TEXT.modeNote(modes[1].label, modes[2].label));
    note.setAttribute('data-mode-note', '');
    box.appendChild(note);
  }

  function perkSection(P, config, box) {
    const perks = config.perks;
    box.appendChild(para(P, 'ht-lead', TEXT.perkLead(perks.max)));
    ['talents', 'rare', 'minus'].forEach((g) => {
      const h = P.el('h3', 'ht-sub ht-sub-' + g, TEXT.perkGroups[g]);
      h.setAttribute('data-label', '');
      box.appendChild(h);
      box.appendChild(terms(P, 'ht-perks ht-perks-' + g, perks[g].map((p) => ({ name: p.label, desc: p.note, attr: ['data-perk', p.key] }))));
    });
    box.appendChild(notes(P, [TEXT.perkGet(pct(config.reel.talentFromReelRate)), TEXT.perkOvercome(pct(perks.overcomeRate))]));
  }

  function weightSection(P, config, box) {
    const cs = config.classShift;
    const rare = config.perks.rare;
    const minus = config.perks.minus;
    box.appendChild(para(P, 'ht-lead', TEXT.weightLead));
    const t = table(P, 'ht-weight', TEXT.weightCols, config.weightClasses.map((w) => [w.label, TEXT.kg(w.limitKg), times(w.koRate)]));
    t.setAttribute('data-weight-table', '');
    box.appendChild(t);
    box.appendChild(notes(P, [
      TEXT.weightPick(cs.selectableRange),
      TEXT.weightShift,
      TEXT.weightChange(cs.maxChanges, times(cs.changeTrainingRate)),
      TEXT.weightPerks(byKey(rare, 'weightMaster').label, byKey(minus, 'weightTrouble').label),
    ]));
  }

  function gymSection(P, config, box) {
    const gyms = config.gyms;
    const town = gyms.filter((g) => g.always)[0];
    box.appendChild(para(P, 'ht-lead', TEXT.gymLead(config.gymSelect.candidates, town ? town.label : '')));
    const list = P.el('div', 'ht-gyms');
    gyms.forEach((g) => {
      const card = P.el('div', 'ht-gym');
      card.setAttribute('data-gym', g.key);
      const name = P.el('span', 'ht-gym-name', g.label);
      name.setAttribute('data-label', '');
      name.setAttribute('data-nowrap', '');
      card.appendChild(name);
      card.appendChild(P.el('span', 'ht-gym-note', g.note));
      // ★4項目は、ジム選択の画面と同じ部品（src/ui/screen-gym.js の ui.gymText.starRow。config のジムの stars をそのまま）
      card.appendChild(ui.gymText.starRow(P, config, g));
      list.appendChild(card);
    });
    box.appendChild(list);
    const ranks = ['ace', 'second', 'buried'].map((k) => config.gymRank[k].label).join(TEXT.sep);
    box.appendChild(notes(P, [TEXT.gymRank(gyms.filter((g) => g.hasRank).map((g) => g.label).join(TEXT.sep), ranks)]));
  }

  function injurySection(P, config, box) {
    const sev = config.injury.severity;
    box.appendChild(para(P, 'ht-lead', TEXT.injuryLead + '。' + config.labels.injury.recovery));
    const items = sev.map((s) => {
      const parts = [];
      if (s.nextTrainingRate !== undefined) parts.push(TEXT.injuryNextTraining(times(s.nextTrainingRate)));
      if (s.noFight) parts.push(TEXT.injuryNoFight);
      if (s.trainingRate !== undefined) parts.push(TEXT.injuryTraining(times(s.trainingRate)));
      if (s.rankDelta) parts.push(TEXT.injuryRank(Math.abs(s.rankDelta)));
      if (s.retire) parts.push(TEXT.injuryStop);
      return { name: s.label, desc: parts.join('。'), attr: ['data-severity', s.key] };
    });
    box.appendChild(terms(P, 'ht-injury', items));
    const severe = byKey(sev, 'severe');
    const safe = config.modes.filter((m) => m.severeInjury === false).map((m) => m.label);
    if (severe && safe.length) box.appendChild(notes(P, [TEXT.injuryNoSevere(safe.join(TEXT.sep), severe.label)]));
  }

  function saveSection(P, config, box) {
    const max = config.storage.maxBoxers;
    const ul = notes(P, TEXT.save.map((t) => (typeof t === 'function' ? t(max) : t)));
    ul.classList.add('ht-save');
    ul.setAttribute('data-save-notes', '');
    box.appendChild(ul);
  }

  const SECTIONS = { reel: reelSection, rate: rateSection, perk: perkSection, weight: weightSection, gym: gymSection, injury: injurySection, save: saveSection };

  function render(root, ctx) {
    const P = ui.parts;
    const config = ctx.config;
    if (!config || !config.reel || !config.storage) throw new Error('config が読めていません（Dopa.config.reel・storage）');

    const page = P.el('div', 'screen howto');
    page.appendChild(P.topRow(TEXT.head));

    const body = P.el('div', 'scroll ht-body');
    body.setAttribute('data-howto-body', '');
    ORDER.forEach((k) => {
      const sec = P.el('section', 'ht-sec ht-sec-' + k);
      sec.setAttribute('data-howto', k);
      const h = P.el('h2', 'ht-head', HEADS[k]);
      h.setAttribute('data-label', '');
      h.setAttribute('data-nowrap', '');
      sec.appendChild(h);
      SECTIONS[k](P, config, sec);
      body.appendChild(sec);
    });
    page.appendChild(body);

    // 主ボタン「戻る」：タイトルへ（押したときに ui.show を引く。自己テストが差し替えて、移らずに行き先だけを見る）
    const back = P.button('btn-primary ht-back', TEXT.back, () => ui.show('title'));
    back.setAttribute('data-primary', '');
    back.setAttribute('data-action', 'back');
    page.appendChild(back);

    root.appendChild(page);
  }

  ui.registerScreen('howto', { render });
})(typeof globalThis !== 'undefined' ? globalThis : this);
