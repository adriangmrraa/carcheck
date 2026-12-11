"""Generate original, clearly illustrative Car Check artwork; never fetches vendor imagery."""
from pathlib import Path
import hashlib
import json
import math
import os
import random
import re
from PIL import Image, ImageFont, ImageDraw

ROOT=Path(__file__).resolve().parents[1] / 'public/shop'
BASE=Path(os.getenv('SHOP_FONT_ROOT','/usr/share/fonts/truetype/artifacts'))
FONT=BASE/'barlow-condensed/BarlowCondensed_700Bold.ttf'
INTER=BASE/'inter/Inter_700Bold.ttf'
CATEGORIES={
  'Packs de actualización': ('PACK DE ACTUALIZACIÓN',(234,103,112),'folio'),
  'Escáneres e interfaces': ('ESCÁNERES E INTERFACES',(227,107,102),'screen'),
  'Línea pesada': ('LÍNEA PESADA',(237,165,100),'heavy'),
  'Combos de equipos': ('COMBO DE EQUIPOS',(191,145,214),'combo'),
  'Motos': ('DIAGNÓSTICO PARA MOTOS',(110,185,184),'moto'),
}
W,H=720,460

def wrapped(d,words,f,maxw):
    lines=[]; line=''
    for word in words:
        next=(line+' '+word).strip()
        if d.textlength(next,font=f)<=maxw:
            line=next
        elif line:
            lines.append(line); line=word
        else:
            return []
    if line: lines.append(line)
    return lines

