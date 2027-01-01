"""Cuts the texture sheet into tiling textures + one sign atlas.
usage: build_textures.py <sheet.jpg> <font_dir> <out_dir>"""
import sys, random, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
sheet, fonts, out = sys.argv[1:4]
A = Image.open(sheet).convert('RGB'); k = A.width/2000; random.seed(4)
crop = lambda x0,y0,x1,y1: A.crop([round(v*k) for v in (x0,y0,x1,y1)])
def warp(quad, w, h):  # quad TL TR BR BL in sheet px -> rect
    s=[(x*k,y*k) for x,y in quad]; d=[(0,0),(w,0),(w,h),(0,h)]; m=[];b=[]
    for (x,y),(u,v) in zip(d,s):
        m+= [[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]]; b+=[u,v]
    return A.transform((w,h), Image.PERSPECTIVE, list(np.linalg.solve(np.array(m,float),b)), Image.BICUBIC)
def jit(im, a): return ImageEnhance.Brightness(im).enhance(1+random.uniform(-a,a))
def boards(src, cols, rows, W, H, amp):
    o=Image.new('RGB',(W,H)); w=W//cols; h=H/rows
    for r in range(rows):
        off=random.choice([0,w//2,w//3])
        for c in range(cols):
            im=jit(random.choice(src),amp).resize((w,round(h)+1),Image.LANCZOS)
            if random.random()<.5: im=im.transpose(Image.FLIP_LEFT_RIGHT)
            d=ImageDraw.Draw(im); d.line([(0,0),(0,h)],fill=(52,36,26),width=2)
            x=(c*w+off)%W; y=round(r*h); o.paste(im,(x,y))
            if x+w>W: o.paste(im,(x-W,y))
    return o
# pier deck
ys=[36,93,150,208,266,323,380]
pl=[crop(40,ys[i],384,ys[i+1]-.5) for i in range(6)]
boards(pl,2,14,1024,1024,.09).save(out+'/deck.jpg',quality=88)
crop(44,154,380,202).resize((512,64),Image.LANCZOS).save(out+'/wood.jpg',quality=88)
# road: warmed like the views, white edge lines
r=np.asarray(crop(434,36,778,380).resize((512,512),Image.LANCZOS)).astype(float)
r=r*[1.18,1.10,1.02]+[6,4,0]; r=Image.fromarray(r.clip(0,255).astype('uint8'))
n=Image.effect_noise((512,512),70).filter(ImageFilter.GaussianBlur(1)).point(lambda v:255 if v>98 else 90)
for x in (12,492): r.paste((226,222,210),(x,0,x+8,512),n.crop((x,0,x+8,512)))
r.save(out+'/road.jpg',quality=88)
# railing paint, one plank strip
crop(830,181,1170,225).resize((512,64),Image.LANCZOS).save(out+'/rail.jpg',quality=90)
# siding, from the lettering-free rows of the corn dog wall
sb=[crop(1222,66,1566,91),crop(1222,327,1566,350),crop(1222,354,1566,378),crop(1222,38,1566,62)]
boards(sb,2,16,1024,512*2,.1).save(out+'/siding.jpg',quality=88)
# ---- atlas
AT=Image.new('RGBA',(2048,2048),(120,110,95,0)); R={}; cur=[8,8,0]
def put(name,im):
    im=im.convert('RGBA'); w,h=im.size
    if cur[0]+w+8>2048: cur[0]=8; cur[1]+=cur[2]+12; cur[2]=0
    x,y=cur[:2]; assert y+h<2048,name
    if im.getextrema()[3][0]==255: AT.paste(im.resize((w+8,h+8)),(x-4,y-4))
    AT.paste(im,(x,y)); cur[0]+=w+12; cur[2]=max(cur[2],h)
    R[name]=[(x+1)/2048,1-(y+h-1)/2048,(x+w-1)/2048,1-(y+1)/2048]
L=lambda x,y:(580+x*360/660-670*360/660,480+y*360/660)
put('standF',warp([L(914,30),L(1247,44),L(1247,134),L(914,137)],640,200))
put('standS',warp([L(752,44),L(904,29),L(904,136),L(752,131)],400,200))
put('standP',warp([L(920,352),L(1246,314),L(1246,402),L(912,460)],640,200))
put('standQ',warp([L(756,330),L(800,335),L(800,425),L(756,402)],200,200))
aw=warp([L(918,142),L(1242,137),L(1306,188),L(956,203)],640,160); put('awn',aw)
put('wall',crop(1222,36,1566,380).resize((448,448),Image.LANCZOS))
F=lambda n,s:ImageFont.truetype(f'{fonts}/{n}-latin-400-normal.woff2',s)
grain=Image.effect_noise((1100,700),26).filter(ImageFilter.GaussianBlur(1.2)); streak=grain.resize((2200,140)).resize((1100,700))
def age(im,a=.55):
    w,h=im.size; g=np.asarray(streak.crop((0,0,w,h))).astype(float)+np.asarray(grain.crop((0,0,w,h)))-256
    p=np.asarray(im).astype(float); p[...,:3]=(p[...,:3]+g[...,None]*a).clip(0,255); return Image.fromarray(p.astype('uint8'))
def text(d,box,t,font,fill,out=None,sw=0):
    x0,y0,x1,y1=box; s=300
    while True:
        f=F(font,s); b=d.textbbox((0,0),t,font=f,stroke_width=sw)
        if b[2]-b[0]<=x1-x0 and b[3]-b[1]<=y1-y0: break
        s-=3
    d.text(((x0+x1-b[0]-b[2])/2,(y0+y1-b[1]-b[3])/2),t,font=f,fill=fill,stroke_width=sw,stroke_fill=out)
def sign(name,w,h,bg,bd,items,shape='r'):
    im=Image.new('RGBA',(w,h),bg+(0,)); d=ImageDraw.Draw(im)
    def body(c,i):
        if shape=='p':
            d.rounded_rectangle((i,h*.3+i,w-i,h-i),14,fill=c); d.ellipse((w*.1+i,i,w*.9-i,h*.9),fill=c)
        elif shape=='e': d.rounded_rectangle((i,i,w-i,h-i),h//2,fill=c)
        else: d.rectangle((i,i,w-i,h-i),fill=c)
    body(bd,0); body(bg,9)
    for b,t,f,c,o,sw in items: text(d,[b[0]*w,b[1]*h,b[2]*w,b[3]*h],t,f,c,o,sw)
    put(name,age(im))
cream=(240,222,178); red=(158,44,34); brown=(112,66,36); W=(245,240,226)
sign('plaque',560,250,(232,204,150),brown,[((.1,.34,.9,.7),'CORN DOGS','bowlby-one',red,cream,3),((.24,.77,.76,.9),'FRESH ON THE PIER','anton',brown,None,0),((.4,.1,.6,.26),'* * *','bowlby-one',red,None,0)],'p')
sign('candy',560,120,(150,200,205),(238,232,214),[((.06,.16,.94,.84),'COTTON CANDY','bowlby-one',(200,52,48),W,4)])
sign('corn2',560,120,(224,178,84),(150,92,40),[((.08,.16,.92,.84),'CORN DOGS','bowlby-one',(176,50,34),cream,4)])
sign('souv',640,120,(226,170,168),(240,232,220),[((.05,.16,.95,.84),'SOUVENIRS','bowlby-one',(168,40,44),W,4)])
sign('arcade',560,150,(236,222,190),(176,60,44),[((.07,.16,.93,.84),'ARCADE','bowlby-one',(186,52,40),(244,206,110),5)])
sign('snow',560,120,(70,128,160),(232,228,214),[((.08,.16,.92,.84),'LEMONADE','bowlby-one',(244,214,96),(36,70,96),4)])
sign('dogs',300,120,(206,58,48),W,[((.12,.2,.88,.8),'DOGS','bowlby-one',W,(120,24,24),3)],'e')
sign('arch',900,150,(222,178,84),(60,130,134),[((.14,.18,.86,.82),'CORN DOGS','bowlby-one',(172,48,36),cream,5)])
sign('fam',160,70,(238,190,40),(150,110,20),[((.15,.16,.85,.84),'FAM','anton',(30,28,24),None,0)])
sign('door',160,120,(232,182,34),(232,182,34),[((.1,.08,.9,.48),'CORN','bowlby-one',(30,28,24),None,0),((.1,.54,.9,.94),'DOGS','bowlby-one',(30,28,24),None,0)])
sign('plate',120,60,(226,226,218),(90,90,90),[((.12,.2,.88,.8),'PIER 27','anton',(40,60,110),None,0)])
im=Image.new('RGBA',(640,40),(236,232,216,255)); d=ImageDraw.Draw(im)
for i in range(64):
    d.rectangle((i*10,(i%2)*20,i*10+9,(i%2)*20+19),fill=(24,24,24))
put('check',im)
# shelves of goods behind counters
def shelf(name,base,pal,w=512,h=256,rows=4):
    im=Image.new('RGBA',(w,h),base+(255,)); d=ImageDraw.Draw(im); H=h/rows
    for r in range(rows):
        x=6
        while x<w-16:
            bw=random.randint(9,26); bh=random.uniform(.4,.8)*H; y=(r+1)*H-6
            c=random.choice(pal); d.rectangle((x,y-bh,x+bw,y),fill=c); d.rectangle((x,y-bh*.6,x+bw,y-bh*.35),fill=tuple(min(255,v+50) for v in c)); x+=bw+random.randint(2,7)
        d.rectangle((0,(r+1)*H-6,w,(r+1)*H),fill=(98,76,56))
    put(name,age(im,.4))
shelf('goods',(54,46,44),[(150,54,48),(178,140,70),(70,104,128),(190,180,160),(96,120,90),(120,70,90)])
im=Image.new('RGBA',(512,256),(66,62,58,255)); d=ImageDraw.Draw(im)  # kitchen, like the stand interior
for y in range(0,256,9): d.line((0,y,512,y),fill=(60,56,52))
d.rectangle((40,20,150,90),fill=(210,200,170)); 
for i in range(5): d.rectangle((52,30+i*11,138-i*9,34+i*11),fill=(140,60,44))
d.rectangle((250,60,360,170),fill=(150,152,150)); d.rectangle((262,74,348,118),fill=(40,44,46)); d.rectangle((262,126,348,160),fill=(112,114,114))
d.rectangle((0,170,512,256),fill=(118,118,114)); d.rectangle((0,170,512,178),fill=(160,162,160))
for x in range(0,512,86): d.line((x,178,x,256),fill=(84,84,82),width=3)
d.rectangle((400,110,424,170),fill=(190,50,40)); d.rectangle((432,112,454,170),fill=(222,180,50)); put('kitchen',age(im,.4))
AT.save(out+'/atlas.webp',quality=90); json.dump(R,open(out+'/atlas.json','w'))
# pennants: first four flags of row one, cut by their own outline in UV
crop(1605,30,1800,145).resize((512,302),Image.LANCZOS).save(out+'/flags.jpg',quality=90)
