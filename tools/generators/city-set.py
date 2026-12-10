"""Builds the whole city building set: one GLB per place lot, sized from packages/world-system (district lots).
Usage: python3 tools/generators/city-set.py [id ...]   (needs `blender` on PATH)"""
import json, os, re, subprocess, sys
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
src = open(os.path.join(ROOT, 'packages/world-system/src/index.ts')).read()
s = src[src.index('export const buildings'):]
s = s[:s.index('];')]
lots = re.findall(r"id:'(\w+)'.*?w:([\d.]+),d:([\d.]+),h:([\d.]+),face:(\d)", s)
skip = {'site', 'greenhouse', 'barn'}  # gameplay props, drawn by code
only = set(sys.argv[1:])
# every building kind the other neighbourhoods use (hoods.ts buildingKinds), built at the middle of its size range
kinds = re.search(r'export const buildingKinds[^=]*=\{(.*?)\n\};', open(os.path.join(ROOT, 'packages/world-system/src/hoods.ts')).read(), re.S).group(1)
KT = {'tower': ('tower', 'tower'), 'twin': ('tower', 'twin'), 'spire': ('tower', 'spire'), 'slab': ('slab', None), 'flats': ('apartment', None),
      'row': ('terrace', None), 'villa': ('house', None), 'cottage': ('house', None), 'stone': ('stone', None), 'cabin': ('cabin', None),
      'shop': ('shop', None), 'mall': ('mall', None), 'office': ('office', None), 'lab': ('office', None), 'hotel': ('apartment', None),
      'warehouse': ('warehouse', None), 'works': ('factory', None), 'silo': ('silo', None), 'barn': ('barn', None), 'greenhouse': ('greenhouse', None),
      'faculty': ('civic', 'faculty'), 'civic': ('civic', 'civic'), 'clinic': ('civic', 'clinic'), 'hall': ('civic', 'museum'), 'barracks': ('barracks', None)}
extra = []
for k, w0, w1, d0, d1, h0, h1 in re.findall(r"(\w+):\{w:\[([\d.]+),([\d.]+)\],d:\[([\d.]+),([\d.]+)\],h:\[([\d.]+),([\d.]+)\]\}", kinds):
    t, fl = KT[k]
    extra.append(('k_' + k, (float(w0) + float(w1)) / 2, (float(d0) + float(d1)) / 2, (float(h0) + float(h1)) / 2, t, fl))
# profession workplaces and neighbourhood landmarks (professions.ts `at:`, hoods.ts landmarks)
extra += [('w_fishmarket', 9, 7, 5, 'fishmarket', None), ('w_port', 10, 8, 8, 'harbour', None), ('w_mine', 10, 8, 9, 'minehead', None),
          ('w_rail', 14, 8, 6, 'station', None), ('w_fire', 12, 9, 6, 'firestation', None), ('w_airport', 16, 10, 8, 'terminal', None),
          ('w_workshop', 9, 7, 5, 'workshop', None), ('w_bakery', 8, 6.5, 4.6, 'bakery', None), ('w_depot', 14, 9, 6.5, 'depot', None),
          ('w_garage', 13, 9, 6.5, 'busgarage', None), ('w_court', 13, 9, 8, 'civic', 'court'), ('w_farm', 9, 7, 6, 'house', None),
          ('beachbar', 6, 4, 3.6, 'beachbar', None), ('bazaar', 14, 10, 7.6, 'bazaar', None)]
gen = os.path.join(ROOT, 'tools/generators/city-building.py')
jobs = []
for pid, w, d, h, face in lots:
    if int(face) % 2:  # sideways lots: the game turns the building a quarter, so its own width is the lot depth
        w, d = d, w
    if pid in skip or (only and pid not in only):
        continue
    jobs.append((pid, {'id': pid, 'w': float(w), 'd': float(d), 'h': float(h)}))
for pid, w, d, h, t, fl in extra:
    if not only or pid in only:
        jobs.append((pid, dict({'id': pid, 'w': w, 'd': d, 'h': h, 'template': t}, **({'flavor': fl} if fl else {}))))
from concurrent.futures import ThreadPoolExecutor
def run(job):
    pid, params = job
    out = os.path.join(ROOT, 'assets/generated/buildings/cb_' + pid)
    r = subprocess.run(['blender', '-b', '-P', gen, '--', json.dumps(params), out], capture_output=True, text=True)
    err = [l for l in (r.stdout + r.stderr).splitlines() if 'Error' in l or 'Traceback' in l or 'line ' in l]
    return pid + (' OK' if os.path.exists(out + '.glb') and r.returncode == 0 else ' FAIL ' + ' | '.join(err[-4:]))
with ThreadPoolExecutor(6) as ex:
    for line in ex.map(run, jobs): print(line)

# size + sign anchor table for the game client
table = {}
for pid in [l[0] for l in lots] + [e[0] for e in extra]:
    f = os.path.join(ROOT, 'assets/generated/buildings/cb_' + pid + '.json')
    if os.path.exists(f):
        m = json.load(open(f))
        table[pid] = {'size': m['size'], 'sign': m['sign']}
json.dump(table, open(os.path.join(ROOT, 'apps/game-client/src/art/city-buildings.json'), 'w'), indent=1)