def artwork(p,index):
    title,tone,glyph=CATEGORIES[p['category']]
    if glyph=='screen' and p['kind'] in ('hand','dongle'): glyph=p['kind']
    rng=random.Random(p['id'])
    cx=rng.randint(530,680); cy=rng.randint(170,290); hue=rng.random()*.22+.78
    im=Image.new('RGB',(W,H))
    im.putdata([(int(16+.095*tone[0]*f),int(18+.079*tone[1]*f),int(26+.125*tone[2]*f)) for y in range(H) for x in range(W) for f in [max(0,1-math.hypot((x-cx)/740,(y-cy)/440))*hue]])
    d=ImageDraw.Draw(im)
    dim=tuple(int(x*.34) for x in tone); quiet=(166,171,188); paper=(248,243,245)
    d.rectangle((13,13,W-14,H-14),outline=(54,52,64),width=1)
    d.line((41,H-75,W-41,H-75),fill=(62,59,70),width=1)
    d.line((41,64,96,64),fill=tone,width=3)
    small=ImageFont.truetype(INTER,15)
    d.text((41,31),'CAR CHECK  /  SHOP',font=small,fill=paper)
    brand=p['brand'].upper()
    d.text((675,34),brand,font=small,fill=tone,anchor='ra')
    d.text((41,80),title,font=small,fill=tone)
    gx=501+rng.randrange(-8,9); gy=116+rng.randrange(-8,9)
    d.rounded_rectangle((gx-16,gy-16,gx+168,gy+222),radius=17,outline=dim,width=1)
    for s in range(4):
        x=gx+s*46
        d.line((x,gy-7,x,gy+216),fill=(57,51,64),width=1)
    for s in range(5):
        y=gy+46*s
        d.line((gx-7,y,gx+156,y),fill=(57,51,64),width=1)
    def line(pts,th=2):d.line([(x+gx,y+gy) for x,y in pts],fill=tone,width=th,joint='curve')
    def rect(x,y,w,h,r=10,fill=(23,23,34),stroke=tone):
        d.rounded_rectangle((gx+x,gy+y,gx+x+w,gy+y+h),radius=r,fill=fill,outline=stroke,width=2)
    def dot(x,y,r=4,fill=tone):d.ellipse((gx+x-r,gy+y-r,gx+x+r,gy+y+r),fill=fill)
    if glyph=='folio':
        rect(38,22,105,146,8,stroke=dim);rect(22,37,105,146,8);rect(36,55,76,55,5,stroke=dim)
        line([(46,82),(57,82),(64,68),(72,95),(81,77),(99,77)],2)
        for i in range(3): line([(38,126+i*13),(102-i*11,126+i*13)])
    elif glyph=='combo':
        rect(4,57,107,91);rect(16,69,83,55,4,stroke=dim)
        line([(111,94),(132,94),(132,74),(145,74)],2);rect(124,92,26,69,7)
        line([(137,92),(137,72),(144,61)],2)
        d.text((gx+138,gy+128),'+',font=small,fill=tone,anchor='mm')
    elif glyph=='heavy':
        rect(5,51,124,83,12,stroke=dim);line([(12,140),(140,140)],2)
        line([(16,113),(16,81),(86,81),(86,112),(134,112),(126,90),(106,90),(106,81)],3)
        dot(42,123,12);dot(108,123,12);dot(42,123,6,fill=(25,24,36));dot(108,123,6,fill=(25,24,36))
    elif glyph=='moto':
        for x in (37,114):d.ellipse((gx+x-18,gy+103,gx+x+18,gy+139),outline=tone,width=3)
        line([(28,121),(60,86),(87,89),(113,121),(80,121),(59,94),(43,94)],3)
        line([(107,112),(100,71),(113,61),(126,64)],3)
    elif glyph=='dongle':
        rect(39,67,72,72,10);rect(50,48,49,29,7,stroke=dim)
        for x in range(57,94,9):dot(x,60,3)
        line([(51,101),(64,101),(70,91),(80,110),(89,101),(99,101)],3)
    elif glyph=='hand':
        rect(42,26,76,154,18);rect(53,44,53,64,7,stroke=dim)
        line([(62,79),(70,79),(76,65),(84,89),(96,79)],2)
        for x in (63,80,97):dot(x,130)
    else:
        rect(8,42,141,114,19);rect(21,56,115,74,8,stroke=dim)
        vals=[78+rng.randint(-15,31) for _ in range(8)]
        line(list(zip(range(32,129,13), vals)),3);dot(79,144)
        for xx in (26,45,109,128):dot(xx,144,2)
    for j in range(15):
        x=42+j*10
        if rng.random()<.6:d.line((x,H-57,x,H-43),fill=dim,width=2)
    d.text((225,H-50),'CATÁLOGO DE DIAGNÓSTICO',font=small,fill=quiet,anchor='lm')
    d.text((680,H-50),f'FICHA  /  {index:02d}',font=small,fill=tone,anchor='rm')
    for size in range(67,29,-2):
        ft=ImageFont.truetype(FONT,size)
        lines=wrapped(d,p['name'].upper().split(),ft,408)
        if lines and len(lines)<=3 and (len(lines)-1)*(size*.91)+size<=201: break
    assert lines and len(lines)<=3,p['id']
    top=153+(68-size)*.22
    for row,text in enumerate(lines):
        d.text((40,top+row*round(size*.91)),text,font=ft,fill=paper)
    return im

def main():
    catalog=json.loads((ROOT/'catalog.json').read_text())
    manifest=ROOT/'product-images.json'
    existing=json.loads(manifest.read_text())['images'] if manifest.exists() else {}
    result={}
    out=ROOT/'media/products';out.mkdir(parents=True,exist_ok=True)
    seen=set()
    for n,p in enumerate(catalog['items'],1):
        sku=p['id'];assert re.fullmatch(r'[a-z0-9-]+',sku) and sku not in seen
        seen.add(sku)
        if existing.get(sku,{}).get('kind')=='photo-approved':
            row=existing[sku];assert row.get('source') and row.get('permission'),sku
            assert (ROOT/'media'/row['file']).is_file(),sku
            result[sku]=row;continue
        name=f'products/{sku}.webp'; f=ROOT/'media'/name
        artwork(p,n).save(f,'WEBP',quality=79,method=6)
        assert f.stat().st_size<45000,(f,p['id'])
        result[sku]={'file':name,'kind':'illustration','width':W,'height':H}
    assert len({hashlib.sha256((ROOT/'media'/v['file']).read_bytes()).digest() for v in result.values()})==len(result)
    manifest.write_text(json.dumps({'schema':1,'images':result},indent=2,ensure_ascii=False)+'\n')
    print(len(result),'imágenes',sum((ROOT/'media'/v['file']).stat().st_size for v in result.values()),'bytes')

if __name__=='__main__':main()
