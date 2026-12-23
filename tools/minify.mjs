// ドパ拳のビルドで使う「小さくする変換」（tools/build.mjs から呼ぶ。tests/build/minify.test.js で確かめる）。
// Node.js の標準機能だけを使う。変換できないときは MinifyError を投げる（build.mjs がビルド失敗として止める）。
//
// - CSS: コメントを消し、空白をまとめ、{ } ; , の前後と : のあとの空白を消す。文字列の中は変えない。
//   値の色の #aabbcc を #abc に、値の小数の頭の 0 を消す（0.5 → .5。T-614c）
// - JS: 行コメントとブロックコメントを消し、行頭の字下げと行末の空白、行の途中の要らない空白（記号の前後）を消す。
//   改行は、自動セミコロン挿入の意味を変えない所だけつなぎ（joinAfter・joinBefore。T-614b）、空の行は消す。
//   T-614c：} の前の ; を消す、引数が名前1つのアロー関数のかっこを外す（(x) => → x=>）、小数の頭の 0 を消す（0.5 → .5）、
//   } で終わる行と語で始まる行は、つないでも構文として読めるときだけつなぐ（joinBraceBreaks）。
//   行番号は src と合わなくなる（D-155。エラーの「ファイル名:行」は --no-minify のビルドで確かめる）。
//   文字列・テンプレート文字列（本文の改行・字下げ・行末の空白も含む）・正規表現の中は変えない。
//   checkJs で、変換後に構文として読めるかを確かめる
//
// 割り算と正規表現の見分け：直前の意味のある文字（コメントと空白を除く）で決める。
// ) ] 識別子 数 文字列 テンプレート ++ -- のあとは割り算、それ以外の記号と return などの語のあとは正規表現。
// 「if (x) /re/.test(s)」のように ) のあとに正規表現を書くと割り算と読むので、src ではそう書かない

import vm from 'node:vm';

export class MinifyError extends Error {
  constructor(message) {
    super(message);
    this.name = 'MinifyError';
  }
}

const fail = (message) => {
  throw new MinifyError(message);
};

// CSS: コメントを消し、空白をまとめる。文字列（'…' と "…"）の中は変えない
export function minifyCss(text, name = 'css') {
  let out = '';
  let i = 0;
  const n = text.length;
  let pendingSpace = false;
  // 前後の空白を消してよい区切り（: は「あと」だけ消す。セレクタの「a :hover」の前の空白は意味を持つため）
  const noSpaceAround = '{};,';
  const flushSpace = (next) => {
    if (!pendingSpace) return;
    pendingSpace = false;
    const last = out[out.length - 1];
    if (out === '' || noSpaceAround.includes(last) || last === ':' || noSpaceAround.includes(next)) return;
    out += ' ';
  };
  while (i < n) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      if (end < 0) fail(`${name}: 閉じていない CSS のコメントがあります`);
      i = end + 2;
      pendingSpace = true; // コメントは区切りとして働くので空白に置き換える
      continue;
    }
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f') {
      pendingSpace = true;
      i++;
      continue;
    }
    if (c === '"' || c === "'") {
      flushSpace(c);
      let j = i + 1;
      while (j < n && text[j] !== c) {
        if (text[j] === '\\') j++;
        else if (text[j] === '\n') fail(`${name}: 閉じていない CSS の文字列があります`);
        j++;
      }
      if (j >= n) fail(`${name}: 閉じていない CSS の文字列があります`);
      out += text.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    flushSpace(c);
    // 区切りの最後の ; は } の前では要らない
    if (c === '}' && out[out.length - 1] === ';') out = out.slice(0, -1);
    const last = out[out.length - 1];
    const valueHead = last === ':' || last === ',' || last === '(' || last === ' ';
    // 値の色の #aabbcc は #abc（同じ色。T-614c）。値の頭（: , ( 空白のあと）で、6桁のあとが16進の字でも語の字でもないときだけ
    if (c === '#' && valueHead) {
      const hex = /^#([0-9a-fA-F])\1([0-9a-fA-F])\2([0-9a-fA-F])\3(?![0-9a-zA-Z_-])/.exec(text.slice(i, i + 8));
      if (hex) {
        out += '#' + hex[1] + hex[2] + hex[3];
        i += 7;
        continue;
      }
    }
    // 値の数の頭の 0（0.5 → .5。同じ値。T-614c）。値の頭か、値の頭のあとの符号（-0.5）のときだけ
    if (c === '0' && text[i + 1] === '.' && /[0-9]/.test(text[i + 2] || '')) {
      const sign = (last === '-' || last === '+') && /[:,( ]/.test(out[out.length - 2] || '');
      if (valueHead || sign) {
        i++;
        continue;
      }
    }
    out += c;
    i++;
  }
  return out + '\n';
}

