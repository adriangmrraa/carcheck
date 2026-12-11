#!/usr/bin/env python3
"""Render five original CAR CHECK /shop editorial pack covers (Pillow + WebP)."""
from __future__ import annotations

import argparse
from io import BytesIO
from pathlib import Path
from random import Random
from math import exp, sin
import json

from PIL import Image, ImageDraw, ImageFont, features

W, H = 1120, 630
ROOT = Path(__file__).resolve().parents[1]
PACKS = (
    ("pack-4-esquemas-mercosur-1du4c", "Pack 4", ("Esquemas", "Mercosur"), "diagrama", (243, 99, 108)),
    ("pack-7-esquemas-mercosur-1idov", "Pack 7", ("Diagnóstico", "Mercosur"), "onda", (117, 224, 194)),
    ("pack-3-soft-online-versiones-2026-1m2fp", "Pack 3", ("Información", "técnica online"), "archivo", (122, 181, 252)),
    ("pack-5-cobertura-full-r0ql7", "Pack 5", ("Cobertura", "ampliada"), "alcance", (248, 185, 102)),
    ("pack-5-para-scanner-multimarca-delphi-1llm7", "Pack 5", ("Equipos", "Delphi"), "conector", (197, 153, 253)),
)
TYPES = {"diagrama":"LECTURA / CIRCUITOS", "onda":"SEÑAL / ANÁLISIS", "archivo":"CONSULTA / EN LÍNEA",
         "alcance":"COBERTURA / CONSULTA", "conector":"INTERFAZ / COMPATIBILIDAD"}

def font(size, headline=False):
    choices = (
        ROOT / "public/assets" / ("barlow-bold.ttf" if headline else "inter.ttf"),
        Path("/usr/share/fonts/truetype/dejavu") / ("DejaVuSans-Bold.ttf" if headline else "DejaVuSans.ttf"),
    )
    for candidate in choices:
        if candidate.is_file():
            return ImageFont.truetype(str(candidate), size)
    try:
        return ImageFont.truetype("DejaVuSans-Bold.ttf" if headline else "DejaVuSans.ttf", size)
    except OSError as exc:
        raise SystemExit("Instalá Barlow/Inter del repo o DejaVuSans antes de generar.") from exc

def rgba(rgb, alpha=255):
    return (*rgb, alpha)

def canvas(color, variant):
    """A low-contrast workspace: muted hue and a warm spill behind the symbol."""
    rng = Random(variant)
    b = Image.new("RGB", (280, 158))
    px = b.load()
    for y in range(158):
        for x in range(280):
            nx, ny = x/279, y/157
            w = .33 * exp(-((nx-.81)**2/.061+(ny-.5)**2/.23))
            v = max(0, 1-((nx-.5)**2+(ny-.5)**2)*.7)
            noise = rng.uniform(-2.2, 2.2)
            px[x,y] = tuple(max(0, min(255, round(a*v+w*c+noise))) for a,c in zip((12, 16, 24),color))
    return b.resize((W,H), Image.Resampling.BICUBIC).convert("RGBA")

