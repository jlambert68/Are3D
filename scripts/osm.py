"""Optional refresh of the OpenStreetMap snapshot used by model.py."""
from pathlib import Path
import requests

base = Path(__file__).parent
query = (base / "query.txt").read_text()
headers = {"User-Agent": "Are3DMap/1.0"}
result = requests.get(
    "https://overpass-api.de/api/interpreter",
    params={"data": query}, headers=headers, timeout=180
)
result.raise_for_status()
if result.json().get("remark") or not result.json().get("elements"):
    raise ValueError("Incomplete Overpass response")
Path("/tmp/1.json").write_bytes(result.content)
rail = requests.get(
    "https://api.openstreetmap.org/api/0.6/map?bbox=13.05,63.39,13.10,63.43",
    headers=headers, timeout=90
)
rail.raise_for_status()
Path("/tmp/osmxml").write_bytes(rail.content)
