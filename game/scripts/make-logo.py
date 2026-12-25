#!/usr/bin/env python3
"""Generate every logo / icon size from three masters in branding/.

logo-hero.jpg      Aaron, realistic, on teal (made with Nano Banana Pro through ElevenLabs)
logo-wordmark.png  TIMEFOLD in white: Saira Condensed Black (SIL Open Font License), with a broken
                   clock for the O (also Nano Banana Pro)
logo-tagline.png   BEYOND THE TIME, the line under the name (Saira Condensed SemiBold)
App icons are the hero with the wordmark across the chest; screens that already show Aaron full
size (title, loading, menu) use the wordmark alone. timefold-logo.png is the owner's first picture
and timefold-logo-ingame.png the emblem used until December 2026: both kept, not used.

Usage: python3 scripts/make-logo.py   (needs Pillow and numpy)
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / 'android/app/src/main/res'
WEB = ROOT / '../website/public'
N = 1024


def load_hero():
    """The hero, a little brighter so it stands out as a small icon on a phone."""
    a = np.asarray(Image.open(ROOT / 'branding/logo-hero.jpg').convert('RGB').resize((N, N), Image.LANCZOS)) / 255
    im = Image.fromarray((np.clip(a ** 0.78 * 1.12, 0, 1) * 255).astype('uint8'))
    return ImageEnhance.Color(im).enhance(1.22)


HERO = load_hero()


def title():
    """The name with its line below, as one picture."""
    name = Image.open(ROOT / 'branding/logo-wordmark.png').convert('RGBA')
    line = Image.open(ROOT / 'branding/logo-tagline.png').convert('RGBA')
    line = line.resize((name.width, round(line.height * name.width / line.width)), Image.LANCZOS)
    out = Image.new('RGBA', (name.width, name.height + 44 + line.height), (255, 255, 255, 0))
    out.paste(name, (0, 0))
    out.paste(line, (0, name.height + 44))
    return out


WORD = title()


def shade(im, start, end, strength=0.74):
    """Fade the lower part to near-black so the white letters read."""
    y = np.linspace(0, 1, im.height)[:, None, None]
    k = np.clip((y - start) / (end - start), 0, 1) ** 1.2 * strength
    return Image.fromarray((np.asarray(im) * (1 - k) + np.array([3, 12, 18]) * k).astype('uint8'))


def letter(im, width, bottom):
    """Wordmark `width` px wide, centred, its foot at y = bottom, with a soft dark halo."""
    word = WORD.resize((width, round(WORD.height * width / WORD.width)), Image.LANCZOS)
    m = word.getchannel('A')
    pos = ((im.width - width) // 2, bottom - m.height)
    halo = Image.new('L', im.size, 0)
    halo.paste(m, pos)
    halo = halo.filter(ImageFilter.GaussianBlur(im.width / 70)).point(lambda v: int(v * 0.75))
    im.paste((0, 6, 10), mask=halo)
    im.paste(word, pos, word)
    return im


def adaptive():
    """Android's 108 dp layer at 10 px a dp. Launchers show the middle 72 dp, cut to a circle, square
    or drop, so the hero fills a bit more than that and the letters stay inside the circle."""
    canvas = HERO.resize((1080, 1080)).filter(ImageFilter.GaussianBlur(60))
    size = 800
    off = (1080 - size) // 2
    fade = Image.new('L', (size, size), 0)
    ImageDraw.Draw(fade).rectangle((14, 14, size - 14, size - 14), fill=255)
    canvas.paste(HERO.resize((size, size), Image.LANCZOS), (off, off), fade.filter(ImageFilter.GaussianBlur(6)))
    return letter(shade(canvas, 0.52, 0.74), 560, 800)


def cut(im, shape):
    """Rounded square or circle with see-through corners."""
    m = Image.new('L', (im.width * 2, im.height * 2), 0)
    d = ImageDraw.Draw(m)
    box = (0, 0, m.width - 1, m.height - 1)
    d.ellipse(box, fill=255) if shape == 'circle' else d.rounded_rectangle(box, m.width * 0.19, fill=255)
    out = im.convert('RGBA')
    out.putalpha(m.resize(im.size, Image.LANCZOS))
    return out


SQUARE = letter(shade(HERO, 0.55, 0.88), 920, 968)
LAYER = adaptive()
ROUND = LAYER.crop((180, 180, 900, 900))
FACE = HERO.crop((250, 20, 770, 540))  # browser-tab sizes: letters would be a smear, so just the face


def sized(im, px):
    return im.resize((px, px), Image.LANCZOS)


def save(im, path, **kw):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, **kw)
    print(path.resolve().relative_to(ROOT.resolve().parent), im.size, f'{path.stat().st_size // 1024} KB')


# Inside the game and the lobby
save(sized(cut(SQUARE, 'square'), 256), WEB / 'ui/timefold-emblem.webp', quality=90, method=6)
wide = WORD.resize((900, round(WORD.height * 900 / WORD.width)), Image.LANCZOS)
for path in (WEB / 'ui/timefold-wordmark.webp', ROOT / 'public/ui/loading/timefold-logo.webp'):
    save(wide, path, quality=90, method=6)

# Browser icons
for px in (32, 192):
    save(sized(cut(FACE if px < 100 else SQUARE, 'square'), px), ROOT / f'public/icons/icon-{px}.png', optimize=True)
for px in (32, 48, 192):
    save(sized(cut(FACE if px < 100 else SQUARE, 'square'), px), WEB / f'icons/app-icon-{px}.png', optimize=True)
for px in (180, 512):  # home screens round the corners themselves
    save(sized(SQUARE, px), WEB / f'icons/app-icon-{px}.png', optimize=True)
save(SQUARE, WEB / 'icons/app-icon-1024.jpg', quality=90)
save(sized(SQUARE, 512), ROOT / 'branding/play-store-icon-512.png', optimize=True)

for name, k in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
    d = RES / f'mipmap-{name}'
    save(sized(LAYER, round(108 * k)), d / 'ic_launcher_foreground.png', optimize=True)
    # Android 7 and older use these directly.
    save(sized(cut(SQUARE, 'square'), round(48 * k)), d / 'ic_launcher.png', optimize=True)
    save(sized(cut(ROUND, 'circle'), round(48 * k)), d / 'ic_launcher_round.png', optimize=True)

# Splash: 288 dp canvas, of which the system shows a 192 dp circle.
splash = Image.new('RGBA', (864, 864), (0, 0, 0, 0))
splash.alpha_composite(sized(cut(ROUND, 'circle'), 540), (162, 162))
save(splash, RES / 'drawable-xxhdpi/splash_logo.png', optimize=True)