def icon(draw, art, accent):
    hi, med, low = rgba(accent), rgba(accent,130), rgba(accent,49)
    neutral = (243,238,236,174)
    def line(coords, color=hi, width=4): draw.line(coords, fill=color, width=width, joint="curve")
    def circle(x,y,r,color=hi,width=3): draw.ellipse((x-r,y-r,x+r,y+r),outline=color,width=width)
    def dot(x,y,r=5,color=hi): draw.ellipse((x-r,y-r,x+r,y+r),fill=color)
    def panel(box, r=14, outline=med, fill=(10,14,22,232)):
        draw.rounded_rectangle(box,radius=r,fill=fill,outline=outline,width=3)

    if art=="diagrama":
        # Generic, deliberately non-functional topology. No vehicle, pin or actual wiring.
        for a in ((612,210,716,261),(745,187,853,238),(859,277,991,334),
                  (738,384,865,439),(612,326,716,378),(899,395,1005,442)):
            panel(a,9);line([(a[0]+15,(a[1]+a[3])//2),(a[2]-15,(a[1]+a[3])//2)],neutral,2)
        for p in [[(716,235),(732,235),(732,213),(745,213)],[(800,238),(800,306),(859,306)],
                  [(664,261),(664,326)],[(716,352),(780,352),(780,384)],
                  [(932,334),(932,365),(952,365),(952,395)],[(865,411),(899,411)]]:
            line(p);dot(*p[0],4);dot(*p[-1],4)
    elif art=="onda":
        panel((625,166,1000,463))
        for x in range(650,981,44): line([(x,222),(x,394)],low,2)
        for y in range(224,395,42): line([(649,y),(979,y)],low,2)
        line([(648+i,322+int((27+20*sin(i*.018)**2)*sin(i*.067))) for i in range(332)],hi,5)
        line([(650,355),(698,355),(698,334),(736,334),(736,355),(789,355),(789,335),
              (825,335),(825,355),(868,355),(868,333),(905,333),(905,355),(977,355)],rgba(accent,120),3)
        for x in (650,667,684): dot(x,194,4,med)
        draw.text((655,414),"SEÑAL ILUSTRATIVA",font=font(17),fill=neutral)
    elif art=="archivo":
        panel((650,196,851,447));panel((693,165,894,419))
        for y in (220,251,282,313,344): line([(730,y),(849,y)],med,3)
        circle(912,350,87,low,3);circle(912,350,70,hi,4)
        draw.ellipse((883,280,941,420),outline=med,width=3)
        for y in [321,350,380]: line([(864,y),(960,y)],med,3)
        dot(912,350,10);line([(967,308),(990,282),(1016,282)],hi,4);dot(1016,282)
    elif art=="alcance":
        for j in range(4):
            a=11*j
            panel((656-a,218-a,950+a,416+a),20,low if j else med,(10,14,22,92) if j else (10,14,22,244))
        for (x,y) in [(753,305),(804,274),(856,321),(804,361)]:
            line([(804,322),(x,y)],med,3);circle(x,y,10,hi,3)
        circle(804,322,58,low,2);circle(804,322,20,hi,4);dot(804,322,6)
        for x,y,sgn in [(641,197,1),(967,197,-1),(641,442,1),(967,442,-1)]:
            line([(x,y+(-20 if y>300 else 20)),(x,y),(x+23*sgn,y)],hi,4)
    else:
        # Symbolic interface, not a product silhouette nor an actual set of pin positions.
        panel((663,221,938,421),28,med,(12,15,23,253))
        line([(717,220),(717,191),(764,191)],hi,5);dot(764,191,6)
        line([(777,421),(777,452),(851,452)],hi,5);dot(851,452,6)
        line([(938,323),(981,323),(981,359),(1017,359)],med,5);dot(1017,359)
        line([(662,324),(618,324),(618,292),(593,292)],med,5);dot(593,292)
        for x in (718,796,874): circle(x,321,16,hi,4);dot(x,321,6)
        line([(736,321),(777,321)],med,3);line([(814,321),(855,321)],med,3)
        draw.text((708,369),"FORMATO ORIENTATIVO",font=font(16),fill=neutral)

def render(pack, sequence):
    sku, label, title, key, color = pack
    bg = canvas(color, sequence)
    detail = Image.new("RGBA",(W,H))
    d=ImageDraw.Draw(detail)
    for x in range(578,1100,45): d.line([(x,68),(x,550)],fill=rgba(color,20),width=1)
    for y in range(68,551,45): d.line([(578,y),(1080,y)],fill=rgba(color,20),width=1)
    d.rounded_rectangle((24,24,1096,606),radius=28,outline=(173,174,202,58),width=2)
    d.line([(56,88),(1062,88)],fill=(173,174,202,64),width=2)
    d.line([(56,542),(1062,542)],fill=(173,174,202,64),width=2)
    d.rectangle((54,114,60,507),fill=rgba(color,209))
    d.line([(551,105),(551,525)],fill=rgba(color,52),width=1)
    for x in [58,1058]:
        d.ellipse((x-3,85,x+3,91),fill=rgba(color,200))
        d.ellipse((x-3,539,x+3,545),fill=rgba(color,200))
    d.text((58,45),"CAR CHECK  /  SHOP",font=font(23,True),fill=(243,240,244,246))
    d.text((1062,45),"SERIE TÉCNICA",font=font(21,True),fill=rgba(color,237),anchor="ra")
    d.text((94,160),label.upper(),font=font(38,True),fill=rgba(color))
    for n, word in enumerate(title):
        size = 70
        f=font(size,True)
        while d.textlength(word,font=f)>420 and size>45:
            size-=1; f=font(size,True)
        d.text((91,228+n*86),word,font=f,fill=(255,250,246,255))
    d.rounded_rectangle((94,445,284,492),radius=7,fill=(19,25,35,238),outline=rgba(color,205),width=2)
    d.text((109,454),"Ilustración",font=font(25,True),fill=(252,246,246,255))
    d.text((58,560),"PACK DE ACTUALIZACIÓN",font=font(20,True),fill=(211,211,224,229))
    d.text((1062,560),TYPES[key],font=font(20,True),fill=rgba(color,230),anchor="ra")
    icon(d,key,color)
    return Image.alpha_composite(bg,detail).convert("RGB")

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--out",type=Path,default=ROOT/"public/shop/media/packs")
    parser.add_argument("--check",action="store_true",help="Encode/read back in memory only.")
    args=parser.parse_args()
    if not features.check("webp"): raise SystemExit("Pillow sin soporte WebP.")
    catalog_path = ROOT / "public/shop/catalog.json"
    if catalog_path.is_file():
        catalog=json.loads(catalog_path.read_text(encoding="utf-8"))
        expected = {item["id"]: item["name"] for item in catalog["items"] if item["kind"]=="pack"}
        actual = {sku: label+" · "+" ".join(title) for sku,label,title,_,_ in PACKS}
        if expected!=actual: raise SystemExit("Los nombres o IDs de pack cambiaron; revisá las artes antes de seguir.")
    if not args.check: args.out.mkdir(parents=True,exist_ok=True)
    unique=set()
    for i, pack in enumerate(PACKS,1):
        data=BytesIO()
        render(pack, i).save(data, format="WEBP", quality=89, method=6)
        image=Image.open(data)
        image.load()
        payload=data.getvalue()
        assert image.size==(W,H) and image.format=="WEBP" and len(payload)<130_000 and payload not in unique
        unique.add(payload)
        name=pack[0]+".webp"
        if not args.check: (args.out/name).write_bytes(payload)
        print(f"{name}: {W}×{H} WebP · {len(payload)} bytes")

if __name__=="__main__":
    main()

