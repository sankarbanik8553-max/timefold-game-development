#!/usr/bin/env python3
"""Sculpts the land of the lobby's 3D world map (Python 3, numpy, scipy, numba, Pillow).

Eight lands stand out of a sea of clouds, one per chapter, on the same 1280 x 720 map the level
markers use (src/data/levels.ts). Each has its own kind of ground, worn by rain (drops that carry
soil downhill), with the road levelled into it. Written to public/map/:

  height.bin    641 x 361 heights, 16 bit, little endian: metres = v / 65535 * 320 - 60
  normal.webp   slopes at twice the size, so ridges finer than the mesh still catch the light
  cover.webp    red: road, green: how sheltered (sky seen), blue: sunlight (hills throw shadows)
  land.png      red: which land (number x 28), green: wetness (where rain gathers), blue: water depth
  noise.webp    cloud shapes that repeat without a seam (red soft, green billowing, blue fine)
  roads.json    the road from each level to the next, as map points (only where it lies on land)

Usage: python3 scripts/map/bake.py [preview.jpg]
"""
import json
import re
import sys
from pathlib import Path

import numpy as np
from numba import njit
from PIL import Image
from scipy import ndimage as nd
from scipy.interpolate import splev, splprep

HERE = Path(__file__).resolve().parent
OUT = HERE / '../../public/map'
W, H = 1280, 720
LOW, SPAN = -60.0, 320.0
STRETCH = 1.25  # the land is this much deeper than the map is high, for a camera that looks down at a slant
rng = np.random.default_rng(7)
Y, X = np.mgrid[0:H + 1, 0:W + 1].astype(np.float32)


def noise(size, octaves=5, seed=0, ridged=False, gain=0.5):
    """Soft hills (or sharp ridges) about `size` pixels wide."""
    r = np.random.default_rng(seed)
    out, amp, total = np.zeros_like(X), 1.0, 0.0
    for _ in range(octaves):
        gh, gw = int(H * STRETCH / size) + 4, int(W / size) + 4
        g = r.random((gh, gw)).astype(np.float32)
        n = nd.map_coordinates(g, [Y * STRETCH / size + 1, X / size + 1], order=3, mode='nearest')
        out += amp * ((1 - np.abs(n * 2 - 1)) ** 2 if ridged else n)
        total += amp
        amp *= gain
        size /= 2
        if size < 2:
            break
    return out / total


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---- the levels, read from the website's own list, and the road through them
text = (HERE / '../../src/data/levels.ts').read_text()
block = text[text.index('MARKER_POSITIONS'):text.index('];')]
SPOTS = np.array([(int(a), int(b)) for a, b in re.findall(r'x: (\d+), y: (\d+)', block)], float)
SIZES = [int(n) for n in re.findall(r'size: (\d+)', (HERE / '../../src/data/levelOrder.ts').read_text())]
assert len(SPOTS) == sum(SIZES)
LANDS = [  # number, centre, half size, height of the ground
    (1, 268, 505, 232, 112, 46), (2, 800, 560, 250, 100, 30), (3, 1105, 478, 142, 112, 74),
    (4, 990, 305, 190, 92, 66), (5, 585, 322, 208, 92, 58), (6, 222, 236, 172, 118, 52),
    (7, 1000, 98, 212, 72, 84), (8, 305, 72, 172, 58, 88), (9, 665, 108, 92, 50, 92),
]


def road_of(a, b):
    p = SPOTS[a - 1:b]
    if len(p) == 2:
        return np.linspace(p[0], p[1], 120)
    tck, _ = splprep(p.T, s=0, k=min(3, len(p) - 1))
    return np.array(splev(np.linspace(0, 1, 60 * len(p)), tck)).T


warp = (noise(90, 4, 1) - 0.5) * 46 + (noise(24, 3, 2) - 0.5) * 20
warp2 = (noise(90, 4, 3) - 0.5) * 46 + (noise(24, 3, 4) - 0.5) * 20
height = np.full_like(X, LOW)
which = np.zeros_like(X)
road = np.full_like(X, 1e3)
water = np.zeros_like(X)
hold = np.zeros_like(X)  # where rain may not carve: roads, lakes, built ground
inside_all = np.full_like(X, -1e3)
LEGS = {}

