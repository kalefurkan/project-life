#!/usr/bin/env bash
# V2.1 shared contract: the room state (Player, Vehicle, CityState in apps/game-server/src/rooms.ts) is the single source.
# Generates the Unity C# classes from it. `--check` only compares (CI / tests) and fails when the committed files are stale.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
out="$root/apps/unity-client/Assets/Scripts/Net/Generated"
mode="${1:-write}"
target="$out"
[ "$mode" = "--check" ] && target="$(mktemp -d)"
mkdir -p "$target"
(cd "$root/apps/game-server" && ./node_modules/.bin/schema-codegen src/rooms.ts --output "$target" --csharp --namespace ProjectLife.Net >/dev/null)
if [ "$mode" = "--check" ]; then
  # Compare only the files this script generates (the folder also holds Messages.cs from generate-unity-messages.mjs).
  for f in "$target"/*.cs; do cmp -s "$f" "$out/$(basename "$f")" || { echo "Unity schema is stale: run tools/contracts/generate-unity-schema.sh"; rm -rf "$target"; exit 1; }; done
  true || { echo "Unity schema is stale: run tools/contracts/generate-unity-schema.sh"; rm -rf "$target"; exit 1; }
  rm -rf "$target"; echo "Unity schema is up to date"
else
  echo "generated into $out"
fi
