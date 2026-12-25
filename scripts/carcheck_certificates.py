"""Offline certificate issuance. Never use an intake file as a static asset."""
import argparse
from datetime import datetime
from zoneinfo import ZoneInfo
import fcntl
import hashlib
import os
import sys
import json
from pathlib import Path
import re
import secrets
import tempfile

ORIGIN = "https://carchecksxe.vercel.app"
CODE = re.compile(r"CC-[A-F0-9]{24}")
MODALITIES = {"presencial": "Presencial", "online": "En línea", "mixta": "Mixta"}
REPO = Path(__file__).resolve().parents[1]
FIELDS = {"holderName", "courseId", "issuerApproved", "publicNameAuthorized", "issuanceId"}
ID = re.compile(r"[a-zA-Z0-9_-]{16,80}")

def argentina_today():
    return datetime.now(ZoneInfo("America/Argentina/Cordoba")).date()


def certificate_url(code):
    if not isinstance(code, str) or not CODE.fullmatch(code):
        raise ValueError("Código inválido.")
    return f"{ORIGIN}/certificaciones/{code}/"


def validate(raw, catalog, default_date):
    if not isinstance(raw, dict) or set(raw) - {"issuedDate"} != FIELDS:
        raise ValueError("La ficha debe incluir exactamente los campos aprobados.")
    if raw["issuerApproved"] is not True or raw["publicNameAuthorized"] is not True:
        raise ValueError("La emisión requiere aprobación del emisor y autorización para el nombre público.")
    if not isinstance(raw["courseId"], str) or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", raw["courseId"]):
        raise ValueError("Identificador de curso inválido.")
    if not isinstance(catalog, dict) or catalog.get("version") != 1 or not isinstance(catalog.get("courses"), list):
        raise ValueError("Catálogo inválido.")
    matches = [course for course in catalog["courses"] if isinstance(course, dict) and course.get("id") == raw["courseId"]]
    if len(matches) != 1 or matches[0].get("certifiable") is not True:
        raise ValueError("El curso no permite emisión.")
    course = matches[0]
    result = {}
    for key, limit, v in (("holderName", 120, raw["holderName"]), ("title", 140, course.get("title"))):
        # Limit certificate typography to printable WinAnsi characters without invisible controls.
        if not isinstance(v, str) or not v.strip() or len(v.strip()) > limit or not v.isprintable():
            raise ValueError(f"{key} inválido.")
        try:
            v.encode("cp1252")
        except UnicodeEncodeError:
            raise ValueError(f"{key} incluye caracteres no admitidos por la plantilla PDF.") from None
        result[key] = v.strip()
    d = raw.get("issuedDate", default_date)
    try:
        valid_date = isinstance(d, str) and datetime.fromisoformat(d).date().isoformat() == d and datetime.fromisoformat(d).date() <= argentina_today()
    except ValueError:
        valid_date = False
    if not valid_date:
        raise ValueError("issuedDate debe ser una fecha ISO válida, no futura.")
    import math
    hours = course.get("hours")
    if type(hours) not in (int, float) or not 0 < hours <= 1000 or not math.isfinite(hours):
        raise ValueError("El curso requiere una carga horaria positiva y verificable.")
    modality = course.get("modality")
    if not isinstance(modality, str) or modality not in MODALITIES:
        raise ValueError("modality inválida.")
    modules = course.get("modules")
    if modules is not None:
        if not isinstance(modules, list) or not 1 <= len(modules) <= 4:
            raise ValueError("El temario aprobado debe tener entre uno y cuatro módulos.")
        for module in modules:
            if not isinstance(module, str) or not module.strip() or len(module.strip()) > 120 or not module.isprintable():
                raise ValueError("Módulo del curso inválido.")
            try:
                module.encode("cp1252")
            except UnicodeEncodeError:
                raise ValueError("Módulo con caracteres no admitidos por la plantilla PDF.") from None
        result["modules"] = [module.strip() for module in modules]
    return {**result, "issuedDate": d, "hours": hours, "modality": modality}


