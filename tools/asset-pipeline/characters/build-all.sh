set -e
cd /Users/furkan/Documents/GitHub/project-life
P=.local/packs; G=$PWD/assets/generated/characters; GT=tools/asset-pipeline/node_modules/.bin/gltf-transform
U="$PWD/$P/quaternius-ual/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb"
blender -b "$P/quaternius-modular-men/All together/Blends/Humans_Master.blend" -P tools/asset-pipeline/characters/build-character.py -- male $G/qt_char_male.glb 2>&1 | grep BUILT
blender -b "$P/quaternius-modular-women/All together/Blends/All together.blend" -P tools/asset-pipeline/characters/build-character.py -- female $G/qt_char_female.glb 2>&1 | grep BUILT
for s in male female; do
  blender -b -P tools/asset-pipeline/characters/retarget-ual.py -- $G/qt_char_$s.glb "$U" $G/qt_char_$s.rt.glb 2>&1 | grep -c RETARGET
  mv $G/qt_char_$s.rt.glb $G/qt_char_$s.glb
  $GT optimize $G/qt_char_$s.glb assets/optimized/characters/qt_char_$s.glb --compress meshopt --texture-compress false --simplify false --join false --flatten false --palette false 2>&1 | tail -1
done
