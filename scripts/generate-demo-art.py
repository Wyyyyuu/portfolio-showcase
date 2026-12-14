"""Generate the demo QR marker with Pillow."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"


def save(image, name, **options):
    path = PUBLIC / name
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, **options)


def font(size):
    for name in ("arialbd.ttf", "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default(size=size)


def qr_placeholder():
    image = Image.new("RGBA", (560, 560), "#f8eee1")
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((87, 87, 473, 473), radius=46, fill="#f1d5d8", outline="#2b2845", width=5)
    for x in (133, 359):
        for y in (133, 359):
            draw.rounded_rectangle((x, y, x+66, y+66), radius=17, outline="#2b2845", width=8)
    draw.text((280, 280), "DEMO", font=font(68), fill="#2b2845", anchor="mm")
    save(image, "images/contact/demo-qr.webp", lossless=True)


if __name__ == "__main__":
    qr_placeholder()
