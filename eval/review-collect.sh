# sh eval/review-collect.sh <n> <fixture>: collect one reviewed fixture into eval/results/iter-<n>/<fixture>
# and print the judge prompt
W=${WORK:-/home/user/eval-work}
n=$1; f=$2; out=eval/results/iter-$n
src=$W/$f/.bugless/threads/2026-12-14-eval-$n
mkdir -p "$out/$f" && cp "$src/steps.json" "$src/report.txt" "$out/$f/"
for x in checks.json inventory.md review.md steps.before-review.json; do cp "$src/$x" "$out/$f/" 2>/dev/null; done
[ -d "$src/files" ] && cp -r "$src/files" "$out/$f/"
node eval/judge-prompt.js "$W" "$f" "$out" | grep -v '^inventory'
