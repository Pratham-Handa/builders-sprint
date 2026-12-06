"""Verified-profile share card (1200x630 PNG) and link-preview HTML."""
import html
import io

import requests
from PIL import Image, ImageDraw, ImageFont

FONT_DIR = "/usr/share/fonts/truetype/liberation/"
MASCOT_URL = "https://customer-assets-4nw71qhi.emergentagent.net/job_builders-sprint-1--2pr1ghmu/artifacts/6d4cbc4977d51b68_sunburst-mascot-scanning-1024px.png"
INK, SUN, SIGNAL, PAPER = (18, 18, 18), (249, 207, 23), (16, 185, 129), (255, 254, 250)
_mascot = {}


def font(name, size):
    return ImageFont.truetype(FONT_DIR + name, size)


def mascot():
    if "img" not in _mascot:
        try:
            r = requests.get(MASCOT_URL, timeout=10)
            r.raise_for_status()
            _mascot["img"] = Image.open(io.BytesIO(r.content)).convert("RGBA")
        except Exception:
            _mascot["img"] = None
    return _mascot["img"]


def fit(draw, text, name, size, max_w):
    while size > 22 and draw.textlength(text, font=font(name, size)) > max_w:
        size -= 2
    return font(name, size)


def render_card(p, handle):
    im = Image.new("RGB", (1200, 630), SUN)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((52, 52, 1160, 590), 28, fill=INK)
    d.rounded_rectangle((40, 40, 1148, 578), 28, fill=PAPER, outline=INK, width=5)
    d.rounded_rectangle((80, 76, 548, 128), 26, fill=SIGNAL, outline=INK, width=3)
    d.text((100, 87), "VERIFIED BY CODE REVIEW + VIVA", font=font("LiberationSans-Bold.ttf", 22), fill=INK)
    d.text((80, 156), p["name"], font=fit(d, p["name"], "LiberationSerif-Bold.ttf", 66, 760), fill=INK)
    sub = " · ".join(x for x in [p.get("degree"), p.get("university")] if x)
    d.text((80, 244), sub, font=fit(d, sub, "LiberationSans-Regular.ttf", 28, 760), fill=(90, 90, 90))
    score = f"{p['score']:g}"
    d.text((80, 300), score, font=font("LiberationMono-Bold.ttf", 150), fill=INK)
    w = d.textlength(score, font=font("LiberationMono-Bold.ttf", 150))
    d.text((80 + w + 12, 382), "/100", font=font("LiberationMono-Bold.ttf", 44), fill=(150, 150, 150))
    d.text((80, 470), f"internship bar {p['benchmark']}  ·  {len(p['milestones'])} verified milestone(s)", font=font("LiberationMono-Regular.ttf", 24), fill=(90, 90, 90))
    labels = {"structure": "Code Structure", "hygiene": "API & DB Hygiene", "production": "Production", "viva": "Viva Defense"}
    y = 300
    for k, lab in labels.items():
        v = p["pillars"].get(k, 0)
        d.text((790, y), lab, font=font("LiberationSans-Bold.ttf", 22), fill=INK)
        d.text((1090, y), f"{v:g}", font=font("LiberationMono-Bold.ttf", 22), fill=INK, anchor="ra")
        d.rounded_rectangle((790, y + 32, 1090, y + 48), 8, fill=(238, 236, 226), outline=INK, width=2)
        d.rounded_rectangle((790, y + 32, 790 + max(12, int(300 * v / 25)), y + 48), 8, fill=SIGNAL, outline=INK, width=2)
        y += 62
    m = mascot()
    if m:
        m = m.resize((150, 150))
        im.paste(m, (960, 60), m)
    d.text((80, 530), f"wingtern  ·  /p/{handle}", font=font("LiberationMono-Bold.ttf", 24), fill=INK)
    out = io.BytesIO()
    im.save(out, "PNG", optimize=True)
    return out.getvalue()


def share_html(p, handle, origin):
    name, score = html.escape(p["name"]), f"{p['score']:g}"
    title = f"{name}: {score}/100 on Wingtern, verified through a code viva"
    desc = "Code reviewed against a fixed contract and defended in a viva. Not self-reported."
    img, url = f"{origin}/api/public/{handle}/card.png", f"{origin}/p/{handle}"
    return (f'<!doctype html><html><head><meta charset="utf-8"><title>{title}</title>'
            f'<meta property="og:type" content="website"><meta property="og:title" content="{title}">'
            f'<meta property="og:description" content="{desc}"><meta property="og:image" content="{img}">'
            f'<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:url" content="{url}">'
            f'<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="{img}">'
            f'<meta http-equiv="refresh" content="0;url={url}"></head><body><a href="{url}">Open {name}\'s verified profile</a></body></html>')
