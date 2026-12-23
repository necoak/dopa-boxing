'use strict';
// tools/minify.mjs（ビルドの「小さくする変換」）の回帰テスト（ドパ球の同じテストを移した。D-045）。
// JS は「縮小後のコードを vm で評価した値が、縮小前と同じ」を確かめる。あわせて行数が増えないことも見る
// （改行をつなぐので行数は減る。T-614b。D-155 で行番号が src と合わないことは認めた）。
// 行の途中の空白を消す変換（T-614）は、消すと意味が変わる組（a + +b、1 .x など）を下の「行の途中の空白」で確かめる。
// 改行をつなぐ変換（T-614b）は、自動セミコロン挿入（ASI）が効く所と効かない所の組を下の「改行のつなぎ」で確かめる。
// CSS は縮小後の文字列を答えと突き合わせる。
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

const MINIFY = pathToFileURL(path.join(__dirname, '..', '..', 'tools', 'minify.mjs')).href;

let m;
test.before(async () => {
  m = await import(MINIFY);
});

// コードを新しい文脈で評価し、最後の式の値を返す。値は JSON で比べられる形にする
function run(code) {
  const value = vm.runInNewContext(code, {}, { filename: 'case.js' });
  return JSON.parse(JSON.stringify({ v: value === undefined ? null : value }));
}

// 縮小の前後で評価した値が同じで、縮小後も構文として読め、行数が増えない
function same(name, code, expectedValue) {
  test(`JS: ${name}`, () => {
    const out = m.minifyJs(code, name);
    m.checkJs(code, out, name);
    const before = run(code);
    const after = run(out);
    assert.deepEqual(after, before, `縮小後の値が違う\n--- 縮小後 ---\n${out}`);
    if (expectedValue !== undefined) assert.deepEqual(before.v, expectedValue, '縮小前の値が想定と違う（テストの書き誤り）');
    assert.ok(out.replace(/\n$/, '').split('\n').length <= code.replace(/\n+$/, '').split('\n').length, `行数が増えた\n--- 縮小後 ---\n${out}`);
  });
}

// ---- テンプレート文字列 ----

same('テンプレートの本文の //', 'var t = `a // b`;\nt', 'a // b');
same('テンプレートの本文の /* */', 'var t = `a /* b */ c`;\nt', 'a /* b */ c');
same('テンプレートの本文の字下げと行末の空白', 'var t = `\n    one  \n\ttwo\t\n  three`;\nt', '\n    one  \n\ttwo\t\n  three');
same("テンプレートの本文の ' と \"", 'var t = `x\'y "z"`;\nt', 'x\'y "z"');
same('テンプレートの本文の ` のエスケープと \\${', 'var t = `a\\`b \\${c}`;\nt', 'a`b ${c}');
same("${} の中の '}'", "var t = `[${'}'}]`;\nt", '[}]');
same('${} の入れ子のテンプレート', 'var y = 2;\nvar t = `a${ `x${y}` }b`;\nt', 'ax2b');
same('${} の中のオブジェクトの { }', 'var t = `${ ({ a: { b: 1 } }).a.b }-${[1, 2].map(function (v) { return v * 2; }).join(",")}`;\nt', '1-2,4');
same('${} の中のコメントと割り算', 'var a = 8, b = 2;\nvar t = `${a / b /* 割る */}|${ // 行コメント\n  a }`;\nt', '4|8');
same('${} の中の正規表現', 'var t = `${/a\\/b/.test("a/b")}`;\nt', 'true');
same('${} が複数行にまたがる', 'var x = 3;\nvar t = `head ${\n    x\n  }   tail  \n  more`;\nt', 'head 3   tail  \n  more');
same('テンプレートのあとの割り算', 'var t = `6`;\nvar r = `${t}` / 2;\nr', 3);
same('タグ付きテンプレート', 'function tag(s, v) { return s.raw.join("|") + v; }\nvar r = tag`a // ${1} /* b */`;\nr', 'a // | /* b */1');

// ---- 文字列・正規表現 ----

