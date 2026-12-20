"""Write CREDITS.md: every painting the film shows, in order of first appearance, with its source and license.

  python3 -I pipeline/credits.py

Reads the shots in film.json and looks each object up in the Met Open Access catalogue (.work/met/MetObjects-public.csv,
the museum's own public CSV). Only works marked "Is Public Domain" are accepted; anything else stops the script.
Also prints when each painting is on screen, from timeline.json, so the list can be checked against the film.
"""
import csv, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
csv.field_size_limit(1 << 30)


def catalogue(ids):
    want, out = {str(i) for i in ids}, {}
    with open(os.path.join(ROOT, ".work", "met", "MetObjects-public.csv"), encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            if row["object_id"] in want:
                out[int(row["object_id"])] = row
                if len(out) == len(want):
                    break
    return out


def english(title):
    """Met titles for Chinese works read "<Chinese>|<English>"; keep the English part."""
    parts = [p.strip() for p in title.replace("\t", " ").split("|") if p.strip()]
    return parts[-1] if parts else title.strip()


def artist_line(r, bio=True):
    """The museum's attribution, kept exact: "Attributed to Qu Ding", "Formerly Attributed to Xia Gui; Unidentified
    Artist". The catalogue lists the people of a work in pipe-separated columns that line up with each other."""
    names = [x.strip() for x in r["artist_display_name"].split("|")]
    col = lambda k: [x.strip() for x in r[k].split("|")] + [""] * len(names)
    pre, bios, suf = col("artist_prefix"), col("artist_display_bio"), col("artist_suffix")
    seen, out = set(), []
    for i, name in enumerate(names):
        if not name or name in seen:
            continue
        seen.add(name)
        who = f"{pre[i]} {name}".strip()
        extra = bios[i] or suf[i]
        out.append(f"{who} ({extra})" if bio and extra else who)
    return "; ".join(out) or "Unidentified Artist"


def main():
    film = json.load(open(os.path.join(ROOT, "film.json")))
    order = []
    for s in film["shots"]:
        if s["object"] not in order:
            order.append(s["object"])
    cat = catalogue(order)
    times = {}
    try:
        from render import Film
        f = Film()
        for sh in f.shots:
            times.setdefault(sh.spec["object"], []).append((sh.t0, sh.t1))
    except Exception as e:                     # the list is still valid without the times
        print("(no shot times:", e, ")")
    lines = ["# Picture credits", "",
             "Every painting in the film is a photograph of a real painting in The Metropolitan Museum of Art, New York, "
             "released by the museum under its Open Access policy (Creative Commons Zero, public domain). "
             "The files were taken unchanged from the museum's public Open Access dataset on Google Cloud "
             "(`gs://gcs-public-data--met`); titles, artists and dates are as its catalogue table of 6 February 2017 "
             "gives them. Nothing was generated or retouched; each shot is a crop of the photograph, darkened so the "
             "captions stay readable (pale paper by up to half) and in places warmed slightly. Listed in order of first "
             "appearance; *River Landscape after Xia Gui* is listed twice because the museum catalogues the two halves "
             "of that handscroll separately (13.220.1 and 13.220.18).", "",
             "The only other picture is the round window that shows Dr. Arredondo himself. It is taken from his own "
             "recordings, the same ones the voice comes from, toned to sit with the paintings.", ""]
    lines += ["| # | Painting | Artist | Date | Medium | Met accession | Object page |", "|---|---|---|---|---|---|---|"]
    bad = []
    for n, oid in enumerate(order, 1):
        r = cat.get(oid)
        if r is None:
            bad.append(f"{oid}: not in the catalogue")
            continue
        if r["is_public_domain"].strip().lower() != "true":
            bad.append(f"{oid}: not marked public domain")
        artist = artist_line(r)
        date = ", ".join(x for x in (r["dynasty"] or r["period"], r["object_date"]) if x)
        lines.append(f"| {n} | {english(r['title'])} | {artist} | {date} | {r['medium']} | {r['object_number']} | "
                     f"https://www.metmuseum.org/art/collection/search/{oid} |")
        when = ", ".join(f"{a // 60:.0f}:{a % 60:04.1f}-{b // 60:.0f}:{b % 60:04.1f}" for a, b in times.get(oid, []))
        print(f"{n:2d}. {oid}  {english(r['title'])[:60]:60s}  {when}")
    lines += ["", "License: CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/). "
              "Credit line used on the end card: \"Paintings: The Metropolitan Museum of Art, Open Access\".", ""]
    if bad:
        sys.exit("NOT USABLE: " + "; ".join(bad))
    open(os.path.join(ROOT, "CREDITS.md"), "w").write("\n".join(lines))
    print("wrote CREDITS.md,", len(order), "paintings")


if __name__ == "__main__":
    main()
