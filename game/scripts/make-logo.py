#!/usr/bin/env python3
"""Generate every logo / icon size from the two masters in branding/.

timefold-logo.png         the permanent logo: app icon, splash, browser icon, store icon
timefold-logo-ingame.png  the same emblem in the game world's style: loading screen and menu

Usage: python3 scripts/make-logo.py   (needs Pillow)
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / 'android/app/src/main/res'
NAVY = (7, 18, 38, 255)  # #071226, the game's theme colour


def master(name):
    im = Image.open(ROOT / 'branding' / name).convert('RGBA')
    # The "empty" corners can carry faint alpha noise: drop it so no haze shows.
    im.putalpha(im.getchannel('A').point(lambda a: 0 if a < 12 else 255 if a > 243 else a))
    return im


logo = master('timefold-logo.png')
ingame = master('timefold-logo-ingame.png')


def sized(px):
    return logo.resize((px, px), Image.LANCZOS)


def centred(canvas, px, bg=(0, 0, 0, 0)):
    im = Image.new('RGBA', (canvas, canvas), bg)
    off = (canvas - px) // 2
    im.alpha_composite(sized(px), (off, off))
    return im


def save(im, path, **kw):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, **kw)
    print(path.resolve().relative_to(ROOT.resolve().parent), im.size, f'{path.stat().st_size // 1024} KB')


save(ingame.resize((480, 480), Image.LANCZOS), ROOT / '../website/public/ui/timefold-emblem.webp', quality=88, method=6)  # lobby
save(ingame.resize((760, 760), Image.LANCZOS), ROOT / 'public/ui/loading/timefold-logo.webp', quality=88, method=6)
for px in (32, 192):
    save(sized(px), ROOT / f'public/icons/icon-{px}.png', optimize=True)
save(centred(512, 500, NAVY).convert('RGB'), ROOT / 'branding/play-store-icon-512.png', optimize=True)

for name, k in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
    d = RES / f'mipmap-{name}'
    # Adaptive icon: 108 dp layer; launchers may crop to a 66 dp circle, so the logo stays inside it.
    save(centred(round(108 * k), round(66 * k)), d / 'ic_launcher_foreground.png', optimize=True)
    # Android 7 and older use these directly.
    n = round(48 * k)
    save(sized(n), d / 'ic_launcher.png', optimize=True)
    save(sized(n), d / 'ic_launcher_round.png', optimize=True)

# Splash icon: 288 dp canvas, of which the system shows a 192 dp circle.
save(centred(864, 530), RES / 'drawable-xxhdpi/splash_logo.png', optimize=True)