def read_branding(directory, root):
    """Return only explicitly approved graphic assets from a private directory."""
    if directory is None:
        return None
    from io import BytesIO
    from PIL import Image
    directory = directory.resolve(strict=True)
    if (directory.is_relative_to(REPO) or directory.is_relative_to(root.resolve())
            or directory.stat().st_mode & 0o077
            or any(part in {"public", ".git"} for part in directory.parts)):
        raise ValueError("Los originales de firma y sello deben estar en un directorio privado.")
    metadata_file = directory / "branding.json"
    if metadata_file.is_symlink() or metadata_file.stat().st_size > 16384:
        raise ValueError("Configuración de marca inválida.")
    metadata = json.loads(metadata_file.read_text(encoding="utf-8"))
    if not isinstance(metadata, dict):
        raise ValueError("Configuración de marca inválida.")
    result = {}
    for key, label_key, approval_key, filename in (
        ("signature", "signerName", "signerApproved", "firma.png"),
        ("seal", "sealLabel", "sealApproved", "sello.png"),
    ):
        if metadata.get(approval_key) is not True:
            continue
        label = metadata.get(label_key)
        if not isinstance(label, str) or not label.strip() or len(label) > 100 or not label.isprintable():
            raise ValueError("Falta una leyenda válida para un activo autorizado.")
        try:
            label.encode("cp1252")
        except UnicodeEncodeError:
            raise ValueError("La leyenda contiene caracteres no admitidos por el PDF.") from None
        source = directory / filename
        if source.is_symlink() or not source.is_file() or source.stat().st_size > 2_000_000:
            raise ValueError("El PNG autorizado es inválido.")
        raw = source.read_bytes()
        try:
            with Image.open(BytesIO(raw)) as img:
                if img.format != "PNG" or max(img.size) > 2000 or min(img.size) < 1:
                    raise ValueError("El activo debe ser PNG con tamaño razonable.")
                img.verify()
        except OSError:
            raise ValueError("El PNG autorizado no es legible.") from None
        result[key] = (label.strip(), raw)
    return result or None


