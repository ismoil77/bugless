#!/bin/sh
# One fixture through the shipped plugin, as SKILL.md does it: writer and reviewer at the same time,
# then the reviewer's second half, --check and preflight. Helpers run as the plugin's own agent in Claude Code.
# WORK=<work dir> sh eval/live.sh <n> <plugin copy> <fixture>      (after eval/run.sh <n> ...)
# Answers with time, tokens and cost of each part go to $WORK/usage/<fixture>-{writer,questions,review}.json
n="$1"; plugin="$2"; f="$3"; here="$(cd "$(dirname "$0")" && pwd)"
W=${WORK:-/home/user/eval-work}; run=2026-12-14-eval-$n; r=$W/$f/.bugless/threads/$run; u=$W/usage
name=$(node -p "require('$plugin/.claude-plugin/plugin.json').name") # bugless or bugless-lite
mkdir -p "$r" "$u"; cd "$W/$f" || exit 1
node "$plugin/skills/$name/facts.js" "$W/$f" "$r" > "$u/$f-facts.txt"
ask() { claude -p --plugin-dir "$plugin" --agent "$name:helper" --permission-mode auto --output-format json "$@"; }
sid=$(node -p 'crypto.randomUUID()')
node "$here/review-prompt.js" "$plugin" "$W" "$f" "$run" \
 | sed -e 's/ (steps.json, inventory.md, report.txt and files\/ are there, written by another helper)//' \
       -e 's/The helper has already prepared the data: do not reset it\./Another helper is preparing the data right now: do not reset it./' \
       -e 's/first and follow it\./first and do its first half (sections 1 and 2) only./' \
       -e 's/Reply with your review lines, nothing else\./Reply with `bugless questions: N, checks: K`, nothing else./' > "$u/$f-review-prompt.txt"
date +%s > "$u/$f-start"
ask < "/home/user/prompts/gen$n-$f.txt" > "$u/$f-writer.json" 2> "$u/$f-writer.err" &
a=$!
ask --session-id "$sid" < "$u/$f-review-prompt.txt" > "$u/$f-questions.json" 2> "$u/$f-questions.err" &
wait $a $!
node "$plugin/skills/$name/server.js" "$r" --check || exit 1
cp "$r/steps.json" "$r/steps.before-review.json"
echo "The steps are written. Do the second half of the guide (the section \"The second half, short\"). Reply with your review lines, nothing else." \
 | ask --resume "$sid" > "$u/$f-review.json" 2> "$u/$f-review.err"
node "$plugin/skills/$name/server.js" "$r" --check
node "$plugin/skills/$name/preflight.js" "$r"
date +%s > "$u/$f-end"
