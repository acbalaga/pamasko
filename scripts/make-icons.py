"""Draw the Pamasko home-screen icons.

Run from the repo root:  python3 scripts/make-icons.py
Needs Pillow. Writes PNGs to public/icons/.

The picture: a cut-and-fold aguinaldo envelope (the thing the app prints),
flap open above its dashed fold line, fresh bills sticking out of the mouth,
and a gold parol for a seal, on the app's ink colour.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import math

INK = (30, 42, 68)          # --ink
INK_DEEP = (20, 29, 48)
FRONT = (246, 249, 243)     # envelope front
FLAP = (226, 234, 223)      # flap fill
LINE = (111, 124, 107)      # fold line
MUTED = (86, 98, 122)
BILL_1000 = (47, 109, 173)
BILL_100 = (125, 91, 166)
BILL_500 = (224, 177, 46)
GOLD = (240, 196, 72)

S = 1024 * 4  # supersample


def u(v):
    return int(round(v * 4))


def bill(colour, w, h, angle, cx, cy):
    """A note drawn flat on its own layer, then turned about its centre."""
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    x0, y0 = cx - w / 2, cy - h / 2
    d.rounded_rectangle([u(x0), u(y0), u(x0 + w), u(y0 + h)], radius=u(14), fill=colour + (255,))
    i = 18
    d.rounded_rectangle([u(x0 + i), u(y0 + i), u(x0 + w - i), u(y0 + h - i)],
                        radius=u(8), outline=(255, 255, 255, 115), width=u(7))
    r = h * 0.2
    sx, sy = x0 + w * 0.3, y0 + h * 0.4
    d.ellipse([u(sx - r), u(sy - r), u(sx + r), u(sy + r)], outline=(255, 255, 255, 150), width=u(8))
    return layer.rotate(angle, resample=Image.BICUBIC, center=(u(cx), u(cy)))


def star(d, cx, cy, r_out, r_in, fill):
    pts = []
    for i in range(10):
        r = r_out if i % 2 == 0 else r_in
        a = -math.pi / 2 + i * math.pi / 5
        pts.append((u(cx + r * math.cos(a)), u(cy + r * math.sin(a))))
    d.polygon(pts, fill=fill)


def picture(scale, dy=0):
    """Envelope, bills and parol seal, scaled about the centre of the square."""
    art = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    k = scale

    def X(x):
        return 512 + (x - 512) * k

    def Y(y):
        return 512 + (y - 512) * k + dy

    L, R, T, B = X(214), X(810), Y(488), Y(846)
    mid = (L + R) / 2

    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([u(L + 6 * k), u(T + 40 * k), u(R + 6 * k), u(B + 30 * k)],
                                         radius=u(20 * k), fill=INK_DEEP + (220,))
    art.alpha_composite(sh.filter(ImageFilter.GaussianBlur(u(16 * k))))

    d = ImageDraw.Draw(art)
    # the flap, folded back and open
    d.polygon([(u(L), u(T)), (u(R), u(T)), (u(mid), u(T - 250 * k))], fill=FLAP + (255,))

    bw, bh = 452 * k, 214 * k
    for colour, ang, cx, cy in ((BILL_500, 9, mid - 34 * k, Y(440)),
                                (BILL_100, -7, mid + 30 * k, Y(420)),
                                (BILL_1000, 1.5, mid, Y(458))):
        art.alpha_composite(bill(colour, bw, bh, ang, cx, cy))

    d = ImageDraw.Draw(art)
    d.rounded_rectangle([u(L), u(T), u(R), u(B)], radius=u(20 * k), fill=FRONT + (255,))
    d.rectangle([u(L), u(T), u(R), u(T + 30 * k)], fill=FRONT + (255,))
    # side and bottom flaps of the envelope's back, meeting under the seal
    sx, sy = mid, Y(676)
    seam = (205, 214, 200, 255)
    for x, y in ((L + 14 * k, B - 12 * k), (R - 14 * k, B - 12 * k)):
        d.line([(u(x), u(y)), (u(sx), u(sy))], fill=seam, width=u(8 * k))
    d.line([(u(L + 6 * k), u(T + 8 * k)), (u(sx), u(sy))], fill=seam, width=u(8 * k))
    d.line([(u(R - 6 * k), u(T + 8 * k)), (u(sx), u(sy))], fill=seam, width=u(8 * k))
    # dashed fold line along the mouth: the template's own mark
    dash, gap = 30 * k, 17 * k
    x = L + 14 * k
    while x < R - 14 * k:
        x2 = min(x + dash, R - 14 * k)
        d.line([(u(x), u(T)), (u(x2), u(T))], fill=LINE + (255,), width=u(9 * k))
        x += dash + gap
    # gold parol as the seal
    d.ellipse([u(sx - 96 * k), u(sy - 96 * k), u(sx + 96 * k), u(sy + 96 * k)], fill=FRONT + (255,))
    star(d, sx, sy + 6 * k, 90 * k, 38 * k, GOLD + (255,))
    d.ellipse([u(sx - 15 * k), u(sy - 9 * k), u(sx + 15 * k), u(sy + 21 * k)], fill=(255, 238, 186, 255))
    return art


def icon(size, scale, dy, rounded=False):
    base = Image.new("RGBA", (S, S), INK + (255,))
    base.alpha_composite(picture(scale, dy))
    out = base.resize((size, size), Image.LANCZOS).convert("RGB")
    return out


def main():
    out = Path("public/icons")
    out.mkdir(parents=True, exist_ok=True)
    # "any" icons: the home screen crops these a little, so the picture fills most of the square
    for size, name in ((512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png")):
        icon(size, 1.08, -52).save(out / name, optimize=True)
    # maskable: everything inside the middle 80% circle
    icon(512, 0.90, -44).save(out / "icon-maskable-512.png", optimize=True)


if __name__ == "__main__":
    main()