for (num, cx, cy, rx, ry, base) in LANDS:
    first, last = (1 + sum(SIZES[:num - 1]), sum(SIZES[:num])) if num <= 8 else (0, 0)
    # how far inside the land's ragged edge, in pixels
    d = 1 - np.hypot((X + warp - cx) / rx, (Y + warp2 * 0.7 - cy) / ry)
    inside = d * min(rx, ry)
    if first:
        way = road_of(first, last)
        knots = [int(np.hypot(*(way - p).T).argmin()) for p in SPOTS[first - 1:last]]
        for i, (a, b) in enumerate(zip(knots, knots[1:])):
            LEGS[first + 1 + i] = way[np.linspace(a, b, 13).round().astype(int)].round(1).tolist()
        mark = np.ones_like(X, bool)
        mark[np.clip(way[:, 1].round().astype(int), 0, H), np.clip(way[:, 0].round().astype(int), 0, W)] = False
        dist, (iy, ix) = nd.distance_transform_edt(mark, sampling=(STRETCH, 1), return_indices=True)
        inside = np.maximum(inside, 26 - dist)  # the land always carries its road
    else:
        dist = np.full_like(X, 1e3)
    h = np.full_like(X, float(base))
    lake = np.zeros_like(X)
    built = np.zeros_like(X)
    if num == 1:    # rolling wood, higher at the back
        h += (noise(120, 5, 11) - 0.45) * 40 + smooth(470, 400, Y) * 22
    elif num == 2:  # a drowned bowl with a rim, and hummocks that stay dry
        bowl = smooth(12, 40, inside)
        isles = noise(70, 4, 21)
        h = 40 + (noise(60, 4, 22) - 0.5) * 14 - bowl * (23 - 26 * smooth(0.56, 0.72, isles))
        lake = np.where(inside > 17, 31.0, 0)
    elif num == 3:  # a tableland cut by gorges, in steps like the layers of its rock
        cut = noise(85, 4, 31, ridged=True)
        h += 46 - smooth(0.42, 0.78, cut) * 66 + (noise(30, 3, 32) - 0.5) * 14 + smooth(520, 420, Y) * 14
        step = 11.0
        f = (h % step) / step
        h = h - h % step + step * smooth(0.55, 0.95, f)
    elif num == 4:  # broad terraces for streets
        h += np.round((noise(150, 3, 41) - 0.4) * 4) * 9 + (noise(40, 4, 42) - 0.5) * 5 + smooth(300, 240, Y) * 16
        h = nd.gaussian_filter(h, 2.5)
        built[:] = 0.75
    elif num == 5:  # one great mountain with a cave mouth in its south face
        m = np.hypot((X + warp * 0.8 - 590) / 165, (Y + warp2 * 0.5 - 278) / 66)
        h += np.clip(1 - m, 0, 1) ** 0.8 * (92 + 66 * noise(60, 5, 51, ridged=True)) + (noise(50, 4, 52) - 0.5) * 14
        mouth = np.hypot((X - 590) / 40, (Y - 322) / 28)
        h = np.where(mouth < 1.5, np.minimum(h, base + smooth(0.85, 1.35, mouth) * 150), h)
        built = np.maximum(built, smooth(1.35, 1.0, mouth))
    elif num == 6:  # real mountains
        ridge = noise(105, 6, 63, ridged=True, gain=0.52)
        peak = lambda px, py, s, k: k * np.exp(-(((X - px + warp * .4) / s) ** 2 + ((Y - py + warp2 * .3) * STRETCH / s) ** 2))
        h += ridge * 74 * smooth(0, 50, inside) + peak(196, 172, 46, 118) + peak(108, 232, 40, 74) + peak(318, 222, 38, 66) + peak(150, 286, 34, 30) - 14
    elif num == 7:  # levelled ground
        h += np.round((noise(130, 2, 71) - 0.45) * 3) * 8 + (noise(30, 3, 72) - 0.5) * 3
        h = nd.gaussian_filter(h, 1.6)
        built[:] = 0.85
    elif num == 8:  # a broken plain: slabs at different heights with cracks between
        pts = rng.random((46, 2)) * [2.4 * rx, 2.4 * ry] + [cx - 1.2 * rx, cy - 1.2 * ry]
        dd = np.stack([np.hypot(X + warp * .3 - p[0], (Y + warp2 * .3 - p[1]) * STRETCH) for p in pts])
        s = np.sort(dd, 0)
        slab = rng.random(46)[dd.argmin(0)]
        h += (slab - 0.4) * 30 - smooth(5, 0, s[1] - s[0]) * 60 + (noise(28, 4, 81) - 0.5) * 10
    else:
        h += (noise(60, 4, 91) - 0.5) * 14
        built = np.maximum(built, smooth(1.0, 0.6, np.hypot((X - cx) / 48, (Y - cy) / 26)))
    # the road: the ground beneath it, evened out along the way
    if first:
        along = np.linspace(0, 1, len(way))
        py, px = np.clip(way[:, 1], 0, H), np.clip(way[:, 0], 0, W)
        lvl = nd.gaussian_filter1d(nd.map_coordinates(nd.gaussian_filter(h, 5), [py, px], order=1), 26 if num != 6 else 34, mode='nearest')
        if num == 2:
            lvl = np.full_like(lvl, 34.5)
        if num == 6:  # climbs all the way
            lvl = np.interp(along, [0, .3, .62, 1], [62, 78, 128, 158])
        lookup = np.zeros_like(X)
        lookup[py.round().astype(int), px.round().astype(int)] = lvl
        bed = lookup[iy, ix]
        k = smooth(26 if num in (3, 6) else 18, 5, dist)
        h = h * (1 - k) + bed * k
        road = np.minimum(road, dist)
        built = np.maximum(built, smooth(16, 7, dist))
    edge = smooth(-3, 9 if num != 6 else 22, inside + (noise(12, 3, 100 + num) - .5) * 9)
    skirt = np.clip(-inside, 0, 60) * 1.4  # the cliff runs on down into the clouds
    h = (h + 26) * edge - 26 * (1 - edge) * 0.2 - skirt + (1 - edge) * -20 - 26 * edge
    mine = h > height
    height = np.where(mine, h, height)
    which = np.where(mine & (inside > -30), num, which)
    water = np.where(mine, lake, water)
    hold = np.where(mine, built, hold)
    inside_all = np.maximum(inside_all, inside)

