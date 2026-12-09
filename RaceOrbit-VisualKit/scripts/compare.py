"""Create a side-by-side reference contact sheet with Pillow."""
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageStat

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
PAIRS = [
    ("Home", "home-published-demo", "home"),
    ("Overview", "overview", "overview"),
    ("Pace", "pace", "pace"),
    ("Strategy", "strategy", "strategy"),
    ("Replay", "replay-published-demo", "replay"),
    ("Settings", "settings", "settings"),
    ("Wallpaper", "wallpaper", "wallpaper"),
]

WIDTH = 600
HEIGHT = 400
sheet = Image.new("RGB", (2 * WIDTH, len(PAIRS) * HEIGHT + 26), "#0e1013")
draw = ImageDraw.Draw(sheet)
draw.text((12, 7), "RaceOrbit source", fill="#edeff2")
draw.text((WIDTH + 12, 7), "RaceOrbit VisualKit", fill="#edeff2")
numbers = {}
for index, (title, source, implementation) in enumerate(PAIRS):
    top = 26 + index * HEIGHT
    draw.text((12, top + 5), title, fill="#edeff2")
    draw.text((WIDTH + 12, top + 5), title, fill="#edeff2")
    reference = Image.open(DOCS / "reference" / (source + ".png")).convert("RGB")
    replica = Image.open(DOCS / "comparison" / (implementation + ".png")).convert("RGB")
    if title in ("Overview", "Pace", "Strategy") and reference.size == replica.size:
        difference = ImageChops.difference(reference, replica)
        numbers[title] = round(sum(ImageStat.Stat(difference).mean) / 3, 3)
    for col, image in enumerate((reference, replica)):
        image.thumbnail((WIDTH, HEIGHT - 22))
        sheet.paste(image, (col * WIDTH, top + 22))
sheet.save(DOCS / "comparison" / "side-by-side.jpg", quality=91)
(DOCS / "comparison" / "pixel-difference.json").write_text(json.dumps({
    "metric": "Whole-frame mean absolute RGB channel difference, 0–255",
    "frames": numbers,
    "notes": "Whole-frame means include dark background and do not measure alignment or perceptual fidelity.",
}, indent=2) + "\n")
