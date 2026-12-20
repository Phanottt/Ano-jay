#!/usr/bin/env bash
# Rebuild the whole base cast: scripts -> GLBs -> renders -> turnaround sheets -> PDF.
# Needs python3 (+ pillow for sheets), Node 18+, and Sculta (npx fetches it, or set SCULTA to a local sculta.mjs).
set -e
cd "$(dirname "$0")"
SC=${SCULTA:+node $SCULTA}; SC=${SC:-npx -y -p sculta-3d sculta}
python3 gen.py src
mkdir -p glb png sheets
for f in src/*.sculta; do
  b=$(basename "$f" .sculta)
  $SC eval --scene --out "glb/$b.glb" "$f" > /dev/null
  [ "$b" = lineup ] && continue
  for v in front right back iso; do $SC eval --scene --out png/tmp.glb --render "png/${b}_$v.png" --view $v --size 700 "$f" > /dev/null; done
done
$SC eval --scene --out png/tmp.glb --render png/lineup_front.png --view front --size 2400 src/lineup.sculta > /dev/null
python3 -c "from PIL import Image; im=Image.open('png/lineup_front.png'); w,h=im.size; im.crop((0,int(h*.35),w,int(h*.67))).save('sheets/lineup_front.png')"
python3 sheet.py
python3 make_characters_pdf.py
echo "done: glb/ sheets/ Character_References.pdf"
