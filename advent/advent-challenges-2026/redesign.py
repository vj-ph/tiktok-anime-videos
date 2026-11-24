"""Portrait card layouts for the revised December 1 previews."""

from functools import lru_cache
import re
import math

from PIL import Image, ImageDraw, ImageOps

from preview import FPS, SIZE, font


BOOKS = {"german": ("dtz", "oeif"), "tcf": ("b1", "b2"), "tef": ("tef",)}
FLAGS = {"german": ("de", "at"), "tcf": ("fr",), "tef": ("ca",)}
PALETTES = {"german": ("#13292b", "#9ae4ca"), "tcf": ("#27223b", "#ffd1a0"),
            "tef": ("#122739", "#b3e4ff")}
CARD = (94, 797, 850, 1330)
TEXT_X = 132
TITLE_Y = 872
CAPTION_Y = 1053
MAX_WIDTH = 674


def lines(text, size, bold=True, max_width=MAX_WIDTH):
    rows = []
    face = font(size, bold)
    for paragraph in str(text).split("\n"):
        para_rows = []
        for word in re.findall(r"\S+(?:\s+[:;!?»])?", paragraph):
            trial = f"{para_rows[-1]} {word}" if para_rows else word
            if para_rows and face.getlength(trial) <= max_width:
                para_rows[-1] = trial
            else:
                assert face.getlength(word) <= max_width, word
                para_rows.append(word)
        rows.extend(para_rows)
    return rows


def title_only(track, name):
    return name == "opening" or (track == "tcf" and name.startswith("question"))


def title_size(name, heading="", has_rows=False):
    if name == "opening":
        return 52
    if name.startswith("model-") or name == "upgrade":
        for candidate in (35, 32, 29, 27):
            h_rows = lines(heading, candidate)
            extra = 96 if has_rows else 0
            if TITLE_Y + len(h_rows) * (candidate + 7) + extra <= CARD[3] - 14:
                return candidate
        return 26
    for candidate in (42 if not has_rows else 37, 35, 32):
        if len(lines(heading, candidate)) <= (2 if has_rows else 3):
            return candidate
    return 30


