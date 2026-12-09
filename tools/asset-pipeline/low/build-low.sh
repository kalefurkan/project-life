#!/bin/bash
# Hand-tuned sources per profile: optimize.mjs uses assets/generated-<profile>/<path> instead of assets/generated/<path>.
set -e; cd "$(dirname "$0")/../../.."
run() { mkdir -p "$(dirname "$3")"; blender -b -P tools/asset-pipeline/low/simplify-furniture.py -- "$1" "$3" "$2" 2>&1 | grep '^tris' | sed "s|^|$3 |"; }
for k in Bookcase_Books Desk OfficeChair; do run assets/generated/furniture/qt_fu_$k.glb 1180 assets/generated-low/furniture/qt_fu_$k.glb; done
for k in Bookcase_Books Desk; do run assets/generated/furniture/qt_fu_$k.glb 2450 assets/generated-mobile/furniture/qt_fu_$k.glb; done
for k in Bookcase_Books Desk; do run assets/generated/furniture/qt_fu_$k.glb 2450 assets/generated-web/furniture/qt_fu_$k.glb; done
for p in web mobile; do run assets/generated/vehicles/kn_garbage_truck.glb 2950 assets/generated-$p/vehicles/kn_garbage_truck.glb; done
