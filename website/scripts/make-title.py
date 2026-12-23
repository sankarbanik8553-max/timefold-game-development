"""Builds the title screen clips (public/ui/loading/title-intro.webm and title-loop.webm).

The title picture is taken apart into layers (sky and city, loose stones, Aaron, blurred stones in front) and every
layer floats on its own, the way layered 2D game title screens do. All motion is made of whole waves per loop, so the
loop has no seam. The intro is two generated clips (Aaron glides in; Aaron's fist breaks the Time Stone), then a
flash and glass shards that open onto the first moment of the loop.

  python3 scripts/make-title.py SRC OUT [--still]
SRC holds key.png (title picture), plate.png (the same without Aaron and the loose stones), hero.png (Aaron, cut
out), glide.mp4 and punch.mp4 (the generated clips; the second starts on the last picture of the first). Needs numpy, scipy, opencv-python-headless and ffmpeg.
"""
import math, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from scipy.interpolate import PchipInterpolator

cv2.setNumThreads(1)
SRC, OUT = sys.argv[1], sys.argv[2]
W, H, FPS, LOOP, INTRO = 1280, 720, 30, 8.0, 3.6
INTRO_FPS = 60             # the entrance is fast: twice the pictures keep it smooth
CUT = 2.5                 # when the flash hides the change from the generated clip to the layers
# (intro second, second in the two clips laid end to end): the glide never stops, it turns straight into the punch
PACE = CUT / 1.5           # the moments below are on a 1.5 s clock; this stretches them to the real length
TIMING = PchipInterpolator(*zip((0, 1.1), (.22, 1.85), (.48, 2.8), (.68, 3.6), (.84, 4.55), (1.0, 5.35), (1.14, 6.1), (1.26, 6.6), (1.5, 7.75)))
TAU = 2 * math.pi
rng = np.random.default_rng(7)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

def load(name, alpha=False):
    im = cv2.imread(f'{SRC}/{name}', cv2.IMREAD_UNCHANGED if alpha else cv2.IMREAD_COLOR)
    return cv2.resize(im, (W, H)).astype(np.float32) / 255 if im.shape[:2] != (H, W) else im.astype(np.float32) / 255

def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

key, plate, hero4 = load('key.png'), load('plate.png'), load('hero.png', True)
heroA = hero4[..., 3:]
hero = np.dstack([hero4[..., :3] * heroA, heroA])

# ---- loose pieces: outline, how far away (1 = just in front of the city, 3 = near the lens), edge softness
PIECES = [
    ([(805, 42), (838, 18), (858, 14), (888, 60), (862, 102), (836, 124), (814, 82)], .5, 2),
    ([(880, 84), (902, 76), (917, 94), (898, 124)], .5, 2),
    ([(999, 194), (1030, 184), (1052, 206), (1031, 237)], .4, 2),
    ([(1116, 245), (1136, 234), (1157, 250), (1139, 280)], .4, 2),
    ([(293, 8), (318, 0), (338, 4), (337, 26), (310, 48), (291, 30)], 1, 1.5),
    ([(698, 18), (706, 0), (724, 0), (737, 15), (726, 36)], 1, 1.5),
    ([(228, 218), (236, 188), (264, 167), (284, 206), (282, 252)], 1.3, 1.5),
    ([(133, 272), (194, 289), (197, 370), (148, 342)], 1.3, 1.5),
    ([(456, 497), (490, 502), (540, 538), (602, 558), (600, 617), (558, 612), (500, 577), (461, 532)], 1.5, 1.5),
    ([(628, 463), (652, 479), (652, 522), (626, 552), (583, 547), (599, 499)], 1.2, 1.5),
    ([(721, 509), (757, 540), (716, 584), (700, 560)], 1.4, 1.5),
    ([(868, 386), (920, 404), (902, 470), (852, 562), (790, 608), (770, 576), (828, 502), (858, 422)], 1.4, 1.5),
    ([(924, 486), (960, 488), (1025, 535), (1012, 562), (978, 577), (987, 602), (951, 652), (853, 607), (899, 540)], 1.7, 1.5),
    ([(0, 306), (60, 333), (122, 378), (153, 448), (168, 505), (142, 525), (98, 502), (40, 452), (0, 408)], 3, 4),
    ([(1223, 482), (1238, 430), (1280, 403), (1280, 472), (1233, 490)], 2.6, 3),
    ([(1148, 503), (1190, 507), (1240, 538), (1280, 568), (1280, 720), (1248, 712), (1198, 652), (1162, 572)], 3, 4),
    ([(766, 720), (788, 658), (828, 622), (892, 617), (960, 648), (1022, 678), (1050, 720)], 2.7, 6),
    ([(0, 607), (60, 587), (150, 552), (260, 540), (312, 556), (348, 577), (374, 630), (404, 720), (0, 720)], 3.2, 6),
]
def cut(poly, soft):
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.array(poly, np.int32)], 255)
    # a piece that touches the edge of the picture continues beyond it
    m = cv2.GaussianBlur(cv2.copyMakeBorder(m, 40, 40, 40, 40, cv2.BORDER_REPLICATE), (0, 0), soft)[40:-40, 40:-40].astype(np.float32) / 255
    m = m[..., None]
    return np.dstack([key * m, m])