// JS の正規表現が始まりうる直前の記号と語（それ以外の / は割り算）
const REGEX_AFTER_CHARS = new Set('(,=:[!&|?{};+-*%<>~^'.split(''));
const REGEX_AFTER_WORDS = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'instanceof', 'yield', 'await']);
// 引数が名前1つのアロー関数の頭「(x) =>」（かっこの中と => の前の空白も含む。中にコメントがあれば外さない）。
// 1番目のかっこは名前。=> は含めない（あとの字はふつうに写す）
const ARROW_ONE_PARAM = /^\(\s*([A-Za-z_$][\w$]*)\s*\)(?=\s*=>)/;
const isIdentChar = (c) => /[A-Za-z0-9_$\u0080-￿]/.test(c);

// 行の途中の空白（字と字のあいだ）を残す必要があるか。左の字 a と右の字 b で決める。
// - 語と語（識別子・キーワード・数）のあいだ：「return x」「a in b」
// - 数と .：「1 .toString()」（「1.toString()」は読めない）。? と .：「a ? .5 : 1」（「?.」と読まれうる）
// - 続けると別の記号になる組：「a + +b」「a - -b」「a / /re/」「a < !--b」（HTML のコメント）「a-- > b」
// - 正規表現のあとの語「/re/ in o」（フラグと読まれる）、「a < /re/」（</ になる）
// それ以外（記号の前後、文字列・テンプレート・正規表現の前後）は消してよい
function needSpace(a, b) {
  if (isIdentChar(a) && isIdentChar(b)) return true;
  if (b === '.' && (/[0-9]/.test(a) || a === '?')) return true;
  if ((a === '+' && b === '+') || (a === '-' && b === '-')) return true;
  // 正規表現の終わりの / と語：「/re/ instanceof RegExp」（続けるとフラグと読まれる）。割り算「a / b」の空白も残るが少ない
  if (a === '/' && (b === '/' || b === '*' || isIdentChar(b))) return true;
  // < と /：「a < /script/.source」（続けると </script になり、埋め込みのタグの書き換え〔escapeForTag〕に掛かる）
  if (a === '<' && b === '/') return true;
  if ((a === '<' && b === '!') || (a === '-' && b === '>')) return true;
  return false;
}

