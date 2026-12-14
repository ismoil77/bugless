#!/bin/sh
# Prepares one run without touching other runs: its own work dir, plugin copy and port offset,
# so two plugin versions can run side by side.
# sh eval/run.sh <n> <plugin copy dir> <work dir> <port offset> <fixture ...>
# Then per fixture: generator prompt /home/user/prompts/gen<n>-<f>.txt; WORK=<work dir> sh eval/review-pre.sh <n> <f>;
# PORT_OFFSET=<offset> node eval/review-prompt.js <plugin> <work> <f> 2026-12-14-eval-<n>; WORK=<work dir> sh eval/review-collect.sh <n> <f>.
set -e
n="$1"; plugin="$2"; work="$3"; off="$4"; shift 4
here="$(cd "$(dirname "$0")" && pwd)"
prompts=/home/user/prompts
node "$here/build.js" "$work" "$@" >/dev/null
(PORT_OFFSET="$off" nohup node "$here/stand.js" "$work" "$@" > "/home/user/stand-$n.log" 2>&1 &)
node -e "setTimeout(()=>{},1500)"
mkdir -p "$prompts"
for f in "$@"; do PORT_OFFSET="$off" node "$here/prompt.js" "$plugin" "$work" "$f" "2026-12-14-eval-$n" > "$prompts/gen$n-$f.txt"; done
grep -c listening "/home/user/stand-$n.log"
