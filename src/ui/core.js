'use strict';
// 画面の土台（T-201）。Dopa.ui の中心。
// - 部品を作る小道具（h、button）
// - 遊んでいる間の持ち物（session）：エンジンの state、最後の操作のイベント、画面だけの下書き
// - 操作を送る（dispatch）：Dopa.engine.apply に渡し、返ってきた state とイベントで描き直す
// - 画面の切り替え（render）：state.phase から画面を選ぶ。タイトル・遊び方・名鑑だけは画面の側で持つ
//
// UI はゲームのルールを持たない（CLAUDE.md）。確率や判定はエンジンが出した値（view と events）を描くだけ。
// docs/api.md の Dopa.engine.create / apply / view / actions と view の形だけを見て書く。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;

  // =========================================================================
  // 部品の小道具
  // =========================================================================

  // h('div', { class: 'x', text: '...', on: { click: fn }, data: { k: v }, attrs: { ... } }, 子...)
  function h(tag, props) {
    const el = doc.createElement(tag);
    const p = props || {};
    for (const key of Object.keys(p)) {
      const v = p[key];
      if (v === null || v === undefined || v === false) continue;
      if (key === 'class') el.className = Array.isArray(v) ? v.filter(Boolean).join(' ') : v;
      else if (key === 'text') el.textContent = String(v);
      else if (key === 'on') for (const ev of Object.keys(v)) el.addEventListener(ev, v[ev]);
      else if (key === 'data') for (const d of Object.keys(v)) el.setAttribute('data-' + d, String(v[d]));
      else if (key === 'attrs') for (const a of Object.keys(v)) el.setAttribute(a, String(v[a]));
      else if (key === 'style') el.setAttribute('style', v);
      else el[key] = v;
    }
    for (let i = 2; i < arguments.length; i += 1) append(el, arguments[i]);
    return el;
  }

  function append(el, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) {
      for (const c of child) append(el, c);
      return;
    }
    el.appendChild(typeof child === 'string' || typeof child === 'number' ? doc.createTextNode(String(child)) : child);
  }

  ui.h = h;

  // 割合（0〜1）を「25%」のように出す。1%未満で0でないときは「1%未満」
  ui.percent = function (rate) {
    if (rate === null || rate === undefined || !Number.isFinite(rate)) return '—';
    if (rate > 0 && rate < 0.01) return '1%未満';
    return Math.round(rate * 100) + '%';
  };

  // 倍率を「×1.15」のように出す
  ui.times = function (rate) {
    if (rate === null || rate === undefined || !Number.isFinite(rate)) return '—';
    return '×' + (Math.round(rate * 100) / 100).toFixed(2).replace(/0$/, '').replace(/\.$/, '');
  };

  ui.signed = function (n) {
    if (!n) return '±0';
    return (n > 0 ? '+' : '−') + Math.abs(n);
  };

  ui.find = function (list, key) {
    return (list || []).find((x) => x.key === key) || null;
  };

  // 戦績「12勝1敗0分 8KO」
  ui.recordText = function (rec) {
    if (!rec) return '';
    return rec.w + '勝' + rec.l + '敗' + rec.d + '分 ' + rec.ko + 'KO';
  };

  ui.styleLabel = function (key) {
    const s = ui.find(Dopa.config.styles, key);
    return s ? s.label : key;
  };

  ui.classLabel = function (key) {
    const c = ui.find(Dopa.config.weightClasses, key);
    return c ? c.label : key;
  };

  ui.perkInfo = function (key) {
    const def = Dopa.perk && Dopa.perk.get ? Dopa.perk.get(key) : null;
    return {
      key,
      label: def ? def.label : key,
      note: def ? def.note || '' : '',
      kind: Dopa.perk && Dopa.perk.kindOf ? Dopa.perk.kindOf(key) : 'unknown',
    };
  };

  ui.bestTitleLabel = function (key) {
    if (key === 'ranked') return '国内ランカー';
    const t = ui.find(Dopa.config.career.titles, key);
    return t ? t.label : 'ランカーに届かず';
  };

  // =========================================================================
  // ボタン。取り返せない選択は2回押し（企画書 V1）
  // =========================================================================
  // opts: { primary, onClick, confirm（2回押しにするときの2回目の文言）, key（2回押しの識別）, sub（2行目の小さな字）,
  //         disabled, action（data-action。自己テストが押すときの目印）, small }
  ui.button = function (label, opts) {
    const o = opts || {};
    const armed = !!(o.confirm && session.armed === o.key);
    const btn = h(
      'button',
      {
        type: 'button',
        class: [
          'btn',
          o.primary ? 'btn-primary' : 'btn-secondary',
          o.small ? 'btn-small' : null,
          armed ? 'btn-armed' : null,
          o.className || null,
        ],
        disabled: !!o.disabled,
        data: Object.assign({}, o.action ? { action: o.action } : {}, o.confirm ? { confirm: armed ? 'armed' : 'ready' } : {}),
      },
      h('span', { class: 'btn-label', text: armed ? o.confirm : label }),
      o.sub && !armed ? h('span', { class: 'btn-sub', text: o.sub }) : null
    );
    btn.addEventListener('click', () => {
      if (o.disabled) return;
      if (o.confirm && session.armed !== o.key) {
        session.armed = o.key;
        render();
        return;
      }
      session.armed = null;
      if (o.onClick) o.onClick();
    });
    return btn;
  };

  // =========================================================================
  // 遊んでいる間の持ち物
  // =========================================================================
  const session = {
    state: null, // エンジンの state（タイトルなどでは null）
    screen: 'title', // 画面の側で持つ画面（title / howto / roster）。null ならエンジンの phase で決める
    lastEvents: [], // 最後の操作で返ってきたイベント
    termEvents: [], // 最後の spin のイベント（練習の画面と、その上に出す知らせの下に描く）
    armed: null, // 2回押しの1回目を押したボタン
    draft: {}, // 画面だけの下書き（名前・スタイル・選んだ先輩など）
    saved: [], // 名鑑（M2 はメモリの中だけ。localStorage は M3 の T-302）
    savedIds: {}, // 名鑑に入れた選手（同じ選手を2回入れない）
    last: null, // 前回の設定（タイトルの「前回と同じ設定で」）
    seed: null, // ?seed= で固定したシード
    nextSeed: null, // 次の新しいプレイのシード
    params: null,
    rosterSort: 'evaluation',
    message: null, // 断られた操作などの一時的な知らせ
  };
  ui.session = session;

  function params() {
    try {
      return new global.URLSearchParams(global.location ? global.location.search : '');
    } catch (e) {
      return new global.URLSearchParams('');
    }
  }
  ui.params = params;

  // 新しいプレイのシード。?seed= があればそれ（このとき保存しない。docs/api.md 8節）
  function newSeed() {
    if (session.seed !== null) return session.seed;
    // シード付き乱数のための最初の種。エンジンの外（UI）なので Math.random を使ってよい
    return Math.floor(Math.random() * 2147483647) + 1;
  }
  ui.newSeed = newSeed;

  ui.view = function () {
    return session.state ? Dopa.engine.view(session.state) : null;
  };

  // 新しいプレイを始める（モード選択から）
  ui.startGame = function () {
    session.state = Dopa.engine.create({ seed: newSeed(), saved: session.saved.slice() });
    session.screen = null;
    session.lastEvents = [];
    session.termEvents = [];
    session.armed = null;
    session.message = null;
    session.draft = session.last ? Object.assign({}, session.last) : {};
    render();
  };

  ui.goTitle = function () {
    session.state = null;
    session.screen = 'title';
    session.armed = null;
    session.message = null;
    render();
  };

  ui.goScreen = function (name) {
    session.screen = name;
    session.armed = null;
    render();
  };

  // 操作を送る。断られたら state は変えず、知らせだけ出す
  function dispatch(action) {
    if (!session.state) return [];
    const r = Dopa.engine.apply(session.state, action);
    const rejected = r.events.find((e) => e.type === 'rejected');
    session.armed = null;
    session.lastEvents = r.events;
    if (rejected) {
      session.message = '今は選べません（' + rejected.reason + '）';
      render();
      return r.events;
    }
    session.message = null;
    session.state = r.state;
    // 練習の画面に出すのは最後の spin のイベント。知らせ（next・answer など）を閉じても残す。
    // 1期目が始まる前（ジムを選んだ直後）は前の期がない
    if (action.type === 'spin') session.termEvents = r.events;
    if (action.type === 'chooseGym') session.termEvents = [];
    onStateChanged(action);
    render();
    return r.events;
  }
  ui.dispatch = dispatch;

  // 引退して結果の画面に入ったら名鑑に入れる（M2 はメモリの中だけ）。前回の設定を覚える
  function onStateChanged(action) {
    const st = session.state;
    if (action.type === 'chooseGym' && st.boxer) {
      session.last = {
        mode: st.mode,
        name: session.draft.name || '',
        style: st.boxer.style,
        weightClass: st.boxer.weightClass,
        seniors: (st.seniors || []).map((s) => s.id),
        gym: st.gym.key,
      };
    }
    if (st.phase === 'result' && st.ending && !session.savedIds[st.boxer.id]) {
      const rec = Dopa.save.toRecord(st);
      session.savedIds[st.boxer.id] = true;
      if (rec) {
        rec.createdOrder = session.saved.length ? Math.max.apply(null, session.saved.map((r) => r.createdOrder || 0)) + 1 : 1;
        session.saved.push(rec);
      }
    }
  }

  // =========================================================================
  // 画面の切り替え
  // =========================================================================
  // 画面の登録。render(ctx) は { node, sheet } を返す。
  // sheet が true の画面は、練習の画面（play）の上に重ねて出す（止まる画面。1期の結果を下に残す）
  const screens = {};
  const screenOrder = [];
  ui.registerScreen = function (name, def) {
    if (!screens[name]) screenOrder.push(name);
    screens[name] = def;
  };
  ui.listScreens = () => screenOrder.slice();
  ui.screenDef = (name) => screens[name] || null;

  // phase → 画面の名前（docs/api.md 4節）
  const PHASE_SCREEN = { term: 'play' };

  ui.currentScreen = function () {
    if (session.screen) return session.screen;
    if (!session.state) return 'title';
    const p = session.state.phase;
    return PHASE_SCREEN[p] || p;
  };

  function render() {
    if (!doc) return;
    const root = doc.getElementById('app');
    if (!root) return;
    const name = ui.currentScreen();
    const def = screens[name];
    root.textContent = '';
    root.setAttribute('data-screen', name);
    if (!def) {
      root.appendChild(h('p', { class: 'missing', text: '画面がありません: ' + name }));
      return;
    }
    const view = ui.view();
    if (def.sheet) {
      // 練習の画面を下に描き、その上に知らせを重ねる。下の画面は押せない（inert）
      const base = screens.play.render(view);
      base.setAttribute('inert', '');
      base.setAttribute('aria-hidden', 'true');
      root.appendChild(base);
      root.appendChild(h('div', { class: 'sheet-backdrop' }, h('div', { class: 'sheet', attrs: { role: 'dialog' } }, def.render(view))));
    } else {
      root.appendChild(def.render(view));
    }
    if (session.message) root.appendChild(h('p', { class: 'toast', text: session.message }));
    if (global.scrollTo && session.lastRendered !== name) {
      try {
        global.scrollTo(0, 0);
      } catch (e) {
        // 測れない環境では何もしない
      }
    }
    session.lastRendered = name;
  }
  ui.render = render;

  // =========================================================================
  // 画面の形（ヘッダー・本文・下のボタン）
  // =========================================================================
  // opts: { title, back（戻るのとき押す関数）, body: [...], actions: [...], className }
  // いちばん下のボタンは主ボタン（企画書 V1）。actions の最後に置く
  ui.page = function (opts) {
    const o = opts || {};
    return h(
      'section',
      { class: ['screen', o.className || null] },
      o.title || o.back
        ? h(
            'header',
            { class: 'topbar' },
            o.back ? h('button', { type: 'button', class: 'back', text: '← 戻る', data: { action: 'back' }, on: { click: o.back } }) : null,
            o.title ? h('h1', { class: 'topbar-title', text: o.title }) : null
          )
        : null,
      h('div', { class: 'body' }, o.body || []),
      o.actions && o.actions.length ? h('footer', { class: 'actions' }, o.actions) : null
    );
  };

  // 知らせ（sheet）の形
  ui.sheetBody = function (opts) {
    const o = opts || {};
    return h(
      'div',
      { class: ['sheet-inner', o.className || null] },
      o.kicker ? h('p', { class: 'sheet-kicker', text: o.kicker }) : null,
      o.title ? h('h2', { class: 'sheet-title', text: o.title }) : null,
      h('div', { class: 'sheet-body' }, o.body || []),
      o.actions && o.actions.length ? h('div', { class: 'actions' }, o.actions) : null
    );
  };

  // 戻る（1期目が始まるまで。企画書「始めるまでの『戻る』」）
  ui.backAction = function () {
    const acts = Dopa.engine.actions(session.state);
    if (!acts.some((a) => a.type === 'back')) return null;
    return () => dispatch({ type: 'back' });
  };

  // =========================================================================
  // 起動のエラーを数える（tools/shot.mjs が html[data-boot-errors] と #boot-errors を読む）
  // =========================================================================
  ui.reportError = function (message) {
    if (!doc) return;
    const html = doc.documentElement;
    html.setAttribute('data-boot-errors', String(Number(html.getAttribute('data-boot-errors') || 0) + 1));
    let box = doc.getElementById('boot-errors');
    if (!box) {
      box = h('pre', { id: 'boot-errors', class: 'boot-errors' });
      (doc.body || html).appendChild(box);
    }
    box.textContent += String(message) + '\n';
  };
  if (global.addEventListener) {
    global.addEventListener('error', (e) => ui.reportError(e && e.message ? e.message : 'error'));
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
