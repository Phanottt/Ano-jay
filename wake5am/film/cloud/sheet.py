import sys,glob
from PIL import Image, ImageDraw
d=sys.argv[1]; cols=int(sys.argv[2]) if len(sys.argv)>2 else 4
fs=sorted(glob.glob(d+'/t*.png'),key=lambda f:float(f.split('/t')[-1][:-4]))
if len(sys.argv)>3: fs=[f for f in fs if float(f.split('/t')[-1][:-4]) in set(map(float,sys.argv[3].split(',')))]
ims=[Image.open(f) for f in fs]; w,h=ims[0].size; rows=(len(ims)+cols-1)//cols
sh=Image.new('RGB',(w*cols,h*rows))
for i,(im,f) in enumerate(zip(ims,fs)):
    sh.paste(im,((i%cols)*w,(i//cols)*h)); ImageDraw.Draw(sh).text(((i%cols)*w+6,(i//cols)*h+h-14),f.split('/t')[-1][:-4]+'s',fill=(255,255,0))
sh.save(d+'/sheet.png')
