"""Prepare offline Blender sources for the existing city environment models."""
import bpy
import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from furnishings import ROOT, generator, pl

for group, name in [('nature', 'nature'), ('crossings', 'crossing')]:
    module = generator(name)
    directory = ROOT / 'assets/review' / group
    directory.mkdir(parents=True, exist_ok=True)
    for kind in module.KINDS:
        obj, _ = module.build(kind)
        # Preserve the original road datum and the lamp pole pivot.
        bpy.context.preferences.filepaths.save_version = 0
        for material in obj.data.materials:
            material.diffuse_color = material.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value
        path = directory / kind
        pl.save_source(str(path.with_suffix('.blend')))
        pl.export(str(path.with_suffix('.glb')), [obj], ao=False)
