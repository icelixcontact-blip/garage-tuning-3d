#!/usr/bin/env bash
set -euo pipefail

INPUT="${1:?Usage: ./scripts/compress-glb.sh <input.glb> <output.glb>}"
OUTPUT="${2:?Usage: ./scripts/compress-glb.sh <input.glb> <output.glb>}"

npx --yes @gltf-transform/cli optimize "$INPUT" "$OUTPUT" \
  --compress draco \
  --texture-compress webp \
  --texture-size 2048 \
  --simplify false

echo "Export compressé : $OUTPUT"
