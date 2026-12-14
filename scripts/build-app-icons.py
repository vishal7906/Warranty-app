#!/usr/bin/env python3
"""Draws the app's icons: the icon is a folder, seen from the front. Its back
fills the icon, its front pocket runs across the bottom, and a receipt rises
out of the pocket inside glowing scan brackets, with a scan line across it,
for the app's main job: scanning receipts. Android's themed and notification
icons need a flat shape, so they are drawn from the same parts in white. The
app draws the icon too, as vectors (src/components/receipt-mark.tsx): change
its numbers in both.

    python3 scripts/build-app-icons.py

Needs Pillow and NumPy (pip install pillow numpy). Writes assets/images/*.png,
which app.json points at, and Android's launcher and notification icons under
android/app/src/main/res. iOS takes its icon from app.json when the native
project is regenerated (npx expo prebuild -p ios).
"""

import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "assets/images")
RES = os.path.join(ROOT, "android/app/src/main/res")

# MARK: The design, on a grid of 100 units over the icon, centred, y running down

# The pocket's top edge: flat, dipping in the middle so more of the receipt shows.
POCKET_TOP = 4.0
NOTCH_DEPTH = 9.4
# The receipt: its torn top, how far it reaches into the pocket, its width at each end.
RECEIPT = dict(top=-36.5, teeth=7, tooth_depth=3.4, half_top=29.5, bottom=20.0, half_bottom=26.5)
# The lines printed on it: y, from, to.
PRINTS = [(-21.5, -18.5, 18.5), (-10.0, -18.5, 7.5)]
PRINT_WIDTH = 5.4
# The scan brackets round the receipt's visible part (their outer edges, each
# corner's arm length and rounding, and the stroke), and the scan line across
# it (y, half its length, its core's thickness).
BRACKETS = dict(half=36.5, top=-43.5, bottom=7.5, arm=10.5, radius=5.5, width=3.1)
SCAN_LINE = dict(y=-15.75, half=46.0, width=1.5)
# The stitching along the pocket, under its edge.
STITCH = dict(below=5.2, dash=2.6, gap=1.9, width=0.75, opacity=0.32)

# MARK: Colours

BACK = (0x3474EE, 0x1E4CC2)  # the folder's back, top to bottom, before its shading
FRONT = (0x7FACFB, 0x3F78EA)  # the pocket's face, at its edge and at the bottom
PAPER = (0xFFF8EA, 0xF1E6D2)  # the receipt, at its top and where it goes into the pocket
INK = 0x4F8EFF
# The light's colours: the brackets glow pale blue, the scan line cyan.
BRACKET_GLOW = (0xBF, 0xDF, 0xFF)
SCAN_CORE = (0xEA, 0xF7, 0xFF)
SCAN_GLOW = (0x6F, 0xC6, 0xFF)

# MARK: Android's adaptive icon

# Its layers are 108dp; launchers show the middle 72dp, masked to any shape
# that holds a 66dp circle. The art moves down a little so the receipt and
# brackets sit in the middle of that circle, and shrinks so the brackets'
# outer corners, with their glow, stop at a 62dp circle inside it.
ADAPTIVE_DY = 12.0
_reach = float(np.hypot(BRACKETS["half"], BRACKETS["top"] + ADAPTIVE_DY)) + 2.0
ADAPTIVE_UNIT = 31 / _reach  # dp per grid unit
ADAPTIVE_SCALE = ADAPTIVE_UNIT * 100 / 108  # the grid's share of a layer's side
ADAPTIVE_VIEW = 36 / ADAPTIVE_UNIT  # half the shown 72dp, in grid units
# The themed icon's pocket is a shape of its own, kept inside the circle.
MONO_POCKET = dict(half=42.0, bottom=POCKET_TOP + 26, radius=9.0)

# Android density buckets: launcher side (dp 48) and adaptive layer side (dp 108), in px.
DENSITIES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}


def rgb(hex_):
    return np.array([(hex_ >> 16) & 0xFF, (hex_ >> 8) & 0xFF, hex_ & 0xFF], dtype=np.float64)


# MARK: Paths

KAPPA = 0.5523  # a cubic's handles for a quarter circle