// 改行をつないでよいか（T-614b。D-155）。改行は自動セミコロン挿入（ASI）の手がかりなので、次のどちらかのときだけつなぐ。
// (1) 行末（直前の意味のある字 a）が、式も文も終われない記号：; , { ( [ . ? : = ! ~ * % & | ^ < > と、単独の + -。
//     このあとに ; を補うと構文として成り立たないので、ASI は起きていない。改行は空白と同じ。
//     ++ と -- は後置もあり（「i++\nf()」は ASI が効く）、つながない（直前の字を ) として持つので、ここで外れる）。
//     ) ] } 語 数 文字列 テンプレート 正規表現 で終わる行は、このあとで ASI が効きうるのでつながない
// (2) 次の行の頭（次の意味のある字 b と、その次の字 b2）が、前の行の続きにしかなれない記号：} ) ] ; , : ? と、
//     数でない .（「.5」は数）、=> でない =、& | ^ % < > *、!= の !。
//     ASI はこの字の前に ; を補わない（補うと構文として成り立たない。} の前は改行がなくても補う）。
//     return・throw・break・continue・yield の直後（改行があると値を取らない）でも、これらの字は値の頭になれないので意味は同じ。
//     後置の ++ --（次の行の頭）、=>（前に改行を置けない）、( [ ` + - / ! 語 で始まる行はつながない
// つないだ所の空白は、ほかの空白と同じく needSpace で要るかを決める（「a +\n+b」は「a+ +b」）。
// 文字列・テンプレート文字列の中の改行は写すだけで、ここを通らない。
// つないだあとに ASI を頼る所が残っていれば構文として読めなくなり、checkJs が止める
const JOIN_AFTER = new Set(';,{([.?:=!~*%&|^<>+-'.split(''));
const JOIN_BEFORE = new Set('})];,:?&|^%<>*'.split(''));
function joinAfter(a) {
  return JOIN_AFTER.has(a);
}
function joinBefore(b, b2) {
  if (JOIN_BEFORE.has(b)) return true;
  if (b === '.') return !/[0-9]/.test(b2 || '');
  if (b === '=') return b2 !== '>';
  if (b === '!') return b2 === '=';
  return false;
}

