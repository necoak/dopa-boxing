'use strict';
// 試合の舞台（T-704。試作）：リングと2人のボクサー。試合の演出の段 rounds・ko のあいだだけ、src/ui/screen-fight.js の fightFx が
// 画面に重ねる（段が終わると取り除く。止まった形には残らない）。ゲームのルールは持たない：何が起きたか（fightRound の当たり・ダウン、
// 倒された側）を受け取って描くだけ。決着は ko() でしか描かない。round() は結果を受け取らないので、勝敗が先に漏れない。
//
//   Dopa.ui.ring(own, opponent)  舞台を作る（名前2つ）。戻り値：
//     node              舞台の要素（.rg。置き場所は呼ぶ側が決める）
//     round(ms, n, r)   1ラウンド：ms は長さ、n は何行目か、r は fightRound のイベント（なければ構えて止まる）
//     ko(ms, z)         決着：z が 1 なら相手、-1 なら自分が倒れ、もう一方が両手を上げる。舞台いっぱいの白い光は z が 1（KO勝ち）の1回だけ
//
// 作り：体の部位ごとの <g class="j"> を、関節を原点にして回す（element.animate で transform と opacity だけを動かす）。
// 座標：地面が y=0、上がマイナス。どちらの選手も右向きの同じ絵で、相手は入れ物ごと左右を反転する。立つ場所はまん中から 50。
// 本番の1枚に入るので短い書き方にしてある（絵は art、動きは act・hit・blow の説明）

