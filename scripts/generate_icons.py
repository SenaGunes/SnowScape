import struct
import zlib
import math
import os


def encode_png(width: int, height: int, rgba: bytearray) -> bytes:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack('>I', len(data))
            + tag
            + data
            + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba[y * stride : (y + 1) * stride])

    ihdr = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), 9)
    return (
        b'\x89PNG\r\n\x1a\n'
        + chunk(b'IHDR', ihdr)
        + chunk(b'IDAT', idat)
        + chunk(b'IEND', b'')
    )


def blend_pixel(buf: bytearray, w: int, h: int, x: int, y: int, r: int, g: int, b: int, a: float):
    if x < 0 or y < 0 or x >= w or y >= h or a <= 0:
        return
    idx = (y * w + x) * 4
    sa = min(1.0, max(0.0, a))
    da = buf[idx + 3] / 255.0
    out_a = sa + da * (1.0 - sa)
    if out_a <= 0:
        return
    buf[idx] = int((r * sa + buf[idx] * da * (1.0 - sa)) / out_a)
    buf[idx + 1] = int((g * sa + buf[idx + 1] * da * (1.0 - sa)) / out_a)
    buf[idx + 2] = int((b * sa + buf[idx + 2] * da * (1.0 - sa)) / out_a)
    buf[idx + 3] = int(out_a * 255)


def draw_soft_circle(buf: bytearray, w: int, h: int, cx: float, cy: float, radius: float, color: tuple, alpha: float = 1.0):
    x0 = max(0, int(cx - radius - 2))
    x1 = min(w - 1, int(cx + radius + 2))
    y0 = max(0, int(cy - radius - 2))
    y1 = min(h - 1, int(cy + radius + 2))
    r, g, b = color
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            d = math.hypot(x - cx, y - cy)
            if d < radius + 1.0:
                edge = min(1.0, max(0.0, radius + 0.5 - d))
                blend_pixel(buf, w, h, x, y, r, g, b, edge * alpha)


def draw_line(buf: bytearray, size: int, x0: float, y0: float, x1: float, y1: float, weight: float, color: tuple):
    steps = max(1, int(math.hypot(x1 - x0, y1 - y0) * 2))
    for step in range(steps + 1):
        t = step / steps
        draw_soft_circle(buf, size, size, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, weight / 2, color, 0.9)


def render_icon_pixels(size: int) -> bytearray:
    buf = bytearray(size * size * 4)
    cx = size / 2.0
    cy = size / 2.0
    r_bg = size * 0.45

    # The squircle reads clearly as a tray icon on both Windows themes.
    for y in range(size):
        for x in range(size):
            d = ((abs(x + 0.5 - cx) ** 4 + abs(y + 0.5 - cy) ** 4)) ** 0.25
            if d <= r_bg + 1.2:
                t = y / size
                cr = int(133 + 34 * t)
                cg = int(176 - 13 * t)
                cb = int(194 + 13 * t)
                edge = min(1.0, max(0.0, r_bg + 0.6 - d))
                hill_y = size * (0.79 + 0.045 * math.sin((x / size) * math.pi * 2.1))
                if y >= hill_y:
                    cr, cg, cb = 230, 239, 245
                blend_pixel(buf, size, size, x, y, cr, cg, cb, edge)

    def circle(x, y, radius, color):
        draw_soft_circle(buf, size, size, x * size, y * size, radius * size, color)

    def stroke(x0, y0, x1, y1, weight, color):
        draw_line(buf, size, x0 * size, y0 * size, x1 * size, y1 * size, weight * size, color)

    # Snowman leaning into the flurry, with a soft shaded edge and cranberry scarf.
    circle(.48, .68, .188, (204, 224, 235))
    circle(.46, .656, .169, (249, 252, 249))
    circle(.441, .44, .14, (208, 228, 237))
    circle(.425, .422, .123, (252, 252, 246))
    scarf = (177, 107, 136)
    stroke(.342, .55, .526, .556, .062, scarf)
    stroke(.499, .559, .555, .648, .054, scarf)
    stroke(.532, .613, .551, .641, .018, (222, 156, 173))
    circle(.402, .409, .017, (64, 83, 107))
    circle(.480, .412, .017, (64, 83, 107))
    stroke(.440, .448, .502, .464, .028, (196, 113, 76))
    circle(.453, .669, .017, (121, 158, 175))
    circle(.469, .738, .013, (121, 158, 175))

    ice = (255, 252, 239)
    for ray in range(6):
        angle = math.pi * ray / 3
        x, y = .727 + math.cos(angle) * .106, .297 + math.sin(angle) * .106
        stroke(.727, .297, x, y, .02, ice)
        if size >= 32:
            for branch in (-.72, .72):
                bx, by = .727 + math.cos(angle) * .076, .297 + math.sin(angle) * .076
                stroke(bx, by, bx + math.cos(angle + branch) * .027,
                       by + math.sin(angle + branch) * .027, .012, ice)
    circle(.251, .278, .025, ice)
    circle(.753, .55, .028, ice)

    return buf


def render_icon(size: int) -> bytes:
    return encode_png(size, size, render_icon_pixels(size))


def write_installer_bitmap(path: str, width: int, height: int):
    sidebar = height > width
    size = 82 if sidebar else 43
    badge = render_icon_pixels(size)
    origin_x = (width - size) // 2 if sidebar else width - size - 8
    origin_y = 72 if sidebar else (height - size) // 2
    stride = (width * 3 + 3) & ~3
    pixels = bytearray(stride * height)
    for y in range(height):
        for x in range(width):
            t = y / height
            palette = (int(235 - t * 15), int(245 - t * 18), int(249 - t * 11))
            if sidebar and y > height * .77 + math.sin(x / width * 5) * 13:
                palette = (246, 249, 250)
            bx, by = x - origin_x, y - origin_y
            if 0 <= bx < size and 0 <= by < size:
                offset = (by * size + bx) * 4
                alpha = badge[offset + 3] / 255
                palette = tuple(round(badge[offset + i] * alpha + palette[i] * (1 - alpha)) for i in range(3))
            index = (height - 1 - y) * stride + x * 3
            pixels[index:index + 3] = bytes(reversed(palette))
    header = struct.pack('<2sIHHI', b'BM', 54 + len(pixels), 0, 0, 54)
    info = struct.pack('<IiiHHIIiiII', 40, width, height, 1, 24, 0, len(pixels), 2835, 2835, 0, 0)
    with open(path, 'wb') as bitmap:
        bitmap.write(header + info + pixels)


def write_ico(path: str, sizes=(16, 20, 24, 32, 40, 48, 64, 128, 256)):
    images = [(s, render_icon(s)) for s in sizes]
    header = struct.pack('<HHH', 0, 1, len(images))
    offset = 6 + 16 * len(images)
    entries = bytearray()
    payload = bytearray()
    for s, png_bytes in images:
        dim = 0 if s >= 256 else s
        entries.extend(struct.pack('<BBBBHHII', dim, dim, 0, 0, 1, 32, len(png_bytes), offset))
        payload.extend(png_bytes)
        offset += len(png_bytes)
    with open(path, 'wb') as f:
        f.write(header + bytes(entries) + bytes(payload))


def main():
    os.makedirs('build', exist_ok=True)
    with open('build/icon.png', 'wb') as f:
        f.write(render_icon(256))
    write_ico('build/icon.ico')
    write_installer_bitmap('build/installerHeader.bmp', 150, 57)
    write_installer_bitmap('build/installerSidebar.bmp', 164, 314)
    print('Generated SnowScape icon and installer artwork')


if __name__ == '__main__':
    main()