height = np.maximum(height, LOW + 1)


@njit(cache=True)
def rain(h, hold, drops, seed):
    """Every drop runs downhill, digs where it is fast and leaves its soil where it slows."""
    np.random.seed(seed)
    hh, ww = h.shape
    flow = np.zeros_like(h)
    for _ in range(drops):
        x, y = np.random.random() * (ww - 3) + 1, np.random.random() * (hh - 3) + 1
        if h[int(y), int(x)] < -6:
            continue
        dx = dy = 0.0
        speed, wet, soil = 1.0, 1.0, 0.0
        for _ in range(70):
            i, j = int(y), int(x)
            u, v = x - j, y - i
            a, b, c, d = h[i, j], h[i, j + 1], h[i + 1, j], h[i + 1, j + 1]
            gx = (b - a) * (1 - v) + (d - c) * v
            gy = (c - a) * (1 - u) + (d - b) * u
            here = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v
            dx, dy = dx * 0.08 - gx * 0.92, dy * 0.08 - gy * 0.92
            n = (dx * dx + dy * dy) ** 0.5
            if n < 1e-6:
                break
            dx /= n
            dy /= n
            x += dx
            y += dy
            if not (1 <= x < ww - 2 and 1 <= y < hh - 2):
                break
            i2, j2 = int(y), int(x)
            u2, v2 = x - j2, y - i2
            there = h[i2, j2] * (1 - u2) * (1 - v2) + h[i2, j2 + 1] * u2 * (1 - v2) + h[i2 + 1, j2] * (1 - u2) * v2 + h[i2 + 1, j2 + 1] * u2 * v2
            drop = there - here
            can = max(-drop, 0.02) * speed * wet * 3.2
            soft = 1 - hold[i, j]
            if soil > can or drop > 0:
                put = min(drop, soil) if drop > 0 else (soil - can) * 0.3
                soil -= put
                put *= soft
                h[i, j] += put * (1 - u) * (1 - v); h[i, j + 1] += put * u * (1 - v)
                h[i + 1, j] += put * (1 - u) * v; h[i + 1, j + 1] += put * u * v
            else:
                dig = min((can - soil) * 0.24, -drop) * soft
                soil += dig
                for ii in range(-1, 3):
                    for jj in range(-1, 3):
                        w = max(0.0, 2.0 - ((ii - v) ** 2 + (jj - u) ** 2) ** 0.5) / 7.2
                        if 0 <= i + ii < hh and 0 <= j + jj < ww:
                            h[i + ii, j + jj] -= dig * w
            flow[i, j] += wet
            speed = min(4.0, (max(0.0, speed * speed - drop * 0.9)) ** 0.5)
            wet *= 0.982
            if speed < 0.02:
                break
    return flow


full = height.astype(np.float64)
flow = rain(full, hold.astype(np.float64), 420_000, 5)
height = full.astype(np.float32)
height += (noise(9, 3, 7) - 0.5) * 3.2 * (1 - hold) * smooth(-10, 20, height)

# ---- light: how much sky each spot sees, and which slopes lie in another's shade
relief = height
sun = np.array([-0.66, 0.5, 0.36])  # towards the sun: from the left and a little in front, afternoon (as in mapLand.ts)
sun /= np.linalg.norm(sun)


