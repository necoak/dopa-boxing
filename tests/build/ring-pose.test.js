'use strict';
// 試合の舞台（src/ui/ring.js。T-704）の形の表 POSE は、下の PLACES（腰・グローブ・足の場所と傾き）から、2本の骨の長さで関節の角度を
// 求めた数。本番の1枚を小さくするため、計算のコードは持たず、数だけを ring.js に書いてある。形を直すときは PLACES を直し、
//   node tests/build/ring-pose.test.js --print
// で出る表を ring.js に写す。ここでは、ring.js の表が PLACES と合うことと、使う続き方で関節が遠回りしないことを確かめる。
//
// 場所の座標：右を向いた絵で、立つ場所の地面が (0, 0)、上がマイナス。角度は度。並び：
// [腰x, 腰y, 体全体の傾き, 上体の傾き, 頭の傾き, 奥の手（強打）x, y, 前の手（ジャブ）x, y, 後ろ足x, y, 前足x, y]

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const PLACES = {
  g: [0, -56, 0, 10, -4, 21, -108, 32, -104, -21, -9, 17, -5], // 構え
  j: [13, -53, 0, 18, -8, 27, -107, 68, -113, -16, -9, 30, -5], // ジャブ
  w: [-7, -50, 0, -10, 6, 0, -86, 26, -106, -22, -7, 17, -5], // 強打の溜め
  c: [18, -52, 0, 26, -14, 76, -110, 30, -98, -11, -12, 32, -5], // 強打（顔）
  b: [20, -44, 0, 38, -20, 82, -70, 40, -86, -12, -11, 32, -5], // 強打（腹）
  t: [-5, -56, 0, 0, -18, 14, -104, 24, -100, -21, -8, 16, -5], // 被弾（軽い）
  r: [-15, -54, 0, -18, -36, 0, -76, 16, -82, -27, -6, 12, -7], // 被弾（のけぞる）
  o: [-10, -51, 0, 34, 18, 17, -70, 23, -74, -27, -7, 12, -5], // 被弾（腹を折る）
  f: [-14, -38, -38, -14, -24, -16, -98, 6, -106, -8, -6, 32, -24], // 崩れ落ちる途中
  d: [-16, -9, -88, -3, -8, -38, -4, -90, -5, 40, -5, 24, -7], // 倒れている
  u: [0, -58, 0, -6, -16, 13, -141, -23, -141, -17, -6, 14, -5], // 両手を上げる
};
// 近いほうへ回すための、続く前の形（角度は1周の差を、この形に近い値にそろえる）
const FROM = { j: 'g', w: 'g', c: 'g', b: 'g', t: 'g', r: 'g', o: 'g', f: 'r', d: 'f', u: 'g' };
// 体の寸法：もも・すね・上腕と前腕（グローブの中心まで）・腰から肩。後ろ足のかかとの上がり
const THIGH = 32;
const SHIN = 28;
const ARM = 21;
const NECK = 42;
const HEEL = 18;

const TURN = 180 / Math.PI;
const spin = (x, y, deg) => {
  const c = Math.cos(deg / TURN);
  const s = Math.sin(deg / TURN);
  return [x * c - y * s, x * s + y * c];
};
// 2本の骨：付け根から (x, y) に先が届く、付け根の角度と中の関節の角度（まっすぐ下が0度）。bend は曲がる向き
function bone([x, y], a, b, bend) {
  const d = Math.min(a + b - 0.5, Math.hypot(x, y));
  const th = Math.atan2(y, x) * TURN - 90 + bend * Math.acos((a * a + d * d - b * b) / (2 * a * d)) * TURN;
  const k = spin(0, a, th);
  return [th, Math.atan2(y - k[1], x - k[0]) * TURN - 90 - th];
}
// 形 → ring.js の並び [腰x, 腰y, 体全体の傾き, 前足3つ, 後ろ足3つ, 上体, 前の腕2つ, 頭, 奥の腕2つ]
function solve(p) {
  const tilt = p[2] + p[3];
  const neck = spin(0, -NECK, tilt);
  const arm = (i) => bone(spin(p[i] - p[0] - neck[0], p[i + 1] - p[1] - neck[1], -tilt), ARM, ARM, 1);
  const leg = (i, heel) => {
    const a = bone(spin(p[i] - p[0], p[i + 1] - p[1], -p[2]), THIGH, SHIN, -1);
    return a.concat(heel - a[0] - a[1]);
  };
  return [p[0], p[1], p[2], ...leg(11, 0), ...leg(9, HEEL), p[3], ...arm(7), p[4], ...arm(5)];
}
function table() {
  const out = {};
  for (const k of Object.keys(PLACES)) {
    const near = out[FROM[k]];
    out[k] = solve(PLACES[k]).map((v, i) => (i < 2 ? v : Math.round(v + 360 * Math.round(((near ? near[i] : 0) - v) / 360))) + 0);
  }
  return out;
}