same("文字列の中の // と /*", "var s = 'a // b' + \"c /* d */ e\";\ns", 'a // bc /* d */ e');
same('文字列の中のバッククォート', "var s = 'x`y' + \"`\";\ns", 'x`y`');
same('文字列の行の継続', "var s = 'a\\\n  b';\ns", 'a  b');
same('正規表現の中の // と /*', 'var r = /a\\/\\/b|c\\/\\*d/;\n[r.test("a//b"), r.test("c/*d"), r.source]', [true, true, 'a\\/\\/b|c\\/\\*d']);
same('正規表現の文字クラスの中の /', 'var r = /[/]+x/g;\n"//x/x".match(r)', ['//x', '/x']);
same('正規表現の中の引用符', 'var r = /\'"`/;\nr.test("\'\\"`")', true);

// ---- 割り算と正規表現の見分け ----

same(') のあとの割り算', 'var a = 6, b = 3, g = 2;\n(a + b) / 3 / g', 1.5);
same('] のあとの割り算', 'var x = [8, 4];\nx[0] / x[1] / 2', 1);
same('識別子と数のあとの割り算', 'var a = 9, b = 3;\na / b / 1.5', 2);
same('++ と -- のあとの割り算', 'var i = 4, j = 9;\nvar r = [i++ / 2, j-- / 3];\nr.concat([i, j])', [2, 3, 5, 8]);
same('return のあとの正規表現', 'function f(s) {\n  return /b+/.exec(s)[0];\n}\nf("abbbc")', 'bbb');
same('typeof・in などの語のあとの正規表現', 'var r = typeof /x/;\nr', 'object');
same('( , = : [ ! のあとの正規表現', 'var o = { k: /k/ }, a = [/a/], f = (/f/).test("f");\nvar n = !/z/.test("q");\n[o.k.source, a[0].source, f, n]', ['k', 'a', true, true]);
same('割り算と正規表現が同じ行', 'var a = 10, b = 2;\nvar r = a / b + "/".replace(/\\//g, "-") + a / b;\nr', '5-5');

// ---- コメントと自動セミコロン挿入 ----

same('行コメントと行末の空白', 'var a = 1; // コメント   \nvar b = 2;    \na + b', 3);
same('1行のブロックコメント', 'var a = 1 /* c */ + /* d */ 2;\na', 3);
same('改行を含むブロックコメントのあとの自動セミコロン挿入', 'function f() {\n  return /* 説明\n  */ 1;\n}\nvar a = 1\nvar b = a /*\n*/ ++a;\n[f(), a, b]', [null, 2, 1]);
same('return の直後の改行コメント', 'function f() {\n  return /*\n  */ 5;\n}\nf()', null);
same('字下げを消しても意味が同じ', 'var s = 0;\nfor (var i = 0; i < 3; i++) {\n    if (i) {\n        s += i;\n    }\n}\ns', 3);

test('JS: 閉じていないテンプレート文字列は MinifyError', () => {
  assert.throws(() => m.minifyJs('var t = `abc;\n', 'bad.js'), (e) => e instanceof m.MinifyError && /テンプレート/.test(e.message));
});

test('JS: 閉じていない文字列は MinifyError', () => {
  assert.throws(() => m.minifyJs("var s = 'abc;\n", 'bad.js'), (e) => e instanceof m.MinifyError && /文字列/.test(e.message));
});

test("JS: テンプレートの本文の ' で「閉じていない文字列」にならない", () => {
  assert.doesNotThrow(() => m.minifyJs("var t = `x'y`;\n", 'ok.js'));
});

test('JS: 構文が壊れたら checkJs が MinifyError', () => {
  assert.throws(() => m.checkJs('var a = 1;\n', 'var a = ;\n', 'x.js'), (e) => e instanceof m.MinifyError);
  // 元から読めないときは縮小のせいではないので止めない
  assert.doesNotThrow(() => m.checkJs('var = ;\n', 'var = ;\n', 'x.js'));
});

// ---- 行の途中の空白（T-614）。要らない空白は消し、消すと意味が変わる所は残す ----

