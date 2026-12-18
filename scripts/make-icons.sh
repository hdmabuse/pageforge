#!/usr/bin/env bash
# Gera build/icon.png (512x512) usando o ImageMagick. Requer `convert` (pacote imagemagick).
# O PNG é versionado no repositório; este script existe apenas para regenerá-lo.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

convert -size 512x512 gradient:'#3a4252-#14171d' "$TMP/bg.png"
convert -size 512x512 xc:none -fill white -draw "roundrectangle 14,14 497,497 116,116" "$TMP/mask.png"
convert "$TMP/bg.png" "$TMP/mask.png" -alpha off -compose CopyOpacity -composite "$TMP/base.png"
convert "$TMP/base.png" \
  -fill none -stroke '#ff8a3d' -strokewidth 38 \
  -draw "stroke-linecap round stroke-linejoin round path 'M 200,172 L 118,258 L 200,344'" \
  -draw "path 'M 312,172 L 394,258 L 312,344'" \
  -stroke '#f5f1e8' -strokewidth 30 \
  -draw "stroke-linecap round path 'M 296,158 L 216,358'" \
  build/icon.png

echo "Ícone gerado em build/icon.png"
