#!/bin/sh
# Copies what the plugin ships (no eval/, docs/, site/, demo/) into a folder for the helpers under test.
# sh eval/plugin-copy.sh <dest>
set -e
dest="$1"; src="$(cd "$(dirname "$0")/.." && pwd)"
rm -rf "$dest"; mkdir -p "$dest"
for d in skills rules templates examples project-template agents .claude-plugin; do cp -r "$src/$d" "$dest/"; done