same('続けると ++ / -- になる組', 'var a = 1, b = 2;\nvar r = [a + +b, a - -b, a + ++b, a++ + b, a - --b, a-- - b];\nr', [3, 3, 4, 4, 0, 0]);
same('数のあとの .', 'var s = 1 .toString() + 2 .toFixed(1);\ns', '12.0');
same('? と .5', 'var t = true;\nvar r = t ? .5 : 1;\nr', 0.5);
same('return と typeof と in と instanceof', "function f(o) {\n  return typeof o + ('a' in o) + (o instanceof Object) + void 0;\n}\nf({ a: 1 })", 'objecttruetrueundefined');
same('return のあとの正規表現とテンプレート', 'function f() {\n  return /a b/.test("a b");\n}\nfunction g(x) {\n  return `x${ x }y`;\n}\n[f(), g(1)]', [true, 'x1y']);
same('割り算と正規表現が空白で隣りあう', 'var a = 8, b = 2;\nvar r = a / b / 2 + "x".replace(/x/g, "y");\nr', '2y');
same('a < !--b と a-- > b', 'var a = 3, b = 2;\nvar r = [a < !--b, a-- > b];\nr', [false, true]);
same('1行のブロックコメントが語の区切り', 'var/* c */a = 1;\nvar b = typeof/* c */a;\nb', 'number');
same('正規表現のあとの語（フラグと読まれない）', 'var r = [/a/ instanceof RegExp, /b/g instanceof RegExp];\nr', [true, true]);
same('< のあとの正規表現（</ を作らない）', 'var a = 1;\nvar r = a < /2/.source;\nr', true);
same('文字列とキーワードのあいだ', "var o = { a: 1 };\nvar r = 'a' in o;\nr", true);

test('JS: 記号の前後の空白は消え、語と語のあいだの空白は1つ残る', () => {
  assert.equal(m.minifyJs('const  a = b  +  c ( d , e ) ;\nif (a) { return  x ; }\n', 'sp.js'), 'const a=b+c(d,e);if(a){return x}\n');
});

// ---- } の前の ; と、引数が名前1つのアロー関数のかっこ（T-614c）----

same('} の前の ; を消しても同じ', 'function f(a) {\n  var r = [];\n  for (var i = 0; i < a; i++) { r.push(i); }\n  do { r.push(9); } while (false);\n  if (a) { r.push(a); } else { r.push(0); };\n  return r;\n}\nclass C { x = 1; m() { return this.x; }; }\n[f(2), new C().m()]', [[0, 1, 9, 2], 1]);
same('return と break の直後の ; と }', 'function f() {\n  for (;;) { break; }\n  return;\n}\nfunction g() { return 2; }\n[f(), g()]', [null, 2]);
same('(x) => は x=> にしても同じ', 'var f = (x) => x + 1;\nvar g = async ( y ) => y;\nvar h = [1, 2].map((v) => v * 2);\nvar k = (a, b) => a + b;\nvar z = () => 3;\nvar t = true ? (q) => q : 0;\n[f(1), typeof g, h, k(1, 2), z(), t(4)]', [2, 'function', [2, 4], 3, 3, 4]);
same('かっこの中が名前1つでもアロー関数でなければ残す', 'var x = 2, y = (x) * 3, s = "(a) => b";\nvar f = (x /* c */) => x;\n[y, s, f(5)]', [6, '(a) => b', 5]);

test('JS: } の前の ; は消え、空の文の ; を消して読めなくなったら checkJs が止める', () => {
  assert.equal(m.minifyJs('function f() {\n  a();\n  return b;\n}\nif (c) { d(); }\n', 'semi.js'), 'function f(){a();return b}if(c){d()}\n');
  const code = 'function f(a) {\n  if (a) ;\n}\n';
  assert.throws(() => m.checkJs(code, m.minifyJs(code, 'empty.js'), 'empty.js'), (e) => e instanceof m.MinifyError);
});

