"""Build the sole public QA demo. It must never look like an issued record."""
from pathlib import Path
import json
from carcheck_certificates import generate_pdf

base = Path(__file__).resolve().parents[1]
code = "CC-DE0000000000000000000001"
record = {
    "version": 1, "status": "demo", "code": code,
    "holderName": "Persona de Prueba Car Check", "title": "Inyección electrónica general",
    "issuedDate": "2026-12-12", "hours": 2, "modality": "presencial",
    "pdfUrl": f"/certificaciones/{code}/certificado.pdf",
    "modules": ["Fundamentos de diagnóstico (ejemplo)", "Lectura de datos (ejemplo)",
                "Práctica simulada (ejemplo)", "Revisión de resultados (ejemplo)"],
}
dest = base / "public/certificaciones" / code
dest.mkdir(exist_ok=True)
(dest / "index.html").write_bytes((base / "scripts/certification-ui/certificate.template.html").read_bytes())
(dest / "record.json").write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
generate_pdf(dest / "certificado.pdf", record)
