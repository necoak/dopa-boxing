'use strict';
// 目標・次の試合・ピンチ・前の期のまとめ（T-512）。Dopa.outlook。
// docs/api.md 7節 E36〜E40（view.goal・view.nextFight・fightStarted の stakes・big・view.danger・view.recap）。
// ユーザーの意見 D-138（「何をしているかわからないから、まだ進まないのか」「山谷感がない」）のために、
// いま起きていること（今の規則と state）を見せる値を作る。規則は変えない。
//
// - 足すだけ。state を変えない。state.rng から乱数を引かない（view を何回呼んでも乱数の位置は同じ）
// - state に項目を足さない。今ある値（state.career・state.history・state.prevAbilities・state.peakTotal など）から作る
// - 言葉としきい値は config.outlook。評価の点数と基準は出さない（企画書 U9。評価がからむ条件は真偽か more だけ。D-140 (1)）
// - 怪我は「怪我をしやすい状態」の段だけ。確率の数・重さの言い方・部位・傷病名を出さない（CLAUDE.md）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const outlook = {};

  const LADDER = ['highschool', 'c', 'b', 'a', 'ranked', 'challenge', 'domestic', 'pacific', 'world'];
  const TITLE_ORDER = ['none', 'ranked', 'domestic', 'pacific', 'world'];
  const DANGER_ORDER = ['adviceOnLoss', 'deadline', 'refusals', 'hopeless', 'declining', 'defenseHard', 'injuryRisk'];
  const RECAP_ORDER = ['promoted', 'ranked', 'challenge', 'titleWon', 'titleDefended', 'titleLost', 'injury', 'zone', 'declined'];

  function cfg() {
    return Dopa.config;
  }

  function u() {
    return Dopa.util;
  }

  // 言葉の {name} に値を入れる
  function fill(template, vars) {
    return String(template).replace(/\{(\w+)\}/g, (all, name) => (vars && name in vars ? String(vars[name]) : all));
  }

  function titleKeyOfFight(fightKey) {
    const def = cfg().career.titles.find((t) => t.fight === fightKey);
    return def ? def.key : null;
  }

  function nextClassOf(classKey) {
    const classes = cfg().career.classes;
    const i = classes.findIndex((x) => x.key === classKey);
    return i >= 0 && classes[i + 1] ? classes[i + 1] : null;
  }

  // 結果のキーの「勝ち負けの印」（win・loss・draw）。プロは config.fight.results、アマは config.amateur.stages
  function outcomeOf(kind, resultKey) {
    const rows = kind === 'amateur' ? cfg().amateur.stages : cfg().fight.results;
    const row = u().find(rows, resultKey);
    return row ? row.outcome : null;
  }

  // プロテストのあとに始める級（engine.js の licenseToClass と同じ対応）
  function proStartClass(license) {
    if (license === 'classA') return 'a';
    if (license === 'classB') return 'b';
    return 'c';
  }

  function isPro(st) {
    return !!(st.career && st.career.classKey !== 'highschool');
  }

  // =========================================================================
  // 勝率の目安（E1 の titleChoice の chance と同じ作り。engine.js の titleOutlook がここを使う）。
  // 自分：ゾーンと相手のスタイルの相性を入れない。相手：本番の試合の式からゆらぎだけを除く。乱数を引かない
  // =========================================================================
  outlook.fightDiff = function (st, kindKey, mode) {
    const c = st.career;
    const kind = Dopa.fight.kind(kindKey);
    const own = outlook.cardOwnPower(st, kindKey); // 相性・ゾーンなし
    const opp = Dopa.fight.opponentBasePower({
      kindKey,
      weightClass: st.boxer.weightClass,
      titleKey: kindKey === 'defense' ? c.title : titleKeyOfFight(kindKey),
      defenses: c.defenses,
      ranked: c.ranked,
      rankPos: c.rankPos,
      gymKey: st.gym.key,
      gymRank: st.gym.rank,
      shift: st.boxer.shift,
      mode,
    }).value;
    return own - opp;
  };

  outlook.winChance = function (diff) {
    return u().round(u().logistic(diff, cfg().fight.logisticScale), 3);
  };

  // =========================================================================
  // 下馬評（docs/api.md 7節 M6-8。E43〜E46 で同じ形。M6 の T-606。D-144 (7)）。乱数を引かない
  // =========================================================================
  // 1割刻みの帯：chance（小数3桁）× 10 を四捨五入した 0〜10。小数の誤差が出ないように千分率の整数で数える
  outlook.tenthsOf = function (chance) {
    return Math.floor((Math.round(chance * 1000) + 50) / 100);
  };

  // 下馬評の言い方：0 は「1割未満」、10 は「9割超」、ほかは「7:3」（自分:相手）
  outlook.oddsTextOf = function (tenths) {
    const t = cfg().fight.oddsText;
    if (tenths <= 0) return t.under;
    if (tenths >= 10) return t.over;
    return fill(t.ratio, { own: tenths, opp: 10 - tenths });
  };

  // 1割刻みの割合の言い方（E46 の勧告の chanceText）：0 は「1割未満」、10 は「9割超」、ほかは「3割」
  outlook.chanceTextOf = function (chance) {
    const t = cfg().fight.oddsText;
    const tenths = outlook.tenthsOf(chance);
    if (tenths <= 0) return t.under;
    if (tenths >= 10) return t.over;
    return fill(t.tenths, { n: tenths });
  };

  // 下馬評の帯の行（config.fight.strengthBands を tenths に上から当てる）
  outlook.bandOf = function (tenths) {
    const bands = cfg().fight.strengthBands;
    for (const band of bands) if (tenths >= band.fromTenths) return band;
    return bands[bands.length - 1];
  };

  // odds：{ chance, tenths, text, key, label }。chance は勝率の目安（小数3桁。引き分けは数えない）
  outlook.odds = function (chance) {
    const tenths = outlook.tenthsOf(chance);
    const band = outlook.bandOf(tenths);
    return { chance, tenths, text: outlook.oddsTextOf(tenths), key: band.key, label: band.label };
  };

  // 試合力の差から odds
  outlook.oddsOfDiff = function (diff) {
    return outlook.odds(outlook.winChance(diff));
  };

  // 攻・守・体の3本の棒（攻＝パンチ力・スピード、守＝テクニック・ディフェンス、体＝スタミナ・タフネスの平均。
  // 画面と同じ切り捨ての整数で、100で切る。相手の能力は100を超えてよいが、棒は100で切る。docs/api.md 7節 E43）
  outlook.bars = function (abilities) {
    const bar = (a, b) => Math.min(cfg().abilityCap, u().show(((abilities[a] || 0) + (abilities[b] || 0)) / 2));
    return { attack: bar('power', 'speed'), defense: bar('technique', 'defense'), body: bar('stamina', 'toughness') };
  };

  // 対戦カードに並べる7能力（docs/api.md 7節 E49。M7 の T-706）。画面と同じ切り捨てで、0〜abilityCap に収める（相手の能力は
  // 100を超えてよい）。伸びしろに関わる値は入れない
  outlook.abilitiesOf = function (abilities) {
    return cfg().abilities.map((def) => {
      const value = u().clamp(u().show(abilities[def.key] || 0), 0, cfg().abilityCap);
      return { key: def.key, label: def.label, value, rank: u().rankOf(value) };
    });
  };

  // 王座戦の声の見込みの形 { chance, text, key, label }（docs/api.md 7節 E50。M7 の T-706）。text と段は同じ1割刻みの数から決める
  outlook.titleCallOf = function (chance) {
    const t = cfg().outlook.titleCall;
    const value = u().round(chance, 3);
    const tenths = outlook.tenthsOf(value);
    const band = t.bands.find((b) => tenths >= b.fromTenths);
    return { chance: value, text: tenths > 0 && tenths < 10 ? fill(t.about, { n: tenths }) : outlook.chanceTextOf(value), key: band.key, label: band.label };
  };

  // そのジム・その序列（なければ null）で2〜3位にいるときの見込み
  outlook.titleCallAt = function (st, gymKey, rank) {
    return outlook.titleCallOf(Dopa.career.zoneCallChance(st, gymKey, rank));
  };

  // view.career.titleCall（E50）。高校・王者・挑戦が決まっている期・引退のあとは null
  outlook.titleCall = function (st) {
    const c = st.career;
    if (!isPro(st) || c.title || c.nextFight || st.ending || st.phase === 'result') return null;
    const now = Dopa.career.progress(st).chance;
    const call = now > 0 ? outlook.titleCallOf(now) : outlook.titleCallAt(st, st.gym.key, st.gym.rank);
    return Object.assign({ inRange: now > 0 }, call);
  };

  // 地元開催・敵地（docs/api.md 7節 E53。M7 の T-721）：その試合の { key, label } か null。いまのジムと、防衛戦なら持っている王座で決まる。
  // 補正が負なら地元開催、正なら敵地、0 なら null（数は出さない）
  outlook.venue = function (st, kindKey) {
    const offset = Dopa.fight.venueOffset(st.gym.key, kindKey, st.career.title);
    const key = offset < 0 ? 'home' : 'away';
    return offset ? { key, label: Dopa.config.fight.venues[key] } : null;
  };

  // ジムの候補と移籍の titleCall・trait（E51）・feature（E54）。chance は序列なし、buried は序列のあるジムだけ
  outlook.gymOutlook = function (st, gymKey) {
    const def = Dopa.gym.get(gymKey);
    const buried = def.hasRank ? outlook.titleCallAt(st, gymKey, 'buried') : null;
    return { titleCall: Object.assign(outlook.titleCallAt(st, gymKey, null), { buried }), trait: def.trait, feature: def.feature };
  };

  // 移籍の話の current に足すもの：誘ってきたジムの titleCall・trait・feature（E51・E54）と、見比べ（docs/api.md 7節 E59。M7 の T-729）の
  // now（いまのジム）・compare（行ごとの良し悪し）。乱数を引かない
  outlook.transfer = function (st, gymKey) {
    const c = cfg();
    const w = c.gymTransfer.compare;
    const x = (n) => '×' + u().round(n, 2);
    const venue = (n) => [-n || 0, n ? c.fight.venues[n < 0 ? 'home' : 'away'] : w.usual];
    // ジム1つ分の行 [値, 字]（並びは w.labels の順）。値は大きいほど良い（怪我と、地元・敵地の補正は負にする）。値が null の行（序列）は
    // 良し悪しが言えない。rank は、誘ってきたジムでは null
    const rowsOf = (key, rank, call, settle) => {
      const def = Dopa.gym.get(key);
      const t = def.training;
      const v = def.titleVenue || {};
      const rate = Dopa.gym.usualRate(key, rank, st);
      return [
        // 出稽古は抽選の平均、序列のあるジムへ移るときは幅
        [rate, def.lottery ? w.average + x(rate) : def.hasRank && !rank ? x(t.buried) + '〜' + t.ace : x(rate)],
        [def.insight, x(def.insight)],
        [outlook.tenthsOf(call.chance), call.text], // 1割刻み（字が同じなら、値も同じ）
        [-def.injury, x(def.injury)],
        [null, def.hasRank ? (rank ? c.gymRank[rank].label : w.redo) : w.headings.none],
        venue(v.domestic),
        venue(v.world),
        def.reveal ? [1, w.early] : [0, w.usual],
        [settle, x(settle)],
      ];
    };
    const { key: gym, label, trait, feature } = Dopa.gym.get(st.gym.key);
    const { name, rank } = st.gym;
    const titleCall = outlook.titleCallAt(st, gym, rank);
    const out = outlook.gymOutlook(st, gymKey);
    const rows = rowsOf(gym, rank, titleCall, 1);
    const offers = rowsOf(gymKey, null, out.titleCall, c.gymTransfer.trainingRate);
    out.now = { gym, label, name, trait, feature, titleCall };
    out.compare = Object.keys(w.labels).flatMap((key, i) => {
      const [a, now] = rows[i];
      const [b, offer] = offers[i];
      // 上の4行はいつも出す。ほかの行は、字が同じ（どちらのジムにも当てはまらない）なら出さない
      const better = a === null ? a : Math.abs(b - a) <= w.same ? 'same' : b > a ? 'offer' : 'now';
      return i > 3 && now === offer ? [] : { key, label: w.labels[key], now, offer, better };
    });
    return out;
  };

  // 対戦カードの自分の試合力（Dopa.fight.ownPower）。zoneActive は view（練習の前）では false、
  // fightStarted（この試合を回す値）では st.zone.active。相手のスタイルの相性は入れる（渡さなければ相性なし）。本番の試合と同じ big・rounds。
  // 本番の試合（engine.js のプロとアマ）・勝率の目安（fightDiff）・続けた場合の見込み（career.titleHopeChance）も、この1つを通る
  outlook.cardOwnPower = function (st, kindKey, opponentStyle, zoneActive) {
    const kind = Dopa.fight.kind(kindKey);
    return Dopa.fight.ownPower({
      abilities: st.abilities,
      style: st.boxer.style,
      perks: st.perks,
      seniorBonus: st.seniorBonus,
      zoneActive: !!zoneActive,
      shift: st.boxer.shift,
      rounds: kind.rounds,
      big: !!kind.big,
      opponentStyle,
    }).value;
  };

  // 下馬評に足す技の分（D-149 (2)。M6 の回10b）：持っている必殺技の数 × config.fight.oddsPerSkill。乱数を引かない
  outlook.oddsSkillBonus = function (st) {
    const per = cfg().fight.oddsPerSkill || 0;
    if (!per) return 0;
    return Dopa.skill.keysOf(st).length * per;
  };

  // 王座戦・防衛戦の基準の相手（ゆらぎなし・相性なし。fightDiff と同じ作り）との下馬評（D-150。M6 の回10c）。
  // 挑戦の声の odds（E46）と王者の選択の odds（E1）が使う。対戦カード（E43）と同じく、下馬評だけ技の数 × config.fight.oddsPerSkill を足す。
  // 警告（defenseHard・hopeless など）と挑戦の声の見込み（titleHopeChance）は fightDiff・winChance のままで、技を足さない（I21 を動かさない）
  outlook.fightOdds = function (st, kindKey, mode) {
    return outlook.oddsOfDiff(outlook.fightDiff(st, kindKey, mode) + outlook.oddsSkillBonus(st));
  };

  // 対戦カード（docs/api.md 7節 E43・E44）。プロの期で、前の期の終わりに相手が決まっている（state.nextBout）ときだけ。
  // ownPower を渡せばそれを自分の試合力にする（fightStarted が本番の値を渡す）。渡さなければ練習の前の値（ゾーンなし）。
  // stakes はその試合に懸かるもの（E37）
  outlook.card = function (st, mode, stakes, ownPower) {
    if (!isPro(st) || !st.abilities) return null;
    const nb = st.nextBout && st.nextBout.opponent;
    if (!nb) return null;
    const kindKey = Dopa.career.fightKindFor(st);
    const own = ownPower === undefined ? outlook.cardOwnPower(st, kindKey, nb.style, false) : ownPower;
    // 下馬評だけ、自分の試合力に技の数 × config.fight.oddsPerSkill を足す（D-149 (2)）。own（カードの戦力の数）は変えない
    const odds = outlook.oddsOfDiff(own + outlook.oddsSkillBonus(st) - nb.power);
    const ownSide = { power: Math.round(own), bars: outlook.bars(st.abilities), abilities: outlook.abilitiesOf(st.abilities) };
    const oppSide = { power: Math.round(nb.power), bars: outlook.bars(nb.abilities), abilities: outlook.abilitiesOf(nb.abilities) };
    const commentary = outlook.commentary(st, { kindKey, stakes: stakes || [], odds, own: ownSide, opponent: oppSide, opponentStyle: nb.style, opponentAbilities: nb.abilities });
    return { own: ownSide, opponent: oppSide, odds, commentary };
  };

  // 必殺技の label（覚えた順。preferLine の系統を先に）
  function skillLabelFor(st, preferLine) {
    const keys = Dopa.skill.keysOf(st);
    if (!keys.length) return null;
    const pick = (preferLine && keys.find((k) => Dopa.skill.get(k) && Dopa.skill.get(k).line === preferLine)) || keys[0];
    const def = Dopa.skill.get(pick);
    return def ? def.label : null;
  }

  // 解説の一言（docs/api.md 7節 E43）。1文目は懸かるもの（stakes の先頭）か下馬評、2文目は見所。乱数を引かない。
  // ctx: { kindKey, stakes, odds, own: { bars }, opponent: { bars }, opponentStyle, opponentAbilities }
  outlook.commentary = function (st, ctx) {
    const config = cfg();
    const cm = config.commentary;
    const oddsText = ctx.odds.text;
    // 1文目
    let lead = null;
    const first = ctx.stakes[0];
    if (first && cm.lead.stakes[first.key]) {
      const vars = { odds: oddsText, n: first.defenses };
      if (first.key === 'promote') {
        const def = Dopa.career.classDef(first.to);
        vars.class = def ? def.label : '';
      }
      lead = fill(cm.lead.stakes[first.key], vars);
    } else {
      lead = fill(cm.lead.odds[ctx.odds.key], { odds: oddsText });
    }
    // 2文目（見所）
    const tenths = ctx.odds.tenths;
    const kind = Dopa.fight.kind(ctx.kindKey);
    const cap = config.abilityCap;
    let point = null;
    for (const rule of cm.order) {
      if (rule === 'comeback') {
        const skill = tenths <= cm.comebackTenthsAtMost ? skillLabelFor(st, 'attack') : null;
        if (skill) point = { key: 'comeback', text: fill(cm.points.comeback, { skill }) };
      } else if (rule === 'matchup') {
        if (config.styleMatchup.weakTo[st.boxer.style] === ctx.opponentStyle) {
          point = { key: 'matchup', text: fill(cm.points.matchup, { style: Dopa.boxer.style(ctx.opponentStyle).label }) };
        }
      } else if (rule === 'stamina') {
        if (kind.rounds >= cm.staminaRounds) {
          const gap = Math.min(cap, u().show(st.abilities.stamina)) - Math.min(cap, u().show(ctx.opponentAbilities.stamina || 0));
          if (gap <= -cm.staminaGap) point = { key: 'staminaLow', text: cm.points.staminaLow };
          else if (gap >= cm.staminaGap) point = { key: 'staminaHigh', text: cm.points.staminaHigh };
        }
      } else if (rule === 'bar') {
        let best = null;
        for (const name of ['attack', 'defense', 'body']) {
          const d = ctx.own.bars[name] - ctx.opponent.bars[name];
          if (!best || Math.abs(d) > Math.abs(best.d)) best = { name, d };
        }
        if (best && Math.abs(best.d) >= cm.barGap) {
          const key = best.name + (best.d > 0 ? 'Up' : 'Down');
          point = { key, text: cm.points[key] };
        }
      } else if (rule === 'skill') {
        const skill = skillLabelFor(st, null);
        if (skill) point = { key: 'skill', text: fill(cm.points.skill, { skill }) };
      } else if (rule === 'odds') {
        const key = tenths >= config.fight.strengthBands.find((b) => b.key === 'favored').fromTenths ? 'favored' : tenths <= cm.comebackTenthsAtMost ? 'tough' : 'even';
        point = { key, text: cm.points[key] };
      }
      if (point) break;
    }
    return { key: point.key, text: lead + point.text };
  };

  // 決着のあとの一言（docs/api.md 7節 E45）。当たらなければ null。乱数を引かない。
  // ctx: { st, odds（対戦カードの下馬評）, outcome（Dopa.bout.run の戻り）, rows（fightRound の行）, opponentName }
  outlook.afterComment = function (ctx) {
    const cm = cfg().commentary;
    const out = ctx.outcome;
    const def = Dopa.fight.result(out.key);
    const isKo = out.key === 'koWin' || out.key === 'tkoWin' || out.key === 'koLoss' || out.key === 'tkoLoss';
    const last = ctx.rows[ctx.rows.length - 1] || null;
    for (const rule of cm.afterOrder) {
      if (rule === 'upset') {
        if (out.won && ctx.odds.tenths <= cm.upsetWinAtMost) return { key: 'upset', text: fill(cm.after.upsetWin, { odds: ctx.odds.text }) };
        if (out.lost && ctx.odds.tenths >= cm.upsetLossAtLeast) return { key: 'upset', text: fill(cm.after.upsetLoss, { odds: ctx.odds.text }) };
      } else if (rule === 'skill') {
        if (out.won && isKo && last) {
          const h = last.happenings.find((x) => x.key === 'skill' && x.side === 'own');
          const sk = h && Dopa.skill.get(h.skill);
          if (sk) return { key: 'skill', text: fill(cm.after.skill, { skill: sk.label }) };
        }
      } else if (rule === 'koRound') {
        if (isKo && last) {
          return { key: 'koRound', text: fill(out.won ? cm.after.koWin : cm.after.koLoss, { n: last.round, opponent: ctx.opponentName }) };
        }
      } else if (rule === 'close') {
        if (!isKo && def) {
          let own = 0;
          let opp = 0;
          for (const r of ctx.rows) {
            if (r.winner === 'own') own += 1;
            else if (r.winner === 'opponent') opp += 1;
          }
          if (Math.abs(own - opp) <= cm.closeRoundsAtMost) {
            const text = out.won ? cm.after.closeWin : out.lost ? cm.after.closeLoss : cm.after.closeDraw;
            return { key: 'close', text };
          }
        }
      }
    }
    return null;
  };

  // =========================================================================
  // 次の試合に懸かるもの（E37・E38 の stakes）。ctx: { st, mode }
  // 呼ぶのは view（局面 term）と runTerm のいちばん初め（練習の前）で、どちらも同じ state から同じ値になる。
  // 練習で能力が伸びたあとの state からは作らない（E38 の「直前の view.nextFight と同じ」を守るため）
  // =========================================================================
  outlook.stakes = function (st, mode) {
    const config = cfg();
    const c = st.career;
    const labels = config.outlook.stakeLabels;
    const out = [];
    if (!isPro(st)) return out;
    const kindKey = Dopa.career.fightKindFor(st);
    const titleFight = titleKeyOfFight(kindKey);
    const winRows = config.fight.results.filter((r) => r.outcome === 'win');

    // 王座戦（王座に挑む試合）
    if (titleFight) out.push({ key: 'title', label: labels.title, title: titleFight });
    // 防衛戦
    if (kindKey === 'defense') {
      const n = c.defenses + 1;
      out.push({ key: 'defense', label: fill(labels.defense, { n }), defenses: n });
    }
    // 昇格：この試合に勝てば（KO・TKO で勝てば）期の終わりに必ず昇格する（数で決まる道だけ。評価の道は見ない）
    if (!c.ranked && !c.title) {
      const def = Dopa.career.classDef(c.classKey);
      const p = def && def.promote;
      const next = nextClassOf(c.classKey);
      if (p && next) {
        const byWin = p.wins !== undefined && c.classWins + 1 >= p.wins;
        const byKo = p.koWins !== undefined && c.classKoWins + 1 >= p.koWins;
        if (byWin || byKo) {
          const koOnly = !byWin;
          out.push({
            key: 'promote',
            label: fill(koOnly ? labels.promoteKo : labels.promote, { class: next.label }),
            to: next.key,
            koOnly,
          });
        }
      }
    }
    // ランカー入り：勝てば期の終わりに必ずランカー入りする（評価が足りるかは真偽にだけ使う。U9）
    if (rankedIfWin(st, mode)) out.push({ key: 'ranked', label: labels.ranked });
    // 挑戦圏：勝てば順位が挑戦圏に入る見込み（重い怪我で1つ下がることがあるので「見込み」）
    if (c.ranked && !c.title && kindKey === 'rankingBout' && c.rankPos > config.career.ranking.challengeFrom) {
      const from = config.career.ranking.challengeFrom;
      const least = Math.min.apply(null, winRows.map((r) => r.rankDelta));
      const most = Math.max.apply(null, winRows.map((r) => r.rankDelta));
      const koMost = Math.max.apply(null, winRows.filter((r) => r.ko).map((r) => r.rankDelta));
      if (c.rankPos - least <= from) out.push({ key: 'challengeZone', label: labels.challengeZone, koOnly: false });
      else if (c.rankPos - koMost <= from && koMost === most) {
        out.push({ key: 'challengeZone', label: labels.challengeZoneKo, koOnly: true });
      }
    }
    // 負けると（勝てないと）期の終わりに勧告の条件 losingStreak・noWin に当たるおそれ
    const reasons = adviceOnLossReasons(st, mode);
    if (reasons.length) out.push({ key: 'adviceRisk', label: labels.adviceRisk, reasons });
    return out;
  };

  outlook.isBig = function (stakes) {
    const big = cfg().outlook.bigStakes;
    return stakes.some((s) => big.indexOf(s.key) >= 0);
  };

  // 勝てば期の終わりに必ずランカー入りするか。勝ったときの評価の下限（いまの能力にこの期の劣化だけを引き、
  // 戦績に勝ち1つを足したもの。練習・試合の伸びと〇〇の才は評価を下げない）が基準以上で、
  // 勝ちを1つ足した直近N戦に負けがないとき
  function rankedIfWin(st, mode) {
    const config = cfg();
    const c = st.career;
    if (c.ranked || c.title || c.classKey !== 'a') return false;
    const re = config.career.rankedEntry;
    const keep = Math.max(0, re.noLossInLast - 1);
    const recent = keep > 0 ? c.lastResults.slice(-keep) : [];
    for (const key of recent) {
      const def = Dopa.fight.result(key);
      if (def && def.rankDelta < 0) return false;
    }
    const abilities = Object.assign({}, st.abilities);
    const decline = Dopa.aging.decline(Dopa.career.ageOf(st.term), mode);
    if (decline) for (const key of Object.keys(decline)) abilities[key] = u().clamp(abilities[key] + decline[key], 0, cfg().abilityCap);
    // 勝ちの中でいちばん評価の伸びが小さい形（KO でない勝ち）で数える
    const record = Object.assign({}, c.record, { w: c.record.w + 1 });
    const probe = { abilities, career: Object.assign({}, c, { record, streak: c.streak + 1 }), gym: st.gym, perks: st.perks };
    return Dopa.career.evaluation(probe) >= re.evaluation;
  }

  // 次の試合に負けると（勝てないと）、期の終わりに勧告の条件に当たるおそれの理由（losingStreak・noWin）。
  // 王座のないプロで、試合がある期だけ。losingStreak の評価は真偽にだけ使う（U9）
  function adviceOnLossReasons(st, mode) {
    const config = cfg();
    const c = st.career;
    if (!isPro(st) || c.title) return [];
    const conds = u().keyed(config.career.advice.conditions);
    const age = Dopa.career.ageOf(st.term);
    const out = [];
    if (c.lossStreak + 1 >= mode.adviceLosingStreak) { // 連敗の数はモードごと（D-149 (4)）
      const base = config.career.adviceEvaluationBase[Dopa.career.stageOf(st)];
      const record = Object.assign({}, c.record, { l: c.record.l + 1 });
      const probe = { abilities: st.abilities, career: Object.assign({}, c, { record, streak: 0 }), gym: st.gym, perks: st.perks };
      if (Dopa.career.evaluation(probe) < base) out.push('losingStreak');
    }
    if (age >= conds.noWin.age + mode.adviceAgeOffset && c.noWinTerms + 1 >= mode.adviceNoWinTerms) out.push('noWin');
    return out;
  }

  // =========================================================================
  // E37 view.nextFight。局面 term のときだけ。試合がないと前もって決まっている期は null。
  // condition は view.condition（E4）
  // =========================================================================
  outlook.nextFight = function (st, mode, condition) {
    const config = cfg();
    if (st.phase !== 'term' || !st.career) return null;
    if (condition && condition.noFight) return null;
    if (!isPro(st)) {
      const tour = config.amateur.tournaments[st.term % config.amateur.tournaments.length];
      return { kind: 'amateur', label: tour.label, rounds: null, titleAtStake: null, stakes: [], big: false, opponent: null, card: null, venue: null };
    }
    const kindKey = Dopa.career.fightKindFor(st);
    const kind = Dopa.fight.kind(kindKey);
    const titleAtStake = kindKey === 'defense' ? st.career.title : titleKeyOfFight(kindKey);
    const stakes = outlook.stakes(st, mode);
    // 相手（docs/api.md 7節 M6-6。M6 の T-604b）：前の期の終わりに決めた state.nextBout の相手。次の fightStarted の
    // opponent の name・style・country（E52。国名か null）と同じ。相手がまだ決まっていない state（apply を通っていないもの）では null
    const nb = st.nextBout && st.nextBout.opponent;
    const opponent = nb ? { name: nb.name, style: nb.style, styleLabel: Dopa.boxer.style(nb.style).label, country: nb.country || null } : null;
    // 対戦カード（docs/api.md 7節 E43。M6 の T-606）：自分は今の能力（ゾーンなし・相手のスタイルの相性は入れる）。
    // 相手が決まっていない state では null
    const card = outlook.card(st, mode, stakes);
    return { kind: kindKey, label: kind.label, rounds: kind.rounds, titleAtStake, stakes, big: outlook.isBig(stakes), opponent, card, venue: outlook.venue(st, kindKey) };
  };

  // =========================================================================
  // E36 view.goal
  // =========================================================================
  // 勧告の条件「王座のないまま N 歳」までの期の数。いまの期から数えて、その年齢に届かない期の数（0 はもう当たっている）
  function deadlineOf(st, mode) {
    const c = st.career;
    if (!isPro(st) || c.title) return null;
    const conds = u().keyed(cfg().career.advice.conditions);
    const age = conds.oldNoTitle.age + mode.adviceAgeOffset;
    let n = 0;
    while (Dopa.career.ageOf(st.term + n) < age) n += 1;
    return { age, termsLeft: n };
  }

  // 王座を持っている間だけ見る（titleChoice の出る期をなぞるため）。勇退の条件そのもの（Dopa.career.canHonorablyRetire）は
  // T-522 から王座の有無を見ないが、ここと honorableOf・nextChoiceInOf の「王座を持っている間だけ」の門は残す（D-183 (3)・回47s）
  function honorableAt(st, term) {
    const cfgH = cfg().career.honorableRetire;
    const c = st.career;
    if (!c.title || c.bestTitle === 'none' || c.bestTitle === 'ranked') return false;
    return Dopa.career.ageOf(term) >= cfgH.minAge || c.defenses >= cfgH.minDefenses;
  }

  // 次に titleChoice が出るまでの期の数の目安。engine.js の期の終わりの進み（王者への勧告 → 期の数の区切り・
  // 勇退の条件）を、防衛の回数が今のままとしてなぞる。乱数を引かない
  function nextChoiceInOf(st, mode) {
    const config = cfg();
    const c = st.career;
    if (!c.title) return null;
    const every = config.career.titleChoiceEvery;
    const cadv = config.career.championAdvice;
    let titleTerms = c.titleTerms || 0;
    let adviceMark = c.championAdviceMark;
    const limit = (every > 0 ? every : 0) + config.career.termsPerYear * (config.career.hardRetireAge - config.career.startAge);
    for (let k = 1; k <= limit; k += 1) {
      const term = st.term + k - 1;
      const age = Dopa.career.ageOf(term);
      if (age >= config.career.hardRetireAge) return null;
      if (cadv && age >= cadv.age + mode.adviceAgeOffset) {
        const bucket = Math.floor((age - cadv.age - mode.adviceAgeOffset) / Math.max(1, cadv.everyYears));
        if (adviceMark !== bucket) {
          adviceMark = bucket;
          continue;
        }
      }
      titleTerms += 1;
      const bucket = every > 0 ? Math.floor(titleTerms / every) : 0;
      const mark = c.title + '/' + (honorableAt(st, term) ? 'honorable' : '-') + '/' + bucket;
      if (mark !== c.titleChoiceMark) return k;
    }
    return null;
  }

  function honorableOf(st) {
    const cfgH = cfg().career.honorableRetire;
    const c = st.career;
    if (!c.title) return null;
    const met = Dopa.career.canHonorablyRetire(st);
    if (met) return { met: true, defensesLeft: 0, yearsLeft: 0 };
    return {
      met: false,
      defensesLeft: Math.max(0, cfgH.minDefenses - c.defenses),
      yearsLeft: Math.max(0, cfgH.minAge - Dopa.career.ageOf(st.term)),
    };
  }

  // いまの段（道のりの now）
  function ladderNow(st) {
    const c = st.career;
    const from = cfg().career.ranking.challengeFrom;
    if (c.title) return c.title;
    if (c.classKey === 'highschool') return 'highschool';
    if (c.nextFight) return 'challenge';
    if (c.ranked) return c.rankPos > 0 && c.rankPos <= from ? 'challenge' : 'ranked';
    return c.classKey;
  }

  function ladderNext(st, now) {
    const c = st.career;
    if (now === 'highschool' || now === 'c' || now === 'b' || now === 'a' || now === 'ranked') {
      return LADDER[LADDER.indexOf(now) + 1];
    }
    if (now === 'challenge') return c.nextFight ? titleKeyOfFight(c.nextFight) : c.targetTitle;
    const def = Dopa.career.titleDef(now);
    return def && def.next ? def.next : null;
  }

  function ladderOf(st) {
    const labels = cfg().outlook.ladderLabels;
    const now = ladderNow(st);
    const next = ladderNext(st, now);
    const nowIndex = LADDER.indexOf(now);
    const best = TITLE_ORDER.indexOf(st.career.bestTitle);
    return LADDER.map((key, i) => {
      let state = 'later';
      if (key === now) state = 'now';
      else if (key === next) state = 'next';
      else if (i < nowIndex) state = 'done';
      else if (TITLE_ORDER.indexOf(key) >= 2 && TITLE_ORDER.indexOf(key) <= best) state = 'done';
      // 1段目は、練習生のあいだだけ「練習生」（docs/api.md 7節 E58。M7 の T-727）。プロになったあとの済んだ段は「高校」
      return { key, label: i ? labels[key] : Dopa.career.schoolLabel(st), state };
    });
  }

  outlook.goal = function (st, mode) {
    const config = cfg();
    if (!st.career || st.phase === 'result') return null;
    const c = st.career;
    const labels = config.outlook.goalLabels;
    const from = config.career.ranking.challengeFrom;
    const goal = {
      key: null,
      label: null,
      steps: [],
      more: false,
      termsLeft: null,
      chance: null,
      nextChoiceIn: null,
      honorable: null,
      deadline: deadlineOf(st, mode),
      ladder: ladderOf(st),
      // M6 の T-606（docs/api.md 7節 E47）：プロテストの免除（高校で、アマの実績のライセンスを持っている）と再起戦
      exempt: false,
      comeback: c.comebackLeft > 0 && !c.title ? { left: c.comebackLeft } : null,
    };
    if (c.classKey === 'highschool') {
      goal.key = 'proTest';
      goal.exempt = !!c.license;
      goal.label = goal.exempt ? labels.proTestExempt : labels.proTest;
      goal.termsLeft = c.retake ? 1 : Math.max(0, config.career.highschoolTerms - st.term);
    } else if (c.title) {
      const next = Dopa.career.titleDef(c.title).next;
      if (next) {
        goal.key = 'moveUp';
        goal.label = fill(labels.moveUp, { title: Dopa.career.titleDef(next).label });
      } else {
        goal.key = 'defend';
        goal.label = labels.defend;
      }
      goal.nextChoiceIn = nextChoiceInOf(st, mode);
      goal.honorable = honorableOf(st);
    } else if (c.nextFight) {
      goal.key = 'titleFight';
      goal.label = fill(labels.titleFight, { title: Dopa.career.titleDef(titleKeyOfFight(c.nextFight)).label });
    } else if (c.ranked && c.rankPos > 0 && c.rankPos <= from) {
      goal.key = 'challenge';
      goal.label = labels.challenge;
      goal.chance = Dopa.career.progress(st).chance;
    } else if (c.ranked) {
      goal.key = 'challengeZone';
      goal.label = fill(labels.challengeZone, { n: from });
      goal.steps = [{ kind: 'rank', have: c.rankPos, need: from, left: c.rankPos - from }];
    } else if (c.classKey === 'a') {
      goal.key = 'ranked';
      goal.label = labels.ranked;
      goal.more = true; // 評価も要る（点数と基準は出さない。U9）
      const re = config.career.rankedEntry;
      let run = 0;
      for (let i = c.lastResults.length - 1; i >= 0; i -= 1) {
        const def = Dopa.fight.result(c.lastResults[i]);
        if (def && def.rankDelta < 0) break;
        run += 1;
      }
      // 直近N戦に負けがなければ、数で見せる条件は満たしている（残りは評価だけ）
      const satisfied = run >= Math.min(re.noLossInLast, c.lastResults.length);
      if (!satisfied) goal.steps = [{ kind: 'noLoss', have: run, need: re.noLossInLast, left: re.noLossInLast - run }];
    } else {
      const def = Dopa.career.classDef(c.classKey);
      const next = nextClassOf(c.classKey);
      goal.key = 'promote';
      goal.label = fill(labels.promote, { class: next ? next.label : '' });
      const p = (def && def.promote) || {};
      if (p.wins !== undefined) goal.steps.push({ kind: 'wins', have: c.classWins, need: p.wins, left: p.wins - c.classWins });
      if (p.koWins !== undefined) goal.steps.push({ kind: 'koWins', have: c.classKoWins, need: p.koWins, left: p.koWins - c.classKoWins });
      goal.more = p.evaluation !== undefined; // 評価でも届く（点数と基準は出さない。U9）
    }
    return goal;
  };

  // =========================================================================
  // E39 view.danger。condition は view.condition（E4）
  // =========================================================================
  // その期の怪我の確率（練習と、プロの試合がある期は試合。試合の結果の倍率は入れない）。
  // 「どちらかで怪我をする」確率にまとめる。view に数は入れない（injuryRisk の段を決めるだけ）
  outlook.injuryRiskValue = function (st, mode, condition) {
    if (!st.career || !st.abilities) return 0;
    const ctx = (at) => ({
      at,
      gymKey: st.gym.key,
      styleKey: st.boxer.style,
      resultKey: null,
      shift: st.boxer.shift,
      abilities: st.abilities,
      mode,
      perks: st.perks,
    });
    const training = Dopa.injury.chance(ctx('training'));
    const fight = isPro(st) && !(condition && condition.noFight) ? Dopa.injury.chance(ctx('fight')) : 0;
    return 1 - (1 - fight) * (1 - training);
  };

  // 怪我をしやすい状態のしきい値（モード別。M6 の T-606。config.outlook.injuryRiskAtByMode）
  outlook.injuryRiskAt = function (mode) {
    const table = cfg().outlook.injuryRiskAtByMode;
    const key = mode && typeof mode === 'object' ? mode.key : u().resolveMode(mode);
    return table[key];
  };

  // いまの期がプロの何期目か（いまの期を含めて数える。高校の期は0）。終えた期の記録（state.history.terms）から数える
  function proTermOf(st) {
    if (!isPro(st)) return 0;
    let n = 0;
    for (const row of st.history.terms) if (row.classKey !== 'highschool') n += 1;
    // 局面 term（スピンを待つ）なら、いまの期はまだ記録にない。ほかの局面（期の終わりの節目）では、終えた期が最後の行
    return st.phase === 'term' ? n + 1 : n;
  }
  outlook.proTermOf = proTermOf;

  // 前の期（終えた最後の期。state.history.terms の最後の行）に、劣化で能力が実際に下がったか（M6 の T-606。D-144 (11)）。
  // 劣化の年齢の期で、劣化のかかる能力のどれかが、その期の初め（state.prevAbilities）より下がった（画面と同じ切り捨て）。
  // 練習と試合では能力は下がらないので、下がったのは劣化のぶん。乱数を引かず、state に項目を足さない
  outlook.declinedLastTerm = function (st, mode) {
    if (!st.prevAbilities || !st.abilities || !st.history) return false;
    const terms = st.history.terms;
    const row = terms[terms.length - 1];
    if (!row) return false;
    const decline = Dopa.aging.decline(row.age, mode);
    if (!decline) return false;
    for (const key of Object.keys(decline)) {
      if (u().show(st.abilities[key]) < u().show(st.prevAbilities[key])) return true;
    }
    return false;
  };

  outlook.danger = function (st, mode, condition) {
    const config = cfg();
    if (!st.career || st.phase === 'result') return null;
    const o = config.outlook;
    const labels = o.dangerLabels;
    const c = st.career;
    const items = [];
    const fightExpected = !(condition && condition.noFight);

    if (fightExpected) {
      const reasons = adviceOnLossReasons(st, mode);
      if (reasons.length) items.push({ key: 'adviceOnLoss', level: 'pinch', label: labels.adviceOnLoss, reasons });
    }
    const dl = deadlineOf(st, mode);
    if (dl && dl.termsLeft <= o.deadlineWarnTerms) {
      items.push({
        key: 'deadline',
        level: dl.termsLeft <= o.deadlinePinchTerms ? 'pinch' : 'warn',
        label: dl.termsLeft === 0 ? labels.deadlineNow : fill(labels.deadline, { age: dl.age, n: dl.termsLeft }),
        age: dl.age,
        termsLeft: dl.termsLeft,
      });
    }
    // 王座を持っている間は、断ってもジムを離れない（engine.js の onAdvice）ので出さない
    if (c.refusals > 0 && !c.title) {
      // 王者のあいだに断った分で maxRefusals を超えていても、次に断ればジムを離れるので1とする
      const left = Math.max(1, config.career.advice.maxRefusals - c.refusals);
      items.push({
        key: 'refusals',
        level: left <= o.refusalsPinchLeft ? 'pinch' : 'warn',
        label: fill(labels.refusals, { n: left }),
        refusals: c.refusals,
        left,
      });
    }
    // 挑戦の見込みが細い（M6 の T-606。D-144 (11)）：見込みが hopelessRate 未満の期が hopelessWarnTerms 期続いたときだけ。
    // 王座戦が決まっている期・連勝中（hopelessQuietStreak 以上）・プロの最初の hopelessQuietProTerms 期には出さない
    if (
      isPro(st) &&
      !c.title &&
      !c.nextFight &&
      (c.lowHopeTerms || 0) >= o.hopelessWarnTerms &&
      c.streak < o.hopelessQuietStreak &&
      proTermOf(st) > o.hopelessQuietProTerms
    ) {
      items.push({ key: 'hopeless', level: 'warn', label: labels.hopeless });
    }
    // 劣化（M6 の T-606。D-144 (11)）：ピークからの下がりに加えて、前の期に劣化で能力が実際に下がったときだけ
    if (st.abilities && outlook.declinedLastTerm(st, mode)) {
      const dropRaw = st.peakTotal - u().total(st.abilities);
      if (dropRaw >= o.declineWarn) {
        const drop = u().show(dropRaw);
        const limit = u().find(config.career.advice.conditions, 'declined').dropFromPeak;
        items.push({ key: 'declining', level: 'warn', label: fill(labels.declining, { n: drop }), drop, limit });
      }
    }
    if (c.title && st.abilities) {
      const chance = outlook.winChance(outlook.fightDiff(st, 'defense', mode));
      if (chance < o.defenseHardRate) items.push({ key: 'defenseHard', level: 'warn', label: labels.defenseHard, chance });
    }
    if (outlook.injuryRiskValue(st, mode, condition) >= outlook.injuryRiskAt(mode)) {
      items.push({ key: 'injuryRisk', level: 'warn', label: labels.injuryRisk });
    }
    items.sort((a, b) => {
      if (a.level !== b.level) return a.level === 'pinch' ? -1 : 1;
      return DANGER_ORDER.indexOf(a.key) - DANGER_ORDER.indexOf(b.key);
    });
    const level = items.length ? items[0].level : 'none';
    return { level, items };
  };

  // =========================================================================
  // E40 view.recap。局面 term で、前の期があるときだけ
  // =========================================================================
  // ランキングの推移（career.rankHistory）から、ある期の時点の順位（その期までに記録された最後の行。圏外は0）
  function rankAt(c, term) {
    let pos = 0;
    let title = null;
    let found = false;
    for (const row of c.rankHistory) {
      if (row.term > term) break;
      pos = row.pos;
      title = row.title;
      found = true;
    }
    return { pos: found ? pos : 0, title };
  }

  outlook.recap = function (st, mode) {
    const config = cfg();
    if (st.phase !== 'term' || !st.career || !st.prevAbilities) return null;
    const terms = st.history.terms;
    const row = terms[terms.length - 1];
    if (!row || row.term !== st.term - 1) return null;
    const term = row.term;
    const c = st.career;
    const o = config.outlook;
    const prevRow = terms.length >= 2 ? terms[terms.length - 2] : null;

    const before = u().show(u().total(st.prevAbilities));
    const after = row.total;
    const top = config.abilityKeys
      .map((key, i) => ({
        key,
        label: u().find(config.abilities, key).label,
        delta: u().show(st.abilities[key]) - u().show(st.prevAbilities[key]),
        i,
      }))
      .filter((a) => a.delta > 0)
      .sort((a, b) => b.delta - a.delta || a.i - b.i)
      .slice(0, o.recapTop)
      .map((a) => ({ key: a.key, label: a.label, delta: a.delta }));

    const fightRow = st.history.fights.filter((f) => f.term === term).pop() || null;
    const fight = fightRow
      ? {
          kind: fightRow.kind,
          label: fightRow.label,
          result: fightRow.result,
          resultLabel: fightRow.resultLabel,
          outcome: outcomeOf(fightRow.kind, fightRow.result),
        }
      : null;

    const rankBefore = rankAt(c, term - 1);
    const rankAfter = rankAt(c, term);
    const rank = rankBefore.pos > 0 || rankAfter.pos > 0 ? { before: rankBefore.pos, after: rankAfter.pos } : null;

    const ev = o.recapEvents;
    const events = [];
    // 級が上がった（高校からプロに入ったのは昇格に数えない。プロの1期目は、ライセンスで決まった始めの級と比べる）
    const startClass = prevRow && prevRow.classKey !== 'highschool' ? prevRow.classKey : proStartClass(c.license);
    if (row.classKey !== 'highschool' && prevRow && row.classKey !== startClass) {
      const def = Dopa.career.classDef(row.classKey);
      events.push({ key: 'promoted', label: fill(ev.promoted, { class: def ? def.label : row.classKey }), to: row.classKey });
    }
    // ランカー入り（期の初めは圏外で、期の終わりにランカー。王座のないとき）
    if (rankBefore.pos === 0 && rankAfter.pos > 0 && !rankAfter.title) events.push({ key: 'ranked', label: ev.ranked });
    // 挑戦の声：王座戦が決まっていて、その期に王座の懸からない試合をした（王座を返上して上に挑むのは除く。
    // 返上は期の終わりの記録で王座を持っていた）。試合のない期にかかった声は、state からは見分けられないので出さない
    if (c.nextFight && !c.title && !rankAfter.title && fightRow && fightRow.kind !== 'amateur' && !fightRow.titleAtStake) {
      events.push({ key: 'challenge', label: ev.challenge, title: titleKeyOfFight(c.nextFight) });
    }
    if (fightRow && fightRow.titleAtStake) {
      const titleLabel = Dopa.career.titleDef(fightRow.titleAtStake).label;
      const out = outcomeOf(fightRow.kind, fightRow.result);
      if (fightRow.kind === 'defense') {
        if (out === 'loss') events.push({ key: 'titleLost', label: fill(ev.titleLost, { title: titleLabel }), title: fightRow.titleAtStake });
        else events.push({ key: 'titleDefended', label: fill(ev.titleDefended, { title: titleLabel }), title: fightRow.titleAtStake });
      } else if (out === 'win') {
        events.push({ key: 'titleWon', label: fill(ev.titleWon, { title: titleLabel }), title: fightRow.titleAtStake });
      }
    }
    // 怪我（重さの言い方だけ。部位・傷病名は出さない）
    for (const hurt of st.history.injuries) {
      if (hurt.term !== term) continue;
      const def = u().find(config.injury.severity, hurt.severity);
      events.push({ key: 'injury', label: def ? def.label : hurt.severity, severity: hurt.severity });
    }
    // ドパゾーン（その期のスピンの初めに決まり、次のスピンまで変わらない）
    if (st.zone && st.zone.active) events.push({ key: 'zone', label: ev.zone });
    // 劣化（その期の終わりに引いた）。M6 の T-606 で、能力が実際に下がった期だけにした（D-144 (11)。docs/api.md 7節 M6-8）
    if (outlook.declinedLastTerm(st, mode)) events.push({ key: 'declined', label: ev.declined });
    events.sort((a, b) => RECAP_ORDER.indexOf(a.key) - RECAP_ORDER.indexOf(b.key));

    const termLabel = Dopa.career.termLabelOf(term);
    return {
      term,
      termLabel,
      label: fill(o.recapTitle, { term: termLabel }),
      total: { before, after, delta: after - before },
      top,
      fight,
      rank,
      events,
    };
  };

  Dopa.outlook = outlook;
})(typeof globalThis !== 'undefined' ? globalThis : this);
