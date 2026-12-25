// 安全領域（T-701）：src/ui/app.js の fitInsets は、CSS の「vh・dvh」と「(min-height: Npx)・(max-height: Npx)」だけを書き直して
// 安全領域の分を引く。ほかの書き方をすると引き忘れになるので、使っていないことを確かめる。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src');
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const files = (dir, ext) => readdirSync(join(SRC, dir)).filter((f) => f.endsWith(ext)).map((f) => ({ f, text: readFileSync(join(SRC, dir, f), 'utf8') }));

test('CSS の高さは、安全領域を引ける書き方（vh・dvh・min-height と max-height の px）だけを使う（T-701）', () => {
  let conditions = 0;
  for (const { f, text } of files('styles', '.css')) {
    const css = strip(text);
    assert.doesNotMatch(css, /[\d.](?:svh|lvh|vb|svb|lvb|dvb|vmin|vmax)\b/, `${f}: 書き直せない単位`);
    for (const [, cond] of css.matchAll(/@media([^{]*)\{/g)) {
      const rest = cond.replace(/\((?:min|max)-height:\s*[\d.]+px\)/g, () => (conditions++, ''));
      assert.doesNotMatch(rest, /height|aspect-ratio/, `${f}: 書き直せない高さの条件 @media${cond}`);
    }
    if (f !== 'base.css') assert.doesNotMatch(css, /safe-area-inset/, `${f}: 安全領域は base.css の #app だけが持つ`);
  }
  assert.ok(conditions > 0, '高さの条件が1つも見つからない（検査が効いていない）');
});

test('画面のファイルは表示領域の高さを自分で測らず、ui.area を使う（T-701）', () => {
  for (const { f, text } of files('ui', '.js')) {
    if (!/^(screen-|parts)/.test(f)) continue;
    const code = text.replace(/^\s*\/\/.*$/gm, '').replace(/typeof global\.innerHeight/g, '');
    assert.doesNotMatch(code, /innerHeight|documentElement\.clientHeight/, f);
  }
});