def shade(h, steps=130, soft=0.09):
    lit = np.ones_like(h)
    for i in range(1, steps):
        t = i * 1.5
        sx, sy, up = sun[0] * t, sun[2] * t / STRETCH, sun[1] * t
        other = nd.shift(h, (-sy, -sx), order=1, mode='nearest', prefilter=False)
        lit = np.minimum(lit, np.clip(0.5 + (h + up - other + 0.6) / (soft * t + 1.0), 0, 1))
    return lit


lit = shade(relief)
sky = np.clip(1 - np.maximum(0, nd.gaussian_filter(relief, 5) - relief) / 9 - np.maximum(0, nd.gaussian_filter(relief, 16) - relief) / 46, 0.18, 1)

deep = np.clip(water - height, 0, None) * (water > 0)
wetness = np.clip(np.log1p(nd.gaussian_filter(flow, 0.8)) / 4.2, 0, 1)

OUT.mkdir(exist_ok=True, parents=True)
small = nd.gaussian_filter(height, 0.6)[::2, ::2]
assert small.shape == (361, 641)
np.clip((small - LOW) / SPAN * 65535, 0, 65535).round().astype('<u2').tofile(OUT / 'height.bin')
big = nd.zoom(height, 2, order=3)
fine = big + (np.random.default_rng(1).random(big.shape) - .5) * 0.12
gy, gx = np.gradient(nd.gaussian_filter(fine, 0.7))
nx, nz = -gx * 2, -gy * 2 / STRETCH
n = np.sqrt(nx ** 2 + nz ** 2 + 1)
nrm = np.stack([nx / n, 1 / n, nz / n], -1) * 0.5 + 0.5
Image.fromarray((nrm * 255).round().astype('uint8')).save(OUT / 'normal.webp', quality=92, method=6)
rgb = lambda *c: Image.fromarray((np.stack([np.clip(v, 0, 1) for v in c], -1) * 255).round().astype('uint8'))
rgb(smooth(11, 4, road + (noise(8, 2, 9) - .5) * 5), sky, lit).save(OUT / 'cover.webp', quality=90, method=6)
# which land: whole numbers, so never squeezed with loss
rgb(which * 28 / 255, wetness, deep / 24).save(OUT / 'land.png', optimize=True)


def tile(cells, seed, billow):
    """512 px of cloud that joins up with itself."""
    r = np.random.default_rng(seed)
    out, amp = np.zeros((512, 512)), 1.0
    for _ in range(4):
        size = 512 // cells
        if billow:  # round heaps, like the tops of cumulus
            pts = (np.stack(np.meshgrid(np.arange(cells), np.arange(cells), indexing='ij'), -1).reshape(-1, 2) + r.random((cells * cells, 2))) * size
            m = np.ones((1536, 1536), bool)
            for oy in (0, 512, 1024):
                for ox in (0, 512, 1024):
                    q = (pts + [oy, ox]).astype(int)
                    m[q[:, 0], q[:, 1]] = False
            d = nd.distance_transform_edt(m)[512:1024, 512:1024] / size
            out += amp * (1 - np.clip(d, 0, 1) ** 2)
        else:
            out += amp * nd.zoom(np.pad(r.random((cells, cells)), 4, mode='wrap'), size, order=3, grid_mode=True, mode='nearest')[4 * size:4 * size + 512, 4 * size:4 * size + 512]
        amp *= 0.5
        cells *= 2
    return (out - out.min()) / (out.max() - out.min())


rgb(tile(4, 1, False), tile(4, 2, True), tile(16, 3, False)).save(OUT / 'noise.webp', quality=88, method=6)
(OUT / 'roads.json').write_text(json.dumps(LEGS, separators=(',', ':')))
for f in ('noise.webp', 'roads.json', 'height.bin', 'normal.webp', 'cover.webp', 'land.png'):
    print(f, (OUT / f).stat().st_size // 1024, 'KB')
print('heights', height.min(), height.max())

if len(sys.argv) > 1:
    n3 = nrm[::2, ::2][:H + 1, :W + 1] * 2 - 1
    l = np.clip((n3 * sun).sum(-1), 0, 1) * lit * 0.9 + sky * 0.3
    v = np.where(height < 0, 0.75, l)
    im = np.stack([v, v, v], -1)
    im[deep > 0] *= [0.5, 0.8, 1]
    im[(road < 5)] *= [1, 0.8, 0.5]
    Image.fromarray((np.clip(im, 0, 1) * 255).astype('uint8')).save(sys.argv[1], quality=90)