def generate_pdf(path, record, branding=None):
    from reportlab.graphics.barcode.qr import QrCodeWidget
    from reportlab.graphics import renderPDF
    from reportlab.graphics.shapes import Drawing
    from reportlab.lib.colors import HexColor, white
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.pdfbase.pdfmetrics import stringWidth
    from reportlab.pdfgen.canvas import Canvas
    from reportlab.lib.utils import ImageReader
    from io import BytesIO

    url = certificate_url(record["code"])
    width, height = landscape(A4)
    navy = HexColor("#142943")
    gold = HexColor("#AB852D")
    light_gold = HexColor("#D7C487")
    dark_gold = HexColor("#79550D")
    blue = HexColor("#163A65")
    muted = HexColor("#495365")
    demo = record.get("status") == "demo"
    c = Canvas(str(path), pagesize=(width, height), pageCompression=1, invariant=1 if demo else None)
    c.setTitle("Certificado de capacitación | Car Check")
    c.setAuthor("Car Check")
    c.setFillColor(white)
    c.rect(0, 0, width, height, stroke=0, fill=1)

    def polygon(points, color):
        path = c.beginPath()
        path.moveTo(*points[0])
        for point in points[1:]:
            path.lineTo(*point)
        path.close()
        c.setFillColor(color)
        c.drawPath(path, stroke=0, fill=1)

    # Original Car Check artwork: brushed-gold diagonal corners and framed A4.
    # Never embed the external diploma, its seal, signatures, or personal fields.
    c.setStrokeColor(light_gold)
    c.setLineWidth(2.4)
    c.roundRect(35, 35, width - 70, height - 70, 22, stroke=1, fill=0)
    for near, far, shade in (
        (0, 166, light_gold), (0, 137, gold), (0, 103, dark_gold),
        (40, 46, HexColor("#EFDEAA")),
    ):
        polygon([(width-far, height), (width-near, height), (width,height-near), (width,height-far)], shade)
        polygon([(near, 0), (far, 0), (0, far), (0, near)], shade)
    c.setStrokeColor(gold)
    c.setLineWidth(0.8)
    c.line(210, 41, width-210, 41)
    c.line(210, height-41, width-210, height-41)

    # The existing red-and-white Car Check logo needs a dark plate on white.
    logo = ImageReader(str(REPO / "public/assets/car-check.png"))
    lw, lh = logo.getSize()
    scale = min(101 / lw, 56 / lh)
    c.setFillColor(navy)
    c.roundRect(width/2-62, 500, 124, 67, 8, stroke=0, fill=1)
    c.drawImage(logo, width/2-lw*scale/2, 533.5-lh*scale/2,
                lw*scale, lh*scale, mask="auto")
    c.setFillColor(muted)
    c.setFont("Helvetica", 12)
    c.drawCentredString(width / 2, 481, "FORMACIÓN PARA TALLERES")

    c.setFillColor(gold)
    c.setFont("Helvetica-Bold", 32)
    c.drawCentredString(width / 2, 437, "CERTIFICADO DE CAPACITACIÓN")
    c.setFont("Helvetica-Bold", 12)
    c.drawCentredString(width / 2, 410, "OTORGADO A")
    c.setFillColor(navy)

    def fit(value, x, y, font, max_size, max_width):
        size = min(max_size, max_size * max_width / max(1, stringWidth(value, font, max_size)))
        c.setFont(font, size)
        c.drawCentredString(x, y, value)

    fit(record["holderName"], width/2, 374, "Helvetica-Bold", 33, width-150)
    c.setStrokeColor(light_gold)
    c.line(width/2-125, 361, width/2+125, 361)
    c.setFillColor(navy)
    c.setFont("Helvetica", 14)
    c.drawCentredString(width/2, 334, "Por haber completado la capacitación")
    fit(record["title"], width/2, 304, "Helvetica-Bold", 23, width-152)
    c.setFillColor(muted)
    c.setFont("Helvetica", 13)
    c.drawCentredString(width/2, 278,
        f'{record["hours"]:g} horas  •  Modalidad {MODALITIES[record["modality"]]}')
    # Optional syllabi are catalog-approved, never inferred from the reference.
    if record.get("modules"):
        c.setFillColor(navy)
        for idx, module in enumerate(record["modules"], 1):
            fit(f"MÓDULO {idx}  ·  {module}", width/2, 255 - (idx-1)*17,
                "Helvetica", 11, width-140)
    if demo:
        c.setFillColor(HexColor("#9A2020"))
        c.setFont("Helvetica-Bold", 15)
        c.drawCentredString(width / 2, 225 if not record.get("modules") else 186, "DEMO · SIN VALIDEZ OFICIAL")
        c.setFont("Helvetica", 10)
        c.drawCentredString(width / 2, 209 if not record.get("modules") else 173,
                            "Datos ficticios: no acredita participación ni carga horaria.")

    # Verification compartment; only genuine authorized assets can fill the other slots.
    c.setFillColor(blue)
    c.setFont("Helvetica", 11)
    issued = datetime.fromisoformat(record["issuedDate"])
    months = ("enero", "febrero", "marzo", "abril", "mayo", "junio",
              "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre")
    c.drawRightString(width - 60, 160,
                      f'Emitido el {issued.day} de {months[issued.month-1]} de {issued.year}')
    qr_size = 99
    qr_x = width - 174
    qr_y = 54
    qr = QrCodeWidget(url, barLevel="M", barBorder=4, barHeight=qr_size, barWidth=qr_size)
    drawing = Drawing(qr_size, qr_size)
    drawing.add(qr)
    renderPDF.draw(drawing, c, qr_x, qr_y)
    c.setFillColor(blue)
    fit(record["code"], qr_x + qr_size / 2, 46, "Helvetica-Bold", 8, 160)
    c.linkURL(url, (qr_x-30, 43, qr_x+qr_size+38, qr_y+qr_size), relative=0)

    # A neutral issuer label instead of an invented seal, guarantee or accreditation.
    c.setFillColor(navy)
    c.setFont("Helvetica-Bold", 13)
    c.drawCentredString(350, 132, "CAR CHECK")
    c.setFont("Helvetica", 10)
    c.drawCentredString(350, 116, "Emisor de la capacitación")
    c.setFillColor(muted)
    c.drawCentredString(350, 95, "Verificá la vigencia escaneando el QR.")
    for key, slot_x in (("signature", 170), ("seal", 525)):
        if demo or not branding or key not in branding:
            continue
        label, raw = branding[key]
        img = ImageReader(BytesIO(raw))
        iw, ih = img.getSize()
        scale = min(116 / iw, 69 / ih)
        c.drawImage(img, slot_x - iw * scale / 2, 80, iw * scale, ih * scale, mask="auto")
        c.setFillColor(navy)
        fit(label, slot_x, 67, "Helvetica", 9, 142)
    c.showPage()
    c.save()


