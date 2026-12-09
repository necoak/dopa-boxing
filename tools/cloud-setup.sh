#!/bin/bash
# ドパ拳：claude.ai/code の環境の「セットアップスクリプト」欄に、このファイルの中身をそのまま貼る（D-042、docs/dev-plan.md 9節）。
# e2e（画面の回帰テスト）に要る npm のパッケージ（package-lock.json のとおり）と、足りなければブラウザ（Chromium・WebKit）を入れる。
#
# - エージェントは npm install・npm ci・npx を使わない（CLAUDE.md）。入れるのはこのスクリプトだけ
# - e2e.config.mjs と package-lock.json のあるリポジトリを全部探して、それぞれに npm ci をする
#   （ドパ球と同じ環境を使っていても、1つ目で止まらない。ドパ球のスクリプトは最初の1つだけだった）
# - ブラウザは、要る版がもう置き場にあれば取得しない。クラウドの標準イメージの /opt/pw-browsers に
#   合う版が入っていることが多い（2026-12-09 に確かめた）。なければ /opt/ms-playwright に入れる
# - 失敗しても、セッションは始められるように必ず 0 で終わる。最後の「e2e の準備：」の行が結果
# - 通信先：registry.npmjs.org（npm）。ブラウザを取得するときだけ cdn.playwright.dev と
#   playwright.download.prss.microsoft.com、Ubuntu のパッケージの置き場（ブラウザが使うライブラリ。root のときだけ）
# - DOPA_SETUP_DRY=1 を付けると、何も入れずに、見つけたものとするはずのことだけを出す（エージェントが確かめるとき用）
set -u

export E2E_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1 NO_UPDATE_NOTIFIER=1
INSTALL_DIR=/opt/ms-playwright                      # 取得するときの置き場
BROWSER_DIRS=("$INSTALL_DIR" /opt/pw-browsers)      # 探す置き場（tools/e2e.mjs と同じ順）
DRY="${DOPA_SETUP_DRY:-}"

log() { echo "[dopa-setup] $*"; }
problems=()

log "ユーザー：$(id -un 2>/dev/null || echo 不明)（uid $(id -u 2>/dev/null || echo ?)） HOME：${HOME:-なし} 今の場所：$(pwd)"
log "OS：$( (. /etc/os-release 2>/dev/null && echo "$PRETTY_NAME") || uname -a)"
log "Node：$(node -v 2>/dev/null || echo なし) npm：$(npm -v 2>/dev/null || echo なし)"
log "日本語のフォント：$(fc-list :lang=ja 2>/dev/null | wc -l) 個"
[ -n "$DRY" ] && log "DOPA_SETUP_DRY：何も入れない"

# Node の版（e2e 0.26.1 は 22.22.3 以上、24 系なら 24.8 以上）
if ! node -e 'const [a,b,c]=process.versions.node.split(".").map(Number);process.exit(a>24||(a===24&&b>=8)||(a===22&&(b>22||(b===22&&c>=3)))?0:1)' 2>/dev/null; then
  problems+=("Node の版が足りない（$(node -v 2>/dev/null || echo なし)。22.22.3 以上が要る）")
fi

