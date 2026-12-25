"""Cuts the approved character pictures (branding/characters) out of their grey studio backdrop for the
in-game character panel: public/ui/heroes/<id>.webp, head to mid-thigh, clear background.
Usage: python3 scripts/make-hero-art.py [contact-sheet.jpg]"""
import sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/ui/heroes'
OUT.mkdir(parents=True, exist_ok=True)
# centre and top of the figure in the 1792 x 2400 picture
AT = {'aaron': (905, 85), 'aerin': (895, 65), 'kael': (890, 65), 'nyra': (895, 85)}
W, H = 1200, 1500
sheet = []
for who, (cx, top) in AT.items():
    im = cv2.imread(str(ROOT / f'branding/characters/{who}.jpg'))
    im = im[top:top + H, cx - W // 2:cx + W // 2]
    im = cv2.resize(im, (640, 800), interpolation=cv2.INTER_AREA)
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32)
    # the backdrop: light, colourless like the picture's edges, and without any texture
    rim = np.zeros((800, 640), bool); rim[:300, :24] = rim[:300, -24:] = True
    tint = np.median(lab[rim][:, 1:], axis=0)
    grey = cv2.GaussianBlur(lab[..., 0], (0, 0), 1)
    rough = cv2.dilate(np.abs(lab[..., 0] - cv2.GaussianBlur(lab[..., 0], (0, 0), 5)), np.ones((3, 3)))
    clear = (grey > 140) & (np.linalg.norm(lab[..., 1:] - tint, axis=-1) < 6) & (rough < 5)
    clear = cv2.morphologyEx(clear.astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7)))
    n, lbl, st, _ = cv2.connectedComponentsWithStats(clear)
    clear = np.isin(lbl, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > 400])
    # its colour anywhere: spread from the nearest clear parts
    w = clear.astype(np.float32)
    back = cv2.GaussianBlur(lab * w[..., None], (0, 0), 30) / np.maximum(cv2.GaussianBlur(w, (0, 0), 30), 1e-4)[..., None]
    d = np.linalg.norm((lab - back) * (0.8, 1.5, 1.5), axis=-1)
    # into the narrow corners (under the arms, beside the neck), as far as the colour stays the same
    below = np.arange(800)[:, None] > 150  # the silver hair needs the stricter rule
    calm = ((d < 12) & (rough < np.where(below, 90, 12))).astype(np.uint8)
    grown = clear.astype(np.uint8)
    for _ in range(50):
        grown = cv2.dilate(grown, np.ones((3, 3))) & calm | grown
    clear = grown > 0
    m = np.full((800, 640), cv2.GC_PR_FGD, np.uint8)
    m[clear] = cv2.GC_BGD
    m[(d < 9) & (cv2.dilate(clear.astype(np.uint8), np.ones((15, 15))) > 0) & ~clear] = cv2.GC_PR_BGD
    m[cv2.erode((~clear).astype(np.uint8), np.ones((25, 25))) > 0] = cv2.GC_FGD
    cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
    solid = np.isin(m, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    n, lbl, st, _ = cv2.connectedComponentsWithStats(solid)
    solid = (lbl == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    # soft edge: full inside, by colour difference in a thin band round the outline (keeps loose hair)
    inside = cv2.erode(solid, np.ones((5, 5))); near = cv2.dilate(solid, np.ones((7, 7)))
    soft = np.clip((d - 7) / 22, 0, 1)
    alpha = np.where(inside > 0, 1.0, np.where(near > 0, soft * cv2.GaussianBlur(solid.astype(np.float32), (0, 0), 1.6), 0))
    # take the grey of the backdrop out of half-clear edge pixels
    bg = cv2.cvtColor(np.clip(back, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR).astype(np.float32)
    k = np.maximum(alpha, 0.25)[..., None]
    rgb = np.clip((im - bg * (1 - k)) / k, 0, 255)
    pic = Image.fromarray(np.dstack([rgb[..., ::-1], alpha * 255]).astype(np.uint8), 'RGBA')
    pic.save(OUT / f'{who}.webp', quality=86, alpha_quality=92, method=6)
    sheet.append(pic)
print({p.name: p.stat().st_size // 1024 for p in OUT.glob('*.webp')}, 'KB')
if len(sys.argv) > 1:
    o = Image.new('RGB', (2560, 800), (14, 34, 60))
    for i, p in enumerate(sheet):
        o.paste(p, (i * 640, 0), p)
    o.convert('RGB').save(sys.argv[1])