def guard_ledger(root, ledger_dir):
    ledger_dir = ledger_dir.resolve()
    if (ledger_dir.is_relative_to(REPO) or ledger_dir.is_relative_to(root) or root.is_relative_to(ledger_dir)
            or any(part in {"public", ".git"} for part in ledger_dir.parts)):
        raise ValueError("El registro privado debe estar fuera del repositorio y de la salida pública.")
    ledger_dir.mkdir(parents=True, mode=0o700, exist_ok=True)
    if ledger_dir.stat().st_mode & 0o077:
        raise ValueError("El registro privado debe ser accesible solo por su propietario (0700).")
    return ledger_dir


def open_ledger_lock(ledger_dir):
    lock_fd = os.open(ledger_dir / ".lock", os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
    return os.fdopen(lock_fd, "r+")


def write_receipt(receipt, values):
    fd, tmp = tempfile.mkstemp(dir=receipt.parent, prefix=".pending-")
    try:
        with os.fdopen(fd, "w") as stream:
            json.dump(values, stream)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(tmp, receipt)
    finally:
        Path(tmp).unlink(missing_ok=True)


def issue(raw, catalog, root, template, ledger_dir, branding_dir=None):
    if not isinstance(raw, dict) or not isinstance(raw.get("issuanceId"), str) or not ID.fullmatch(raw["issuanceId"]):
        raise ValueError("Se requiere un ID privado de emisión estable (16 a 80 caracteres alfanuméricos, guion o guion bajo).")
    root = root.resolve()
    if root.is_relative_to(REPO):
        raise ValueError("Las emisiones reales deben quedar fuera del repositorio público.")
    ledger_dir = guard_ledger(root, ledger_dir)
    ledger_key = hashlib.sha256(raw["issuanceId"].encode()).hexdigest()
    receipt = ledger_dir / f"{ledger_key}.json"
    with open_ledger_lock(ledger_dir) as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX)
        previous = json.loads(receipt.read_text(encoding="utf-8")) if receipt.exists() else None
        d = previous["issuedDate"] if previous else argentina_today().isoformat()
        values = validate(raw, catalog, d)
        branding = read_branding(branding_dir, root)
        if branding and "signature" in branding:
            values["signerName"] = branding["signature"][0]
        if branding and "seal" in branding:
            values["sealLabel"] = branding["seal"][0]
        fingerprint_data = {**values, "courseId": raw["courseId"]}
        if branding:
            fingerprint_data["brandAssets"] = {key: hashlib.sha256(data).hexdigest()
                                                for key, (_, data) in branding.items()}
        fingerprint = hashlib.sha256(json.dumps(
            fingerprint_data, ensure_ascii=False, sort_keys=True
        ).encode()).hexdigest()
        root.mkdir(parents=True, exist_ok=True)
        if previous:
            if previous.get("revoked") is True:
                raise ValueError("Una emisión revocada no se reactiva.")
            if previous["fingerprint"] != fingerprint:
                raise ValueError("El ID privado de emisión ya pertenece a otros datos.")
            code = previous["code"]
            certificate_url(code)
        else:
            taken = {json.loads(f.read_text(encoding="utf-8"))["code"] for f in ledger_dir.glob("*.json")}
            for _ in range(10):
                code = "CC-" + secrets.token_hex(12).upper()
                if code not in taken and not (root / code).exists() and not (root / code).is_symlink():
                    break
            else:
                raise ValueError("No se pudo asignar un código único.")
            write_receipt(receipt, {"code": code, "fingerprint": fingerprint, "issuedDate": values["issuedDate"]})
        record = {"version": 1, "status": "valid", "code": code, **values,
                  "pdfUrl": f"/certificaciones/{code}/certificado.pdf"}
        target = root / code
        if target.is_symlink():
            raise ValueError("La salida existente es inválida.")
        if target.exists():
            published = json.loads((target / "record.json").read_text(encoding="utf-8"))
            if published == record and (target / "certificado.pdf").is_file() and (target / "index.html").is_file():
                return record
            raise ValueError("No se sobrescribirá una emisión publicada, revocada o incompleta.")
        html = template.read_text(encoding="utf-8")
        if not html.strip():
            raise ValueError("La plantilla de verificación está vacía.")
        # Stage the complete folder outside the served root and rename it as one unit.
        with tempfile.TemporaryDirectory(dir=root.parent) as tmp:
            temp = Path(tmp) / code
            temp.mkdir()
            (temp / "index.html").write_text(html, encoding="utf-8")
            generate_pdf(temp / "certificado.pdf", record, branding)
            (temp / "record.json").write_text(json.dumps(record, ensure_ascii=False) + "\n", encoding="utf-8")
            temp.rename(target)
        return record


