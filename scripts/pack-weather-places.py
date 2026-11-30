"""Compact GeoNames city and administrative-name dumps into an offline index."""

import gzip
from pathlib import Path
import sys
from zipfile import ZipFile


def names(path):
    return {row[0]: row[1] for row in (
        line.split("\t") for line in path.read_text(encoding="utf-8").splitlines()
    ) if len(row) >= 2}


source = Path(sys.argv[1])
admin1 = names(source / "admin1CodesASCII.txt")
admin2 = names(source / "admin2Codes.txt")
def append_places(compact, archive, member, districts_only=False):
    with ZipFile(source / archive) as file, file.open(member) as rows:
        for line in rows:
            row = line.decode("utf-8").rstrip("\r\n").split("\t")
            _, name, _, _, lat, lon, _, feature, country, _, region, area, *_ = row
            if districts_only and feature != "ADM2":
                continue
            province = admin1.get(f"{country}.{region}", name)
            # Some Turkish districts have no separate entry in the populated-place dump.
            district = name if districts_only else admin2.get(f"{country}.{region}.{area}", name)
            if country == "TR" and province == "Istanbul":
                province = "İstanbul"
            city, detail = (province, district) if country == "TR" else (name, district)
            if detail == city:
                detail = "" if name == city else name
            compact.write(f"{float(lat):.3f}\t{float(lon):.3f}\t{country}\t{city}\t{detail}\t{name}\n".encode("utf-8"))


output = Path("build/weather-places.tsv.gz")
with output.open("wb") as target, gzip.GzipFile(filename="", fileobj=target, mode="wb", mtime=0, compresslevel=9) as compact:
    append_places(compact, "TR.zip", "TR.txt", districts_only=True)
    append_places(compact, "cities500.zip", "cities500.txt")
