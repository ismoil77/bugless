#!/bin/sh
# Prepares one iteration: fresh fixture repos, apps running, prompts written.
# sh eval/iterate.sh <n> [fixture ...]   (work dir /home/user/eval-work, prompts in /home/user/prompts)
set -e
n="$1"; shift
here="$(cd "$(dirname "$0")" && pwd)"
work=/home/user/eval-work; prompts=/home/user/prompts
pkill -f "eval/stand.js" 2>/dev/null || true
sh "$here/plugin-copy.sh" "/home/user/put-$n"
node "$here/build.js" "$work" "$@" >/dev/null
(nohup node "$here/stand.js" "$work" "$@" > /home/user/stand.log 2>&1 &)
node -e "setTimeout(()=>{},1500)"
mkdir -p "$prompts"
for f in "$@"; do node "$here/prompt.js" "/home/user/put-$n" "$work" "$f" "2026-12-14-eval-$n" > "$prompts/gen$n-$f.txt"; done
grep -c listening /home/user/stand.log