class Path:
    """A path flattened to points as it is built."""

    def __init__(self, x, y):
        self.points = [(x, y)]

    @property
    def current(self):
        return self.points[-1]

    def line(self, x, y):
        self.points.append((x, y))

    def curve(self, c1, c2, to, steps=24):
        (x0, y0) = self.current
        for i in range(1, steps + 1):
            t = i / steps
            u = 1 - t
            self.points.append(
                (
                    u**3 * x0 + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t**3 * to[0],
                    u**3 * y0 + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t**3 * to[1],
                )
            )

    def corner(self, corner, to):
        """A rounded corner from the current point, turning at `corner` to end at `to`."""
        f = self.current
        self.curve(
            (f[0] + (corner[0] - f[0]) * KAPPA, f[1] + (corner[1] - f[1]) * KAPPA),
            (to[0] + (corner[0] - to[0]) * KAPPA, to[1] + (corner[1] - to[1]) * KAPPA),
            to,
        )


def edge_path(half):
    """The pocket's top edge, from x -half to half: flat, then a dip in the middle."""
    t, d = POCKET_TOP, NOTCH_DEPTH
    p = Path(-half, t)
    p.line(-23, t)
    p.curve((-19.6, t), (-18.1, t + 0.8), (-16.2, t + 2.7))
    p.line(-10.8, t + 8.1)
    p.curve((-9.8, t + 9.1), (-8.8, t + d), (-7.4, t + d))
    p.line(7.4, t + d)
    p.curve((8.8, t + d), (9.8, t + 9.1), (10.8, t + 8.1))
    p.line(16.2, t + 2.7)
    p.curve((18.1, t + 0.8), (19.6, t), (23, t))
    p.line(half, t)
    return p.points


def front_path():
    """The pocket's front, running past every edge of the icon."""
    return edge_path(200) + [(200, 200), (-200, 200)]


def mono_pocket_path():
    """The themed icon's pocket: the same edge, closed with rounded corners below."""
    m = MONO_POCKET
    p = Path(-m["half"], POCKET_TOP)
    p.points = edge_path(m["half"])
    p.line(m["half"], m["bottom"] - m["radius"])
    p.corner((m["half"], m["bottom"]), (m["half"] - m["radius"], m["bottom"]))
    p.line(-m["half"] + m["radius"], m["bottom"])
    p.corner((-m["half"], m["bottom"]), (-m["half"], m["bottom"] - m["radius"]))
    return p.points


def receipt_path():
    """The receipt: torn in a zigzag along the top, narrowing a little toward the bottom, which the pocket hides."""
    r = RECEIPT
    tooth = r["half_top"] * 2 / r["teeth"]
    p = Path(-r["half_top"], r["top"])
    for i in range(r["teeth"]):
        x = -r["half_top"] + i * tooth
        p.line(x + tooth / 2, r["top"] + r["tooth_depth"])
        p.line(x + tooth, r["top"])
    p.line(r["half_bottom"], r["bottom"])
    p.line(-r["half_bottom"], r["bottom"])
    return p.points


def bracket_paths():
    """The four brackets, each an L with a rounded corner, as open paths along the stroke's middle."""
    b = BRACKETS
    inset = b["width"] / 2
    paths = []
    for sx in (-1, 1):
        for sy, y in ((-1, b["top"]), (1, b["bottom"])):
            cx, cy = sx * (b["half"] - inset), y - sy * inset  # the corner, on the stroke's middle
            p = Path(cx, cy - sy * b["arm"])  # the vertical arm's end, toward the receipt's middle
            p.line(cx, cy - sy * b["radius"])
            p.corner((cx, cy), (cx - sx * b["radius"], cy))
            p.line(cx - sx * b["arm"], cy)
            paths.append(p.points)
    return paths


# MARK: Drawing


