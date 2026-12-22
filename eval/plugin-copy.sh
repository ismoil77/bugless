#!/bin/sh
# Copies what the plugin ships (no eval/, docs/, site/, demo/) into a folder for the helpers under test.
# sh eval/plugin-copy.sh <dest> [<repo of the plugin, e.g. ../bugless-lite>]
set -e
dest="$1"; src="${2:-$(cd "$(dirname "$0")/.." && pwd)}"
rm -rf "$dest"; mkdir -p "$dest"
for d in skills rules templates examples project-template agents .claude-plugin; do [ ! -d "$src/$d" ] || cp -r "$src/$d" "$dest/"; done
