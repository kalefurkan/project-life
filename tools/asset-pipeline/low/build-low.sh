#!/bin/bash
# Hand-tuned 'low' sources: optimize.mjs uses assets/generated-low/<path> instead of assets/generated/<path> for the low profile.
set -e; cd "$(dirname "$0")/../../.."
for k in Bookcase_Books Desk OfficeChair; do
  blender -b -P tools/asset-pipeline/low/simplify-furniture.py -- assets/generated/furniture/qt_fu_$k.glb assets/generated-low/furniture/qt_fu_$k.glb 1180 2>&1 | grep '^tris'
done
