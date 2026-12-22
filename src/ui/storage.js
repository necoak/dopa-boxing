'use strict';
// 保存の読み書き（T-302。docs/api.md 8節「保存の読み書き」）。Dopa.ui.storage。
// **localStorage に触るのは、画面の側のこのファイルだけ**（取り出すこと〔window.localStorage を読むこと〕も含む）。
// ほかの src/ui/ のファイル（進行 game.js も、画面も）は Dopa.ui.storage を通す。DOM に触らない（node からも読める。tests/build/storage.test.js）。
//
//   Dopa.ui.storage.load() -> { records, broken, ok }              dopaken.v1 を読む
//   Dopa.ui.storage.add(record) -> 'saved' | 'seed' | 'failed'     1件足して書く
//   Dopa.ui.storage.remove(id) -> boolean                          その id の記録を消して書く。書けたら true
//   Dopa.ui.storage.readLast() -> last | null                      dopaken.v1.last を読む（使うのは T-309）
//   Dopa.ui.storage.writeLast(last) -> 'saved' | 'seed' | 'failed' dopaken.v1.last に書く（使うのは T-309）
//   Dopa.ui.storage.readSound() -> 'on' | 'off' | null             dopaken.v1.sound を読む（音と振動の設定。T-403。使うのは Dopa.ui.sound）
//   Dopa.ui.storage.writeSound(value) -> 'saved' | 'seed' | 'failed' dopaken.v1.sound に書く（T-403）
//   Dopa.ui.storage.create(backend, opts) -> 上の7つの口を持つ入れ物（テストと、ページの入れ物を作るため）
//   Dopa.ui.storage.kind() -> 'local' | 'memory' | 'seed'          ページの入れ物がいま何を backend にしているか（D-089）
//   Dopa.ui.storage.cleanLast(last) -> last | null                 last の形が正しければその写し、違えば null（T-309。
//                                                                  readLast・writeLast と同じ検査。進行の game.beginLast が使う。読み書きはしない。
//                                                                  前のモード〔easy〕は接待〔veryEasy〕に読み替えた写し。T-612）
//
// ページの入れ物（Dopa.ui.storage）が読み書きする先は URL の引数で決める（D-089。docs/decisions.md）
//   - URL に ?seed=・?screen=・?preset=・?selftest のどれも付かない本物の起動だけが、本物の localStorage を読み書きする（'local'）
//   - ?screen=・?preset=・?selftest のときは、そのページの中だけの入れ物（メモリ。閉じれば消える）を backend にする（'memory'）。
//     ページの中の流れ（引退→保存→タイトルから名鑑・先輩選択に出る）はそのまま動き、本物の保存は読みも書きもしない
//   - ?seed= のシードが使われるときは、本物を読まず（0人として遊ぶ。load は { records: [], broken: 0, ok: true }）、書かない
//     （noSave。add・writeLast・writeSound は 'seed'。readSound は null）。?screen= などが一緒でも同じ（'seed'）
//   - ?seed= が付いていても整数として読めない（シードが使われない）ときは 'memory'（本物には触らない）
//
// backend：getItem・setItem・removeItem を持つもの（localStorage と同じ形）。null（や形の違うもの）なら「使えない」。
// opts：{ noSave }。真なら書かない（add・writeLast が 'seed'）。関数なら、書くたびに呼んで真偽を見る
//       （ページの入れ物は ?seed= のシードが使われるときに真。起動のあとで URL の引数が読まれるので、そのつど見る）。
//
// 決まり（docs/api.md 8節。読み書きする先は上の D-089 が 8節より優先）
//   - 読み書きは全部 try/catch に包む。どの口も例外を外へ出さず、console.error も出さない（使えなくても遊べる。CLAUDE.md）
//   - load：使えない・読みで例外なら { records: [], broken: 0, ok: false }。読めたら Dopa.save.parse の結果に ok: true。
//     broken が1以上なら、元の文字列を dopaken.v1.bak に写す（前の控えは上書き。写せなくても読めた記録で続ける）。
//     読むだけでは dopaken.v1 を書き換えない
//   - add：noSave なら 'seed'。load が使えなければ 'failed'。同じ id がもうあれば書かずに 'saved'（二重に保存しない）。
//     なければ読めた記録の末尾に足して Dopa.save.serialize で書く（読めなかった記録はここで落ちる）。
//     上限 config.storage.maxBoxers を超えても書く。書き込みで例外（容量の超過を含む）なら 'failed'
//   - remove：load して、その id を除いた記録を書く。noSave でも消す（消すのはプレイヤーが名鑑で選んだこと）
//   - readLast：JSON として読み、last の形が正しいときだけ返す（写し）。ほかは null
//   - writeLast：noSave なら 'seed'。形が正しくなければ書かずに 'failed'
//   - readSound：保存の中身は文字の 'on' か 'off'（JSON にしない）。それ以外（ない・ほかの値・使えない・例外）は null
//     （Dopa.ui.sound は null なら config.sound.initial を使う。docs/api.md 8節「音と振動の設定」）
//   - writeSound：noSave なら 'seed'。'on'・'off' でなければ書かずに 'failed'。書けたら 'saved'、使えない・例外なら 'failed'
//   last の形：{ mode, name, style, weightClass, gym, seniors }（docs/api.md 8節。キーの正しさは config で見る）
// キーの名前は config.storage（key・lastKey・backupKey・soundKey）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function keys() {
    return Dopa.config.storage;
  }

  function usable(backend) {
    return !!backend && typeof backend === 'object' && typeof backend.getItem === 'function' && typeof backend.setItem === 'function';
  }

  function hasKey(list, key) {
    for (const x of list || []) if (x && x.key === key) return true;
    return false;
  }

  // 前のモードのキー（config.legacyModes）なら、その replacedBy。ほかはそのまま（M6 の T-612。docs/api.md 7節 M6-1）。
  // エンジンの読み替え（Dopa.util.resolveMode）は画面から使えない口なので（K5）、api.md の約束どおり config.legacyModes を引く
  function replacedMode(key) {
    if (hasKey(Dopa.config.modes, key)) return key;
    for (const x of Dopa.config.legacyModes || []) if (x && x.key === key) return x.replacedBy;
    return key;
  }

  // last の形が正しければ、その写し（決まった項目だけ）。違えば null。
  // mode は、キーの検査の前に前のモード（config.legacyModes の replacedBy）を読み替える（M6 の T-612。docs/api.md 7節 M6-1。
  // 前の接待 easy が残っていれば接待 veryEasy で始める）
  function cleanLast(last) {
    const config = Dopa.config;
    if (!last || typeof last !== 'object' || Array.isArray(last)) return null;
    const mode = replacedMode(last.mode);
    if (!hasKey(config.modes, mode)) return null;
    if (typeof last.name !== 'string' || !last.name || Array.from(last.name).length > config.create.nameMaxLength) return null;
    if (!hasKey(config.styles, last.style)) return null;
    if (!hasKey(config.weightClasses, last.weightClass)) return null;
    if (!hasKey(config.gyms, last.gym)) return null;
    if (!Array.isArray(last.seniors) || last.seniors.length > config.seniors.max) return null;
    for (const id of last.seniors) if (typeof id !== 'string' || !id) return null;
    return { mode: mode, name: last.name, style: last.style, weightClass: last.weightClass, gym: last.gym, seniors: last.seniors.slice() };
  }

  function create(backend, opts) {
    const o = opts || {};
    const noSave = () => {
      try {
        return typeof o.noSave === 'function' ? !!o.noSave() : !!o.noSave;
      } catch (e) {
        return false;
      }
    };

    // 1つのキーを読む。{ ok, value }（使えない・例外なら ok: false。ないキーは value: null）
    function read(key) {
      try {
        if (!usable(backend)) return { ok: false, value: null };
        const value = backend.getItem(key);
        return { ok: true, value: typeof value === 'string' ? value : null };
      } catch (e) {
        return { ok: false, value: null };
      }
    }

    // 1つのキーに書く。書けたら true（使えない・例外〔容量の超過を含む〕なら false）
    function write(key, text) {
      try {
        if (!usable(backend)) return false;
        backend.setItem(key, text);
        return true;
      } catch (e) {
        return false;
      }
    }

    function load() {
      try {
        const got = read(keys().key);
        if (!got.ok) return { records: [], broken: 0, ok: false };
        const parsed = Dopa.save.parse(got.value);
        const records = Array.isArray(parsed.records) ? parsed.records : [];
        const broken = parsed.broken || 0;
        // 読めない記録があれば、元の文字列を控えに写す（前の控えは上書き。写せなくても読めた記録で続ける）
        if (broken > 0 && got.value !== null) write(keys().backupKey, got.value);
        return { records: records, broken: broken, ok: true };
      } catch (e) {
        return { records: [], broken: 0, ok: false };
      }
    }

    function add(record) {
      try {
        if (noSave()) return 'seed';
        if (!record || typeof record !== 'object' || typeof record.id !== 'string' || !record.id) return 'failed';
        const cur = load();
        if (!cur.ok) return 'failed';
        for (const r of cur.records) if (r && r.id === record.id) return 'saved';
        // 上限（config.storage.maxBoxers）を超えても書く（名鑑の上限の知らせで削除を促す）
        return write(keys().key, Dopa.save.serialize(cur.records.concat([record]))) ? 'saved' : 'failed';
      } catch (e) {
        return 'failed';
      }
    }

    function remove(id) {
      try {
        const cur = load();
        if (!cur.ok) return false;
        const rest = cur.records.filter((r) => !(r && r.id === id));
        return write(keys().key, Dopa.save.serialize(rest));
      } catch (e) {
        return false;
      }
    }

    function readLast() {
      try {
        const got = read(keys().lastKey);
        if (!got.ok || got.value === null) return null;
        return cleanLast(JSON.parse(got.value));
      } catch (e) {
        return null;
      }
    }

    function writeLast(last) {
      try {
        if (noSave()) return 'seed';
        const clean = cleanLast(last);
        if (!clean) return 'failed';
        return write(keys().lastKey, JSON.stringify(clean)) ? 'saved' : 'failed';
      } catch (e) {
        return 'failed';
      }
    }

    // 音と振動の設定（T-403）。値は文字の 'on'・'off'（config.sound.states のキー）
    const SOUND_VALUES = ['on', 'off'];

    function readSound() {
      try {
        const got = read(keys().soundKey);
        if (!got.ok || got.value === null) return null;
        return SOUND_VALUES.indexOf(got.value) >= 0 ? got.value : null;
      } catch (e) {
        return null;
      }
    }

    function writeSound(value) {
      try {
        if (noSave()) return 'seed';
        if (SOUND_VALUES.indexOf(value) < 0) return 'failed';
        return write(keys().soundKey, value) ? 'saved' : 'failed';
      } catch (e) {
        return 'failed';
      }
    }

    return {
      load: load,
      add: add,
      remove: remove,
      readLast: readLast,
      writeLast: writeLast,
      readSound: readSound,
      writeSound: writeSound,
      create: create,
    };
  }

  // ページの localStorage を backend にした入れ物。localStorage を取り出すこと自体も try/catch に包む
  // （設定によっては取り出すだけで例外を投げるブラウザがある）。取り出しはそのつど行う（使えなければ、その読み書きが失敗になる）
  function pageStorage() {
    try {
      const s = global.localStorage;
      return usable(s) ? s : null;
    } catch (e) {
      return null;
    }
  }
  const localBackend = {
    getItem: (key) => {
      const s = pageStorage();
      if (!s) throw new Error('localStorage が使えません');
      return s.getItem(key);
    },
    setItem: (key, value) => {
      const s = pageStorage();
      if (!s) throw new Error('localStorage が使えません');
      s.setItem(key, value);
    },
    removeItem: (key) => {
      const s = pageStorage();
      if (!s) throw new Error('localStorage が使えません');
      s.removeItem(key);
    },
  };

  // そのページの中だけの入れ物（メモリ。閉じれば消える）。localStorage と同じ形
  function memoryBackend() {
    const map = new Map();
    return {
      getItem: (key) => (map.has(String(key)) ? map.get(String(key)) : null),
      setItem: (key, value) => {
        map.set(String(key), String(value));
      },
      removeItem: (key) => {
        map.delete(String(key));
      },
    };
  }

  // URL の引数。起動（src/ui/app.js の start）が読んだ Dopa.ui.params を使う。まだ読まれていなければ location から同じ形で読む
  function pageParams() {
    if (ui.params && typeof ui.params === 'object') return ui.params;
    try {
      const q = new global.URLSearchParams(global.location ? global.location.search : '');
      return { screen: q.get('screen'), preset: q.get('preset'), seed: q.get('seed'), name: q.get('name'), selftest: q.has('selftest') };
    } catch (e) {
      return {};
    }
  }

  // ?seed= のシードが使われるとき（docs/api.md 9節「画面の進行」のシードの決まりで整数として読めたとき。Dopa.ui.game.fixedSeed）
  function seedUsed() {
    try {
      return !!(ui.game && typeof ui.game.fixedSeed === 'function' && ui.game.fixedSeed() !== null);
    } catch (e) {
      return false;
    }
  }

  // ページの入れ物の backend の選び方（D-089。そのつど見る。起動のあとで URL の引数が読まれるため）
  //   'seed'   : ?seed= のシードが使われる。メモリの入れ物＋noSave（書かないので、いつも0人として読む。本物を読まない）
  //   'memory' : ?screen=・?preset=・?selftest のどれか（または ?seed= が付いていても整数として読めない）。メモリの入れ物
  //   'local'  : URL にそのどれも付かない本物の起動だけ。本物の localStorage
  // ?seed= と ?screen= などが一緒なら 'seed'（メモリの入れ物＋noSave＋本物を読まない。両方の決まりを当てる）
  function kind() {
    const p = pageParams() || {};
    if (seedUsed()) return 'seed';
    const has = (v) => v !== null && v !== undefined;
    if (has(p.screen) || has(p.preset) || p.selftest || has(p.seed)) return 'memory';
    return 'local';
  }

  // メモリの入れ物はページに1つ（ページの中の流れ：引退→保存→タイトルから名鑑・先輩選択に出る、を往復させる）
  const pageMemory = memoryBackend();
  const pageBackend = {
    getItem: (key) => (kind() === 'local' ? localBackend : pageMemory).getItem(key),
    setItem: (key, value) => (kind() === 'local' ? localBackend : pageMemory).setItem(key, value),
    removeItem: (key) => (kind() === 'local' ? localBackend : pageMemory).removeItem(key),
  };

  ui.storage = create(pageBackend, { noSave: () => kind() === 'seed' });
  // いまの backend の選び方（'local'・'memory'・'seed'）。テストと自己テストが見る
  ui.storage.kind = kind;
  // last の形の検査（T-309）。readLast・writeLast と同じもの。読み書きはしない（game.beginLast が「形が違う」を見る）
  ui.storage.cleanLast = function (last) {
    try {
      return cleanLast(last);
    } catch (e) {
      return null;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