if (process.argv.includes('--print')) {
  for (const [k, v] of Object.entries(table())) console.log(`    ${k}: [${v.join(', ')}],`);
} else {
  const source = fs.readFileSync(path.resolve(__dirname, '..', '..', 'src', 'ui', 'ring.js'), 'utf8');

  test('T-704：ring.js の形の表 POSE は、場所の表から求めた角度と同じ', () => {
    const m = /const POSE = (\{[^}]*\});/.exec(source);
    assert.ok(m, 'ring.js に POSE が見つからない');
    assert.deepEqual(new Function('return ' + m[1])(), table());
  });

  // ring.js を、動かした記録だけを残す要素の代わりで読む。戻り値の anims は [部品の番号, frames, opts]
  function load() {
    const anims = [];
    const parts = Array.from({ length: 30 }, (_, i) => ({ style: {}, animate: (frames, opts) => (anims.push([i, frames, opts]), { cancel() {} }) }));
    const el = () => ({ innerHTML: '', childNodes: [{}, {}, {}], querySelectorAll: () => parts });
    const ui = { parts: { el } };
    new Function('globalThis', source)({ Dopa: { ui } });
    return { ring: ui.ring('a', 'b'), anims };
  }
  const OWN = 15; // 自分の体全体の部品の番号（その前の13が相手）
  const OPP = 2;
  const side = (landed, down) => ({ landed, down });
  // 終わりの傾き（体全体）：立っていれば0度、倒れていれば横
  const tiltAt = (anims, who) => {
    const frames = anims.find((a) => a[0] === who)[1];
    return Number(/rotate\((-?\d+)deg\)/.exec(frames[frames.length - 1].transform)[1]);
  };
  // いちばん強く踏み込む量（強打の形は腰が前に出る）
  const lunge = (anims, who) => Math.max(...anims.find((a) => a[0] === who)[1].map((f) => Number(/translate\((-?[\d.]+)px/.exec(f.transform)[1])));

  test('T-704：絵の関節の数が30（画面全体・集中線・相手13・自分13・光・星）で、閉じ忘れがない', () => {
    const ui = { parts: { el: () => ({ innerHTML: '', querySelectorAll: () => Array.from({ length: 30 }, () => ({ style: {} })) }) } };
    new Function('globalThis', source)({ Dopa: { ui } });
    const html = ui.ring('a', 'b').node.innerHTML;
    assert.equal(html.match(/<g class=j>/g).length, 30);
    assert.equal(html.match(/<g[ >]/g).length, html.match(/<\/g>/g).length);
    assert.doesNotMatch(html.replace(/<[^>]*>/g, ''), /\S/, '絵の書き方が残っている');
    assert.doesNotMatch(html, /NaN|undefined|http/);
  });

  test('T-704：1ラウンドの絵は fightRound に従う（倒れるのはダウンのあった側、強打は当たりの多い側）。結果は受け取らない', () => {
    for (let n = 1; n <= 12; n++) {
      for (const [own, opp] of [[9, 4], [4, 9], [7, 6], [6, 7], [5, 5], [0, 0]]) {
        for (const [d1, d2] of [[0, 0], [1, 0], [0, 1], [2, 1]]) {
          const { ring, anims } = load();
          ring.round(450, n, { own: side(own, d1), opponent: side(opp, d2) });
          const where = `${n}R 当たり ${own}-${opp} ダウン ${d1}-${d2}`;
          assert.equal(Math.abs(tiltAt(anims, OWN)) > 60, d1 > 0, where + '：自分');
          assert.equal(Math.abs(tiltAt(anims, OPP)) > 60, d2 > 0, where + '：相手');
          if (!d1 && !d2 && own !== opp) assert.equal(lunge(anims, OWN) > lunge(anims, OPP), own > opp, where + '：強打の側');
        }
      }
    }
  });

  test('T-704：決着の絵は、z が 1 なら相手、-1 なら自分が倒れる。構えではどちらも立つ', () => {
    for (const z of [1, -1]) {
      const { ring, anims } = load();
      ring.ko(1750, z);
      assert.equal(Math.abs(tiltAt(anims, OWN)) > 60, z < 0);
      assert.equal(Math.abs(tiltAt(anims, OPP)) > 60, z > 0);
    }
    const { ring, anims } = load();
    ring.round(450, 3);
    assert.equal(tiltAt(anims, OWN) + tiltAt(anims, OPP), 0);
  });

  test('T-704：舞台いっぱいの光は KO勝ちの1回だけ。ラウンドのダウンは集中線だけ、KO負けは光も集中線も出さない（D-191）', () => {
    const LINES = 1;
    const FLASH = 28;
    const STAR = 29;
    const count = (fn) => {
      const { ring, anims } = load();
      fn(ring);
      return [FLASH, LINES, STAR].map((part) => anims.filter((a) => a[0] === part).length);
    };
    assert.deepEqual(count((ring) => ring.ko(1750, 1)), [1, 1, 1], 'KO勝ち');
    assert.deepEqual(count((ring) => ring.ko(800, -1)), [0, 0, 1], 'KO負け');
    for (let n = 1; n <= 6; n++) {
      for (const [d1, d2] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        for (const l of [2, 5, 9]) {
          const down = d1 || d2 ? 1 : 0;
          assert.deepEqual(count((ring) => ring.round(450, n, { own: side(l, d1), opponent: side(5, d2) })), [0, down, 2], `${n}R 当たり ${l}-5 ダウン ${d1}-${d2}`);
        }
      }
    }
  });

  test('T-704：ダウンの倒れきった形は、1ラウンド 450ms のうち 90ms 以上、動かずに続く（相打ちの両方も。D-191）', () => {
    for (let n = 1; n <= 6; n++) {
      for (const [d1, d2] of [[1, 0], [0, 1], [1, 1]]) {
        for (const l of [2, 5, 9]) {
          const { ring, anims } = load();
          ring.round(450, n, { own: side(l, d1), opponent: side(5, d2) });
          for (const who of [d1 && OWN, d2 && OPP].filter(Boolean)) {
            for (let i = 0; i < 13; i++) {
              const [, frames, opts] = anims.find((a) => a[0] === who + i);
              const end = frames[frames.length - 1];
              const first = frames.find((f, k) => frames.slice(k).every((g) => g.transform === end.transform));
              assert.ok((1 - first.offset) * opts.duration >= 90, `${n}R 当たり ${l}-5 ダウン ${d1}-${d2} 部品 ${who + i}：${(1 - first.offset) * opts.duration}ms`);
            }
          }
        }
      }
    }
  });

  test('T-704：動かすのは transform と opacity だけ。時刻は前に戻らず、長さの中に収まり、どの関節も続く形のあいだで半周より多く回らない', () => {
    const calls = [];
    const run = (fn) => {
      const { ring, anims } = load();
      fn(ring);
      calls.push(...anims);
    };
    for (let n = 1; n <= 6; n++) {
      for (const [d1, d2] of [[0, 0], [1, 0], [0, 1], [1, 1]]) for (const l of [2, 9]) run((ring) => ring.round(450, n, { own: side(l, d1), opponent: side(5, d2) }));
    }
    run((ring) => ring.ko(450, 1));
    run((ring) => ring.ko(450, -1));
    for (const [part, frames, opts] of calls) {
      let last = null;
      for (const f of frames) {
        for (const k of Object.keys(f)) assert.ok(['offset', 'easing', 'transform', 'opacity'].includes(k), k);
        const m = /rotate\((-?\d+)deg\)/.exec(f.transform || '');
        if (last && m) {
          assert.ok(f.offset > last.offset, `部品 ${part}：時刻 ${last.offset} → ${f.offset}`);
          assert.ok(Math.abs(m[1] - last.deg) <= 180, `部品 ${part}：${last.deg} → ${m[1]}度`);
        }
        if (m) last = { offset: f.offset, deg: Number(m[1]) };
      }
      if (last && frames.length > 2) assert.equal(last.offset, 1);
      assert.ok((opts.delay || 0) + opts.duration <= 450);
    }
  });
}
