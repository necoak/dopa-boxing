'use strict';
// 遊び方の画面だけの自己テスト（T-217）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 下のほうの節は最初の1画面に入らず基準画像に写らないので、11の節が全部あること（M6 の T-612 で7つから11に）、
// 表の数が config のままであることをここで見る。
// 数の書き方（%・倍率・伸びの幅）は、画面（Dopa.ui.howto.model）とは別に、ここで config の値から書く（同じ書き方どうしで比べない）。
// 「戻る」→ タイトルの【動き】と二重押しは、押して確かめるので e2e（tests/e2e/）が見る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 傷病の言い方の決まった語（T-505。T-509 の下ごしらえ。D-135 (4)）：config.injury.labels に頼らずに見る語。
  // もとの config.injury.labels の3つの言い方と、骨と打ち身と胸の骨の3語（tests/build/howto.test.js の INJURY_WORDS と同じ6語）。
  // 自己テストは検査用の1枚（dist/index.test.html）に入り、tools/check.mjs の傷病名の検査がかかるので、文字コード（\u）で書く
  // （tools/check.mjs の INJURY_NAMES の上のコメントと同じ決まり）
  const INJURY_WORDS = [
    '\u30ab\u30c3\u30c8\u30fb\u6253\u64b2',
    '\u62f3\u30fb\u808b\u9aa8\u306e\u9aa8\u6298',
    '\u76ee\u30fb\u982d\u90e8\u306e\u602a\u6211',
    '\u9aa8\u6298',
    '\u6253\u64b2',
    '\u808b\u9aa8',
  ];

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  function percent(rate) {
    return Math.round(rate * 1000) / 10 + '%';
  }

  function rowsOf(root, table) {
    return Array.prototype.slice.call(root.querySelectorAll('[data-table="' + table + '"] [data-row]'));
  }

  function cells(row) {
    return Array.prototype.slice.call(row.querySelectorAll('[data-cell]')).map(text);
  }

  // 11の節（企画書17節「画面一覧」の遊び方の7つの順に、M6 の T-612 で4つ〔モードの違い・素質の天井と伸びしろ・必殺技・試合〕を足した）。
  // 見出しの文は企画書の言い方。怪我の節は、重さの言い方（config）を添えた見出し
  ui.registerSelfTest('遊び方：11の見出しが全部ある（企画書17節の7つと、M6 で足した4つの順）', function (ctx) {
    const C = Dopa.config;
    const stop = C.injury.severity.find((s) => s.retire);
    const want = [
      ['modes', (t) => t === 'モードの違い'],
      ['roles', (t) => t === '役の表'],
      ['ceiling', (t) => t === '素質の天井と' + C.ceilings.label],
      ['rates', (t) => t === '倍率の説明'],
      ['perks', (t) => t === '特殊能力の一覧'],
      ['skills', (t) => t === C.skillLabels.label],
      ['fight', (t) => t === '試合'],
      ['weight', (t) => t === '階級の選び方'],
      ['gyms', (t) => t === 'ジムの違い'],
      ['injury', (t) => t === '怪我と' + stop.label],
      ['save', (t) => t === '保存の注意'],
    ];
    const secs = Array.prototype.slice.call(ctx.root.querySelectorAll('.hw-list [data-section]'));
    if (secs.length !== want.length) return '節が ' + secs.length + '個（' + want.length + '個のはず）';
    const heads = [];
    for (let i = 0; i < want.length; i++) {
      const key = secs[i].getAttribute('data-section');
      const head = text(secs[i].querySelector('[data-heading-text]'));
      if (key !== want[i][0]) return (i + 1) + '番目の節が ' + key + '（' + want[i][0] + ' のはず）';
      if (!want[i][1](head)) return (i + 1) + '番目の見出しが「' + head + '」';
      if (secs[i].children.length < 2) return '「' + head + '」の中身がありません';
      heads.push(head);
    }
    return { ok: true, detail: heads.join('・') };
  }, { screen: 'howto' });

  // 符号つきの数（画面とは別に書く。3 →「+3」、-4 →「−4」）
  function signed(n) {
    return (n < 0 ? '\u2212' : '+') + Math.abs(n);
  }

  // モードの違い（T-612。企画書14節。D-142 (1)）：モードごとの1行の説明（config.modes の note。接待は企画書14節の文）と違いの表。
  // 表の列はモードの数（通常・接待の2つ）、値は config のまま。能力の上限は出さない。前のモードの言い方（config.legacyModes の「旧接待」）
  ui.registerSelfTest('遊び方：モードの違いが config のまま（説明・表・旧接待。能力の上限なし）', function (ctx) {
    const C = Dopa.config;
    const sec = ctx.root.querySelector('[data-section="modes"]');
    if (!sec) return 'モードの違いの節がありません';
    const all = text(sec);
    for (const m of C.modes) if (all.indexOf(m.label + 'は' + m.note) < 0) return '「' + m.label + 'は' + m.note + '」がありません';
    const easy = C.modes.find((m) => m.key === 'veryEasy');
    if (!easy || all.indexOf('接待は王座を獲りやすく、ドクターストップで終わらない。代わりに、育つ選手は小粒になる') < 0) return '企画書14節の接待の文がありません';
    const head = Array.prototype.map.call(sec.querySelectorAll('[data-table="modes"] [role="columnheader"]'), text);
    if (head.slice(1).join('|') !== C.modes.map((m) => m.label).join('|')) return '表の列が「' + head.join('・') + '」';
    const hugeTier = C.reel.tiers.find((t) => t.key === C.reel.hugeTierFrom);
    const stop = C.injury.severity.find((s) => s.retire);
    const want = {
      huge: [hugeTier.label + '以上の確率', (m) => '×' + m.hugeMultiplier],
      zone: [null, (m) => percent(m.zoneRate)],
      growth: [null, (m) => '×' + m.growthRate],
      ceiling: [null, (m) => signed(m.ceilingOffset)],
      genius: [null, (m) => signed(m.ceilingGenius)],
      injury: [null, (m) => '×' + m.injuryRate],
      stop: [stop.label, (m) => (m.severeInjury ? '出る' : '出ない')],
      decline: [null, (m) => m.declineStartAge + '歳'],
    };
    const rows = rowsOf(ctx.root, 'modes');
    if (rows.map((r) => r.getAttribute('data-row')).join('|') !== Object.keys(want).join('|')) return '表の行が ' + rows.map((r) => r.getAttribute('data-row')).join('・');
    for (const r of rows) {
      const w = want[r.getAttribute('data-row')];
      const got = cells(r);
      if (w[0] && got[0] !== w[0]) return '行の名前が「' + got[0] + '」（' + w[0] + ' のはず）';
      const vals = C.modes.map(w[1]);
      if (got.slice(1).join('|') !== vals.join('|')) return got[0] + 'の値が「' + got.slice(1).join('・') + '」（' + vals.join('・') + ' のはず）';
    }
    if (all.indexOf('上限') >= 0 || all.indexOf('undefined') >= 0) return 'モードの違いに能力の上限が出ています';
    for (const o of C.legacyModes || []) if (all.indexOf('「' + o.label + '」') < 0) return '前のモードの言い方「' + o.label + '」がありません';
    return { ok: true, detail: C.modes.map((m) => m.label).join('・') + '・' + rows.length + '行' };
  }, { screen: 'howto' });

  // 素質の天井と伸びしろ（T-612。企画書3節。docs/api.md 7節 M6-2）：帯の表（天井の幅と伸びの倍率）、スタイルごとの素質、
  // 成長型と才の補正、MAX とあふれ（overflowRate）、特大以上の下限（floors）が config のまま
  ui.registerSelfTest('遊び方：素質の天井（帯・スタイル・MAX・あふれ・下限）が config のまま', function (ctx) {
    const C = Dopa.config;
    const ce = C.ceilings;
    const sec = ctx.root.querySelector('[data-section="ceiling"]');
    if (!sec) return '素質の天井の節がありません';
    const bands = Object.keys(ce.bands);
    const rows = rowsOf(ctx.root, 'bands');
    if (rows.map((r) => r.getAttribute('data-row')).join('|') !== bands.join('|')) return '帯の行が ' + rows.map((r) => r.getAttribute('data-row')).join('・');
    for (let i = 0; i < bands.length; i++) {
      const got = cells(rows[i]);
      const want = [ce.bands[bands[i]][0] + '〜' + ce.bands[bands[i]][1], '×' + ce.rates[bands[i]]];
      if (got[0] !== ce.bandLabels[bands[i]] || got.slice(1).join('|') !== want.join('|')) return '帯の行が「' + got.join('・') + '」（' + want.join('・') + ' のはず）';
    }
    const styles = rowsOf(ctx.root, 'styles');
    if (styles.length !== C.styles.length) return 'スタイルの行が ' + styles.length + '個';
    for (let i = 0; i < styles.length; i++) {
      const st = C.styles[i];
      const got = cells(styles[i]);
      if (got[0] !== st.label) return 'スタイルの行が「' + got[0] + '」';
      // スタイルの7能力の名前が、どれも素質の文に1回ずつ出る
      for (const a of C.abilities) if (got[1].split(a.label).length !== 2) return st.label + 'の素質に' + a.label + 'が1回出ていません';
    }
    const all = text(sec);
    for (const g of C.growthTypes) if (ce.growthType[g.key] && all.indexOf(g.label + signed(ce.growthType[g.key])) < 0) return '成長型の補正「' + g.label + signed(ce.growthType[g.key]) + '」がありません';
    if (all.indexOf('天井' + signed(ce.talent)) < 0) return '才の補正（' + signed(ce.talent) + '）がありません';
    if (all.indexOf('「' + ce.maxLabel + '」') < 0 || all.indexOf('「' + ce.overflowLabel + '」') < 0 || all.indexOf('×' + ce.overflowRate) < 0) return 'MAX とあふれ（×' + ce.overflowRate + '）の文がありません';
    for (const k of Object.keys(ce.floors)) {
      const t = C.reel.tiers.find((x) => x.key === k);
      if (all.indexOf(t.label + '+' + ce.floors[k]) < 0) return '特大以上の下限「' + t.label + '+' + ce.floors[k] + '」がありません';
    }
    if (all.indexOf('「' + ce.label + '」') < 0) return '「' + ce.label + '」の言葉がありません';
    return { ok: true, detail: '帯' + rows.length + '・スタイル' + styles.length };
  }, { screen: 'howto' });

  // 必殺技（T-612。企画書10.5節。docs/api.md 7節 M6-7）：系統（config.skillLines）ごとに、技の名前と説明が config.skills のまま。
  // 覚える条件：攻撃と守りは元の能力の名前と下限（learn.abilities・learn.min）、メンタルは出来事。持てる数は系統の数
  ui.registerSelfTest('遊び方：必殺技が config のまま（系統・名前・説明・覚える条件）', function (ctx) {
    const C = Dopa.config;
    const sec = ctx.root.querySelector('[data-section="skills"]');
    if (!sec) return '必殺技の節がありません';
    const groups = Array.prototype.slice.call(sec.querySelectorAll('[data-skill-group]'));
    if (groups.map((g) => g.getAttribute('data-skill-group')).join('|') !== C.skillLines.map((l) => l.key).join('|')) return '系統の組が config.skillLines の順と違います';
    let n = 0;
    for (let i = 0; i < groups.length; i++) {
      const line = C.skillLines[i];
      if (text(groups[i].querySelector('h3')).indexOf(line.label) !== 0) return '系統の見出しが「' + text(groups[i].querySelector('h3')) + '」';
      const list = C.skills.filter((k) => k.line === line.key);
      const items = Array.prototype.slice.call(groups[i].querySelectorAll('[data-skill]'));
      if (items.length !== list.length) return line.label + 'の技が ' + items.length + '個（' + list.length + '個のはず）';
      for (let j = 0; j < list.length; j++) {
        const k = list[j];
        if (items[j].getAttribute('data-skill') !== k.key || text(items[j].querySelector('[data-skill-name]')) !== k.label) return '技の行が「' + text(items[j].querySelector('[data-skill-name]')) + '」（' + k.label + ' のはず）';
        if (text(items[j].querySelector('[data-skill-note]')) !== k.note) return k.label + 'の説明が config と違います';
        const learn = text(items[j].querySelector('[data-skill-learn]'));
        if (!learn) return k.label + 'の覚える条件がありません';
        if (k.learn && k.learn.abilities) {
          for (const key of k.learn.abilities) if (learn.indexOf(C.abilities.find((a) => a.key === key).label) < 0) return k.label + 'の覚える条件に元の能力がありません：' + learn;
          if (learn.indexOf(String(k.learn.min)) < 0) return k.label + 'の覚える条件に下限 ' + k.learn.min + ' がありません：' + learn;
        }
        n++;
      }
    }
    if (n !== C.skills.length) return '技が ' + n + '個（' + C.skills.length + '個のはず）';
    if (text(sec).indexOf(C.skillLines.length + 'つまで') < 0) return '持てる数（' + C.skillLines.length + '）がありません';
    return { ok: true, detail: n + '個・系統' + groups.length };
  }, { screen: 'howto' });

  // 試合（T-612。企画書8節。docs/api.md 7節 M6-5・M6-6・M6-8）：体力・スタミナ・メンタルの3つのゲージ、勝ち負けの決まり方
  // （ダウンの重み・TKO のダウンの数・判定の当てた数の差）、下馬評の5つの言葉（strengthBands の並び・言葉・色のキー）、
  // 釣り合う相手（重みのある試合の種類）、再起戦（comebackWins）が config のまま
  ui.registerSelfTest('遊び方：試合（ゲージ・勝ち負け・下馬評・釣り合う相手・再起戦）が config のまま', function (ctx) {
    const C = Dopa.config;
    const b = C.fight.bout;
    const sec = ctx.root.querySelector('[data-section="fight"]');
    if (!sec) return '試合の節がありません';
    const g = rowsOf(ctx.root, 'gauges').map((r) => cells(r)[0]);
    if (g.join('|') !== ['hp', 'stamina', 'mental'].map((k) => b.gaugeLabels[k]).join('|')) return 'ゲージの行が「' + g.join('・') + '」';
    const all = text(sec);
    for (const want of ['当てた数の' + b.mark.downWeight + '発ぶん', 'ダウンが' + b.down.tkoDowns + 'つ', '差が' + b.decision.landedMargin + '未満', '0〜' + b.gaugeMax]) {
      if (all.indexOf(want) < 0) return '「' + want + '」がありません';
    }
    const chips = Array.prototype.slice.call(sec.querySelectorAll('[data-odds-row]'));
    const bands = C.fight.strengthBands;
    if (chips.map((x) => x.getAttribute('data-odds-row')).join('|') !== bands.map((x) => x.key).join('|')) return '下馬評の札が strengthBands の並びと違います';
    for (let i = 0; i < bands.length; i++) {
      if (text(chips[i].querySelector('[data-odds-label]')) !== bands[i].label) return '下馬評の札の言葉が「' + text(chips[i].querySelector('[data-odds-label]')) + '」';
      if (!chips[i].querySelector('.mc-odds-' + bands[i].key)) return bands[i].label + 'の札の色（キー）が違います';
      if (!text(chips[i].querySelector('[data-odds-text]'))) return bands[i].label + 'の札に比がありません';
    }
    if (text(chips[0]).indexOf(C.fight.oddsText.over) < 0 || text(chips[chips.length - 1]).indexOf(C.fight.oddsText.under) < 0) return '下馬評の札の端（' + C.fight.oddsText.over + '・' + C.fight.oddsText.under + '）がありません';
    const matched = C.fight.kinds.filter((k) => C.fight.matchedOpponentByKind[k.key] && C.fight.matchedOpponentByKind[k.key].weight > 0);
    for (const k of matched) if (all.indexOf(k.label + 'の相手は、自分の戦力に寄せて') < 0) return '釣り合う相手（' + k.label + '）の文がありません';
    if (C.career.comebackWins > 0 && all.indexOf(C.career.comebackWins + '勝するまで') < 0) return '再起戦（' + C.career.comebackWins + '勝）の文がありません';
    return { ok: true, detail: 'ゲージ3・下馬評' + chips.length + '・釣り合う相手 ' + matched.map((k) => k.label).join('・') };
  }, { screen: 'howto' });

  // 役の表：役の名前・伸び・確率（通常）が config.reel.tiers のまま
  ui.registerSelfTest('遊び方：役の表が config のまま（名前・伸び・確率）', function (ctx) {
    const tiers = Dopa.config.reel.tiers;
    const rows = rowsOf(ctx.root, 'roles');
    if (rows.length !== tiers.length) return '役の行が ' + rows.length + '個（' + tiers.length + '個のはず）';
    for (let i = 0; i < tiers.length; i++) {
      const t = tiers[i];
      const growth = '+' + t.growth[0] + (t.growth[1] !== t.growth[0] ? '〜' + t.growth[1] : '');
      const want = [t.label, growth, percent(t.prob)];
      const got = cells(rows[i]);
      if (rows[i].getAttribute('data-row') !== t.key || got.join('|') !== want.join('|')) return '役の行が「' + got.join('・') + '」（' + want.join('・') + ' のはず）';
    }
    return { ok: true, detail: tiers.map((t) => t.label).join('・') };
  }, { screen: 'howto' });

  // 倍率の説明：行の名前と並びが config.growthParts と config.growthExtras。先輩の合計に上限がない（M6 の T-612。D-142 (4)）。
  // 能力の上限（前のモードの abilityCap）の文はなく、伸びは素質の天井で止まる文がある
  ui.registerSelfTest('遊び方：倍率の行が config のまま、先輩の合計に上限がなく、天井の文がある', function (ctx) {
    const C = Dopa.config;
    const want = C.growthParts.map((p) => p.label).concat(C.growthExtras.map((x) => x.label));
    const got = rowsOf(ctx.root, 'rates').map((r) => cells(r)[0]);
    if (got.join('|') !== want.join('|')) return '倍率の行が「' + got.join('・') + '」';
    for (const x of C.growthExtras) {
      const row = ctx.root.querySelector('[data-table="rates"] [data-row="' + x.key + '"]');
      if (!row || cells(row)[1].indexOf(x.effect) !== 0) return x.label + 'の行に「' + x.effect + '」がありません';
    }
    for (const m of C.modes) {
      const row = ctx.root.querySelector('[data-table="rates"] [data-row="mode"]');
      if (!row || cells(row)[1].indexOf(m.label + '×' + m.growthRate) < 0) return 'モードの行に「' + m.label + '×' + m.growthRate + '」がありません';
    }
    const seniors = ctx.root.querySelector('[data-table="rates"] [data-row="seniors"]');
    const sv = seniors ? cells(seniors)[1] : '';
    if (sv.indexOf(C.seniors.max + '人まで') < 0 || sv.indexOf('上限はなく') < 0 || sv.indexOf('最大') >= 0 || sv.indexOf('%') >= 0) return '先輩の行が「' + sv + '」';
    const key = ctx.root.querySelector('[data-section="rates"] [data-text="key"]');
    if (!key || text(key).indexOf('素質の天井') < 0) return '素質の天井の文がありません：' + text(key);
    if (text(ctx.root.querySelector('[data-section="rates"]')).indexOf('能力の上限') >= 0) return '能力の上限の文が残っています';
    return { ok: true, detail: want.length + '行・' + text(key) };
  }, { screen: 'howto' });

  // 特殊能力の一覧：種類ごと（config.perks.kindLabels）に、名前と説明が config.perks のまま。持てる数
  ui.registerSelfTest('遊び方：特殊能力の一覧が config のまま（種類・名前・説明）', function (ctx) {
    const P = Dopa.config.perks;
    const groups = [['talent', P.talents], ['rare', P.rare], ['minus', P.minus]];
    let n = 0;
    for (const [kind, list] of groups) {
      const g = ctx.root.querySelector('[data-perk-group="' + kind + '"]');
      if (!g) return P.kindLabels[kind] + 'の組がありません';
      if (text(g.querySelector('h3')).indexOf(P.kindLabels[kind]) !== 0) return '組の見出しが「' + text(g.querySelector('h3')) + '」';
      const items = Array.prototype.slice.call(g.querySelectorAll('[data-perk]'));
      if (items.length !== list.length) return P.kindLabels[kind] + 'が ' + items.length + '個（' + list.length + '個のはず）';
      for (let i = 0; i < list.length; i++) {
        const name = text(items[i].querySelector('[data-perk-name]'));
        const note = text(items[i].querySelector('[data-perk-note]'));
        if (items[i].getAttribute('data-perk') !== list[i].key || name !== list[i].label || note !== (list[i].note || '')) return '特殊能力の行が「' + name + '：' + note + '」';
        if (!note) return name + 'の説明がありません';
        n++;
      }
    }
    const lead = text(ctx.root.querySelector('[data-section="perks"] .hw-text'));
    if (lead.indexOf(P.max + 'つまで') < 0) return '持てる数（' + P.max + '）がありません';
    return { ok: true, detail: n + '個' };
  }, { screen: 'howto' });

  // 階級・ジム・怪我の表が config のまま。傷病名（config.injury.labels）と内部の点数の言葉は出さない（D-053・D-066・K9）
  ui.registerSelfTest('遊び方：階級・ジム・怪我が config のまま、傷病名と内部の点数の言葉がない', function (ctx) {
    const C = Dopa.config;
    const root = ctx.root;
    const weights = Array.prototype.slice.call(root.querySelectorAll('[data-weight]'));
    if (weights.map((w) => w.getAttribute('data-weight')).join('|') !== C.weightClasses.map((w) => w.key).join('|')) return '階級の行が config の並びと違います';
    for (let i = 0; i < weights.length; i++) {
      const w = C.weightClasses[i];
      if (text(weights[i].querySelector('.wc-label')) !== w.label || text(weights[i].querySelector('[data-kg]')) !== w.limitKg + 'kg') return '階級の行が「' + text(weights[i]) + '」';
      for (const m of C.weightClassTraits) {
        const meter = weights[i].querySelector('[data-meter="' + m.key + '"]');
        if (!meter || meter.getAttribute('data-value') !== String(w[m.key])) return w.label + 'の' + m.label + 'が config と違います';
      }
    }
    const gyms = Array.prototype.slice.call(root.querySelectorAll('[data-gym]'));
    if (gyms.length !== C.gyms.length) return 'ジムが ' + gyms.length + '個';
    for (let i = 0; i < gyms.length; i++) {
      const g = C.gyms[i];
      if (gyms[i].getAttribute('data-gym') !== g.key || text(gyms[i].querySelector('.hw-gym-name')) !== g.label) return 'ジムの行が「' + text(gyms[i]) + '」';
      for (const s of C.gymStars) {
        const cell = gyms[i].querySelector('[data-star="' + s.key + '"]');
        const n = g.stars[s.key];
        if (!cell) return g.label + 'の' + s.label + 'がありません';
        if (n === null ? text(cell.querySelector('[data-star-word]')) !== g.trainingNote : cell.querySelector('[data-star-count]').getAttribute('data-star-count') !== String(n)) return g.label + 'の' + s.label + 'の★が config と違います';
      }
      if (text(gyms[i].querySelector('[data-gym-note]')) !== g.note) return g.label + 'のひとことが config と違います';
    }
    const sev = rowsOf(root, 'injury');
    if (sev.length !== C.injury.severity.length) return '怪我の重さの行が ' + sev.length + '個';
    for (let i = 0; i < sev.length; i++) {
      const s = C.injury.severity[i];
      const got = cells(sev[i]);
      if (got[0] !== s.label || got[1] !== percent(s.rate) || !got[2]) return '怪我の重さの行が「' + got.join('・') + '」';
    }
    const all = text(root);
    const labels = C.injury.labels || {};
    for (const k of Object.keys(labels)) if (labels[k] && all.indexOf(labels[k]) >= 0) return '傷病の言い方「' + labels[k] + '」が出ています';
    for (const w of INJURY_WORDS) if (all.indexOf(w) >= 0) return '傷病の言い方「' + w + '」が出ています';
    for (const w of ['ライン', '試合力', '評価']) if (all.indexOf(w) >= 0) return '「' + w + '」が出ています';
    const save = text(root.querySelector('[data-section="save"]'));
    if (save.indexOf(C.storage.maxBoxers + '人まで') < 0) return '保存の上限（' + C.storage.maxBoxers + '人）がありません';
    return { ok: true, detail: '階級' + weights.length + '・ジム' + gyms.length + '・重さ' + sev.length };
  }, { screen: 'howto' });

  // 「戻る」が主ボタンで、中だけが動く一覧（.scroll）の外、画面の下に見えている（K1〜K10・企画書 V1）
  ui.registerSelfTest('遊び方：「戻る」が一覧の外のいちばん下にある主ボタン', function (ctx) {
    const root = ctx.root;
    const primary = root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    const p = primary[0];
    if (text(p) !== '戻る' || p.getAttribute('data-action') !== 'title') return '主ボタンが「' + text(p) + '」';
    if (p.closest('.scroll')) return '主ボタンが中で動く一覧の中にあります';
    const list = root.querySelector('.hw-list.scroll');
    if (!list) return '中で動く一覧（.hw-list.scroll）がありません';
    const r = p.getBoundingClientRect();
    if (r.bottom > window.innerHeight + 1 || r.top < list.getBoundingClientRect().bottom - 1) return '主ボタンが一覧の下に見えていません（' + Math.round(r.top) + '〜' + Math.round(r.bottom) + '）';
    if (getComputedStyle(list).overflowY === 'visible') return '一覧が中で動きません（overflow-y: visible）';
    return { ok: true, detail: '一覧の高さ ' + Math.round(list.getBoundingClientRect().height) + 'px・中身 ' + list.scrollHeight + 'px' };
  }, { screen: 'howto' });
  // 説明の文の折れ（T-410。持ち越しの3）：地の文と表の中の文が折れない箱（Dopa.ui.parts.phrases）に分かれ、箱をつなぐと文のまま、
  // 箱（読点・句点の区切りと語のまとまりの小箱）が箱の中で2行に折れていない（1行の幅より長い箱は除く。WebKit・幅320でも）
  ui.registerSelfTest('遊び方：説明の文が折れない箱に分かれ、箱の中で折れていない', function (ctx) {
    var root = ctx.root;
    var texts = Array.prototype.slice.call(root.querySelectorAll('.hw-text, .hw-table-rates .hw-td-1, .hw-table-injury .hw-td-2, [data-perk-note], [data-gym-note]'));
    if (!texts.length) return '説明の文が見つかりません';
    for (var i = 0; i < texts.length; i++) {
      var ph = texts[i].querySelector('.phrases');
      if (!ph) return '折れない箱になっていない文：' + text(texts[i]).slice(0, 20);
      if (ph.textContent !== texts[i].textContent) return '箱をつなぐと文と違います：' + text(texts[i]).slice(0, 20);
    }
    var r = ui.phraseProblems(root);
    if (r.bad.length) return r.bad.slice(0, 5).join(' / ') + (r.bad.length > 5 ? ' ほか' + (r.bad.length - 5) + '件' : '');
    return { ok: true, detail: '文' + texts.length + '・箱' + r.boxes + '（1行より長い箱 ' + r.long + '）' };
  }, { screen: 'howto' });

  // 怪我の表の見出しが3列（重さ・確率・効き方）で、中身の3つと同じ列にそろう（T-410。持ち越しの5）
  ui.registerSelfTest('遊び方：怪我の表の見出しが3列で、中身と同じ列にそろう', function (ctx) {
    var table = ctx.root.querySelector('[data-table="injury"]');
    if (!table) return '怪我の表がありません';
    var heads = Array.prototype.slice.call(table.querySelectorAll('[role="columnheader"]'));
    var got = heads.map(text);
    if (got.join('|') !== '重さ|確率|効き方') return '見出しが「' + got.join('・') + '」';
    var rows = rowsOf(ctx.root, 'injury');
    for (var i = 0; i < rows.length; i++) {
      var cs = Array.prototype.slice.call(rows[i].querySelectorAll('[data-cell]'));
      if (cs.length !== heads.length) return rows[i].getAttribute('data-row') + 'の中身が ' + cs.length + 'つ';
      for (var k = 0; k < heads.length; k++) {
        var h = heads[k].getBoundingClientRect();
        var c = cs[k].getBoundingClientRect();
        if (Math.abs(h.left - c.left) > 1 || Math.abs(h.right - c.right) > 1) return got[k] + 'の列が見出しと中身でずれています（' + Math.round(h.left) + '〜' + Math.round(h.right) + ' と ' + Math.round(c.left) + '〜' + Math.round(c.right) + '）';
        if (Math.abs(c.top - cs[0].getBoundingClientRect().top) > 1) return rows[i].getAttribute('data-row') + 'の' + got[k] + 'が行の1段目にありません';
      }
    }
    return { ok: true, detail: got.join('・') + '・' + rows.length + '行' };
  }, { screen: 'howto' });

  // 値の抜け（M6 の T-612）：画面の文字に undefined・NaN・null などが出ていない（道具は src/ui/selftest.js の ui.holeProblems）
  ui.registerSelfTest('遊び方：値の抜け（undefined・NaN など）が文字に出ていない', function (ctx) {
    return ui.holeResult(ctx.root);
  }, { screen: 'howto' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
