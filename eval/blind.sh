#!/bin/sh
# Blind comparison: one judge scores the new checklist and an older one of the same fixture as A and B.
# WORK=<work dir> sh eval/blind.sh <n> <fixture> <previous iteration> <letter of the new one: A|B> <plugin copy>
# Writes eval/results/iter-<n>/<fixture>/judge.json (new) and judge-previous.json.
n="$1"; f="$2"; old="$3"; L="$4"; plugin="$5"; O=$([ "$L" = A ] && echo B || echo A)
here="$(cd "$(dirname "$0")" && pwd)"; root="$(dirname "$here")"; W=${WORK:-/home/user/eval-work}; b=$W/blind/$f
cd "$root" || exit 1
WORK=$W sh "$here/review-collect.sh" "$n" "$f" > /dev/null
rm -rf "$b"; mkdir -p "$b/$L" "$b/$O"
for x in steps.json report.txt checks.json; do
  cp "$here/results/iter-$n/$f/$x" "$b/$L/" 2>/dev/null; cp "$here/results/iter-$old/$f/$x" "$b/$O/" 2>/dev/null
done
cat > "$W/usage/$f-judge-prompt.txt" <<T
Read \`$here/judge.md\` and follow it for TWO checklists of the same feature, A and B, written by different helpers. Judge both by exactly the same measure.
Be strict: an item is \`covered\` only when the steps or checks exercise every part the item names, and \`correct\` only when they say all of it. An item covered in part is \`covered: true, correct: false\`, with the missing part in \`note\`.
A checklist without checks.json simply has none; that is not a fault.
To save work, in \`claims\` list only the claims that are \`contradicted\` or \`unsupported\`, and add a field \`"claims_total": <number of claims you checked>\`.
Repo: \`$W/$f\` (the feature is the uncommitted change; read the code, change nothing, do not call the running app, do not open \`.bugless/\` there).
Intent: \`$here/fixtures/$f/task.md\`. Items: \`$here/fixtures/$f/truth.json\` (use "items" only).
Checklists: \`$b/A/\` and \`$b/B/\` (steps.json, report.txt, checks.json if present). Do not read anything under eval/results.
Output: \`$b/A/judge.json\` and \`$b/B/judge.json\`. Reply with the one line of judge.md for each, prefixed A: and B:.
T
name=$(node -p "require('$plugin/.claude-plugin/plugin.json').name") # bugless or bugless-lite
claude -p --plugin-dir "$plugin" --agent "$name:helper" --permission-mode auto --add-dir "$here" --output-format json < "$W/usage/$f-judge-prompt.txt" > "$W/usage/$f-judge.json" 2> "$W/usage/$f-judge.err"
cp "$b/$L/judge.json" "$here/results/iter-$n/$f/judge.json"; cp "$b/$O/judge.json" "$here/results/iter-$n/$f/judge-previous.json"
