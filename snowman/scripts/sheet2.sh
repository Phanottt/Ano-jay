#!/bin/bash
# usage: sheet2.sh name t1 t2 ...   -> out/<name>/sheet.png (frames at 60 fps, scale 0.4)
name=$1; shift
frames=""; for t in "$@"; do f=$(python3 -c "print(round($t*60))"); frames="$frames,$f"; done
frames=${frames#,}
rm -rf out/$name; node scripts/stills.mjs Film out/$name $frames --scale 0.4 --rebundle >/dev/null 2>&1
python3 - "$name" <<'PY'
import sys,glob
from PIL import Image
n=sys.argv[1]
fs=sorted(glob.glob(f'out/{n}/Film_*.png'))
ims=[Image.open(f) for f in fs]
cols=min(len(ims),6)
rows=(len(ims)+cols-1)//cols
w,h=ims[0].size
o=Image.new('RGB',(w*cols,h*rows))
for i,im in enumerate(ims):o.paste(im,((i%cols)*w,(i//cols)*h))
o.save(f'out/{n}/sheet.png')
print(o.size)
PY