class Canvas:
    """A supersampled square, `size` px when done, with the grid scaled by
    `scale` (the grid's share of the side) and moved down by `dy` units."""

    def __init__(self, size, scale=1.0, dy=0.0):
        self.size = size
        self.ss = 2 if size >= 512 else 4
        self.s = size * self.ss
        self.unit = self.s * scale / 100
        self.dy = dy
        idx = (np.arange(self.s) - self.s / 2) / self.unit
        self.xs = np.broadcast_to(idx[None, :], (self.s, self.s))
        self.ys = np.broadcast_to(idx[:, None] - dy, (self.s, self.s))

    def px(self, points):
        return [(self.s / 2 + x * self.unit, self.s / 2 + (y + self.dy) * self.unit) for x, y in points]

    def new(self):
        return Image.new("L", (self.s, self.s), 0)

    def fill(self, points):
        m = self.new()
        ImageDraw.Draw(m).polygon(self.px(points), fill=255)
        return as_alpha(m)

    def blur(self, alpha, radius):
        img = Image.fromarray(np.clip(alpha * 255, 0, 255).astype(np.uint8), "L")
        return as_alpha(img.filter(ImageFilter.GaussianBlur(radius * self.unit)))

    def done(self, img, mode="RGB"):
        out = Image.fromarray(np.clip(np.rint(img), 0, 255).astype(np.uint8), mode)
        return out.resize((self.size, self.size), Image.LANCZOS)


def as_alpha(img):
    return np.asarray(img, dtype=np.float64) / 255


def stroke(d, pts, width, fill):
    """An open path with round caps and joins: a line for each segment and a disc at each point."""
    r = width / 2
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        d.line([(x0, y0), (x1, y1)], fill=fill, width=round(width))
    for x, y in pts:
        d.ellipse([x - r, y - r, x + r, y + r], fill=fill)


def dashed(d, pts, dash, gap, width, fill):
    """An open path as dashes, the pattern running on round its bends."""
    on, left = True, dash
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        length = np.hypot(x1 - x0, y1 - y0)
        pos = 0.0
        while pos < length:
            step = min(left, length - pos)
            if on:
                a, b = pos / length, (pos + step) / length
                d.line([(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a), (x0 + (x1 - x0) * b, y0 + (y1 - y0) * b)], fill=fill, width=round(width))
            pos += step
            left -= step
            if left <= 1e-6:
                on = not on
                left = dash if on else gap


def over(img, colour, alpha):
    a = np.clip(alpha, 0, 1)[..., None]
    return img * (1 - a) + np.asarray(colour, dtype=np.float64) * a


def between(c, y0, y1, colours):
    """A top-to-bottom blend of two colours, from grid y `y0` to `y1`."""
    t = np.clip((c.ys - y0) / (y1 - y0), 0, 1)[..., None]
    return rgb(colours[0]) * (1 - t) + rgb(colours[1]) * t


def lights(c):
    """The brackets and scan line: (colour, alpha) layers, glow first."""
    b = Image.new("L", (c.s, c.s), 0)
    d = ImageDraw.Draw(b)
    for path in bracket_paths():
        stroke(d, c.px(path), BRACKETS["width"] * c.unit, 255)
    brackets = as_alpha(b)

    line = SCAN_LINE
    core = (np.abs(c.ys - line["y"]) <= line["width"] / 2) & (np.abs(c.xs) <= line["half"])
    # It fades out toward both ends.
    core = core * np.clip(1 - np.abs(c.xs / line["half"]) ** 2.2, 0, 1)

    return [
        (BRACKET_GLOW, c.blur(brackets, 2.2) * 1.1),
        (BRACKET_GLOW, c.blur(brackets, 0.8) * 0.8),
        (SCAN_GLOW, c.blur(core, 3.0) * 1.4),
        (SCAN_GLOW, c.blur(core, 1.3) * 2.0),
        (SCAN_CORE, c.blur(core, 0.5) * 1.3),
        ((255, 255, 255), brackets),
        (SCAN_CORE, core),
    ]