(function (ui) {
  // 形：[腰x, 腰y, 体全体の傾き, 前足3つ, 後ろ足3つ, 上体, 前の腕2つ, 頭, 奥の腕2つ]（関節の角度。並びは絵の中の順）。
  // 手足の「場所」から求めた数で、直すときは tests/build/ring-pose.test.js の PLACES を直して写す
  const POSE = {
    g: [0, -56, 0, -43, 53, -10, -5, 62, -39, 10, -63, -105, -4, -72, -131], // 構え
    j: [13, -53, 0, -49, 64, -15, 7, 57, -46, 18, -125, -16, -8, -123, -141], // ジャブ
    w: [-7, -50, 0, -58, 64, -6, -18, 81, -45, -10, -91, -17, 6, 9, -137], // 強打の溜め
    c: [18, -52, 0, -49, 71, -21, 4, 69, -55, 26, -168, -151, -14, -134, -17], // 強打（顔）
    b: [20, -44, 0, -60, 95, -34, 7, 80, -69, 38, -176, -151, -20, -88, -57], // 強打（腹）
    t: [-5, -56, 0, -44, 46, -2, -12, 65, -35, 0, -48, -92, -18, -46, -123], // 被弾（軽い）
    r: [-15, -54, 0, -54, 51, 3, -18, 69, -33, -18, -48, -16, -36, -2, -75], // 被弾（のけぞる）
    o: [-10, -51, 0, -55, 64, -9, -14, 77, -44, 34, -4, -138, 18, 21, -135], // 被弾（腹を折る）
    f: [-14, -38, -38, -69, 74, -5, -24, 115, -73, -14, -68, -13, -24, -77, -16], // 崩れ落ちる途中
    d: [-16, -9, -88, -43, 97, -53, -17, 41, -6, -3, -145, -80, -8, 74, -122], // 倒れている
    u: [0, -58, 0, -37, 48, -11, -4, 49, -26, -6, -189, -16, -16, -142, -17], // 両手を上げる
  };

  // 絵の短い書き方：「(x y …)」は関節、「[…]」は奥の側（暗い色）、「種類の1字＋M…;」は線。種類の色は src/styles/fight.css の .rg-*
  // （k 肌、c その側の色、w 白、i 髪、n 線だけ、ほかは背景）
  const art = (s) =>
    s
      .replace(/([a-z])(M[^;]+);/g, '<path class=rg-$1 d="$2"/>')
      .replace(/\(([\d-]+ [\d-]+) /g, '<g transform="translate($1)"><g class=j>')
      .replace(/\)(?!")/g, '</g></g>')
      .replace(/\[/g, '<g class=far>')
      .replace(/]/g, '</g>');
  const ARM =
    '42 kM6 21C8 14 10 6 8-2 5-9-6-9-9-2-10 7-7 14-6 21;(0 21 kM-6 0C-8 6-6 10-5 14H5C7 9 7 5 6 0;wM-6 9H6L7 15H-7Z;cM-7 14C-13 19-12 31-4 33 5 35 12 31 12 23 12 18 9 15 7 14Z;nM-6 18C0 17 3 21 1 26;))';
  const LEG =
    ' 0 kM-9 4C-10 16-8 26-7 33H7C9 24 11 14 10 4;(0 32 kM-7 0C-10 9-7 17-5 24H5C6 16 8 8 7 0;wM-6 13H6L5 27H-5Z;(0 28 wM-6-4H5C7 0 15 0 15 5H-7Z;))cM-13-6C-15 6-14 15-13 22L12 24C14 14 14 4 12-6;wM7-4H12C14 5 14 14 12 23H8C10 14 9 4 7-4;)';
  // 1人：コーナーの柱と影（動かない）、体全体の中に、奥の足・手前の足・上体（奥の腕・胴・トランクス・頭・手前の腕）
  const boxer = (cls, hair) =>
    `<g class=${cls}>cM-145-104h10V0h-10z;zM-82 0H-28;(0 0 [(3${LEG}](-3${LEG}(0 0 [(3 -${ARM}]kM-6-44L-5-60H7L9-45;kM-11 2C-12-10-17-24-16-36-15-45-7-49 1-49 10-49 17-45 17-36 18-24 12-12 12 2Z;nM1-28C7-24 14-26 16-31M4-20L5-6;cM-13-6H13L14 7C5 11-6 11-14 7Z;wM-12-8H12L13-2H-13Z;(4 -61 kM-9-1C-10-11-3-14 3-13 9-12 12-8 11-3L15 2 12 4V8C10 13 4 13 0 12-6 10-9 6-9-1Z;iM${hair}Z;nM6-4L11-3M-4 0C-6 2-4 5-2 4;)(-1 -${ARM}))</g>`;
  // 画面全体の中に、観客（点線）・床・ロープ・集中線（太い点線の円）・相手・自分・光・当たりの星
  const SCENE =
    '(0 0 aM-500-104H500;aM-493-93H500;eM-500-16H500V90H-500Z;lM-500-88H500M-500-66H500M-500-42H500;(0 -70 sM0-230A230 230 0 1 1-1-230;)' +
    boxer('"opp" transform="scale(-1 1)"', '-9 2C-13-13-4-17 4-16 10-15 12-11 11-8') +
    boxer('own', '-10 3C-15-10-8-20 0-18L6-21 8-17 14-16 11-8 3-8-1-3-4 4') +
    '(0 0 wM-500-500H500V90H-500Z;)(0 0 xM0-24L5-9 19-15 11-2 26 5 9 7 10 22-1 11-14 20-10 5-26 1-11-5-17-19-5-10Z;))';

  ui.ring = function (own, opp) {
    const el = ui.parts.el;
    const node = el('div', { class: 'rg', 'aria-hidden': 'true' }, [el('span', { text: own }), el('b'), el('span', { text: opp })]);
    node.innerHTML += '<svg viewBox="-150 -150 300 170">' + art(SCENE) + '</svg>';
    // 動く部品（絵の中の順）：画面全体・集中線・相手の13・自分の13・光・星
    const all = [...node.querySelectorAll('.j')];
    const [cam, lines] = all;
    const [flash, star] = all.slice(28);
    for (const n of [lines, flash, star]) n.style.opacity = 0;
    let anims = [];
    let time;
    const start = (ms, text) => {
      for (const a of anims) a.cancel();
      anims = [];
      time = ms;
      node.childNodes[1].textContent = text;
    };
    // 1人（side が真なら自分）を動かす。seq は「形の1字＋時刻（百分率）」の並び。時刻 100 まで書く
    const act = (side, seq) =>
      all.slice(side ? 15 : 2, side ? 28 : 15).forEach((n, i) =>
        anims.push(
          n.animate(
            seq.split(' ').map((k) => {
              const p = POSE[k[0]];
              return { offset: k.slice(1) / 100, easing: 'ease-out', transform: (i ? '' : `translate(${p[0] - 50}px,${p[1]}px)`) + `rotate(${p[i + 2]}deg)` };
            }),
            { duration: time, fill: 'both' }
          )
        )
      );
    // 画面の部品を1回動かす：時刻 t（0〜1）に形 from へ飛び、長さ d（0〜1）で形 to（なければ、もとの形）になる
    const hit = (n, t, d, from, to) => anims.push(n.animate([from, to || {}], { delay: time * t, duration: time * d, easing: 'ease-in' }));
    // 一撃：当たった所の星（z は右へ打つと 1、左へ打つと -1）、画面の揺れ・寄り。big は集中線（ラウンドのダウンと KO勝ち）。
    // 舞台いっぱいの光はここでは出さない（ko() の KO勝ちの1回だけ。D-191）
    const blow = (t, d, x, y, size, zoom, big) => {
      const p = `translate(${x}px,${y}px)scale(${size})`;
      hit(star, t, d * 0.7, { opacity: 1, transform: p }, { opacity: 0, transform: p + 'scale(1.4)' });
      hit(cam, t, d, { transform: zoom });
      if (big) hit(lines, t, d, { opacity: 0.8 });
    };

    return {
      node,
      // 1ラウンド：ジャブ（13%）→ 強打（50%）。強打は当たり（landed）の多い側（同じ数なら代わりばんこ）。ジャブは、少ない側も
      // 多い側の半分より当てていれば少ない側、差が大きければ多い側。ダウンのあった側は強打で倒れる（両方なら相打ち）。
      // 倒れきった形は 78% から終わりまで（450ms で約 99ms）見せる。3回に1回の強打は腹（見た目の変化だけ）
      round(ms, n, r) {
        start(ms, n + 'R');
        if (!r) return act(1, 'g0 g100'), act(0, 'g0 g100');
        const { own, opponent: opp } = r;
        const side = (!!opp.down - !!own.down || own.landed - opp.landed || n % 2 - 0.5) > 0;
        const [a, b] = side ? [own, opp] : [opp, own];
        const z = side ? 1 : -1;
        const down = b.down;
        const low = !down && n % 3 < 1;
        const back = !down && b.landed * 2 >= a.landed;
        const jab = ['g0 j13 j20 g32 ', 'g0 g11 t18 g32 '];
        if (back) jab.reverse();
        const [c, h] = low ? 'bo' : 'cr';
        act(side, jab[0] + (a.down ? 'w40 c50 r57 f68 d78 d100' : `w40 ${c}50 ${c}62 g86 g100`));
        act(!side, jab[1] + (down ? 'g49 r55 r60 f69 d78 d100' : `g49 ${h}58 ${h}68 g97 g100`));
        blow(0.13, 0.15, back ? -24 * z : 24 * z, -113, 0.5, 'none');
        blow(0.5, 0.3, 26 * z, low ? -70 : -111, 1, `translate(${4 * z}px,3px)scale(1.04)`, down);
      },
      // 決着（z は相手が倒れるなら 1、自分なら -1）：溜め → 決めの一撃（画面が寄る）→ ゆっくり崩れ落ちる → 勝った側が両手を上げる。
      // 光と集中線は KO勝ちだけ（KO負けは星と寄りだけ）
      ko(ms, z) {
        start(ms, '');
        act(z > 0, 'w0 w9 c13 c30 g50 g60 u70 u100');
        act(z < 0, 'g0 g12 r16 r26 f36 d45 d100');
        blow(0.13, 0.45, 26 * z, -111, 1.5, `translate(${-22 * z}px,20px)scale(1.25)`, z > 0);
        if (z > 0) hit(flash, 0.13, 0.225, { opacity: 0.6 });
      },
    };
  };
})(globalThis.Dopa.ui);
