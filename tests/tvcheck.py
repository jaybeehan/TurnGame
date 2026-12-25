"""Looks at the real TV screenshots: the whole 1920x1080 layout must be on screen. Usage: python3 tests/tvcheck.py tv-*.png"""
import sys
from PIL import Image
bad = 0
def near(im, box, rgb, share):
    px = list(im.crop(box).resize((160, 90)).getdata()); n = sum(all(abs(a - b) < 26 for a, b in zip(p, rgb)) for p in px) / len(px)
    return n >= share, round(n, 3)
for f in sys.argv[1:]:
    im = Image.open(f).convert('RGB').resize((1920, 1080)); n = f.split('/')[-1]; t = []
    if 'title' in n or 'continue' in n: t = [('ICE logo', (1210, 170, 1480, 320), (255, 199, 44), .2), ('chosen menu item', (1210, 420, 1870, 1000), (245, 238, 221), .08)]
    elif 'map' in n: t = [('progress bar', (1205, 150, 1875, 300), (40, 65, 62), .03), ('town card', (1220, 330, 1870, 560), (28, 48, 46), .4), ('legend', (56, 640, 100, 960), (255, 199, 44), .005)]
    elif 'watch' in n: t = [('watch bar', (0, 1025, 1920, 1078), (255, 199, 44), .7)]
    elif any(k in n for k in ('difficulty', 'length', 'help', 'menu', 'trade', 'rivals', 'playkey')): t = [('window, centred', (400, 480, 1520, 600), (28, 48, 46), .1), ('empty edge', (1700, 300, 1900, 900), (12, 22, 20), .5)]
    for name, box, rgb, share in t:
        ok, got = near(im, box, rgb, share)
        if not ok: bad += 1; print(f'WRONG PICTURE {n}: {name} ({got})')
print('screens look wrong' if bad else 'the pictures are right'); sys.exit(1 if bad else 0)