def art(size, scale=1.0, dy=0.0, view=50.0):
    """The icon in colour, opaque. `view` is half the side people see, in grid
    units, which its shading is fitted to: the icon's own side, or the part of
    an adaptive layer a launcher shows."""
    c = Canvas(size, scale, dy)
    top, bottom = -view - dy, view - dy
    xs, ys = c.xs, c.ys

    # The back, seen inside the folder above the pocket.
    img = between(c, top, bottom, BACK)
    # It darkens toward the pocket, where light reaches least,
    img = img * (1 - 0.22 * np.clip((ys - (POCKET_TOP - 30)) / 30, 0, 1) ** 1.6)[..., None]
    # catches a little light along the top,
    img = img + (255 - img) * (0.08 * np.clip(1 - (ys - top) / 26, 0, 1))[..., None]
    # and curves away at the sides.
    img = img * (1 - (np.clip((np.abs(xs) - (view - 14)) / 14, 0, 1) ** 2 * 0.14)[..., None])

    # The receipt, with the shadow it casts on the back.
    receipt = c.fill(receipt_path())
    img = img * (1 - 0.38 * c.blur(np.roll(receipt, round(1.8 * c.unit), axis=0), 2.6)[..., None])
    paper = between(c, RECEIPT["top"], POCKET_TOP + NOTCH_DEPTH, PAPER)
    printed = Image.new("L", (c.s, c.s), 0)
    d = ImageDraw.Draw(printed)
    for y, x0, x1 in PRINTS:
        stroke(d, c.px([(x0, y), (x1, y)]), PRINT_WIDTH * c.unit, 255)
    paper = over(paper, rgb(INK), as_alpha(printed))
    img = img * (1 - receipt[..., None]) + paper * receipt[..., None]

    # The pocket. Its shadow falls up onto what is just above its edge.
    front = c.fill(front_path())
    img = img * (1 - 0.30 * np.clip(c.blur(front, 1.6) - front, 0, 1)[..., None])
    face = between(c, POCKET_TOP, bottom, FRONT)
    # A gloss just under the edge, fading down,
    face = face + (255 - face) * (np.clip(1 - (ys - POCKET_TOP) / 16, 0, 1) ** 2 * 0.22)[..., None]
    # and darker toward the sides and bottom, so the face reads as rounded.
    rounding = np.clip((np.abs(xs) - (view - 16)) / 16, 0, 1) ** 2 * 0.12 + np.clip((ys - (bottom - 12)) / 12, 0, 1) ** 2 * 0.12
    face = face * (1 - rounding[..., None])
    img = img * (1 - front[..., None]) + face * front[..., None]

    # The edge catches the light; stitching follows it a little below.
    rim = Image.new("L", (c.s, c.s), 0)
    stroke(ImageDraw.Draw(rim), c.px([(x, y + 0.55) for x, y in edge_path(200)]), 1.1 * c.unit, 255)
    img = over(img, (255, 255, 255), 0.75 * as_alpha(rim))
    st = Image.new("L", (c.s, c.s), 0)
    s = STITCH
    dashed(ImageDraw.Draw(st), c.px([(x, y + s["below"]) for x, y in edge_path(200)]), s["dash"] * c.unit, s["gap"] * c.unit, s["width"] * c.unit, 255)
    img = over(img, (255, 255, 255), s["opacity"] * as_alpha(st) * front)

    for colour, alpha in lights(c):
        img = over(img, colour, alpha)
    return c.done(img)


def draw_shape(size, scale, dy=0.0, brackets=True):
    """The receipt and pocket in white on clear, for Android's themed and
    notification icons, which use only the shape: the printing is cut through
    the receipt, and each part is cut apart from what it crosses. The scan
    line is left out, as a flat line would read as a crack."""
    c = Canvas(size, scale, dy)
    gap = 2.4 * c.unit
    mask = c.new()
    d = ImageDraw.Draw(mask)

    def cut_round(points, closed=True):
        pts = c.px(points)
        stroke(d, pts + pts[:1] if closed else pts, gap * 2, 0)

    d.polygon(c.px(receipt_path()), fill=255)
    for y, x0, x1 in PRINTS:
        stroke(d, c.px([(x0, y), (x1, y)]), PRINT_WIDTH * c.unit, 0)
    cut_round(mono_pocket_path())
    d.polygon(c.px(mono_pocket_path()), fill=255)
    if brackets:
        bw = BRACKETS["width"] * c.unit
        for path in bracket_paths():
            stroke(d, c.px(path), bw + gap * 2, 0)
            stroke(d, c.px(path), bw, 255)

    out = Image.new("RGBA", (c.s, c.s), (255, 255, 255, 0))
    out.putalpha(mask)
    return out.resize((size, size), Image.LANCZOS)


