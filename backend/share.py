"""Verified-profile share card (1200x630 PNG) and link-preview HTML."""
import html
import io
import re
from pathlib import Path

import requests
from PIL import Image, ImageDraw, ImageFont

FONT_DIR = str(Path(__file__).parent / "fonts") + "/"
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
    labels = {"structure": ("Code Structure", 1.4, 35), "viva": ("Viva Defense", 1.4, 35), "hygiene": ("API & DB Hygiene (add-on)", 0.6, 15), "production": ("Production (add-on)", 0.6, 15)}
    y = 300
    for k, (lab, sc, mx) in labels.items():
        v = round(p["pillars"].get(k, 0) * sc, 1)
        d.text((790, y), lab, font=font("LiberationSans-Bold.ttf", 22), fill=INK)
        d.text((1090, y), f"{v:g}", font=font("LiberationMono-Bold.ttf", 22), fill=INK, anchor="ra")
        d.rounded_rectangle((790, y + 32, 1090, y + 48), 8, fill=(238, 236, 226), outline=INK, width=2)
        d.rounded_rectangle((790, y + 32, 790 + max(12, int(300 * v / mx)), y + 48), 8, fill=SIGNAL, outline=INK, width=2)
        y += 62
    m = mascot()
    if m:
        m = m.resize((150, 150))
        im.paste(m, (960, 60), m)
    d.text((80, 530), f"wingtern  ·  /p/{handle}", font=font("LiberationMono-Bold.ttf", 24), fill=INK)
    out = io.BytesIO()
    im.save(out, "PNG", optimize=True)
    return out.getvalue()


def parse_mermaid(m):
    labels, edges, order = {}, [], []
    for line in (m or "").splitlines()[1:]:
        ids = []
        for seg in re.sub(r"\|[^|]*\|", "", line).split("-->"):
            mm = re.match(r'\s*(\w+)(?:\["([^"]*)"\])?', seg)
            if mm:
                ids.append(mm[1])
                if mm[2]:
                    labels[mm[1]] = mm[2]
                if mm[1] not in order:
                    order.append(mm[1])
        edges += list(zip(ids, ids[1:]))
    return order[:8], labels, [e for e in edges if e[0] in order[:8] and e[1] in order[:8]]


def wrap(draw, text, fnt, max_w, lines=3):
    words, out, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=fnt) <= max_w:
            cur = t
        else:
            out.append(cur)
            cur = w
    out.append(cur)
    return [x for x in out if x][:lines]


def render_lesson_card(doc):
    c = doc["content"]
    im = Image.new("RGB", (1200, 630), SUN)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((52, 52, 1160, 590), 28, fill=INK)
    d.rounded_rectangle((40, 40, 1148, 578), 28, fill=PAPER, outline=INK, width=5)
    d.rounded_rectangle((80, 70, 80 + 24 + int(d.textlength(f"EXPLAINED THROUGH {doc['interest'].upper()}", font=font("LiberationSans-Bold.ttf", 20))), 116), 23, fill=SUN, outline=INK, width=3)
    d.text((92, 82), f"EXPLAINED THROUGH {doc['interest'].upper()}", font=font("LiberationSans-Bold.ttf", 20), fill=INK)
    title = doc["concept"]
    d.text((80, 134), title, font=fit(d, title, "LiberationSerif-Bold.ttf", 60, 800), fill=INK)
    intro = (c.get("analogy_intro") or "").split(". ")[0].rstrip(".") + "."
    for i, ln in enumerate(wrap(d, intro, font("LiberationSans-Regular.ttf", 25), 860, 2)):
        d.text((80, 214 + i * 34), ln, font=font("LiberationSans-Regular.ttf", 25), fill=(70, 70, 70))
    order, labels, edges = parse_mermaid(c.get("mermaid"))
    if order:
        level = {n: 0 for n in order}
        for _ in range(len(order)):
            for a, b in edges:
                level[b] = max(level[b], level[a] + 1) if level[a] + 1 <= len(order) else level[b]
        cols = {}
        for n in order:
            cols.setdefault(min(level[n], 5), []).append(n)
        ncol, bw, bh = len(cols), 150, 66
        x0, x1, y0, y1 = 100, 1100 - bw, 300, 500
        pos = {}
        for ci, (lv, ns) in enumerate(sorted(cols.items())):
            x = x0 if ncol == 1 else x0 + (x1 - x0) * ci / (ncol - 1)
            for ri, n in enumerate(ns):
                y = (y0 + y1) / 2 - bh / 2 if len(ns) == 1 else y0 + (y1 - y0 - bh) * ri / (len(ns) - 1)
                pos[n] = (x, y)
        for a, b in edges:
            if a in pos and b in pos:
                ax, ay, bx, by = pos[a][0] + bw, pos[a][1] + bh / 2, pos[b][0], pos[b][1] + bh / 2
                d.line((ax, ay, bx, by), fill=INK, width=3)
                d.polygon([(bx, by), (bx - 12, by - 7), (bx - 12, by + 7)], fill=INK)
        for n, (x, y) in pos.items():
            d.rounded_rectangle((x, y, x + bw, y + bh), 12, fill=(255, 243, 176), outline=INK, width=3)
            f = font("LiberationSans-Bold.ttf", 16)
            ls = wrap(d, labels.get(n, n), f, bw - 16, 3)
            ty = y + bh / 2 - len(ls) * 10
            for i, ln in enumerate(ls):
                d.text((x + bw / 2, ty + i * 20), ln, font=f, fill=INK, anchor="ma")
    m = mascot()
    if m:
        m = m.resize((130, 130))
        im.paste(m, (990, 60), m)
    d.text((80, 534), "Learned on Wingtern", font=font("LiberationMono-Bold.ttf", 24), fill=INK)
    out = io.BytesIO()
    im.save(out, "PNG", optimize=True)
    return out.getvalue()


def lesson_share_html(doc, key, origin):
    title = html.escape(f"{doc['concept']}, explained through {doc['interest']}")
    desc = "A short lesson with an honest analogy and a diagram, on Wingtern."
    img, url = f"{origin}/api/learn/public/{key}/card.png", f"{origin}/l/{key}"
    return (f'<!doctype html><html><head><meta charset="utf-8"><title>{title}</title>'
            f'<meta property="og:type" content="website"><meta property="og:title" content="{title}">'
            f'<meta property="og:description" content="{desc}"><meta property="og:image" content="{img}">'
            f'<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:url" content="{url}">'
            f'<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="{img}">'
            f'<meta http-equiv="refresh" content="0;url={url}"></head><body><a href="{url}">Open the lesson</a></body></html>')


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