test('JS: (x) => のかっこは外し、名前が2つ・既定値・コメント入り・ただのかっこは残す', () => {
  assert.equal(m.minifyJs('a((x) => x, async (y) => y, (p, q) => p, (r = 1) => r, (s /* c */) => s, (t));\n', 'arrow.js'), 'a(x=>x,async y=>y,(p,q)=>p,(r=1)=>r,(s)=>s,(t));\n');
});

// ---- 改行のつなぎ（T-614b）。ASI が効く所の改行は残し、効かない所だけつなぐ ----

// ASI が効く（改行が文の区切りになる）所。つなぐと意味が変わるか、読めなくなる
same('return の直後の改行（値を返さない）', 'function f() {\n  var x = 1;\n  return\n  x;\n}\nf()', null);
same('return の直後の改行と }', 'function f() {\n  return\n}\n[f()]', [null]);
same('break の直後の改行', 'var n = 0;\nfor (;;) {\n  n++\n  break\n}\nn', 1);
same('次の行の頭の ++（前置。前の行の後置にしない）', 'var a = 1, b = 2;\na\n++b;\n[a, b]', [1, 3]);
same('行末の後置の ++ と --', 'var i = 1, j = 5;\ni++\nj--\n;[i, j]', [2, 4]);
same(') と語の行（ASI）', 'var a = [];\na.push(1)\na.push(2)\na', [1, 2]);
same('} と語の行（オブジェクトのあとの ASI）', 'var o = {}\nvar p = { a: 1 }\no.x = p.a\no', { x: 1 });
same('正規表現で終わる行', 'var r = /a/g\nvar s = "aa".replace(r, "b")\ns', 'bb');
same('次の行の頭の .5（数。ASI が効く）', 'var a = 1\nvar b = a\n.5\n;[a, b]', [1, 1]);
same('次の行の頭の !（前置。ASI が効く）', 'var a = 1\nvar b = a\n!0\n;[b]', [1]);
// ASI が効かない（改行は空白と同じ）所。残しても、つないでも同じ
same('次の行の頭の (（前の行の値を呼ぶ）', 'var f = function (x) { return x * 2; }\n(3)\nf', 6);
same('次の行の頭の [（前の行の値を引く）', 'var a = [1, 2]\n[0]\na', 1);
same('次の行の頭の / と +（割り算と足し算）', 'var a = 8, g = 2\nvar r = a\n/ g\n/ 2\nvar b = a\n+1\n;[r, b]', [2, 9]);
same('次の行の頭の . の続き', 'var r = [3, 1, 2]\n  .sort()\n  .join("-")\nr', '1-2-3');
same('次の行の頭の ? と :', 'var a = 0\nvar r = a\n  ? "y"\n  : "n"\nr', 'n');
same('次の行の頭の != と && と ||', 'var a = 1\nvar r = [a\n!= 2, a\n&& 3, 0\n|| 4]\nr', [true, 3, 4]);
same('次の行の頭の } ) ]', 'var r = [1, 2].map(function (v) {\n  return v + 1\n}\n)\nvar s = [r\n]\ns', [[2, 3]]);
same('行末の ; , { ( [ = : と演算子', 'var a = {\n  x: [\n    1,\n    2\n  ],\n  y: (\n    3\n  ) *\n    2\n};\nvar t = a.y >\n  5 ?\n  "big" :\n  "small";\n[a.x, a.y, t]', [[1, 2], 6, 'big']);
same('行末の => と { と ,', 'var f = (x) =>\n  x + 1;\nvar g = function () {\n  return 2;\n};\n[f(1),\n g()]', [2, 2]);
// つないだ所で続けると別の字になる組は空白を残す（needSpace）
same('行末の + と次の行の頭の +b', 'var a = 1, b = 2\nvar r = a +\n+b\nr', 3);
same('行末の - と次の行の頭の -b', 'var a = 1, b = 2\nvar r = a -\n-b\nr', 3);
same('行末の ? と次の行の頭の .5', 'var t = true\nvar r = t ?\n.5 : 1\nr', 0.5);
same('行末の < と次の行の頭の !--b', 'var a = 3, b = 2\nvar r = [a <\n!--b, b]\nr', [false, 1]);
same('数で終わる行と次の行の頭の .（1 .x）', 'var s = 1\n.toString()\ns', '1');
same('改行を含むコメントのあとの ASI（行末が語）', 'var a = 1\nvar b = a /*\n*/ ++a\n;[a, b]', [2, 1]);
same('改行を含むコメントは行末の , ではつなぐ', 'var r = [1, /*\n*/ 2]\nr', [1, 2]);
same('テンプレートの本文の改行はつながない', 'var t = `a,\n{b;\n\n(c`;\nt', 'a,\n{b;\n\n(c');
same('文字列の行の継続はそのまま', "var s = 'a,\\\n  b';\ns", 'a,  b');