# the floating islands are still in the plate: paint sky over them, their layers fly in front of it
m = np.zeros((H, W), np.uint8)
for poly, *_ in PIECES[:4]: cv2.fillPoly(m, [np.array(poly, np.int32)], 255)
m = cv2.dilate(m, np.ones((21, 21), np.uint8))
fill = cv2.inpaint((plate * 255).astype(np.uint8), m, 9, cv2.INPAINT_TELEA).astype(np.float32) / 255
soft = cv2.GaussianBlur(m, (0, 0), 3).astype(np.float32)[..., None] / 255
plate = plate * (1 - soft) + cv2.GaussianBlur(fill, (0, 0), 2) * soft
pieces = []
for i, (poly, depth, soft) in enumerate(PIECES):
    c = np.mean(poly, axis=0)
    pieces.append(dict(img=cut(poly, soft), depth=depth, c=c, ph=rng.random(3) * TAU, turn=(1 if i % 2 else -1) * (2.6 if 1 <= depth < 2.5 else .9)))

# ---- the light around the glove: the cyan parts of the picture beside Aaron
cyan = np.minimum(key[..., 0], key[..., 1]) - key[..., 2]
area = smooth(500, 560, xx) * smooth(1050, 1000, xx) * smooth(240, 290, yy) * smooth(560, 520, yy)
eA = (cv2.GaussianBlur(smooth(.10, .34, cyan) * area, (0, 0), 1.2) * (1 - heroA[..., 0]))[..., None]
energy = np.dstack([key * eA, eA])

# ---- slow flow for the waterfalls (down) and the clouds (sideways)
falls = np.zeros((H, W), np.float32)
for x0, y0, x1, y1 in [(898, 292, 972, 352), (1040, 303, 1102, 415), (1062, 445, 1108, 530), (1210, 380, 1262, 425), (1146, 575, 1192, 642), (30, 270, 140, 330), (1128, 335, 1150, 385)]:
    falls = np.maximum(falls, smooth(x0 - 8, x0 + 8, xx) * smooth(x1 + 8, x1 - 8, xx) * smooth(y0 - 8, y0 + 10, yy) * smooth(y1 + 14, y1 - 10, yy))
white = smooth(.45, .75, plate.min(axis=2))
falls *= .35 + .65 * white
sky = smooth(640, 760, xx) * smooth(150, 80, yy)

# ---- how each part of Aaron moves on top of the slow float
wScarf = np.clip((xx - 575) / 325, 0, 1) ** 1.25 * smooth(292, 240, yy)
wCoat = np.clip((395 - xx) / 110, 0, 1) ** 1.2 * smooth(262, 290, yy) * smooth(385, 350, yy)
wHair = smooth(178, 80, yy) * smooth(590, 560, xx) * smooth(380, 400, xx)
wArm = smooth(560, 800, xx) * smooth(270, 330, yy)
wLeg = smooth(400, 560, yy) * smooth(540, 480, xx)

def wave(t, n, ph=0.0):
    """n whole waves per loop."""
    return math.sin(TAU * n * t / LOOP + ph)

