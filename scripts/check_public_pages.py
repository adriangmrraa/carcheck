"""Fail closed before publishing the tracked public site to Pages."""
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
DEMO = "CC-DE0000000000000000000001"
certs = ROOT / "public/certificaciones"
assert (ROOT / "public/.nojekyll").is_file(), "Pages needs .nojekyll"
for directory in certs.iterdir():
    if directory.is_dir():
        assert directory.name == DEMO, "Never upload personal certificates to public Pages"
        assert {f.name for f in directory.iterdir()} == {"index.html", "record.json", "certificado.pdf"}
        record = json.loads((directory / "record.json").read_text())
        assert record.get("status") == "demo" and record.get("code") == DEMO
        assert record.get("holderName") == "Persona de Prueba Car Check"
for path in (ROOT / "public").rglob("*.html"):
    assert not re.search(r'\b(?:href|src|poster|action)=["\']/(?!/)', path.read_text()), path.relative_to(ROOT)
assert [f.relative_to(ROOT / "public").as_posix() for f in (ROOT / "public").rglob("*.pdf")] == [
    f"certificaciones/{DEMO}/certificado.pdf"
], "Only the fictitious certificate PDF may be published"
print("Pages: paths portable, no actual certificates, demo verified")
