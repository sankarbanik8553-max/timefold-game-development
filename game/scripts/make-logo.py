#!/usr/bin/env python3
"""Generate every logo / icon size from branding/timefold-logo-ingame.png.

One logo everywhere: app icon, splash, store icon, browser icons, lobby, loading screen and menu,
for the game and the website. branding/timefold-logo.png is the owner's original picture that this
forest version was made from; it is kept, not used.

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


logo = master('timefold-logo-ingame.png')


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


save(sized(480), ROOT / '../website/public/ui/timefold-emblem.webp', quality=88, method=6)  # lobby
save(sized(760), ROOT / 'public/ui/loading/timefold-logo.webp', quality=88, method=6)
for px in (32, 192):
    save(sized(px), ROOT / f'public/icons/icon-{px}.png', optimize=True)
# Website icons: small ones see-through; home-screen and share sizes on navy (iOS turns see-through black).
WEB = ROOT / '../website/public/icons'
for px in (32, 48, 192):
    save(sized(px), WEB / f'app-icon-{px}.png', optimize=True)
for px in (180, 512):
    save(centred(px, round(px * 0.96), NAVY).convert('RGB'), WEB / f'app-icon-{px}.png', optimize=True)
save(centred(1024, 983, NAVY).convert('RGB'), WEB / 'app-icon-1024.jpg', quality=90)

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