test('JS: つないでよい改行はつなぎ、空の行とコメントの行は消える', () => {
  const code = 'var a = 1;\n\n// c\nvar b = {\n  x: a,\n  y: [\n    1,\n    2\n  ]\n};\nfoo(b)\n';
  assert.equal(m.minifyJs(code, 'join.js'), 'var a=1;var b={x:a,y:[1,2]};foo(b)\n');
});

test('JS: ASI が効きうる改行（) ] } 語 数 ++ で終わる行と、( [ ` + - / ! 語で始まる行の組）は残る', () => {
  const code = 'a()\nb()\nvar o = {}\nc()\nx++\ny\nz = 1\n[0]\nw\n(1)\nv\n`t`\nu\n+1\ns\n/2/\nr\n!q\n';
  assert.equal(m.minifyJs(code, 'keep.js'), 'a()\nb()\nvar o={}\nc()\nx++\ny\nz=1\n[0]\nw\n(1)\nv\n`t`\nu\n+1\ns\n/2/\nr\n!q\n');
});

test('JS: ファイルの頭のコメントと空の行は、空の行を残さない', () => {
  assert.equal(m.minifyJs('// 見出し\n\n/* 説明\n */\n\na()\n\n\nb()\n\n', 'head.js'), 'a()\nb()\n');
});

test('JS: return の直後の改行は残り、次の行の頭の } ではつなぐ', () => {
  assert.equal(m.minifyJs('function f() {\n  return\n  1\n}\n', 'ret.js'), 'function f(){return\n1}\n');
});

// ---- 小数の頭の 0 と、} で終わる行と語で始まる行のつなぎ（T-614c）----

same('小数の頭の 0 を消しても同じ', 'var t = true, a = 2;\nvar r = [0.5, -0.25, a - 0.5, t ? 0.5 : 1, [1, 2][0], 0, 0..toString(), 10.5, 0.5e1];\nfunction f() {\n  return 0.75;\n}\nr.push(f(), typeof 0.5);\nr', [0.5, -0.25, 1.5, 0.5, 1, 0, '0', 10.5, 5, 0.75, 'number']);
same('} のあとの語の行（ブロックの終わり）はつないでも同じ', 'var r = [];\nif (r) {\n  r.push(1);\n}\nr.push(2);\nfor (var i = 0; i < 2; i++) {\n  r.push(i);\n}\nfunction g() {\n  return 3;\n}\nr.push(g());\nr', [1, 2, 0, 1, 3]);
same('} のあとの語の行（式の終わり。ASI が効く）は残す', 'var o = {}\nvar f = function () { return 1; }\nvar p = { a: 1 }\no.x = p.a + f()\no', { x: 2 });

test('JS: 小数の頭の 0 は消え、0 そのものと 0 の後ろの . と 10.5 は残る', () => {
  assert.equal(m.minifyJs('var a = [0.5, 0, 0..x, 10.5, x[0].y];\nvar t = b ? 0.5 : 1;\nfunction f() { return 0.5; }\n', 'zero.js'), 'var a=[.5,0,0..x,10.5,x[0].y];var t=b? .5:1;function f(){return.5}\n');
});