def over(dst, src):
    dst *= 1 - src[..., 3:]
    dst += src[..., :3]

def moved(img, c, dx, dy, deg, s):
    m = cv2.getRotationMatrix2D((float(c[0]), float(c[1])), deg, s)
    m[0, 2] += dx; m[1, 2] += dy
    edge = img[-1, :, 3].max() > .5 or img[:, 0, 3].max() > .5 or img[:, -1, 3].max() > .5  # it goes on beyond the picture
    return cv2.warpAffine(img, m, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101 if edge else cv2.BORDER_CONSTANT)

def flow(img, t):
    """Two copies slide and take turns, so the water never jumps."""
    out = img
    for mask, vx, vy, n in ((falls, 0, 26, 6), (sky, 12, 0, 2)):
        a = (n * t / LOOP) % 1; b = (a + .5) % 1
        ga = cv2.remap(out, xx - vx * (a - .5) * mask, yy - vy * (a - .5) * mask, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        gb = cv2.remap(out, xx - vx * (b - .5) * mask, yy - vy * (b - .5) * mask, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        k = 1 - abs(2 * a - 1)
        out = ga * k + gb * (1 - k)
    return out

def dot(r):
    n = int(r * 4) * 2 + 1
    a = np.linspace(-4, 4, n); g = np.exp(-(a[:, None] ** 2 + a[None] ** 2) / 1.6)
    return g.astype(np.float32)[..., None]

def add(dst, spr, x, y, col):
    h, w = spr.shape[:2]; x0, y0 = int(round(x - w / 2)), int(round(y - h / 2))
    a, b, c, d = max(0, y0), min(H, y0 + h), max(0, x0), min(W, x0 + w)
    if a < b and c < d: dst[a:b, c:d] += spr[a - y0:b - y0, c - x0:d - x0] * np.array(col, np.float32)

DOTS = [dot(r) for r in (1.6, 2.4, 3.6, 7)]
MOTES = [dict(x=rng.random() * 1400 - 60, y=rng.random(), s=int(rng.choice([0, 0, 1, 1, 2, 3], p=[.25, .2, .2, .15, .15, .05])), n=int(rng.integers(1, 3)), p=rng.random(), a=rng.random() * TAU,
              c=[(1., .92, .45), (.5, .85, 1.), (1., 1., .95)][int(rng.integers(3))], tw=int(rng.integers(3, 9))) for _ in range(90)]
HAND = np.array([735., 420.])

def scene(t):
    """The living title picture at loop time t."""
    swayx, swayy = wave(t, 1), wave(t, 1, 1.4)
    f = moved(np.dstack([flow(plate, t), np.ones((H, W, 1), np.float32)]), (640, 380), -3.5 * swayx, -2 * swayy, 0, 1.03)[..., :3].copy()
    # the clock ring's light breathes behind Aaron, and the violet crystals answer it
    glow = np.exp(-(((xx - 655) / 190) ** 2 + ((yy - 330) / 210) ** 2)) * (.10 + .10 * wave(t, 2))
    f += glow[..., None] * np.array([.55, .85, 1.], np.float32)
    vio = np.exp(-(((xx - 90) / 170) ** 2 + ((yy - 260) / 150) ** 2)) * (.06 + .06 * wave(t, 3, 2))
    f += vio[..., None] * np.array([1., .45, .75], np.float32)
    def piece(p):
        d = p['depth']; a, b, c = p['ph']
        amp = 3.2 + 3.4 * min(d, 2)
        over(f, moved(p['img'], p['c'], 4.2 * d * swayx + .55 * amp * wave(t, 1, a), 2.6 * d * swayy + amp * wave(t, 2 if d < 2.5 else 1, b), p['turn'] * wave(t, 1, c), 1 + .012 * d * wave(t, 1, a + 1)))
    for p in pieces:
        if p['depth'] < 2.5: piece(p)
    # ---- Aaron
    bob, lean = wave(t, 2), wave(t, 1, .8)
    ang = math.radians(1.5 * lean); s = 1 + .016 * wave(t, 2, -.9)
    ox, oy = 7 * lean + 5 * swayx, 11 * bob
    def back(px, py):  # where a screen point comes from
        X, Y = px - 460 - ox, py - 320 - oy
        return (X * math.cos(ang) + Y * math.sin(ang)) / s + 460, (-X * math.sin(ang) + Y * math.cos(ang)) / s + 320
    bx, by = back(xx, yy)
    def at(w): return cv2.remap(w, bx, by, cv2.INTER_LINEAR)
    sc, co, ha, ar, lg = map(at, (wScarf, wCoat, wHair, wArm, wLeg))
    ph = TAU * 5 * t / LOOP
    dy = sc * (17 * np.sin(bx * .021 - ph) + 6 * np.sin(bx * .047 - 2 * ph + 1)) + co * 9 * np.sin(bx * .05 + ph) - ar * 6 * wave(t, 2, .7) + lg * 5 * wave(t, 2, 1.6)
    dx = sc * 7 * np.sin(bx * .018 - ph + 1.2) + co * 6 * np.sin(by * .04 + ph + 1) + ha * (4 * wave(t, 3, .5) + 2.2 * np.sin(by * .07 + 2 * ph)) + ar * 5 * wave(t, 2, -.4) + lg * 5 * wave(t, 1, 2.2)
    mx, my = (bx - dx).astype(np.float32), (by - dy).astype(np.float32)
    e = cv2.remap(energy, (mx + 3 * np.sin(my * .06 + 2 * ph)).astype(np.float32), (my + 3 * np.sin(mx * .05 - 2 * ph)).astype(np.float32), cv2.INTER_LINEAR)
    over(f, e * (.86 + .14 * wave(t, 8)))
    over(f, cv2.remap(hero, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT).clip(0, 1))
    hx, hy = HAND + (ox + 5 * wave(t, 2, -.4), oy - 6 * wave(t, 2, .7))
    f += (np.exp(-(((xx - hx) / 120) ** 2 + ((yy - hy) / 90) ** 2)) * (.10 + .07 * wave(t, 6)))[..., None] * np.array([1., .9, .35], np.float32)
    # light circles the hand
    for i in range(26):
        a = TAU * (i / 26 + 2 * t / LOOP); r = 96 + 22 * math.sin(3 * a + TAU * t / LOOP)
        x, y = hx + r * 1.35 * math.cos(a), hy + r * .5 * math.sin(a)
        k = (.35 + .65 * ((i * 7) % 5) / 4) * (.6 + .4 * wave(t, 4, i)) * (1 if math.sin(a) > -.2 else .35)
        add(f, DOTS[i % 3], x, y, np.array([1., .95, .5]) * k)
    for p in pieces:
        if p['depth'] >= 2.5: piece(p)
    # ---- drifting sparkles
    for m in MOTES:
        q = (m['y'] - m['n'] * t / LOOP) % 1
        x = (m['x'] + 26 * wave(t, 1, m['a'])); y = -20 + q * (H + 40)
        k = math.sin(math.pi * q) * (.45 + .4 * wave(t, m['tw'], m['a'])) * (.35 if m['s'] == 3 else 1)
        add(f, DOTS[m['s']], x, y, np.array(m['c']) * k)
    return f

# ---- the flash and the glass shards that open the title
SHARDS = []
for i in range(300):
    a = rng.random() * TAU; n = int(rng.integers(3, 5))
    th = np.sort(rng.random(n)) * TAU; r = (.5 + .5 * rng.random(n))
    SHARDS.append(dict(a=a, v=430 + 1500 * rng.random() ** 1.2, z=.35 + rng.random() ** 2 * 1.9, spin=(rng.random() - .5) * 12, rot=rng.random() * TAU,
                       pts=np.stack([np.cos(th) * r * 1.9, np.sin(th) * r * .55], 1), l=.45 + .55 * rng.random()))
GLASS = [np.array(c, np.float32) for c in ((1., .97, .86), (1., .86, .55), (.98, .74, .36), (.9, .95, .5), (1., 1., .97))]
def shards(f, s):
    """Cut-glass splinters: a light half, a deeper half and a bright rim, flying out from the middle."""
    lay = np.zeros((H, W, 4), np.float32); hl = np.zeros((H, W, 3), np.float32)
    ease = 1 - math.exp(-4.6 * s); fade = 1 - smooth(.34, .8, s)
    for i, q in enumerate(SHARDS):
        d = 30 + q['v'] * ease * (.55 + .5 * q['z'])
        c = np.array([590 + math.cos(q['a']) * d, 360 + math.sin(q['a']) * d * .72])
        an = q['a'] + .35 * math.sin(q['rot'] + q['spin'] * s); size = 9 + 17 * q['z'] * (1 + .6 * ease)
        R = np.array([[math.cos(an), math.sin(an)], [-math.sin(an), math.cos(an)]])
        flat = .3 + .7 * abs(math.cos(q['rot'] + q['spin'] * s))
        P = np.round(((q['pts'] * [1, flat]) @ R * size + c) * 16).astype(np.int32)
        a = .5 + .4 * q['l']; k = GLASS[i % 5] * (.72 + .28 * math.cos(q['rot'] + 2 * q['spin'] * s)) * a
        cv2.fillPoly(lay, [P], (*map(float, k), a), cv2.LINE_AA, 4)
        half = np.array([P[0], P[1], P.mean(axis=0).astype(np.int32)])
        cv2.fillPoly(lay, [half], (*map(float, GLASS[(i + 1) % 5] * a), a), cv2.LINE_AA, 4)
        cv2.polylines(hl, [P], True, (1., 1., .95), 1, cv2.LINE_AA, 4)
    lay *= fade
    f *= 1 - .35 * lay[..., 3:]
    f += lay[..., :3] * .8
    f += (cv2.GaussianBlur(lay[..., :3], (0, 0), 10) * .45 + hl * .7 * fade)

def zoom(f, z, cx=600, cy=350):
    if abs(z - 1) < 1e-4: return f
    m = cv2.getRotationMatrix2D((cx, cy), 0, z)
    return cv2.warpAffine(f, m, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

DIS = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST)
def blurred(clip, k, speed):
    """Source picture k, smeared along its own motion as a camera would at this playing speed."""
    a = min(k, len(clip) - 2); g = [cv2.cvtColor(cv2.resize(clip[n], (W // 2, H // 2)), cv2.COLOR_BGR2GRAY) for n in (a, a + 1)]
    fl = cv2.GaussianBlur(cv2.resize(DIS.calc(g[0], g[1], None), (W, H)) * 2, (0, 0), 5) * min(speed, 3.5) * 1.0
    n = np.hypot(fl[..., 0], fl[..., 1]); fl *= (np.minimum(n, 46) / np.maximum(n, 1e-3))[..., None]
    f = clip[k].astype(np.float32) / 255; acc = np.zeros_like(f)
    for q in np.linspace(-.5, .5, 9): acc += cv2.remap(f, xx + fl[..., 0] * float(q), yy + fl[..., 1] * float(q), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)
    return acc / 9

STREAKS = [(rng.random() * TAU, rng.random(), .5 + rng.random()) for _ in range(46)]
def streaks(f, t, cx, cy, k):
    """Light rushing past the lens."""
    lay = np.zeros((H, W, 3), np.float32)
    for a, p, w in STREAKS:
        q = (p + t * 2.6 * w) % 1; r0 = 260 + 800 * q ** 1.6; r1 = r0 + 60 + 330 * q
        P = [(int((cx + math.cos(a) * r) * 16), int((cy + math.sin(a) * r) * 16)) for r in (r0, r1)]
        cv2.line(lay, P[0], P[1], tuple(float(c * math.sin(math.pi * q)) for c in (1., .97, .85)), 1 + int(3 * q * w), cv2.LINE_AA, 4)
    f += cv2.GaussianBlur(lay, (0, 0), 1.6) * k

NOISE = cv2.resize(rng.random((9, 16)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)
def intro(i, clip):
    t = i / INTRO_FPS
    s = t - CUT
    if s < 0:
        q = t / PACE
        k = min(len(clip) - 1, int(round(float(TIMING(q)) * 24)))
        f = blurred(clip, k, float(TIMING(q, 1)) / PACE * 24 / INTRO_FPS)
        # Aaron rushes right up to the lens, the camera whips back for the punch and jumps in on the hit
        z = 1 + .68 * smooth(.3, .74, q) ** 1.7 * (1 - smooth(.74, .98, q))
        f = zoom(f, z, 600, 90)  # the face stays in view on wide phones, which crop the top
        streaks(f, t * .75, 640, 250, .55 * (1 - smooth(1.05, 1.2, q)))
        h = t - 1.14 * PACE
        if h > 0:
            kick = math.exp(-9 * h)
            f = zoom(f, 1.03 + .10 * kick + .26 * smooth(1.3 * PACE, CUT, t) ** 2, 790, 345)
            f = cv2.warpAffine(f, np.float32([[1, 0, 11 * kick * math.sin(95 * h)], [0, 1, 9 * kick * math.cos(80 * h)]]), (W, H), borderMode=cv2.BORDER_REPLICATE)
        k = smooth(CUT - .12, CUT, t)
        f += (np.exp(-(np.hypot(xx - 790, yy - 345) / (60 + 420 * k)) ** 2) * k * 1.1)[..., None] * np.array([1., .92, .66], np.float32)
        return f
    f = scene((s - (INTRO - CUT)) % LOOP)
    f = zoom(f, 1 + .22 * math.exp(-8 * s) * (1 - smooth(.6, INTRO - CUT, s)))
    # a ball of light swells out of the hit, bursts, and the title picture is inside it
    d = np.hypot(xx - 680 + 80 * min(1, s * 8), yy - 348) + 90 * (NOISE - .5)
    R = 330 + 5200 * s; body = 1 / (1 + np.exp(np.clip((d - R) / (16 + 70 * s), -30, 30)))
    k = math.exp(-((max(0, s - .05) / .17) ** 1.25))
    solid = body * math.exp(-((s / .085) ** 2))
    f = f * (1 - .9 * solid)[..., None] + solid[..., None] * np.array([1.1, 1.05, .9], np.float32)
    # what is left of it is electric: bright parts of the picture burn blue-white, dark parts stay dark
    lum = f.mean(axis=2) ** 1.3
    f += (body * k * (.12 + 1.15 * lum) * (.7 + .6 * NOISE))[..., None] * np.array([1.05, .86, .34], np.float32)
    f += (np.exp(-((d - R) / (30 + 160 * s)) ** 2) * .9 * max(0, 1 - s / .3))[..., None] * np.array([1., .78, .3], np.float32)
    f += (np.exp(-(d / 520) ** 2) * .35 * math.exp(-6 * s))[..., None] * np.array([1., .9, .5], np.float32)
    shards(f, s)
    return f

def out(f): return (np.clip(f, 0, 1) * 255 + .5).astype(np.uint8).tobytes()
def one_loop(i): return out(scene(i / FPS))
CLIP = None
def read_clip():
    def frames(name):
        b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SRC}/{name}', '-vf', f'scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], capture_output=True, check=True).stdout
        return np.frombuffer(b, np.uint8).reshape(-1, H, W, 3)
    return np.concatenate([frames('glide.mp4'), frames('punch.mp4')])
def one_intro(i):
    global CLIP
    if CLIP is None: CLIP = read_clip()
    return out(intro(i, CLIP))

def encode(name, fn, n, crf, fps=FPS):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(fps), '-i', '-', '-an', '-c:v', 'libvpx-vp9', '-crf', str(crf), '-b:v', '0',
                          '-g', '240', '-row-mt', '1', '-threads', '4', '-cpu-used', '3', '-pix_fmt', 'yuv420p', f'{OUT}/{name}'], stdin=subprocess.PIPE)
    with ProcessPoolExecutor(3) as ex:
        for b in ex.map(fn, range(n), chunksize=4): p.stdin.write(b)
    p.stdin.close(); assert p.wait() == 0

if __name__ == '__main__':
    if '--still' in sys.argv:
        for i, t in enumerate((0, 1, 2, 3)): cv2.imwrite(f'{OUT}/still{i}.png', np.frombuffer(out(scene(t)), np.uint8).reshape(H, W, 3))
    else:
        if '--loop-only' not in sys.argv: encode('title-intro.webm', one_intro, round(INTRO * INTRO_FPS), 43, INTRO_FPS)
        if '--intro-only' not in sys.argv: encode('title-loop.webm', one_loop, round(LOOP * FPS), 38)