def revoke(root, code, ledger_dir):
    certificate_url(code)
    root = root.resolve()
    if root.is_relative_to(REPO):
        raise ValueError("Las emisiones reales deben quedar fuera del repositorio público.")
    ledger_dir = guard_ledger(root, ledger_dir)
    with open_ledger_lock(ledger_dir) as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX)
        target = root / code
        if target.is_symlink() or not target.is_dir():
            raise ValueError("Código desconocido.")
        record = target / "record.json"
        pdf = target / "certificado.pdf"
        if record.is_symlink() or pdf.is_symlink():
            raise ValueError("Destino de revocación inválido.")
        raw = json.loads(record.read_text(encoding="utf-8"))
        if raw.get("code") != code or raw.get("version") != 1 or raw.get("status") not in {"valid", "revoked"}:
            raise ValueError("Registro inválido.")
        found = [(p, item) for p in ledger_dir.glob("*.json")
                 if (item := json.loads(p.read_text(encoding="utf-8"))).get("code") == code]
        if len(found) != 1:
            raise ValueError("El código no tiene un recibo privado inequívoco.")
        path, item = found[0]
        write_receipt(path, {**item, "revoked": True})
        with tempfile.TemporaryDirectory(dir=root.parent) as tmp:
            temp = Path(tmp) / "record.json"
            temp.write_text(json.dumps({"version": 1, "status": "revoked", "code": code}) + "\n", encoding="utf-8")
            temp.replace(record)
        pdf.unlink(missing_ok=True)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_subparsers(dest="action", required=True)
    new = modes.add_parser("issue")
    new.add_argument("--intake", required=True, help="Private JSON path or - for stdin.")
    new.add_argument("--template", type=Path, default=REPO / "scripts/certification-ui/certificate.template.html")
    new.add_argument("--courses", type=Path, default=REPO / "public/certificaciones/courses.json")
    new.add_argument("--branding-dir", type=Path, help="Optional private folder with approved PNGs and branding.json.")
    new.add_argument("--publish", action="store_true", required=True,
                     help="Acknowledge this writes a publicly readable name and PDF to the static output.")
    old = modes.add_parser("revoke")
    old.add_argument("--code", required=True)
    for mode in (new, old):
        mode.add_argument("--public-dir", type=Path, required=True)
        mode.add_argument("--ledger-dir", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        if args.action == "issue":
            public_root = args.public_dir.resolve()
            if args.intake == "-":
                data = json.load(sys.stdin)
            else:
                intake = Path(args.intake).resolve()
                if intake.is_relative_to(REPO) or any(part in {"public", ".git"} for part in intake.parts) or intake.is_relative_to(public_root):
                    raise ValueError("La ficha privada no puede estar dentro del repositorio ni de una salida pública.")
                data = json.loads(intake.read_text(encoding="utf-8"))
            catalog = json.loads(args.courses.read_text(encoding="utf-8"))
            print(certificate_url(issue(data, catalog, public_root, args.template, args.ledger_dir, args.branding_dir)["code"]))
        else:
            revoke(args.public_dir, args.code, args.ledger_dir)
    except (ValueError, OSError, ImportError) as error:
        # No filenames, private content, or sensitive data copied into console logs by errors.
        parser.exit(2, f"Error: {error if type(error) is ValueError else 'No se pudo completar la operación.'}\n")


if __name__ == "__main__":
    main()
