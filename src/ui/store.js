'use strict';
// 保存の読み書き（T-302。docs/api.md 8節「M3 で足したもの」、docs/decisions.md D-098〜D-100）。
// localStorage にさわるのは、このファイルの Dopa.ui.store だけ（ほかの画面のファイルは localStorage を書かない）。
// ゲームのルールは持たない：名鑑の形は Dopa.save（parse・serialize）、キーは Dopa.config.storage から読む（ここにキーの文字を書かない）。
//
//   store.enabled()            この起動で読み書きするか。URL に ?seed=・?screen=・?sim があれば false。
//                              あわせて ?preset=・?selftest も false（dev-ui の定義「本物の保存を読み書きしない」。見本と自己テストは
//                              いつも ?screen= と一緒に開くので、api.md の3つと結果は同じ）
//   store.load()               起動のときに1回呼ぶ。{ records, status, broken, from }
//                              status：'ok' / 'off'（読み書きしない起動）/ 'unavailable'（使えない）/ 'broken'（本体に読めないデータ）
//                              from：'main'（本体）/ 'bak'（控え）/ 'none'（何も入っていない・読まない）
//   store.write(records)       名鑑を書く。{ ok, reason }。reason：null / 'off' / 'unavailable' / 'failed'（例外。容量超えを含む）
//                              本体に書けたら控えにも同じ文字列（控えだけ失敗しても ok）。起動で本体が読めなかったら、その起動のあいだ控えは書かない
//   store.readLast() / writeLast(last)   前回の設定（D-100。形が正しくなければ null）。使うのは T-307
//   store.readSound() / writeSound(on)   効果音（'on' / 'off'。既定は on）。画面は M4 の T-403
//   store.status               いまの状態（load の status。load の前は null）
//   store.stats                { readMs, writeMs, chars }：最後の読み込み・書き込みにかかった ms と、その文字数（e2e が読む）
//
// どの関数も例外を外へ出さない（localStorage を読むだけで例外になる環境を含む）。
//
// node から読むとき（tests/build/store.test.js、T-303 の qa）：エンジンを読み込んだ Dopa を入れた vm のコンテキストで
// このファイルを走らせ、Dopa.ui.createStore({ storage, search }) で別の store を作る。
//   storage：localStorage の形（getItem・setItem・removeItem）のもの、またはそれを返す関数（関数が例外を投げれば「使えない」）
//   search：URL の ? からあとの文字（または返す関数）。省くと ''（読み書きする起動）
//   config・save：省くと Dopa.config・Dopa.save
//
// 保存の知らせ（[data-store-notice]。T-302 の title・book、T-306 の result・savefull のあとの行き先も使う）
//   ui.storeNotice.kindOf(status)   load の status → 知らせの種類（'unavailable' → 'off'、'broken' → 'broken'、ほかは null）
//   ui.storeNotice.build(kind, text) <p class="store-notice" data-store-notice="kind" role="status"> を返す。
//                                   text を省くと下の TEXT[kind]。text は文字か、折れてよい所で分けた文字の配列（かたまりごとに折れる）
//   ui.storeNotice.TEXT             { off, broken, failed }（文字の配列）
//   ui.storeNotice.place(kind)      いま描いてある画面（#app）に知らせの1行を差し込む（T-306。savefull のあとの行き先）。
//                                   タイトルはメニューの先頭、ほかの画面は上の行（.screen-top）の下。同じ種類がもうあれば足さない

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 読み書きしない起動の URL の引数
  const QUIET_PARAMS = ['seed', 'screen', 'sim', 'preset', 'selftest'];

  function clock() {
    try {
      if (global.performance && typeof global.performance.now === 'function') return global.performance.now();
    } catch (e) {
      // 下へ
    }
    return Date.now();
  }

  // ? からあとの文字に、読み書きしない引数があるか（URLSearchParams を使わない：node の vm でも動くように）
  function quiet(search) {
    const text = String(search || '').replace(/^\?/, '');
    if (!text) return false;
    return text.split('&').some((part) => {
      let name = part.split('=')[0];
      try {
        name = decodeURIComponent(name.replace(/\+/g, ' '));
      } catch (e) {
        // そのまま
      }
      return QUIET_PARAMS.indexOf(name) >= 0;
    });
  }

  function keysOf(list) {
    return (list || []).map((x) => x && x.key);
  }

  function createStore(opts) {
    const o = opts || {};
    const conf = () => o.config || Dopa.config;
    const saveApi = () => o.save || Dopa.save;
    const keys = () => (conf() || {}).storage || {};

    // localStorage そのもの。読むだけで例外になる環境では null
    function area() {
      try {
        const s = typeof o.storage === 'function' ? o.storage() : o.storage;
        return s && typeof s.getItem === 'function' && typeof s.setItem === 'function' ? s : null;
      } catch (e) {
        return null;
      }
    }

    let on = null; // enabled() の答え（起動のあいだ変わらない）
    let lockBackup = false; // 起動で本体が読めなかったら、控えを書き換えない（D-099）

    const store = {
      status: null,
      stats: { readMs: null, writeMs: null, chars: 0 },

      enabled() {
        if (on === null) {
          let search = '';
          try {
            search = typeof o.search === 'function' ? o.search() : o.search || '';
          } catch (e) {
            search = '';
          }
          on = !quiet(search);
        }
        return on;
      },

      load() {
        if (!store.enabled()) {
          store.status = 'off';
          return { records: [], status: 'off', broken: 0, from: 'none' };
        }
        const started = clock();
        const done = (out, chars) => {
          store.status = out.status;
          store.stats.readMs = clock() - started;
          store.stats.chars = chars;
          return out;
        };
        const unavailable = () => done({ records: [], status: 'unavailable', broken: 0, from: 'none' }, 0);
        const s = area();
        if (!s) return unavailable();
        const k = keys();
        let main;
        try {
          main = s.getItem(k.key);
        } catch (e) {
          return unavailable();
        }
        // 何も入っていなければ、試しに書いて消す（書くと例外になる環境を「使えない」とみる）。入っていれば、そのまま触らない
        if (main === null || main === undefined) {
          try {
            s.setItem(k.key, '');
            s.removeItem(k.key);
          } catch (e) {
            return unavailable();
          }
          main = null;
        }
        let a;
        try {
          a = saveApi().parse(main);
        } catch (e) {
          a = { records: [], broken: 1 };
        }
        if (!a.broken) {
          return done({ records: a.records, status: 'ok', broken: 0, from: main ? 'main' : 'none' }, main ? main.length : 0);
        }
        // 本体に読めないデータがあった：控えも読み、控えが全部読めて件数が多ければ控え（D-099）
        lockBackup = true;
        let bak = null;
        try {
          bak = s.getItem(k.backupKey);
        } catch (e) {
          bak = null;
        }
        let b = { records: [], broken: 1 };
        if (typeof bak === 'string' && bak) {
          try {
            b = saveApi().parse(bak);
          } catch (e) {
            b = { records: [], broken: 1 };
          }
        }
        if (!b.broken && b.records.length > a.records.length) {
          return done({ records: b.records, status: 'broken', broken: a.broken, from: 'bak' }, bak.length);
        }
        return done({ records: a.records, status: 'broken', broken: a.broken, from: 'main' }, main ? main.length : 0);
      },

      write(records) {
        if (!store.enabled()) return { ok: false, reason: 'off' };
        if (store.status === 'unavailable') return { ok: false, reason: 'unavailable' };
        const s = area();
        if (!s) return { ok: false, reason: 'unavailable' };
        const started = clock();
        const k = keys();
        let text;
        try {
          text = saveApi().serialize(records || []);
          s.setItem(k.key, text);
        } catch (e) {
          store.stats.writeMs = clock() - started;
          return { ok: false, reason: 'failed' };
        }
        if (!lockBackup) {
          try {
            s.setItem(k.backupKey, text);
          } catch (e) {
            // 本体は書けたので ok（控えは前のまま）
          }
        }
        store.stats.writeMs = clock() - started;
        store.stats.chars = text.length;
        return { ok: true, reason: null };
      },

      readLast() {
        if (!store.enabled() || store.status === 'unavailable') return null;
        const s = area();
        if (!s) return null;
        try {
          return store.checkLast(JSON.parse(s.getItem(keys().lastKey)));
        } catch (e) {
          return null;
        }
      },

      writeLast(last) {
        if (!store.enabled()) return { ok: false, reason: 'off' };
        if (store.status === 'unavailable') return { ok: false, reason: 'unavailable' };
        const s = area();
        if (!s) return { ok: false, reason: 'unavailable' };
        try {
          const l = last || {};
          const row = { format: 1, mode: l.mode, name: l.name, style: l.style, weightClass: l.weightClass, gym: l.gym, seniors: Array.isArray(l.seniors) ? l.seniors.slice() : [] };
          s.setItem(keys().lastKey, JSON.stringify(row));
          return { ok: true, reason: null };
        } catch (e) {
          return { ok: false, reason: 'failed' };
        }
      },

      // 前回の設定の形を確かめる（D-100）。正しければ写しを、違えば null
      checkLast(v) {
        const c = conf() || {};
        if (!v || typeof v !== 'object' || Array.isArray(v) || v.format !== 1) return null;
        if (keysOf(c.modes).indexOf(v.mode) < 0) return null;
        if (keysOf(c.styles).indexOf(v.style) < 0) return null;
        if (keysOf(c.weightClasses).indexOf(v.weightClass) < 0) return null;
        if (keysOf(c.gyms).indexOf(v.gym) < 0) return null;
        const max = ((c.create || {}).nameMaxLength) || 0;
        if (typeof v.name !== 'string' || !v.name.trim() || Array.from(v.name).length > max) return null;
        const seniorsMax = ((c.seniors || {}).max) || 0;
        if (!Array.isArray(v.seniors) || v.seniors.length > seniorsMax || v.seniors.some((id) => typeof id !== 'string' || !id)) return null;
        return { format: 1, mode: v.mode, name: v.name, style: v.style, weightClass: v.weightClass, gym: v.gym, seniors: v.seniors.slice() };
      },

      readSound() {
        if (!store.enabled() || store.status === 'unavailable') return true;
        const s = area();
        if (!s) return true;
        try {
          return s.getItem(keys().soundKey) !== 'off';
        } catch (e) {
          return true;
        }
      },

      writeSound(value) {
        if (!store.enabled()) return { ok: false, reason: 'off' };
        if (store.status === 'unavailable') return { ok: false, reason: 'unavailable' };
        const s = area();
        if (!s) return { ok: false, reason: 'unavailable' };
        try {
          s.setItem(keys().soundKey, value ? 'on' : 'off');
          return { ok: true, reason: null };
        } catch (e) {
          return { ok: false, reason: 'failed' };
        }
      },
    };
    return store;
  }

  ui.createStore = createStore;

  // この起動の store（ブラウザの localStorage と URL）
  ui.store = createStore({
    storage: () => global.localStorage,
    search: () => (global.location ? global.location.search : ''),
  });

  // ---- 保存の知らせ（[data-store-notice]） ----
  const TEXT = {
    off: ['この端末では選手を保存できません', '（遊ぶことはできます）'],
    broken: ['保存データの一部が読めませんでした'],
    failed: ['保存できませんでした', '（名鑑は前のまま）'],
  };

  function build(kind, text) {
    const doc = global.document;
    const p = doc.createElement('p');
    p.className = 'store-notice';
    p.setAttribute('data-store-notice', kind);
    p.setAttribute('role', 'status');
    const chunks = text === undefined || text === null ? TEXT[kind] || [] : Array.isArray(text) ? text : [text];
    chunks.forEach((t) => {
      const s = doc.createElement('span');
      s.className = 'store-notice-chunk';
      s.textContent = t;
      p.appendChild(s);
    });
    return p;
  }

  function place(kind) {
    const doc = global.document;
    const root = doc ? doc.getElementById('app') : null;
    if (!root) return null;
    const had = root.querySelector('[data-store-notice="' + kind + '"]');
    if (had) return had;
    const node = build(kind);
    const menu = root.querySelector('.title-menu');
    const top = root.querySelector('.screen-top');
    if (menu) menu.insertBefore(node, menu.firstChild);
    else if (top && top.parentNode) top.parentNode.insertBefore(node, top.nextSibling);
    else (root.firstElementChild || root).insertBefore(node, (root.firstElementChild || root).firstChild);
    return node;
  }

  ui.storeNotice = {
    TEXT,
    kindOf: (status) => (status === 'unavailable' ? 'off' : status === 'broken' ? 'broken' : null),
    build,
    place,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