test('JS: } で終わる行と語で始まる行は、つないで読めるときだけつなぐ', () => {
  const code = 'if (a) {\n  b();\n}\nc();\nvar o = {}\nd();\nvar f = function () {}\ne();\nfunction g() {}\nh();\n';
  const out = m.minifyJs(code, 'brace.js');
  m.checkJs(code, out, 'brace.js');
  assert.equal(out, 'if(a){b()}c();var o={}\nd();var f=function(){}\ne();function g(){}h();\n');
});

test('JS: テンプレートの本文の } と語のあいだの改行はつながない', () => {
  const code = 'var t = `a}\nb`;\nt\n';
  assert.equal(m.minifyJs(code, 'tpl.js'), 'var t=`a}\nb`;t\n');
});

// ---- CSS ----

function css(name, input, expected) {
  test(`CSS: ${name}`, () => {
    assert.equal(m.minifyCss(input, name), expected);
  });
}

css('コメントと空白', '/* 見出し */\n.a  {\n  color : red ;\n  margin: 0  auto;\n}\n', '.a{color :red;margin:0 auto}\n');
css('文字列の中は変えない', '.a::before { content: "a  /* b */  ;{ }"; }\n.b { font-family: \'X  Y\', sans-serif; }\n', '.a::before{content:"a  /* b */  ;{ }"}.b{font-family:\'X  Y\',sans-serif}\n');
css('@media', '@media (max-width: 400px) and (min-height: 560px) {\n  .a { top: 0; }\n}\n', '@media (max-width:400px) and (min-height:560px){.a{top:0}}\n');
css('calc の演算子の空白', '.a { width: calc(100% - 2 * 8px); height: calc(var(--h) + 4px); }\n', '.a{width:calc(100% - 2 * 8px);height:calc(var(--h) + 4px)}\n');
css('a :hover の前の空白は残す', 'a :hover { color: red; }\na:hover, b > c { x: 1 }\n', 'a :hover{color:red}a:hover,b > c{x:1}\n');

css('色の #aabbcc は #abc、値の小数の頭の 0 は消す（T-614c）', '.a { color: #ffffff; background: linear-gradient(#aabbcc, #123456); border: 1px solid #ffeedd; }\n.b { opacity: 0.5; margin: -0.25em 0 0.5em; transform: scale(0.9); width: 10.5px; top: 0; }\n', '.a{color:#fff;background:linear-gradient(#abc,#123456);border:1px solid #fed}.b{opacity:.5;margin:-.25em 0 .5em;transform:scale(.9);width:10.5px;top:0}\n');
css('値でない所の # と 0. は変えない', '#ffffff { x: 1 }\n.a::after { content: "#ffffff 0.5"; }\n.c { color: #ffffffaa; }\n', '#ffffff{x:1}.a::after{content:"#ffffff 0.5"}.c{color:#ffffffaa}\n');

test('CSS: 閉じていない文字列とコメントは MinifyError', () => {
  assert.throws(() => m.minifyCss('.a { content: "x; }\n', 'bad.css'), (e) => e instanceof m.MinifyError);
  assert.throws(() => m.minifyCss('.a { /* x }\n', 'bad.css'), (e) => e instanceof m.MinifyError);
});

// ---- 文字列の \u の書き方は縮小で文字に戻さない ----
// 画面に出さない言葉（傷病名など。tools/check.mjs が dist を検査する）を自己テストが照合に使うときは、
// \u の書き方で持ち、成果物の文字には出さない。縮小がこの書き方を変えないことを確かめる

test('JS: 文字列の \\u の書き方はそのまま残る（成果物に元の文字が出ない）', () => {
  const code = "var w = ['\\u672c\\u5841\\u6253', '\\u30b4\\u30ed'];\nw.join(',')\n";
  const out = m.minifyJs(code, 'escape.js');
  m.checkJs(code, out, 'escape.js');
  assert.ok(out.includes('\\u672c\\u5841\\u6253') && out.includes('\\u30b4\\u30ed'), `\\u の書き方が消えた\n${out}`);
  assert.ok(!out.includes(String.fromCharCode(0x672c, 0x5841, 0x6253)), '元の文字に戻った');
  assert.equal(run(out).v, run(code).v);
});
