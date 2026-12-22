#!/bin/sh
# Copies each fixture's finished run into the results of an iteration.
# sh eval/collect.sh <work dir> <run name> <results dir>
set -e
work="$1"; run="$2"; out="$3"
for d in "$work"/*/; do
  name=$(basename "$d"); src="$d.bugless/threads/$run"
  [ -f "$src/steps.json" ] || continue
  mkdir -p "$out/$name"
  cp "$src/steps.json" "$out/$name/"
  [ -f "$src/checks.json" ] && cp "$src/checks.json" "$out/$name/" || true
  [ -f "$src/report.txt" ] && cp "$src/report.txt" "$out/$name/" || true
  [ -d "$src/files" ] && cp -r "$src/files" "$out/$name/" || true
done
