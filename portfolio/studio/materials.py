"""Get the specific CC0 image maps used by the two cameras."""

import json
from pathlib import Path
from urllib.request import Request, urlopen
from zipfile import ZipFile

studio = Path(__file__).resolve().parent
folder = studio / "materials"
folder.mkdir(exist_ok=True)

for name, spec in json.loads((studio / "maps.json").read_text("utf-8")).items():
    target = folder / name
    if target.exists() and target.stat().st_size == spec["size"]:
        continue
    print("Downloading", name)
    request = Request(
        spec["url"], headers={"User-Agent": "First light / personal portfolio / offline Blender scene"}
    )
    with urlopen(request, timeout=60) as response:
        data = response.read()
    if len(data) != spec["size"]:
        raise ValueError(f"Unexpected file size for {name}. Check the source in maps.json.")
    target.write_bytes(data)

ivy = folder / "ivy"
ivy.mkdir(exist_ok=True)
with ZipFile(folder / "LeafSet017_2K-JPG.zip") as leaves:
    for channel in ["Color", "NormalGL", "Opacity"]:
        name = f"LeafSet017_2K-JPG_{channel}.jpg"
        (ivy / name).write_bytes(leaves.read(name))