def rounded(img, radius_share, circle=False):
    size = img.size[0]
    m = Image.new("L", (size * 4, size * 4), 0)
    d = ImageDraw.Draw(m)
    if circle:
        d.ellipse([0, 0, size * 4 - 1, size * 4 - 1], fill=255)
    else:
        d.rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=size * 4 * radius_share, fill=255)
    out = img.convert("RGBA")
    out.putalpha(m.resize((size, size), Image.LANCZOS))
    return out


# MARK: Rendering


def save(img, name):
    path = os.path.join(OUT, f"{name}.png")
    img.save(path)
    print(f"Wrote {os.path.relpath(path, ROOT)} ({img.size[0]}x{img.size[1]})")


def app_icon(size):
    return art(size)


def adaptive_foreground(size):
    """The whole icon, opaque, laid out for a launcher's mask."""
    return art(size, ADAPTIVE_SCALE, ADAPTIVE_DY, ADAPTIVE_VIEW)


def adaptive_background(size):
    """The back's colour, under the foreground, which covers it."""
    c = Canvas(size)
    return c.done(between(c, -50, 50, BACK))


def round_icon(size):
    """The adaptive icon as a round launcher shows it, for launchers that only take a picture."""
    return rounded(art(size, ADAPTIVE_UNIT * 100 / 72, ADAPTIVE_DY, ADAPTIVE_VIEW), 0, circle=True)


def monochrome(size):
    return draw_shape(size, ADAPTIVE_SCALE, ADAPTIVE_DY)


def notification(size):
    # Too small for brackets to read: the receipt and pocket alone, filling the 22dp live area.
    m = MONO_POCKET
    width = m["half"] * 2
    height = m["bottom"] - RECEIPT["top"]
    return draw_shape(size, (22 / 24) * 100 / max(width, height), -(RECEIPT["top"] + m["bottom"]) / 2, brackets=False)


if __name__ == "__main__":
    # The app icon (iOS, and the in-app copies of it): full bleed, the OS rounds it.
    save(app_icon(1024), "icon")

    # Android's adaptive icon, as layers.
    save(adaptive_background(1024), "android-icon-background")
    save(adaptive_foreground(1024), "android-icon-foreground")
    save(monochrome(1024), "android-icon-monochrome")

    # Android's notification icon: all white on clear.
    save(notification(96), "notification-icon")

    # The web favicon: the app icon, rounded as AppMark rounds it.
    fav = Image.new("RGB", (196, 196), (255, 255, 255))
    icon = rounded(app_icon(196), 0.28)
    fav.paste(icon, (0, 0), icon)
    save(fav, "favicon")

    # The native splash shows only the brand colour: the icon is drawn in by
    # the app (src/components/launch-splash.tsx) once it has loaded. A clear
    # image, rather than none, so no Android version substitutes the icon.
    save(Image.new("RGBA", (1024, 1024), (0, 0, 0, 0)), "splash-icon")

    # Android's native resources, as `expo prebuild` would write them from the above.
    if os.path.isdir(RES):
        for bucket, k in DENSITIES.items():
            mip = os.path.join(RES, f"mipmap-{bucket}")
            layer = round(108 * k)
            launcher = round(48 * k)
            adaptive_background(layer).save(os.path.join(mip, "ic_launcher_background.webp"), lossless=True)
            adaptive_foreground(layer).save(os.path.join(mip, "ic_launcher_foreground.webp"), lossless=True)
            monochrome(layer).save(os.path.join(mip, "ic_launcher_monochrome.webp"), lossless=True)
            app_icon(launcher).convert("RGBA").save(os.path.join(mip, "ic_launcher.webp"), lossless=True)
            round_icon(launcher).save(os.path.join(mip, "ic_launcher_round.webp"), lossless=True)
            notification(round(24 * k)).save(os.path.join(RES, f"drawable-{bucket}", "notification_icon.png"))
        print(f"Wrote Android launcher and notification icons under {os.path.relpath(RES, ROOT)}")