// JS: コメント、行頭の字下げ、行末の空白を消し、行の途中の空白も要らないものは消す（needSpace）。
// 改行も、ASI の意味を変えない所（joinAfter・joinBefore）はつなぐ。空の行は消す。行番号は src と合わなくなる（D-155）。
// 文字列・テンプレート文字列・正規表現は中身をそのまま写す
export function minifyJs(text, name = 'js') {
  const lines = []; // 出力の行
  let line = ''; // いまの行
  let i = 0;
  const n = text.length;
  let prev = ''; // 直前の意味のある文字（コメントと空白を除く）
  let prevWord = ''; // 直前の語（識別子・キーワード）
  const templateDepth = []; // テンプレート文字列の ${ の中にいるとき、その時点の { の深さ
  let braces = 0;
  const where = (k) => `${name}:${text.slice(0, k).split('\n').length}`;

  // 行の途中の空白は、すぐには写さず「空白があった」とだけ覚え、次の字を写すときに要るかを決める（needSpace）
  let pendingSpace = false;
  // つながなかった改行。次の意味のある字を見て、つなぐか（joinBefore）を決める
  let pendingBreak = false;
  // } で終わる行のあとの、語で始まる行への改行（lines の番号。その行のあとの改行）
  const braceBreaks = [];
  // コードの改行（コメントの中の改行も同じ）。行が空なら何もしない（空の行を作らない）
  const newline = () => {
    if (line === '' || pendingBreak) return;
    if (joinAfter(prev)) pendingSpace = true;
    else pendingBreak = true;
  };
  // 次の意味のある字（b と b2）が来たとき、残っている改行を決める
  const resolveBreak = (b, b2) => {
    if (!pendingBreak) return;
    pendingBreak = false;
    if (joinBefore(b, b2)) {
      pendingSpace = true;
      return;
    }
    // } で終わる行と語で始まる行の改行は、あとで（joinBraceBreaks）つなげるか確かめる。行の番号を覚えておく
    if (line[line.length - 1] === '}' && isIdentChar(b)) braceBreaks.push(lines.length);
    lines.push(line);
    line = '';
    pendingSpace = false;
  };
  const flushSpace = (next) => {
    if (pendingSpace && line !== '' && needSpace(line[line.length - 1], next)) line += ' ';
    pendingSpace = false;
  };
  const put = (s) => {
    flushSpace(s[0]);
    line += s;
  };
  // 複数行にまたがる文字の塊（テンプレート文字列など）はそのまま写す。中の改行で行を区切る（字下げと行末の空白は消さない）
  const putVerbatim = (s) => {
    flushSpace(s[0]);
    const parts = s.split('\n');
    for (let k = 0; k < parts.length; k++) {
      if (k > 0) {
        lines.push(line);
        line = '';
      }
      line += parts[k];
    }
  };

  // テンプレート文字列の本文を、閉じる ` か ${ まで写す（i からそこまで）。${ で止まったら true。
  // 本文は i + skip から読む：開きの ` からなら skip = 1（` 自身を閉じと取り違えない）、${ … } のあとの続きなら 0
  const scanTemplate = (skip) => {
    const start = i;
    let j = i + skip;
    while (j < n) {
      const c = text[j];
      if (c === '\\') {
        j += 2;
        continue;
      }
      if (c === '`') {
        putVerbatim(text.slice(start, j + 1));
        i = j + 1;
        return false;
      }
      if (c === '$' && text[j + 1] === '{') {
        putVerbatim(text.slice(start, j + 2));
        i = j + 2;
        return true;
      }
      j++;
    }
    fail(`${where(start)} 閉じていないテンプレート文字列があります`);
  };
  // テンプレート文字列を読んだあと。${ で止まったら式の始まり（{ のあと）、閉じたら値のあと
  const afterTemplate = (inExpr) => {
    if (inExpr) {
      templateDepth.push(braces);
      prev = '{';
    } else {
      prev = '`';
    }
    prevWord = '';
  };

  while (i < n) {
    const c = text[i];
    const d = text[i + 1];
    if (c === '\n') {
      newline();
      i++;
      continue;
    }
    if (c === ' ' || c === '\t' || c === '\r') {
      if (c !== '\r') pendingSpace = true;
      i++;
      continue;
    }
    if (c === '/' && d === '/') {
      const end = text.indexOf('\n', i);
      i = end < 0 ? n : end;
      continue;
    }
    if (c === '/' && d === '*') {
      const end = text.indexOf('*/', i + 2);
      if (end < 0) fail(`${where(i)} 閉じていないコメントがあります`);
      // 改行を含むコメントは改行として働く（自動セミコロン挿入）。含まないものは空白として働く
      if (text.slice(i, end + 2).includes('\n')) newline();
      else pendingSpace = true;
      i = end + 2;
      continue;
    }
    resolveBreak(c, d);
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && text[j] !== c) {
        if (text[j] === '\\') j++;
        else if (text[j] === '\n') fail(`${where(i)} 閉じていない文字列があります`);
        j++;
      }
      if (j >= n) fail(`${where(i)} 閉じていない文字列があります`);
      putVerbatim(text.slice(i, j + 1));
      i = j + 1;
      prev = c;
      prevWord = '';
      continue;
    }
    if (c === '`') {
      afterTemplate(scanTemplate(1));
      continue;
    }
    if (c === '}' && templateDepth.length > 0 && templateDepth[templateDepth.length - 1] === braces) {
      // ${ … } の終わり。テンプレート文字列の続きへ
      templateDepth.pop();
      put('}');
      i++;
      afterTemplate(scanTemplate(0));
      continue;
    }
    if ((c === '+' || c === '-') && d === c) {
      // ++ と -- のあとの / は割り算（「++/re/」は構文として成り立たない）
      put(c + d);
      i += 2;
      prev = ')';
      prevWord = '';
      continue;
    }
    if (c === '/') {
      const regexStart =
        prev === '' || REGEX_AFTER_CHARS.has(prev) || prev === '}' || (isIdentChar(prev) && REGEX_AFTER_WORDS.has(prevWord));
      if (regexStart) {
        let j = i + 1;
        let inClass = false;
        while (j < n) {
          const r = text[j];
          if (r === '\n') fail(`${where(i)} 正規表現の終わりが見つかりません（割り算と見分けられない書き方かもしれません）`);
          if (r === '\\') {
            j += 2;
            continue;
          }
          if (r === '[') inClass = true;
          else if (r === ']') inClass = false;
          else if (r === '/' && !inClass) break;
          j++;
        }
        if (j >= n) fail(`${where(i)} 正規表現の終わりが見つかりません`);
        j++;
        while (j < n && /[A-Za-z]/.test(text[j])) j++; // フラグ
        put(text.slice(i, j));
        i = j;
        prev = '/';
        prevWord = '';
        continue;
      }
    }
    if (isIdentChar(c)) {
      let j = i + 1;
      while (j < n && isIdentChar(text[j])) j++;
      const word = text.slice(i, j);
      // 小数の頭の 0（0.5 → .5。同じ値で、構文木も同じ。T-614c）。0 のあとの . と数字は、次の字から写す
      // （「a ? .5 : 1」の ? と . のあいだの空白は needSpace が残す）
      if (word === '0' && text[j] === '.' && /[0-9]/.test(text[j + 1] || '')) {
        i = j;
        continue;
      }
      put(word);
      prev = word[word.length - 1];
      prevWord = word;
      i = j;
      continue;
    }
    if (c === '(') {
      // 引数が名前1つのアロー関数のかっこ「(x) =>」は外す（「x=>」。T-614c）。同じ意味で、構文木も同じ
      const arrow = ARROW_ONE_PARAM.exec(text.slice(i, i + 64));
      if (arrow) {
        put(arrow[1]);
        prev = arrow[1][arrow[1].length - 1];
        prevWord = arrow[1];
        i += arrow[0].length;
        continue;
      }
    }
    if (c === '{') braces++;
    else if (c === '}') {
      braces--;
      // } の前の ; は要らない（文の終わりは } でも決まる。T-614c）。行の最後の ; は記号の ; だけ
      // （文字列・テンプレート・正規表現は引用符・` ・/ とフラグで終わる）。空の文（「if (a) ;}」）を消すと
      // 構文として読めなくなり、checkJs が止める
      if (line.endsWith(';')) line = line.slice(0, -1);
    }
    put(c);
    prev = c;
    prevWord = '';
    i++;
  }
  if (templateDepth.length > 0) fail(`${name}: テンプレート文字列の \${ が閉じていません`);
  lines.push(line);
  return joinBraceBreaks(lines, braceBreaks).replace(/\n+$/, '') + '\n';
}

