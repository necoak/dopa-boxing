'use strict';
// 選手作成（T-102）。Dopa.boxer。
// 企画書「選手作成」（プレイヤーが決めるもの／ファイトスタイル／体格と適性階級／初期能力／成長型／天才型）。
// プレイヤーが決めるのは名前とスタイルだけ。体格・初期能力・成長型・天才型は抽選。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const boxer = {};

  // おまかせの名前（造語の姓 + よくある名）。実在のボクサーや既存ゲームの登場人物と同じ名前にしない
  // （CLAUDE.md。tools/check.mjs が禁止語を検査する）
  const FAMILY = ['鉄火', '風間', '岩倉', '黒瀬', '天童', '轟', '雷堂', '氷室', '紅林', '白鷺', '剛田', '疾川', '虎丸', '狼谷', '静間'];
  const GIVEN = ['一真', '隼人', '拳正', '剛', '勇気', '大地', '誠', '海斗', '翔', '龍之介', '蓮', '武', '颯', '稜', '新'];

  boxer.randomName = function (rng) {
    return rng.pick(FAMILY) + rng.pick(GIVEN);
  };

  function gcd(a, b) {
    while (b) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a;
  }

  // 「おまかせ」ボタンに入れる名前（T-202 の E5。docs/api.md 3節 suggestName）。
  // randomName と同じ姓と名の組み合わせから、シードと n だけで決める。state の乱数は使わない
  // （ここで作る乱数は、シードから作った使い捨てのもの）。
  // 組み合わせ（姓 × 名）に通し番号を振り、番号 = (始まり + n × 歩幅) を組み合わせの数で割った余り にする。
  // 歩幅は組み合わせの数と互いに素なので、n が1周（組み合わせの数）するまで同じ名前は出ない。
  // とくに隣り合う n では必ず違う名前になる（姓の頭の字がどれも違うので、違う組み合わせは違う文字列）
  boxer.nameAt = function (seed, n) {
    const count = FAMILY.length * GIVEN.length;
    const k = Number.isInteger(n) && n >= 0 ? n : 0;
    const r = Dopa.rng.create(Dopa.rng.toSeed('suggestName:' + seed));
    const start = r.int(count);
    const steps = [];
    for (let s = 1; s < count; s += 1) if (gcd(s, count) === 1) steps.push(s);
    const step = steps.length ? r.pick(steps) : 1;
    const index = (start + ((k % count) * step) % count) % count;
    const name = FAMILY[Math.floor(index / GIVEN.length)] + GIVEN[index % GIVEN.length];
    return Array.from(name).slice(0, Dopa.config.create.nameMaxLength).join('');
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

    // 初期能力（企画書「初期能力」）：5〜25 でランダム。
    // base はスタイルの+5 と天才型の分を足す前の値（リーチの補正までは足す）。
    // スタイルの+5 と天才型の分は乱数を引かないので、compose で最後にまとめて足す
    // （足し算の順が変わるだけで、乱数を引く順と結果は M1.6 の前と同じ。T-172）
    const base = {};
    for (const key of config.abilityKeys) {
      base[key] = rng.between(config.create.initialAbility.min, config.create.initialAbility.max);
    }
    // リーチの補正：長いほどテクニック・ディフェンス、短いほどパンチ力・タフネスに +2〜4
    const rb = phys.reachBonus;
    let reachKind = 'even';
    if (offset >= rb.threshold) {
      reachKind = 'long';
      for (const key of rb.long) base[key] += rng.between(rb.min, rb.max);
    } else if (offset <= -rb.threshold) {
      reachKind = 'short';
      for (const key of rb.short) base[key] += rng.between(rb.min, rb.max);
    }

    // 成長型（企画書「成長型」）。プロテストまで伏せる
    const growthType = rng.weighted(config.growthTypes).key;

    // 天才型（企画書「天才型」）
    const genius = rng.chance(mode.geniusRate);
    const perks = [];
    if (genius) {
      // レア1つ。通常の特殊能力とマイナス能力の抽選はしない
      perks.push(rng.pick(config.perks.rare).key);
    } else {
      // 30% で通常（〇〇の才）1つ、10% でマイナス1つ。抽選は別々なので両方持つこともある
      if (rng.chance(config.create.startPerkRate)) perks.push(rng.pick(config.perks.talents).key);
      if (rng.chance(config.create.startMinusRate)) perks.push(rng.pick(config.perks.minus).key);
    }

    const abilities = boxer.compose(base, style.key, genius, mode);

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
      base,
      perks,
    };
  };

  // 初期能力の仕上げ（乱数を引かない）。base にスタイルの2能力の+5 と天才型の分を足し、
  // モードの上限で止める。back で戻ってスタイルやモードを決め直したときも、
  // 最後に引いた base にこれをかけ直す（D-061・D-065。スタイルの+5 は新しいスタイルに、
  // 天才型の分と上限は決め直したモードの値でかかる）
  boxer.compose = function (base, styleKey, genius, mode) {
    const config = Dopa.config;
    const style = boxer.style(styleKey);
    const abilities = {};
    for (const key of config.abilityKeys) abilities[key] = base[key];
    for (const key of style.bonus) abilities[key] += config.create.styleBonus;
    if (genius) {
      for (const key of config.abilityKeys) abilities[key] += mode.geniusBonus;
    }
    // 上限で止める（モードごとの上限は modes.abilityCap）
    for (const key of config.abilityKeys) {
      abilities[key] = Dopa.util.clamp(abilities[key], 0, mode.abilityCap);
    }
    return abilities;
  };

  Dopa.boxer = boxer;
})(typeof globalThis !== 'undefined' ? globalThis : this);