# リポジトリを全部探す（e2e.config.mjs と package-lock.json があるフォルダ）。
# セットアップスクリプトは、ふつうリポジトリを置いたフォルダで動く。決め打ちせず、いくつかの場所を見る
repos=()
add_repo() {
  local d="$1" r
  [ -n "$d" ] && [ -f "$d/e2e.config.mjs" ] && [ -f "$d/package-lock.json" ] || return 0
  d="$(cd "$d" && pwd -P)"
  for r in ${repos[@]+"${repos[@]}"}; do [ "$r" = "$d" ] && return 0; done
  repos+=("$d")
}
for d in "${CLAUDE_PROJECT_DIR:-}" "$(pwd)" "$(pwd)"/* "${HOME:-/nonexistent}"/* /home/*/* /workspace/* /workspaces/*; do add_repo "$d"; done
if [ ${#repos[@]} -eq 0 ]; then
  while IFS= read -r f; do add_repo "$(dirname "$f")"; done < <(find / -maxdepth 5 -name e2e.config.mjs -not -path '*/node_modules/*' -not -path '/proc/*' 2>/dev/null)
fi
log "リポジトリ：${repos[*]:-見つからない}"
[ ${#repos[@]} -eq 0 ] && problems+=("リポジトリが見つからず、npm ci をしていない（node_modules がない）")

# そのリポジトリの e2e が使うブラウザの置き場の名前（playwright-core の browsers.json から読む）
need_of() {
  node -e '
    const fs=require("fs"),p=require("path");
    const f=[p.join(process.argv[1],"node_modules/@e2e-dev/web/node_modules/playwright-core/browsers.json"),p.join(process.argv[1],"node_modules/playwright-core/browsers.json")].find(x=>fs.existsSync(x));
    if(!f)process.exit(1);
    const r=Object.fromEntries(JSON.parse(fs.readFileSync(f,"utf8")).browsers.map(b=>[b.name,b.revision]));
    console.log("chromium_headless_shell-"+r["chromium-headless-shell"]+" webkit-"+r.webkit);' "$1" 2>/dev/null
}
# 要るブラウザが全部そろっている置き場（なければ空）
have_dir() {
  local dir n ok
  for dir in "${BROWSER_DIRS[@]}"; do
    ok=1
    for n in $1; do [ -f "$dir/$n/INSTALLATION_COMPLETE" ] || ok=0; done
    [ "$ok" = 1 ] && { echo "$dir"; return 0; }
  done
  return 1
}

deps=""
if [ "$(id -u 2>/dev/null)" = "0" ]; then deps="--with-deps"; fi

for repo in ${repos[@]+"${repos[@]}"}; do
  name="$(basename "$repo")"
  if [ -n "$DRY" ]; then
    log "$name：npm ci をするはず（$repo）"
  else
    log "$name：npm ci（$repo）"
    if ! (cd "$repo" && npm ci --no-audit --no-fund); then
      problems+=("$name：npm ci が通らなかった")
      continue
    fi
  fi
  need="$(need_of "$repo")"
  if [ -z "$need" ]; then
    [ -n "$DRY" ] && log "$name：node_modules がまだないので、要るブラウザの版は npm ci のあとで分かる" || problems+=("$name：playwright-core の browsers.json が読めない")
    continue
  fi
  if dir="$(have_dir "$need")"; then
    log "$name：ブラウザはもうある（$need、置き場 $dir）。取得しない"
    continue
  fi
  if [ -n "$DRY" ]; then
    log "$name：ブラウザを $INSTALL_DIR に入れるはず（$need）"
    continue
  fi
  log "$name：ブラウザを入れる（$need → $INSTALL_DIR $deps）"
  if ! mkdir -p "$INSTALL_DIR" 2>/dev/null || [ ! -w "$INSTALL_DIR" ]; then
    problems+=("$name：ブラウザの置き場（$INSTALL_DIR）に書けない")
    continue
  fi
  if ! (cd "$repo" && PLAYWRIGHT_BROWSERS_PATH="$INSTALL_DIR" ./node_modules/.bin/e2e-web install chromium webkit $deps); then
    problems+=("$name：ブラウザを入れられなかった")
  fi
  chmod -R a+rwX "$INSTALL_DIR" 2>/dev/null
  have_dir "$need" >/dev/null || problems+=("$name：入れたあともブラウザがそろっていない（$need）")
done

for dir in "${BROWSER_DIRS[@]}"; do
  log "ブラウザの置き場（$dir）：$(ls "$dir" 2>/dev/null | tr '\n' ' ')"
done

if [ ${#problems[@]} -eq 0 ]; then
  log "e2e の準備：OK"
else
  log "e2e の準備：足りない → $(IFS='／'; echo "${problems[*]}")"
fi
exit 0
