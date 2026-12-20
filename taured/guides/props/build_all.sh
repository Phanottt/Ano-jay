#!/usr/bin/env bash
# Rebuild every Sculta prop and place: scripts -> GLBs -> public/sculpt -> engine renders -> sheets -> PDF.
# Run from anywhere. Needs python3 (+ pillow), Node 18+, the project's node_modules, and Sculta
# (npx fetches it, or set SCULTA=/path/to/sculta-3d/bin/sculta.mjs).
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
SC=${SCULTA:+node $SCULTA}; SC=${SC:-npx -y -p sculta-3d sculta}
cd "$HERE"
python3 gen_props.py src
mkdir -p glb "$ROOT/public/sculpt"
for f in src/props/*.sculta src/places/*.sculta; do
  b=$(basename "$f" .sculta); echo "sculta: $b"
  $SC eval --scene --out "glb/$b.glb" "$f" > /dev/null
done
# every part must touch the rest of its object (nothing floating): stop here if not
python3 attach_check.py "${SCULTA:-$(npm root -g 2>/dev/null)/sculta-3d/bin/sculta.mjs}" src/props/*.sculta src/places/*.sculta | tee /dev/stderr | grep -q "loose parts: 0$"
cp glb/*.glb "$ROOT/public/sculpt/"
python3 - <<'PY'
import json
i = json.load(open('src/index.json'))
items = [{'id': p['id'], 'name': p['name'], 'kind': 'prop'} for p in i['props']] + [{'id': p['id'], 'name': p['name'], 'kind': 'place'} for p in i['places']]
open('../../src/tr/sculptIndex.ts', 'w').write("// generated from guides/props/src/index.json by guides/props/build_all.sh: the Sculta things and places, in sheet order\n"
    "export const SCULPT: {id: string; name: string; kind: 'prop' | 'place'}[] = " + json.dumps(items, indent=1) + ";\n")
print(len(items), 'items')
PY
N=$(python3 -c "import json; i=json.load(open('src/index.json')); print(2*(len(i['props'])+len(i['places']))-1)")
cd "$ROOT"
rm -rf out/propsheet
node scripts/stills.mjs PropSheet out/propsheet $(seq -s, 0 $N) --scale 0.5 --rebundle
python3 guides/props/make_prop_sheets.py out/propsheet
echo "done: guides/props/glb, img, Props_and_Places_References.pdf"
