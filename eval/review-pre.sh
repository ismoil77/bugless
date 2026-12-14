# sh eval/review-pre.sh <n> <fixture>: keep the first helper's steps before the review
# (steps.before-review.json in the run folder, a copy in eval/results/iter-<n>-pre/<fixture>)
W=${WORK:-/home/user/eval-work}
d=$W/$2/.bugless/threads/2026-12-14-eval-$1
out=eval/results/iter-$1-pre/$2
cp "$d/steps.json" "$d/steps.before-review.json" && mkdir -p "$out" && cp "$d/steps.json" "$d/report.txt" "$out/"
cp "$d/inventory.md" "$out/" 2>/dev/null; true