def _draw_hero_ui(image, d, photo, panel, accent, hero_ui):
    kind = hero_ui[0]
    if kind == "newspaper":
        _, masthead, headline, rubric = hero_ui
        d.rounded_rectangle((94, 345, 850, 785), 28, fill="#eee7d9", outline="#c8bea9", width=2)
        d.text((132, 376), masthead, font=font(28, True), fill="#263346")
        d.line((132, 430, 812, 430), fill="#49647c", width=3)
        y = 456
        for row in lines(headline, 46):
            d.text((132, y), row, font=font(46, True), fill="#122739")
            y += 56
        d.line((132, 696, 812, 696), fill="#b9ae98", width=2)
        d.text((132, 718), rubric, font=font(25, True), fill="#49647c")
        return
    tinted = Image.blend(ImageOps.fit(photo, (756, 440)), Image.new("RGB", (756, 440), panel), 0.78)
    image.paste(tinted, (94, 345))
    d.rounded_rectangle((94, 345, 850, 785), 28, outline=accent, width=2)
    if kind == "email":
        _, kicker, subject, summary = hero_ui
        d.rounded_rectangle((118, 369, 826, 430), 16, fill="#1b2c3b")
        for idx, dot in enumerate(("#ff7a70", "#ffd269", "#7be0ad")):
            d.ellipse((138 + idx * 24, 391, 152 + idx * 24, 405), fill=dot)
        d.text((222, 385), kicker, font=font(22, True), fill=accent)
        sub_size = next((sz for sz in (31, 28, 26, 24) if font(sz, True).getlength(subject) <= 668), 23)
        assert 132 + font(sub_size, True).getlength(subject) <= 816, subject
        d.text((132, 452), subject, font=font(sub_size, True), fill="#ffffff")
        d.line((132, 502, 812, 502), fill=accent, width=2)
        d.rounded_rectangle((132, 524, 812, 752), 20, fill="#0e1c26")
        y = 548
        for row in lines(summary, 27, False, max_width=628):
            assert 156 + font(27, False).getlength(row) <= 798, row
            d.text((156, y), row, font=font(27), fill="#dce8f5")
            y += 36
        d.text((156, 698), "✎  …", font=font(30, True), fill=accent)
    elif kind == "forum":
        _, kicker, question, hint = hero_ui
        d.text((132, 374), kicker, font=font(24, True), fill=accent)
        d.rounded_rectangle((128, 422, 816, 636), 22, fill="#382e52", outline=accent, width=1)
        y = 446
        for row in lines(f"« {question} »", 32, True, max_width=632):
            assert 156 + font(32, True).getlength(row) <= 800, row
            d.text((156, y), row, font=font(32, True), fill="#ffffff")
            y += 41
        d.rounded_rectangle((128, 658, 816, 754), 20, fill="#1c172b", outline=accent, width=2)
        y = 676
        for row in lines(f"↳ {hint}", 25, False, max_width=632)[:2]:
            assert 154 + font(25, False).getlength(row) <= 800, row
            d.text((154, y), row, font=font(25), fill=accent)
            y += 31
    elif kind == "ad":
        _, kicker, title, bullets = hero_ui
        d.rounded_rectangle((118, 372, 826, 758), 24, fill=panel, outline=accent, width=2)
        d.text((150, 398), kicker, font=font(24, True), fill=accent)
        d.line((150, 442, 794, 442), fill=accent, width=2)
        y = 464
        for row in lines(title, 38, True, max_width=630):
            assert 150 + font(38, True).getlength(row) <= 804, row
            d.text((150, y), row, font=font(38, True), fill="#ffffff")
            y += 46
        y += 8
        for bullet in bullets:
            for j, row in enumerate(lines(bullet, 27, False, max_width=596)):
                prefix = "•  " if j == 0 else "    "
                assert 150 + font(27, False).getlength(prefix + row) <= 806, row
                d.text((150, y), prefix + row, font=font(27), fill="#e6f0fa")
                y += 35
            y += 5


