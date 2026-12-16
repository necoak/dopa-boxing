'use strict';
// 遊び方の画面（企画書17節「画面一覧」の遊び方・14節の最後の文。T-217）。エンジンの局面のない画面（タイトルから開く）。
// 縦に動いてよい画面（docs/backlog.md M2「画面の名前」の「縦」）。中身の一覧（.hw-list.scroll）だけが中で縦に動き、
// 画面の下の主ボタン「戻る」はいつも見えている（企画書 V1）。
// 中身は7つの節（上から。企画書17節の順）：
//   1. 役の表（roles）      : 役の名前・伸び・確率（config.reel.tiers）。確率は通常モードの目安。特大以上の確率のモードの倍率
//                             （config.modes の hugeMultiplier）、才を得る当たり（reel.superFrom・talentFromReelRate）、80以上の半減
//   2. 倍率の説明（rates）  : 伸びにかかる倍率の行（名前と並びは config.growthParts。中身はそれぞれの元の値）、内訳に添える2行
//                             （config.growthExtras）。接待・超接待の文（企画書14節）と能力の上限（config.modes の abilityCap）
//   3. 特殊能力の一覧（perks）: 種類ごと（config.perks.kindLabels）に名前と説明（config.perks の talents・rare・minus の label・note）
//   4. 階級の選び方（weight）: 階級ごとの3つの違いのバー（階級選択と同じ Dopa.ui.weightCard の目盛り。列は config.weightClassTraits）、
//                             選べる範囲と変えられる回数（config.classShift）
//   5. ジムの違い（gyms）   : ジムごとの★4項目（config.gymStars・config.gyms の stars。★がない練習は trainingNote）とひとこと（note）
//   6. 怪我（injury）       : 怪我の抽選の基本の確率（config.injury.base）、重さ・確率・効き方の3列の表（config.injury.severity。T-410）。
//                             重さの言い方は「軽い怪我」「重い怪我」「ドクターストップ」だけ（config の label）。部位・傷病名は出さない（D-053・D-066）
//   7. 保存の注意（save）   : 名鑑に残せる人数（config.storage.maxBoxers）、名鑑に残らない終わり方（config.career.endings の saved）など
// 中身は Dopa.ui.howto.model(config)（DOM に触らない。node からも読める。tests/build/howto.test.js）で作り、render がそれを描く。
// ゲームの規則の値（確率・伸び・倍率・★・人数・特殊能力の名前と説明）は、どれも config から引く。書き写さない（D-026〜D-028）。
// 地の文（規則のつなぎの言葉）は画面が持つが、そこに入る名前と数は config から入れる（D-059。画面に言葉の表を持たない）。
// 内部の点数（試合力・評価）と「ライン」は出さない（K9・D-068）。
// 地の文と表の中の文（倍率の中身・怪我の効き方・特殊能力の説明・ジムのひとこと）は Dopa.ui.parts.phrases の折れない箱にする（T-410）。
// ボタン：「戻る」（主ボタン、いちばん下）→ タイトル（Dopa.ui.game.toTitle。1回だけ）。
// 状態（data）：なし（エンジンの外の画面。config だけで決まる）。見本は既定（?screen=howto）だけ。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 見せ方の書き方だけ（数そのものは config の値）
  // 確率の%（0.202 →「20.2%」。小数の誤差を見せない）
  function pct(rate) {
    return String(Number((rate * 100).toFixed(1))) + '%';
  }
  // 倍率（0.8 →「×0.8」）
  function times(rate) {
    return '×' + String(Number(rate.toFixed(2)));
  }
  // 伸びの幅（[2, 3] →「+2〜3」、[1, 1] →「+1」）
  function growthText(g) {
    return g[0] === g[1] ? '+' + g[0] : '+' + g[0] + '〜' + g[1];
  }
  // 名前を「」でくくる
  function quote(s) {
    return '「' + s + '」';
  }

  // 伸びの倍率の行（config.growthParts のキー）ごとの中身の文。数と名前はそれぞれの元の値から入れる。
  // 知らないキーの行は名前だけ出す（config に行が増えても落ちない）
  function partNote(c, key) {
    const modes = c.modes;
    const sev = c.injury.severity;
    const light = sev.find((s) => s.nextTrainingRate !== undefined);
    const mid = sev.find((s) => s.noFight);
    const rank = c.gymRank;
    switch (key) {
      case 'growthType':
        return c.growthTypes.map((g) => g.label).join('・') + '。時期（' + c.growthStages.map((s) => s.label).join('・') + '）ごとに倍率が変わる';
      case 'gym':
        return 'ジムの種類と、ジムでの立場（' + [rank.ace, rank.second, rank.buried].map((r) => r.label).join('・') + '）で変わる';
      case 'seniors':
        return '選んだ先輩の成長ボーナス。' + c.seniors.max + '人の合計で最大+' + pct(c.seniors.totalCap);
      case 'mode':
        return modes.map((m) => m.label + times(m.growthRate)).join('・');
      case 'injury':
        return (light ? light.label + 'の次の期' + times(light.nextTrainingRate) : '') + (light && mid ? '、' : '') + (mid ? mid.label + 'の期' + times(mid.trainingRate) : '');
      case 'classChange':
        return '階級を変えた期' + times(c.classShift.changeTrainingRate);
      case 'transfer':
        return 'ジムを移った期' + times(c.gymTransfer.trainingRate);
      case 'age':
        return modes.map((m) => m.label + m.declineStartAge + '歳').join('・') + 'から、年齢とともに下がる';
      case 'trust':
        return '引退勧告を断るたびに' + times(c.training.distrustRate);
      default:
        return '';
    }
  }

  // 内訳に添える行（config.growthExtras のキー）ごとの中身の文
  function extraNote(c, key) {
    const noCeiling = findKey(c.perks.rare, 'noCeiling');
    if (key === 'zone') return 'ゾーンに入る確率：' + c.modes.map((m) => m.label + pct(m.zoneRate)).join('・');
    if (key === 'halved') return noCeiling ? quote(noCeiling.label) + 'があれば半分にならない' : '';
    return '';
  }

  // 怪我の重さの行の効き方（config.injury.severity の行の値から。キーで文を引かない）
  function severityNote(c, s) {
    if (s.retire) {
      const ending = findKey(c.career.endings, s.retire);
      return 'その場で引退。' + (ending && !ending.saved ? 'この引退は名鑑に残らない' : '');
    }
    const parts = [];
    if (s.noFight) parts.push('次の期は試合がない');
    if (s.nextTrainingRate !== undefined) parts.push('次の期の練習の伸び' + times(s.nextTrainingRate));
    if (s.trainingRate !== undefined) parts.push('練習の伸び' + times(s.trainingRate));
    if (s.rankDelta < 0) parts.push('ランキングが' + -s.rankDelta + 'つ下がる');
    return parts.join('。');
  }

  // 中身の形（DOM に触らない）。節の配列 [{ key, title, blocks }]。blocks の形：
  //   { type: 'text', text, tone? }                     地の文（tone: 'key' は目立たせる文）
  //   { type: 'table', key, head: [..], rows: [{ key, cells: [..] }] }  表（行の key は config のキー）
  //   { type: 'perks', groups: [{ kind, label, items: [{ key, label, note }] }] }
  //   { type: 'weights', columns: [{ key, label }], rows: [{ key, label, limitKg, values: { 列のkey: 値 } }] }
  //   { type: 'gyms', stars: [{ key, label }], max, rows: [{ key, label, stars, trainingNote, note }] }
  function model(c) {
    const tiers = c.reel.tiers;
    const tierOf = (key) => findKey(tiers, key) || { label: key };
    const normal = c.modes[0];
    const easy = c.modes.filter((m) => m !== normal);
    const sev = c.injury.severity;
    const stop = sev.find((s) => s.retire) || { label: '' };
    const kinds = c.perks.kindLabels;
    const weightMaster = findKey(c.perks.rare, 'weightMaster');
    const weightTrouble = findKey(c.perks.minus, 'weightTrouble');
    const recovery = findKey(c.abilities, 'recovery') || { label: '' };
    const trait = (key) => (findKey(c.weightClassTraits, key) || { label: key }).label;
    const always = c.gyms.filter((g) => g.always);
    const ranked = c.gyms.filter((g) => g.hasRank);
    const unsaved = c.career.endings.filter((e) => !e.saved);

    const roles = {
      key: 'roles',
      title: '役の表',
      blocks: [
        { type: 'text', text: 'リールは' + c.abilities.length + '本（能力1つに1本）。止まった役のぶん、その能力が伸びる' },
        {
          type: 'table',
          key: 'roles',
          head: ['役', '伸び', '確率（' + normal.label + '）'],
          rows: tiers.map((t) => ({ key: t.key, cells: [t.label, growthText(t.growth), pct(t.prob)] })),
        },
        { type: 'text', text: tierOf(c.reel.hugeTierFrom).label + '以上の確率は、' + easy.map((m) => m.label + times(m.hugeMultiplier)).join('・') },
        {
          type: 'text',
          text: tierOf(c.reel.superFrom).label + '以上が出たリールは、' + pct(c.reel.talentFromReelRate) + 'でその能力の才（' + quote(c.perks.talents[0].label) + 'など）を得る',
        },
        { type: 'text', text: '能力が' + c.halfGrowthAt + '以上のリールは、伸びに' + times(c.halfGrowthRate) + 'がかかる' },
      ],
    };

    const rates = {
      key: 'rates',
      title: '倍率の説明',
      blocks: [
        { type: 'text', text: '役の伸びに、次の倍率がかかる。練習の画面の「伸び×」を押すと、その期の内訳が見られる' },
        {
          type: 'table',
          key: 'rates',
          head: ['倍率', '中身'],
          rows: c.growthParts
            .map((p) => ({ key: p.key, cells: [p.label, partNote(c, p.key)] }))
            .concat(c.growthExtras.map((x) => ({ key: x.key, cells: [x.label, x.effect + '。' + extraNote(c, x.key)] }))),
        },
        {
          type: 'text',
          tone: 'key',
          text: easy.map((m) => m.label).join('・') + 'は王座を獲りやすい代わりに、育つ選手は小粒になる（能力の上限：' + c.modes.map((m) => m.label + m.abilityCap).join('・') + '）',
        },
      ],
    };

    const perks = {
      key: 'perks',
      title: '特殊能力の一覧',
      blocks: [
        {
          type: 'text',
          text:
            '持てるのは1人' + c.perks.max + 'つまで。選手作成の抽選、' + tierOf(c.reel.superFrom).label + '以上の当たり、節目の開眼、先輩からの継承で手に入る。' +
            kinds.minus + 'は節目ごとに' + pct(c.perks.overcomeRate) + 'で克服して消える',
        },
        {
          type: 'perks',
          groups: [
            { kind: 'talent', label: kinds.talent, items: c.perks.talents },
            { kind: 'rare', label: kinds.rare, items: c.perks.rare },
            { kind: 'minus', label: kinds.minus, items: c.perks.minus },
          ].map((g) => ({ kind: g.kind, label: g.label, items: g.items.map((p) => ({ key: p.key, label: p.label, note: p.note || '' })) })),
        },
      ],
    };

    const weight = {
      key: 'weight',
      title: '階級の選び方',
      blocks: [
        {
          type: 'text',
          text: '軽い階級は' + trait('depth') + 'が厚く、' + trait('worldWall') + 'が低い。重い階級は' + trait('depth') + 'が薄く、' + trait('worldWall') + 'が高い。狙う王座で選ぶ階級が変わる',
        },
        {
          type: 'weights',
          columns: c.weightClassTraits.map((m) => ({ key: m.key, label: m.label })),
          rows: c.weightClasses.map((w) => {
            const values = {};
            for (const m of c.weightClassTraits) values[m.key] = w[m.key];
            return { key: w.key, label: w.label, limitKg: w.limitKg, values: values };
          }),
        },
        { type: 'text', text: 'バーが長いほど、' + trait('depth') + 'が厚く、' + trait('worldWall') + 'が高く、' + trait('koRate') + 'が出やすい' },
        {
          type: 'text',
          text:
            '選べるのは、体格で決まる適性の階級と、その±' + c.classShift.selectableRange + '階級。適性から外れると、試合と怪我に響く' +
            (weightMaster && weightTrouble ? '（' + quote(weightMaster.label) + 'で減量の響きがなくなり、' + quote(weightTrouble.label) + 'で' + weightTrouble.effect.downPenaltyMultiplier + '倍になる）' : ''),
        },
        { type: 'text', text: '階級を変えられるのは、プロ転向・昇格・王座を返上して上に挑むとき。1プレイで' + c.classShift.maxChanges + '回まで' },
      ],
    };

    let starMax = 0;
    for (const g of c.gyms) for (const k of Object.keys(g.stars || {})) if (g.stars[k] > starMax) starMax = g.stars[k];
    const gyms = {
      key: 'gyms',
      title: 'ジムの違い',
      blocks: [
        {
          type: 'text',
          text: '入門のときに、' + c.gymSelect.candidates + 'つの候補から1つ選ぶ' + (always.length ? '（' + always.map((g) => g.label).join('・') + 'は必ず候補に出る）' : ''),
        },
        {
          type: 'gyms',
          stars: c.gymStars.map((s) => ({ key: s.key, label: s.label })),
          max: starMax,
          rows: c.gyms.map((g) => ({ key: g.key, label: g.label, stars: g.stars || {}, trainingNote: g.trainingNote || '', note: g.note || '' })),
        },
        {
          type: 'text',
          text:
            'ジムでの立場（' + [c.gymRank.ace, c.gymRank.second, c.gymRank.buried].map((r) => r.label).join('・') + '）があるのは' + ranked.map((g) => g.label).join('・') +
            '。ほかのジムは全員が' + c.gymRank.ace.label + 'の扱い',
        },
      ],
    };

    const injury = {
      key: 'injury',
      title: '怪我と' + stop.label,
      blocks: [
        {
          type: 'text',
          text: '試合のあと（' + pct(c.injury.base.fight) + '）と練習のあと（' + pct(c.injury.base.training) + '）に、怪我の抽選がある（基本の確率）。' + recovery.label + 'が高いほど怪我しにくい',
        },
        {
          type: 'table',
          key: 'injury',
          head: ['重さ', '確率', '効き方'],
          rows: sev.map((s) => ({ key: s.key, cells: [s.label, pct(s.rate), severityNote(c, s)] })),
        },
        { type: 'text', text: 'KO負けのあとは' + stop.label + 'が出やすい（' + times(c.injury.severeAfterKoLossMultiplier) + '）' },
        { type: 'text', text: c.modes.filter((m) => !m.severeInjury).map((m) => m.label).join('・') + 'では、' + stop.label + 'が出ない' },
      ],
    };

    const save = {
      key: 'save',
      title: '保存の注意',
      blocks: [
        { type: 'text', text: '引退した選手は、この端末のブラウザに保存されて名鑑に残る。名鑑に残せるのは' + c.storage.maxBoxers + '人まで。いっぱいになったら、名鑑の「削除」でいらない選手を消す' },
        { type: 'text', text: unsaved.map((e) => e.label).join('・') + 'で引退した選手は、名鑑に残らない' },
        { type: 'text', text: 'ブラウザのデータを消したり、プライベートブラウズで遊んだりすると、保存は残らない' },
        { type: 'text', text: '保存はこの端末のこのブラウザだけ。ほかの端末やブラウザとは共有されない' },
      ],
    };

    return [roles, rates, perks, weight, gyms, injury, save];
  }

  ui.howto = { model: model };

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const config = ctx.config;
    const sections = model(config);

    // 地の文と表の中の文は、読点・句点のあとで区切った折れない箱にする（T-410。持ち越しの3。WebKit・幅320で語の途中で折れない）
    const phrases = ui.parts.phrases;

    function textBlock(b) {
      return el('p', { class: 'hw-text' + (b.tone ? ' hw-text-' + b.tone : ''), 'data-text': b.tone || '' }, [phrases(b.text)]);
    }

    function tableBlock(b) {
      const grid = el('div', { class: 'hw-table hw-table-' + b.key, 'data-table': b.key, role: 'table' });
      const head = el('div', { class: 'hw-tr hw-thead', role: 'row' });
      for (const h of b.head) head.appendChild(label(h, { class: 'hw-th', role: 'columnheader', 'data-nowrap': '' }));
      grid.appendChild(head);
      for (const r of b.rows) {
        const row = el('div', { class: 'hw-tr', role: 'row', 'data-row': r.key });
        r.cells.forEach((cell, i) => {
          const attrs = { class: 'hw-td hw-td-' + i, role: 'cell', 'data-cell': String(i) };
          // 先頭の列（名前）と、短い数の列は1行で見せる。最後の列が文のときは折り返してよい（折れない箱に分ける）
          const nowrap = i === 0 || b.key === 'roles' || (b.key === 'injury' && i === 1);
          if (nowrap) {
            attrs['data-nowrap'] = '';
            attrs.text = cell;
          }
          row.appendChild(el('span', attrs, nowrap ? [] : [phrases(cell)]));
        });
        grid.appendChild(row);
      }
      return grid;
    }

    function perksBlock(b) {
      const box = el('div', { class: 'hw-perks', 'data-perk-groups': String(b.groups.length) });
      for (const g of b.groups) {
        const list = el('ul', { class: 'hw-perk-list' });
        for (const p of g.items) {
          list.appendChild(
            el('li', { class: 'hw-perk', 'data-perk': p.key, 'data-kind': g.kind }, [
              el('span', { class: 'hw-perk-name hw-perk-' + g.kind, 'data-perk-name': '', 'data-nowrap': '', text: p.label }),
              el('span', { class: 'hw-perk-note', 'data-perk-note': '' }, [phrases(p.note)]),
            ])
          );
        }
        box.appendChild(
          el('div', { class: 'hw-perk-group', 'data-perk-group': g.kind }, [
            el('h3', { class: 'hw-perk-head hw-perk-head-' + g.kind, 'data-label': '', 'data-nowrap': '', text: g.label + '（' + g.items.length + '）' }),
            list,
          ])
        );
      }
      return box;
    }

    // 階級選択のカードと同じ目盛り（Dopa.ui.weightCard の position・koText。列の見出しも同じ部品）
    function weightsBlock(b) {
      const wc = ui.weightCard;
      const list = el('div', { class: 'wc-list hw-weights', 'data-weights': String(b.rows.length) }, [wc.columns(config)]);
      for (const r of b.rows) {
        const nodes = [
          el('span', { class: 'wc-name' }, [
            label(r.label, { class: 'wc-label', 'data-nowrap': '' }),
            el('span', { class: 'wc-sub' }, [el('span', { class: 'wc-kg', 'data-kg': '', 'data-nowrap': '', text: r.limitKg + 'kg' })]),
          ]),
        ];
        for (const m of b.columns) {
          const value = r.values[m.key];
          const meter = el('span', { class: 'wc-meter', 'data-meter': m.key, 'data-value': String(value), style: '--f:' + wc.position(config, m.key, value) }, [
            el('span', { class: 'wc-bar' }, [el('span', { class: 'wc-fill' })]),
          ]);
          if (m.key === 'koRate') meter.appendChild(el('span', { class: 'wc-meter-value', 'data-nowrap': '', text: wc.koText(value) }));
          nodes.push(meter);
        }
        list.appendChild(el('div', { class: 'wc-card hw-weight', 'data-weight': r.key }, nodes));
      }
      return list;
    }

    // ジム選択のカードと同じ★の見せ方（★の数の上限は config.gyms の★の最大）
    function gymsBlock(b) {
      const box = el('div', { class: 'hw-gyms', 'data-gyms': String(b.rows.length) });
      for (const g of b.rows) {
        const stars = el('span', { class: 'gy-stars hw-gym-stars', 'data-stars': '' });
        for (const s of b.stars) {
          if (!(s.key in g.stars)) continue;
          const n = g.stars[s.key];
          const value =
            n === null
              ? el('span', { class: 'gy-star-word', 'data-star-word': '', 'data-nowrap': '', text: g.trainingNote || '—' })
              : el('span', { class: 'gy-star-value', 'data-star-count': String(n), 'data-nowrap': '', 'aria-label': n + '/' + b.max }, [
                  el('span', { class: 'gy-star-on', text: '★'.repeat(n) }),
                  el('span', { class: 'gy-star-off', text: '★'.repeat(Math.max(0, b.max - n)) }),
                ]);
          stars.appendChild(el('span', { class: 'gy-star', 'data-star': s.key }, [label(s.label, { class: 'gy-star-name', 'data-nowrap': '' }), value]));
        }
        box.appendChild(
          el('div', { class: 'hw-gym', 'data-gym': g.key }, [
            label(g.label, { class: 'hw-gym-name', 'data-nowrap': '' }),
            stars,
            el('p', { class: 'hw-gym-note', 'data-gym-note': '' }, [phrases(g.note)]),
          ])
        );
      }
      return box;
    }

    const draw = { text: textBlock, table: tableBlock, perks: perksBlock, weights: weightsBlock, gyms: gymsBlock };

    const list = el('div', { class: 'hw-list scroll', 'data-list': '' });
    sections.forEach((s, i) => {
      const sec = el('section', { class: 'hw-sec hw-sec-' + s.key, 'data-section': s.key }, [
        el('h2', { class: 'hw-head', 'data-label': '', 'data-nowrap': '', 'data-heading': '' }, [
          el('span', { class: 'hw-num', 'aria-hidden': 'true', text: String(i + 1) }),
          el('span', { class: 'hw-head-text', 'data-heading-text': '', text: s.title }),
        ]),
      ]);
      for (const b of s.blocks) sec.appendChild(draw[b.type](b));
      list.appendChild(sec);
    });

    const wrap = el('div', { class: 'howto', 'data-sections': String(sections.length) });
    let done = false; // 「戻る」は1回だけ
    const back = el('button', { type: 'button', class: 'hw-back', 'data-primary': '', 'data-action': 'title' }, [el('span', { 'data-nowrap': '', text: '戻る' })]);
    back.addEventListener('click', () => {
      if (done || !wrap.isConnected) return;
      done = true;
      ui.game.toTitle();
    });
    wrap.appendChild(ui.parts.header('遊び方', null));
    wrap.appendChild(list);
    wrap.appendChild(el('div', { class: 'hw-foot' }, [back]));
    root.appendChild(wrap);
  }

  ui.addScreen('howto', {
    data: function () {
      return null;
    },
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
