# Erzeugt die PNG-Icons (einmalig): python3 scripts/make-icons.py
from PIL import Image, ImageDraw
def make(size, radius_frac, path, pad=0.0):
    s = size*4
    im = Image.new('RGBA',(s,s),(0,0,0,0)); d = ImageDraw.Draw(im)
    if radius_frac is None: d.rectangle([0,0,s,s], fill='#5b5bd6')
    else: d.rounded_rectangle([0,0,s-1,s-1], radius=int(s*radius_frac), fill='#5b5bd6')
    k = s*(1-2*pad)/512; o = s*pad
    pts=[(o+150*k,o+262*k),(o+228*k,o+340*k),(o+370*k,o+174*k)]
    w=int(52*k)
    d.line(pts, fill='white', width=w, joint='curve')
    for p in (pts[0],pts[2]): d.ellipse([p[0]-w/2,p[1]-w/2,p[0]+w/2,p[1]+w/2], fill='white')
    im.resize((size,size), Image.LANCZOS).save(path)
make(192,0.22,'public/icon-192.png'); make(512,0.22,'public/icon-512.png')
make(512,None,'public/icon-maskable-512.png',pad=0.1); make(180,None,'public/apple-touch-icon.png',pad=0.04)
