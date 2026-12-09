'use strict';
// 画面の直接表示と見本（T-201・T-208）。?screen=名前&preset=見本（docs/api.md 9節）。
// 見本は作り物の state ではなく、本物のエンジンをシードごとに自動で進めて、その画面に来たところで止めて作る。
// シードは 1（?seed= があればその値）から順に試す。エンジンの数値が変わっても、同じ形の画面が見つかる。
// 名鑑と先輩の見本も、自動で遊んで引退させた本物の記録を使う。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const session = ui.session;

  const MAX_SEEDS = 400;
  const MAX_STEPS = 220;
  // ?name=long のときの8文字の名前（名前の折れの確認。架空）
  const LONG_NAME = 'ドパドパ拳太郎丸';

  function options() {
    const p = ui.params();
    return { name: p.get('name') === 'long' ? LONG_NAME : '' };
  }

  // 設定の段階を決まった選び方で進める。stopAt の phase に来たら止める
  function setup(seed, o) {
    const opt = o || {};
    let st = Dopa.engine.create({ seed, mode: opt.mode || 'normal', saved: opt.saved || [] });
    const apply = (a) => {
      const r = Dopa.engine.apply(st, a);
      st = r.state;
      return r.events;
    };
    const steps = [
      () => apply({ type: 'chooseMode', mode: opt.mode || 'normal' }),
      () => apply({ type: 'createBoxer', name: opt.name || options().name, style: opt.style || 'fighter' }),
      () => apply({ type: 'next' }),
      () => {
        const v = Dopa.engine.view(st);
        const fit = v.choices.find((c) => c.fit) || v.choices[0];
        apply({ type: 'chooseWeightClass', weightClass: fit.key });
      },
      () => apply({ type: 'chooseSeniors', ids: opt.seniorIds || [] }),
      () => {
        const v = Dopa.engine.view(st);
        const want = opt.gym ? v.choices.find((c) => c.key === opt.gym) : null;
        apply({ type: 'chooseGym', gym: (want || v.choices[0]).key });
      },
    ];
    for (const step of steps) {
      if (opt.stopAt && st.phase === opt.stopAt) break;
      step();
    }
    return st;
  }

  // 自動で1手進める（止まる画面はそれぞれの決まった答えで閉じる）
  function autoAction(st, policy) {
    const p = policy || {};
    const v = Dopa.engine.view(st);
    switch (st.phase) {
      case 'term':
        return { type: 'spin' };
      case 'rankAnnounce':
      case 'promote':
      case 'milestone':
      case 'injury':
        return { type: 'next' };
      case 'proTest':
        return v.current && v.current.ask ? { type: 'answer', yes: p.retake !== false } : { type: 'next' };
      case 'transfer':
        return { type: 'answer', yes: !!p.transfer };
      case 'advice':
        return { type: 'answer', yes: !!p.adviceYes };
      case 'titleChoice': {
        const keys = v.choices.map((c) => c.key);
        const want = (p.title || ['defend']).find((k) => keys.indexOf(k) >= 0);
        return { type: 'titleAction', choice: want || 'defend' };
      }
      case 'classChange':
        return { type: 'cancel' };
      default:
        return null;
    }
  }

  // 条件に合う state を探す。found(st, events, lastSpinEvents) が true になったところで止める
  function reach(found, o) {
    const opt = o || {};
    const base = session.seed !== null ? session.seed : 1;
    for (let i = 0; i < (opt.maxSeeds || MAX_SEEDS); i += 1) {
      const seed = base + i;
      let st = setup(seed, opt);
      let events = [];
      let spinEvents = [];
      if (found(st, events, spinEvents)) return { state: st, termEvents: spinEvents };
      for (let n = 0; n < MAX_STEPS; n += 1) {
        const a = autoAction(st, opt.policy);
        if (!a) break;
        const r = Dopa.engine.apply(st, a);
        st = r.state;
        events = r.events;
        if (a.type === 'spin') spinEvents = r.events;
        if (found(st, events, spinEvents)) return { state: st, termEvents: spinEvents };
        if (st.phase === 'result') break;
      }
    }
    return null;
  }
  ui.reach = reach;

  // 名鑑と先輩の見本：自動で遊んで引退した選手の記録（王座経験者を1人以上含める）
  let sampleCache = null;
  function sampleRecords() {
    if (sampleCache) return sampleCache.map((r) => Object.assign({}, r));
    const out = [];
    let champion = false;
    const base = 101;
    for (let seed = base; seed < base + 300 && (out.length < 6 || !champion); seed += 1) {
      const styles = ['fighter', 'boxer', 'boxerFighter'];
      const got = reach((st) => st.phase === 'result', {
        maxSeeds: 1,
        style: styles[seed % 3],
        policy: { title: seed % 2 ? ['moveUp', 'defend'] : ['retire', 'defend'], adviceYes: seed % 3 === 0 },
      });
      if (!got) continue;
      const rec = Dopa.save.toRecord(got.state);
      if (!rec) continue;
      const isChamp = ['domestic', 'pacific', 'world'].indexOf(rec.bestTitle) >= 0;
      if (out.length >= 6 && !isChamp) continue;
      if (isChamp) champion = true;
      rec.createdOrder = out.length + 1;
      out.push(rec);
    }
    sampleCache = out;
    return out.map((r) => Object.assign({}, r));
  }
  ui.sampleRecords = sampleRecords;

  // 見本の一覧。build() は session を整え、見本が作れたら true を返す
  const presets = [];
  function def(screen, preset, build) {
    presets.push({ screen, preset, build });
  }

  function useState(got) {
    if (!got) return false;
    session.state = got.state;
    session.termEvents = got.termEvents || [];
    session.screen = null;
    return true;
  }
  const at = (phase, o) => (st) => st.phase === phase && (!o || !o.when || o.when(st));
  const front = (st) => (st.queue.length ? st.queue[0].data : {});
  const spinHas = (type) => (st, ev, spin) => spin.some((e) => e.type === type);

  // ---- 画面の側の画面 ----
  def('title', null, () => {
    session.saved = sampleRecords();
    session.last = { mode: 'normal', name: '', style: 'fighter' };
    session.state = null;
    session.screen = 'title';
    return true;
  });
  def('title', 'first', () => {
    session.saved = [];
    session.last = null;
    session.state = null;
    session.screen = 'title';
    return true;
  });
  def('howto', null, () => {
    session.state = null;
    session.screen = 'howto';
    return true;
  });
  def('roster', null, () => {
    session.saved = sampleRecords();
    session.state = null;
    session.screen = 'roster';
    return true;
  });
  def('roster', 'empty', () => {
    session.saved = [];
    session.state = null;
    session.screen = 'roster';
    return true;
  });

  // ---- 始めるまで ----
  const setupAt = (phase, o) => () => useState({ state: setup((session.seed !== null ? session.seed : 1), Object.assign({ stopAt: phase }, o || {})) });
  def('mode', null, setupAt('mode'));
  def('create', null, setupAt('create'));
  def('created', null, setupAt('created'));
  def('created', 'genius', () => useState(reach(at('created', { when: (st) => st.boxer.genius }), { stopAt: 'created' })));
  def('weightClass', null, setupAt('weightClass'));
  def('seniors', null, () => {
    session.saved = sampleRecords();
    session.draft = { seniors: session.saved.slice(0, 2).map((r) => r.id) };
    return setupAt('seniors', { saved: session.saved })();
  });
  def('seniors', 'empty', setupAt('seniors'));
  def('gym', null, setupAt('gym'));
  def('gym', 'confirm', () => {
    const ok = useState(reach(at('gym', { when: (st) => Dopa.engine.view(st).choices.some((c) => c.needsConfirm) }), { stopAt: 'gym' }));
    if (ok) session.draft.gym = Dopa.engine.view(session.state).choices.find((c) => c.needsConfirm).key;
    return ok;
  });

  // ---- 練習と試合 ----
  def('play', null, () => useState(reach((st, ev, spin) => st.phase === 'term' && st.career.classKey !== 'highschool' && spin.some((e) => e.type === 'fightResult' && e.record))));
  def('play', 'start', () => useState(reach((st) => st.phase === 'term' && st.spins === 0)));
  def('play', 'amateur', () => useState(reach((st, ev, spin) => st.phase === 'term' && st.career.classKey === 'highschool' && spin.length > 0)));
  def('play', 'zone', () => useState(reach((st, ev, spin) => st.phase === 'term' && st.zone.active && spin.some((e) => e.type === 'zoneEnter'))));
  def('play', 'buried', () => useState(reach((st, ev, spin) => st.phase === 'term' && spin.some((e) => e.type === 'fightResult' && e.reason === 'buried'), { gym: 'rich' })));
  def('play', 'champion', () => useState(reach((st, ev, spin) => st.phase === 'term' && st.career.title && spin.some((e) => e.type === 'titleDefended'))));

  // ---- 止まる知らせ ----
  def('rankAnnounce', null, () => useState(reach(at('rankAnnounce'), { gym: 'town' })));
  def('rankAnnounce', 'buried', () => useState(reach(at('rankAnnounce', { when: (st) => front(st).rank === 'buried' }), { gym: 'rich' })));
  def('proTest', null, () => useState(reach(at('proTest', { when: (st) => front(st).passed && !front(st).exempt }))));
  def('proTest', 'exempt', () => useState(reach(at('proTest', { when: (st) => front(st).exempt }))));
  def('proTest', 'fail', () => useState(reach(at('proTest', { when: (st) => front(st).ask }))));
  def('promote', null, () => useState(reach(at('promote', { when: (st) => front(st).kind === 'class' }))));
  def('promote', 'ranked', () => useState(reach(at('promote', { when: (st) => front(st).kind === 'ranked' }))));
  def('promote', 'challenge', () => useState(reach(at('promote', { when: (st) => front(st).kind === 'challenge' }))));
  def('injury', null, () => useState(reach(at('injury'))));
  def('milestone', null, () => useState(reach(at('milestone'))));
  def('transfer', null, () => useState(reach(at('transfer'))));
  def('advice', null, () => useState(reach(at('advice', { when: (st) => !front(st).champion }), { policy: { title: ['defend'] } })));
  def('advice', 'champion', () => useState(reach(at('advice', { when: (st) => front(st).champion }), { policy: { title: ['defend'] } })));
  // 王座を獲った期（下の練習の画面に獲った試合が残る）
  def('titleChoice', null, () => useState(reach((st, ev, spin) => st.phase === 'titleChoice' && spin.some((e) => e.type === 'titleWon'))));
  def('titleChoice', 'retire', () => useState(reach(at('titleChoice', { when: (st) => Dopa.engine.view(st).choices.some((c) => c.key === 'retire') }))));
  def('classChange', null, () => useState(reach(at('classChange', { when: (st) => front(st).at === 'proDebut' }))));
  def('classChange', 'vacate', () => {
    const got = reach(at('titleChoice', { when: (st) => Dopa.engine.view(st).choices.some((c) => c.key === 'changeClass') }));
    if (!got) return false;
    const r = Dopa.engine.apply(got.state, { type: 'titleAction', choice: 'changeClass' });
    return useState({ state: r.state, termEvents: got.termEvents });
  });

  // ---- 結果 ----
  def('result', null, () => useState(reach(at('result', { when: (st) => st.ending === 'advised' }), { policy: { adviceYes: true } })));
  def('result', 'champion', () => useState(reach(at('result', { when: (st) => ['domestic', 'pacific', 'world'].indexOf(st.career.bestTitle) >= 0 && st.ending !== 'honorable' }), { policy: { title: ['moveUp', 'defend'] } })));
  def('result', 'honorable', () => useState(reach(at('result', { when: (st) => st.ending === 'honorable' }), { policy: { title: ['retire', 'defend'], adviceYes: true } })));
  def('result', 'doctorStop', () => useState(reach(at('result', { when: (st) => st.ending === 'doctorStop' }))));
  def('result', 'proTestFailed', () => useState(reach(at('result', { when: (st) => st.ending === 'proTestFailed' }), { policy: { retake: false } })));

  ui.listPresets = function () {
    return presets.filter((p) => p.preset).map((p) => ({ screen: p.screen, preset: p.preset }));
  };

  // ?screen= と ?preset= から画面を作る。作れたら true
  ui.preview = function (screen, preset) {
    const entry = presets.find((p) => p.screen === screen && p.preset === (preset || null));
    if (!entry) return false;
    session.armed = null;
    session.message = null;
    session.draft = {};
    return !!entry.build();
  };

  ui.hasPreview = function (screen, preset) {
    return presets.some((p) => p.screen === screen && p.preset === (preset || null));
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