@lru_cache(maxsize=32)
def backdrop(track, build, search=None, day=1, skill=None, hero=None, hero_ui=None):
    panel, accent = PALETTES[track]
    with Image.open(build / "background.jpg") as raw:
        photo = ImageOps.exif_transpose(raw).convert("RGB")
    image = Image.blend(ImageOps.fit(photo, SIZE), Image.new("RGB", SIZE, panel), .47)
    d = ImageDraw.Draw(image)
    d.rounded_rectangle((94, 194, 850, 322), 24, fill=panel)
    flags = FLAGS[track]
    for j, code in enumerate(flags):
        with Image.open(build.parent / "assets" / f"{code}.png") as raw:
            flag = raw.convert("RGB")
            flag.thumbnail((88, 55), Image.Resampling.LANCZOS)
        image.paste(flag, (118 + j * 102, 232 + (55 - flag.height)//2))
    label = {"german": "DTZ / ÖIF B1 · HÖREN", "tcf": "TCF IRN · EXPRESSION ORALE",
             "tef": "TEF CANADA · EXPRESSION ORALE"}[track]
    if day == 2:
        label = ("DTZ / ÖIF B1 · SPRECHEN" if track == "german" else
                 label.replace("EXPRESSION ORALE", "EXPRESSION ÉCRITE"))
    if skill:
        exam = {"german": "DTZ / ÖIF B1", "tcf": "TCF IRN", "tef": "TEF CANADA"}[track]
        mode = ({"speak": "SPRECHEN", "write": "SCHREIBEN", "listen": "HÖREN"} if track == "german" else
                {"speak": "EXPRESSION ORALE", "write": "EXPRESSION ÉCRITE", "listen": "COMPRÉHENSION ORALE"})[skill]
        label = f"{exam} · {mode}"
    x = 132 + 102 * len(flags)
    fr_day = "1er" if day == 1 else str(day)
    d.text((x, 224), label, font=font(27 if skill else 31, True), fill="#ffffff", anchor="lt")
    d.text((x, 272), f"{day:02d} / 14  ·  " + (f"{day}. DEZEMBER" if track == "german" else f"{fr_day} DÉCEMBRE"),
           font=font(24, True), fill=accent, anchor="lt")
    if hero_ui:
        _draw_hero_ui(image, d, photo, panel, accent, hero_ui)
    elif hero:
        image.paste(ImageOps.fit(photo, (756, 440)), (94, 345))
        overlay = Image.blend(image.crop((94, 525, 850, 785)), Image.new("RGB", (756, 260), panel), .88)
        image.paste(overlay, (94, 525))
        d.text((132, 551), hero[0], font=font(29, True), fill=accent)
        for i, row in enumerate(lines(hero[1], 38)):
            d.text((132, 608+46*i), row, font=font(38, True), fill="white")
    elif track == "german":
        image.paste(ImageOps.fit(photo, (756, 440), centering=(.5, .47)), (94, 345))
    elif day == 2:
        if track == "tcf":
            d.rounded_rectangle((94, 345, 850, 785), 28, fill=panel, outline=accent, width=2)
            d.text((132, 378), "MESSAGES  /  LINA", font=font(27, True), fill=accent)
            d.rounded_rectangle((132, 444, 736, 603), 24, fill="#493956")
            for i, row in enumerate(("Où est-ce qu’on se retrouve", "samedi ?")):
                d.text((160, 480 + 47*i), row, font=font(35, True), fill="white")
            d.rounded_rectangle((230, 635, 806, 727), 24, outline=accent, width=2)
            d.text((260, 657), "Ta réponse…", font=font(34), fill=accent)
        else:
            d.rounded_rectangle((94, 345, 850, 785), 28, fill="#eee7d9")
            d.text((132, 378), "LE JOURNAL DU QUARTIER", font=font(29, True), fill="#263346")
            d.line((132, 436, 812, 436), fill="#49647c", width=3)
            d.text((132, 463), "Une boîte à livres", font=font(52, True), fill="#122739")
            d.text((132, 532), "disparaît", font=font(52, True), fill="#122739")
            d.text((132, 628), "FAIT DIVERS  /  ARTICLE FICTIF", font=font(27, True), fill="#49647c")
    d.rounded_rectangle((94, 1353, 850, 1640), 26, fill=panel, outline=accent, width=2)
    covers = BOOKS[track]
    for j, code in enumerate(covers):
        with Image.open(build / f"{code}.jpg") as raw:
            cover = ImageOps.exif_transpose(raw).convert("RGB")
            cover.thumbnail((143, 230), Image.Resampling.LANCZOS)
        image.paste(cover, (118 + j * 156, 1382))
    x = 130 + len(covers) * 156
    title = "Bücher zum Üben" if track == "german" else ("Guides B1 et B2" if track == "tcf" else "Guide TEF Canada")
    d.text((x, 1420), title, font=font(32, True), fill="#ffffff", anchor="lt")
    if search:
        domain, keywords = search
        d.text((x, 1482), f"Rechercher sur {domain}", font=font(27, True), fill=accent, anchor="lt")
        cta = (f"« {keywords} »",)
    else:
        d.text((x, 1482), "AMAZON", font=font(29, True), fill=accent, anchor="lt")
        cta = ("Links in der Bio", "oder in der Beschreibung") if track == "german" else ("Lien dans la bio", "ou la description")
    for j, row in enumerate(cta):
        size = 27 if search else 29
        assert x + font(size).getlength(row) < 832
        d.text((x, 1524 + 39*j), row, font=font(size), fill="#ffffff", anchor="lt")
    return image


def _is_hidden_listening(track, event):
    name = event["name"]
    return bool(event.get("hide_captions") or (track == "german" and re.fullmatch(r"(msg|clue|end)\d", name)))


def _body_fit(body_text, y_start, reserve_bottom=0):
    limit = CARD[3] - 14 - reserve_bottom
    for b_size in (34, 31, 29, 27, 25):
        b_rows = lines(body_text, b_size, True)
        if y_start + len(b_rows) * (b_size + 7) <= limit:
            return b_size, b_rows
    b_rows = lines(body_text, 24, True)
    return 24, b_rows


def _draw_rows_block(d, track, event, y):
    rows = event["rows"]
    if not rows:
        return y
    panel, accent = PALETTES[track]
    name = event["name"]
    correct_index = event.get("correct_index")
    is_alt = any(str(r).startswith(("Autre ", "Andere ")) for r in rows)
    if is_alt:
        r_size = 25
        wrapped = [line for r in rows for line in lines(r, r_size, False, max_width=662)]
        box_h = len(wrapped) * (r_size + 7) + 16
        tint = {"german": "#1c3b3d", "tcf": "#383054", "tef": "#1b3852"}[track]
        d.rounded_rectangle((120, y, 826, y + box_h), 16, fill=tint)
        d.rounded_rectangle((120, y, 127, y + box_h), 4, fill=accent)
        ry = y + 9
        for line in wrapped:
            d.text((142, ry), line, font=font(r_size, False), fill="#e5effa", anchor="lt")
            ry += r_size + 7
        return y + box_h + 8
    for idx, row in enumerate(rows):
        if correct_index is not None:
            r_size = 26
            row_lines = lines(row, r_size, idx == correct_index, max_width=640)
            row_h = len(row_lines) * (r_size + 6) + 8
            if idx == correct_index:
                hi_fill = {"german": "#1f4d48", "tcf": "#4a3b59", "tef": "#1e4666"}[track]
                d.rounded_rectangle((120, y - 3, 826, y + row_h - 1), 14, fill=hi_fill, outline=accent, width=2)
                d.text((806, y + 3), "✓", font=font(r_size, True), fill=accent, anchor="rt")
            ry = y + 2
            for line in row_lines:
                d.text((134, ry), line, font=font(r_size, idx == correct_index),
                       fill="#ffffff" if idx == correct_index else "#9eb0c4", anchor="lt")
                ry += r_size + 6
            y += row_h + 4
        else:
            r_size = 26 if event.get("timer") and len(rows) >= 3 else 27 if event.get("skill") else 28 if name == "pause-write" else 29 if name.startswith(("sample", "pause", "read-prompt")) else 32
            for line in lines(row, r_size, False):
                d.text((TEXT_X, y), line, font=font(r_size), fill="#e9f1fb", anchor="lt")
                y += r_size + 7
            y += 3 if event.get("skill") or event.get("timer") else 7
    return y


def card_layout(track, event, body_text=""):
    name = event["name"]
    has_rows = bool(event["rows"])
    size = title_size(name, event["heading"], has_rows)
    highlighted = title_only(track, name) or event.get("highlight_heading")
    h_rows = lines(event["heading"], size)
    y = TITLE_Y + len(h_rows) * (size + 7) + 12
    spoken_body = bool((event.get("clips") or event.get("excerpt_from"))
                       and not _is_hidden_listening(track, event)
                       and not highlighted
                       and not name.startswith("replay"))
    rows_after_body = spoken_body and name.startswith(("sample", "answer"))
    body_pos = None
    body_size = None
    if rows_after_body and body_text:
        alt_lines = sum(len(lines(r, 25, False, max_width=662)) for r in event["rows"])
        reserve = (alt_lines * 32 + 28) if event["rows"] else 0
        body_size, b_rows = _body_fit(body_text, y, reserve)
        body_pos = y
        y += len(b_rows) * (body_size + 7) + 12
    return dict(h_size=size, h_rows=h_rows, highlighted=highlighted,
                spoken_body=spoken_body, rows_after_body=rows_after_body,
                y_after_heading=TITLE_Y + len(h_rows) * (size + 7) + 12,
                body_pos=body_pos, body_size=body_size, y_for_rows=y)


def board(track, event, build, body_text=""):
    image = backdrop(track, build, event.get("search"), event.get("day", 1),
                     event.get("skill"), event.get("hero"), event.get("hero_ui")).copy()
    d = ImageDraw.Draw(image)
    name = event["name"]
    panel, accent = PALETTES[track]
    d.rounded_rectangle(CARD, 28, fill=panel, outline=accent, width=2)
    label = ("ADVENT-CHALLENGE" if track == "german" else "DÉFI DE L’AVENT")
    if event.get("direct_titles"):
        label = "HÖRVERSTEHEN" if track == "german" else "EXPRESSION ORALE"
    label = event.get("phase_label", label)
    if name[-1:].isdigit() and "day" not in event and "phase_label" not in event:
        number = name[-1]
        if track == "german":
            phase = next((title for prefixes, title in (
                (("read",), "LESEN"), (("start", "msg", "clue", "end"), "HÖREN"),
                (("think",), "ANTWORT WÄHLEN"), (("replay",), "SCHLÜSSELSTELLE"),
            ) if name.startswith(prefixes)), "AUFLÖSUNG")
            label = f"{phase}  ·  {number} / 3"
        else:
            label = f"{'À TOI' if event['timer'] else 'ÉCHANGE'}  ·  {number} / {4 if track == 'tcf' else 5}"
    d.text((TEXT_X, 823), label, font=font(26, True), fill=accent, anchor="lt")
    spec = card_layout(track, event, body_text)
    y = TITLE_Y
    if not spec["highlighted"]:
        for row in spec["h_rows"]:
            d.text((TEXT_X, y), row, font=font(spec["h_size"], True), fill="white", anchor="lt")
            y += spec["h_size"] + 7
    y = spec["y_for_rows"]
    y = _draw_rows_block(d, track, event, y)
    assert y <= (1178 if event["timer"] else 1318), (track, name, y)
    if spec["spoken_body"] and not spec["rows_after_body"] and body_text:
        b_size, b_rows = _body_fit(body_text, y + 6)
        end_y = y + 6 + len(b_rows) * (b_size + 7)
        assert end_y <= 1320, (track, name, end_y)
    return image


def _word_highlight_events(start, count, y_top, size, rows, groups, words):
    assert y_top + len(rows) * (size + 7) <= CARD[3] - 8, (y_top, size, rows)
    ranges = []
    cursor = 0
    for i, width in enumerate(groups):
        for word in words[cursor:cursor + width]:
            if "start" in word:
                a = math.ceil(word["start"] * FPS)
                ranges.append((a, min(count, max(a + 1, math.ceil(word["end"] * FPS))), i))
        cursor += width
    boundaries = sorted({0, count, *(t for a, z, _ in ranges for t in (a, z) if 0 <= t <= count)})
    for a, z in zip(boundaries, boundaries[1:]):
        if a >= z:
            continue
        active = next((i for p, q, i in ranges if p <= a < q), None)
        offset = 0
        for index, row in enumerate(rows):
            tokens = row.split()
            marked = " ".join(r"{\c&H77E8FF&}" + token + r"{\c}" if offset + j == active else token
                              for j, token in enumerate(tokens))
            y = y_top - 6 + index * (size + 7)
            yield start + a, start + z, "Speech", rf"{{\an7\pos({TEXT_X},{y})\fs{size}}}{marked}"
            offset += len(tokens)


def title_subtitles(start, count, event, words):
    size = title_size(event["name"], event["heading"], bool(event["rows"]))
    rows = lines(event["heading"], size)
    display = event["heading"].split()
    groups = event.get("word_groups", (1,) * len(display))
    assert len(display) == len(groups) and sum(groups) == len(words), (event["name"], len(display), len(groups), len(words))
    yield from _word_highlight_events(start, count, TITLE_Y, size, rows, groups, words)


def body_subtitles(start, count, track, event, text, words):
    spec = card_layout(track, event, text)
    if spec["rows_after_body"]:
        y_top = spec["body_pos"]
        size = spec["body_size"]
        rows = lines(text, size, True)
    else:
        dummy = Image.new("RGB", (10, 10))
        y_after_rows = _draw_rows_block(ImageDraw.Draw(dummy), track, event, spec["y_after_heading"])
        y_top = y_after_rows + 6
        size, rows = _body_fit(text, y_top)
    display = text.split()
    assert len(display) == len(words), (event["name"], len(display), len(words))
    yield from _word_highlight_events(start, count, y_top, size, rows, (1,) * len(display), words)
