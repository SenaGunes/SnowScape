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


def render_icon(size: int) -> bytes:
    buf = bytearray(size * size * 4)
    cx = size / 2.0
    cy = size / 2.0
    r_bg = size * 0.45

    # Soft pastel ice-blue to lavender rounded badge
    for y in range(size):
        for x in range(size):
            d = math.hypot(x - cx, y - cy)
            if d <= r_bg + 1.2:
                t = y / size
                cr = int(212 + (242 - 212) * t)
                cg = int(234 + (220 - 234) * t)
                cb = int(248 + (238 - 248) * t)
                edge = min(1.0, max(0.0, r_bg + 0.6 - d))
                blend_pixel(buf, size, size, x, y, cr, cg, cb, edge)

    # Soft snowy hill inside circle
    for y in range(size):
        for x in range(size):
            d = math.hypot(x - cx, y - cy)
            if d <= r_bg - size * 0.03:
                hill_y = size * (0.72 + 0.05 * math.sin((x / size) * math.pi * 1.4))
                if y >= hill_y:
                    edge = min(1.0, max(0.0, (r_bg - size * 0.03) - d))
                    blend_pixel(buf, size, size, x, y, 255, 252, 248, 0.96 * edge)

    # Cozy two-ball snowman in center
    draw_soft_circle(buf, size, size, cx, size * 0.63, size * 0.16, (255, 253, 250), 1.0)
    draw_soft_circle(buf, size, size, cx, size * 0.43, size * 0.115, (255, 253, 250), 1.0)

    # Pastel powder-pink scarf
    draw_soft_circle(buf, size, size, cx, size * 0.525, size * 0.055, (240, 178, 200), 0.95)
    draw_soft_circle(buf, size, size, cx + size * 0.06, size * 0.545, size * 0.04, (240, 178, 200), 0.95)

    # Lavender beanie
    draw_soft_circle(buf, size, size, cx, size * 0.34, size * 0.08, (176, 164, 224), 0.98)
    draw_soft_circle(buf, size, size, cx, size * 0.27, size * 0.032, (255, 248, 240), 0.98)

    # Tiny slate eyes and carrot nose
    draw_soft_circle(buf, size, size, cx - size * 0.038, size * 0.415, max(1.2, size * 0.015), (90, 98, 122), 1.0)
    draw_soft_circle(buf, size, size, cx + size * 0.038, size * 0.415, max(1.2, size * 0.015), (90, 98, 122), 1.0)
    draw_soft_circle(buf, size, size, cx + size * 0.01, size * 0.44, max(1.3, size * 0.016), (242, 165, 118), 1.0)

    # Floating snow sparkles
    for sx, sy, sr in [(0.28, 0.28, 0.022), (0.72, 0.30, 0.02), (0.24, 0.50, 0.016), (0.76, 0.52, 0.018)]:
        draw_soft_circle(buf, size, size, size * sx, size * sy, max(1.2, size * sr), (255, 255, 255), 0.9)

    return encode_png(size, size, buf)


def write_ico(path: str, sizes=(16, 32, 48, 64, 128, 256)):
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
    print('Generated build/icon.png and build/icon.ico')


if __name__ == '__main__':
    main()
