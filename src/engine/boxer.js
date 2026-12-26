'use strict';
// 選手作成（T-102）。Dopa.boxer。
// 企画書「選手作成」（プレイヤーが決めるもの／ファイトスタイル／体格と適性階級／初期能力／成長型／天才型）。
// プレイヤーが決めるのは名前とスタイルだけ。体格・初期能力・成長型・天才型は抽選。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const boxer = {};

  // おまかせの名前（造語の姓 + よくある名）。実在のボクサーや既存ゲームの登場人物と同じ名前にしない
  // （CLAUDE.md。tools/check.mjs が禁止語を検査する）。姓と名の組で、有名な人物・作品の登場人物のフルネームが
  // できないようにする（M6 の T-605 で「剛田」を「豪坂」に替えた。「剛田」と「武」がそろうと有名な漫画の登場人物の
  // フルネームになるため。D-147。並びの位置は変えていないので、引く乱数は同じ）
  const FAMILY = ['鉄火', '風間', '岩倉', '黒瀬', '天童', '轟', '雷堂', '氷室', '紅林', '白鷺', '豪坂', '疾川', '虎丸', '狼谷', '静間'];
  const GIVEN = ['一真', '隼人', '拳正', '剛', '勇気', '大地', '誠', '海斗', '翔', '龍之介', '蓮', '武', '颯', '稜', '新'];

  boxer.randomName = function (rng) {
    return rng.pick(FAMILY) + rng.pick(GIVEN);
  };

  // 名前の候補の全部（姓 × 名。randomName が引くものと同じ組み合わせ）。同じ文字列は1つにする
  boxer.nameCandidates = function () {
    const out = [];
    const seen = {};
    for (const f of FAMILY) {
      for (const g of GIVEN) {
        const name = f + g;
        if (seen[name]) continue;
        seen[name] = true;
        out.push(name);
      }
    }
    return out;
  };

  // 「おまかせ」の名前（docs/api.md 3節の suggestName。T-202 の E5）。
  // 読むのは seed と n だけ。seed から作った専用の乱数で候補の並びを1度混ぜ、n 番目を返す。
  // 並びは候補の重なりのない並べ替えなので、n と n + 1 は必ず違う名前になる
  // （候補を一巡したら頭に戻る。一巡の継ぎ目でも、並びの最後と最初は別の名前）
  boxer.suggestName = function (seed, n) {
    const list = boxer.nameCandidates();
    const salt = Dopa.config.create.suggestNameSalt;
    const rng = Dopa.rng.create((Dopa.rng.toSeed(seed) ^ salt) >>> 0);
    const order = rng.shuffle(list);
    const num = Number(n);
    const k = Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
    return Array.from(order[k % order.length]).slice(0, Dopa.config.create.nameMaxLength).join('');
  };

  // 名前を整える。全角8文字まで、制御文字は落とす（企画書「プレイヤーが決めるもの」）
  boxer.cleanName = function (name, rng) {
    let text = typeof name === 'string' ? name : '';
    // eslint-disable-next-line no-control-regex
    text = text.replace(/[\u0000-\u001f\u007f\u0080-\u009f]/g, '').trim();
    if (!text) return boxer.randomName(rng);
    const max = Dopa.config.create.nameMaxLength;
    return Array.from(text).slice(0, max).join('');
  };

  boxer.style = function (key) {
    return Dopa.util.find(Dopa.config.styles, key) || Dopa.config.styles[0];
  };

  // 体格・初期能力・成長型・天才型・始めから持つ特殊能力の抽選。
  // mode は config.modes の1つ。rng は Dopa.rng.create() で作ったもの
  boxer.roll = function (rng, options) {
    const config = Dopa.config;
    const mode = options.mode;
    const style = boxer.style(options.style);
    const phys = config.physique;

    // 体格（企画書「体格と適性階級」）
    const height = rng.between(phys.height.min, phys.height.max);
    const offset = rng.between(phys.reachOffset.min, phys.reachOffset.max);
    const reach = height + offset;
    const fitClasses = Dopa.weight.fitClasses(height);

    // 初期能力（企画書「初期能力」）：5〜25 でランダム
    const abilities = {};
    for (const key of config.abilityKeys) {
      abilities[key] = rng.between(config.create.initialAbility.min, config.create.initialAbility.max);
    }
    // スタイルごとの2能力に +5
    for (const key of style.bonus) abilities[key] += config.create.styleBonus;
    // リーチの補正：長いほどテクニック・ディフェンス、短いほどパンチ力・タフネスに +2〜4
    const rb = phys.reachBonus;
    let reachKind = 'even';
    if (offset >= rb.threshold) {
      reachKind = 'long';
      for (const key of rb.long) abilities[key] += rng.between(rb.min, rb.max);
    } else if (offset <= -rb.threshold) {
      reachKind = 'short';
      for (const key of rb.short) abilities[key] += rng.between(rb.min, rb.max);
    }

    // 成長型（企画書「成長型」）。プロテストまで伏せる
    const growthType = rng.weighted(config.growthTypes).key;

    // 天才型（企画書「天才型」）
    const genius = rng.chance(mode.geniusRate);
    const perks = [];
    if (genius) {
      for (const key of config.abilityKeys) abilities[key] += mode.geniusBonus;
      // レア1つ。通常の特殊能力とマイナス能力の抽選はしない
      perks.push(rng.pick(config.perks.rare).key);
    } else {
      // 30% で通常（〇〇の才）1つ、10% でマイナス1つ。抽選は別々なので両方持つこともある
      if (rng.chance(config.create.startPerkRate)) perks.push(rng.pick(config.perks.talents).key);
      if (rng.chance(config.create.startMinusRate)) perks.push(rng.pick(config.perks.minus).key);
    }

    // 全体の上限で止める（モードごとの上限は M6 の T-603 で消した。能力ごとの上限は素質の天井）
    for (const key of config.abilityKeys) {
      abilities[key] = Dopa.util.clamp(abilities[key], 0, config.abilityCap);
    }

    return {
      name: boxer.cleanName(options.name, rng),
      style: style.key,
      height,
      reach,
      reachKind,
      fitClasses,
      growthType,
      genius,
      abilities,
      perks,
    };
  };

  // =========================================================================
  // 素質の天井（企画書3節。docs/api.md 7節 M6-2。T-603）
  // =========================================================================

  // 能力の帯（'strong' / 'normal' / 'weakish' / 'weak'）。スタイルと能力で決まる
  boxer.bandOf = function (styleKey, key) {
    const by = Dopa.config.ceilings.byStyle[boxer.style(styleKey).key];
    return (by && by[key]) || 'normal';
  };

  // 素の天井を7つ引く。本の乱数は使わず、シードから作る別の流れ（seed ^ salt）で引く（D-144・指紋の決まり d）。
  // 帯の抽選 ＋ 成長型 ＋ 天才型（モードごと）＋ モードの補正。〇〇の才の +5 は入れない。
  // 上限は config.abilityCap、下限は初期の能力（abilities）
  boxer.rollCeilings = function (seed, options) {
    const config = Dopa.config;
    const cc = config.ceilings;
    const mode = options.mode;
    const rng = Dopa.rng.create((Dopa.rng.toSeed(seed) ^ cc.salt) >>> 0);
    const out = {};
    for (const key of config.abilityKeys) {
      const band = cc.bands[boxer.bandOf(options.style, key)];
      let v = rng.between(band[0], band[1]);
      v += cc.growthType[options.growthType] || 0;
      if (options.genius) v += mode.ceilingGenius || 0;
      v += mode.ceilingOffset || 0;
      const floor = options.abilities ? Math.ceil(options.abilities[key]) : 0;
      out[key] = Dopa.util.clamp(v, Math.min(floor, config.abilityCap), config.abilityCap);
    }
    return out;
  };

  // 判定と画面に使う天井＝素の天井＋持っている〇〇の才の +5（上限 config.abilityCap）。
  // 天井を持たない state（M6 の前の形）は config.abilityCap
  boxer.ceilingOf = function (st, key) {
    const config = Dopa.config;
    if (!st.boxer || !st.boxer.ceilings || st.boxer.ceilings[key] === undefined) return config.abilityCap;
    let v = st.boxer.ceilings[key];
    const talent = config.perks.talents.find((t) => t.ability === key);
    if (talent && (st.perks || []).indexOf(talent.key) >= 0) v += config.ceilings.talent;
    return Math.min(v, config.abilityCap);
  };

  // 天井までの残り。着いていれば（MAX）0。能力は小数の足し算なので、残りがごくわずか（config.ceilings.eps 未満）なら着いたとみなす（D-198 (4)）。
  // 「着いたか」の判定はここだけ：リールの伸び0と atCeiling、あふれの行き先、試合の伸び、view の MAX の印（atCeiling・potential.max）が使う
  boxer.roomOf = function (st, key) {
    const r = boxer.ceilingOf(st, key) - st.abilities[key];
    return r < Dopa.config.ceilings.eps ? 0 : r;
  };

  // 天井が分かる条件（企画書3節。docs/api.md 7節 E48。T-705）。境は config.ceilings.reveal。小数のまま比べる。
  // early は、残りの境を替えるジムの行（科学ジムの reveal。E55。M7 の T-721）
  function revealed(st, key, early) {
    const { within, from } = { ...Dopa.config.ceilings.reveal, ...early };
    return boxer.roomOf(st, key) <= within || st.abilities[key] >= from;
  }

  // 天井が分かった印（能力のキー → 分かったときの state.spins）を付ける。操作 spin の終わりにだけ呼ぶ。
  // 入れ物 state.boxer.ceilingSeen は最初の1つが分かったときに作る。一度付けた印は消さない・書き換えない。
  // 境は、いまのジムに reveal があればそれを使う（E55。ここだけ。potentialOf は共通の境のまま）
  boxer.noteCeilings = function (st) {
    for (const key of Dopa.config.abilityKeys) {
      if (!revealed(st, key, Dopa.gym.get(st.gym.key).reveal)) continue;
      const seen = st.boxer.ceilingSeen || (st.boxer.ceilingSeen = {});
      if (seen[key] === undefined) seen[key] = st.spins;
    }
  };

  // view.abilities[].potential（E48）。分からないうちは null。印のない state でも、いま条件を満たせば分かった扱い（fresh は false）
  boxer.potentialOf = function (st, key) {
    const at = st.boxer && st.boxer.ceilingSeen ? st.boxer.ceilingSeen[key] : undefined;
    if (at === undefined && !revealed(st, key)) return null;
    return { rank: Dopa.util.ceilingRankOf(boxer.ceilingOf(st, key)), max: !boxer.roomOf(st, key), fresh: at === st.spins };
  };

  // 伸びの倍率（帯の倍率。練習と試合の伸びの両方にかける）
  boxer.growthRateOf = function (st, key) {
    if (!st.boxer) return 1;
    const r = Dopa.config.ceilings.rates[boxer.bandOf(st.boxer.style, key)];
    return r === undefined ? 1 : r;
  };

  Dopa.boxer = boxer;
})(typeof globalThis !== 'undefined' ? globalThis : this);
