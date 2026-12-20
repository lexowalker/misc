"""Fetch every image of a Metropolitan Museum object from the Met's public dataset on Google Cloud Storage.

  python3 -I pipeline/met_fetch.py <object_id> [<object_id> ...]

The Met released its public-domain images under Creative Commons Zero in February 2017 (Open Access) and
published them, with the catalogue table, as a Google Cloud public dataset (bucket gcs-public-data--met:
<object_id>/<n>.jpg and <object_id>/object.json). Files land in .work/met/img/<object_id>/.
"""
import json, os, sys, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://storage.googleapis.com/gcs-public-data--met"
API = "https://storage.googleapis.com/storage/v1/b/gcs-public-data--met/o"


def get(url, dst=None):
    req = urllib.request.Request(url, headers={"User-Agent": "scroll-short-pipeline"})
    with urllib.request.urlopen(req, timeout=180) as r:
        data = r.read()
    if dst:
        with open(dst + ".part", "wb") as f:
            f.write(data)
        os.replace(dst + ".part", dst)
    return data


for oid in sys.argv[1:]:
    d = os.path.join(ROOT, ".work", "met", "img", oid)
    os.makedirs(d, exist_ok=True)
    items = json.loads(get(f"{API}?prefix={oid}/&fields=items(name,size)")).get("items", [])
    got = 0
    for it in items:
        name = it["name"].split("/", 1)[1]
        dst = os.path.join(d, name)
        if not (os.path.exists(dst) and os.path.getsize(dst) == int(it["size"])):
            get(f"{BASE}/{it['name']}", dst)
        got += 1
    print(oid, got, "files")