// } で終わる行と語（識別子・キーワード・数）で始まる行の改行をつなぐ（T-614c）。
// 改行が意味を持つのは、次の字が前の続きになれず ASI が ; を補うときと、改行を挟めない所（return・break・continue・throw・
// yield・async の直後、後置の ++ --、=> の前）だけ。} と語のあいだはそのどれでもないので、つないだあとも構文として読めるなら、
// 改行のあった所で ASI は起きていなかった（語が } の続きとして読めた）ことになり、意味も構文木も同じ。
// つなぐと読めなくなる所（「const o = {}」のあとの文など。ASI が ; を補っていた）は改行のまま残す。
// どれをつなげるかは、まとめてつないで読めるかを試し、読めなければ半分に分けて試す（読めるかは checkJs と同じ vm.Script）。
// もとのコードが読めないとき（断片のテストなど）は何もつながない
function joinBraceBreaks(lines, candidates) {
  const plain = lines.join('\n');
  if (candidates.length === 0 || !parsesJs(plain)) return plain;
  const joined = new Set();
  const build = (set) => {
    let out = lines[0];
    for (let k = 1; k < lines.length; k++) out += (set.has(k - 1) ? '' : '\n') + lines[k];
    return out;
  };
  const tryGroup = (group) => {
    const trial = new Set(joined);
    for (const k of group) trial.add(k);
    if (parsesJs(build(trial))) {
      for (const k of group) joined.add(k);
      return;
    }
    if (group.length === 1) return;
    const mid = group.length >> 1;
    tryGroup(group.slice(0, mid));
    tryGroup(group.slice(mid));
  };
  tryGroup(candidates);
  return build(joined);
}

function parsesJs(code) {
  try {
    new vm.Script(code);
    return true;
  } catch {
    return false;
  }
}

// 変換のあとも構文として読めるか確かめる（実行はしない）。元が読めるのに変換後が読めなければ MinifyError
export function checkJs(original, minified, name = 'js') {
  const parses = (code) => {
    try {
      new vm.Script(code, { filename: name });
      return null;
    } catch (e) {
      return e;
    }
  };
  const after = parses(minified);
  if (after && !parses(original)) fail(`${name} を小さくしたら構文として読めなくなりました（${after.message}）。--no-minify で確かめてください`);
}
