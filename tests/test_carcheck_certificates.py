import ctypes
from ctypes.util import find_library
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from threading import Thread
import unittest
from urllib.error import HTTPError
from urllib.request import urlopen

from PIL import Image

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "carcheck_certificates.py"


def scan_qr(image_path):
    """Independently decode the rasterized PDF with the system libzbar (not the writer)."""
    name = find_library("zbar")
    if not name:
        raise RuntimeError("Install libzbar to run independent QR verification.")
    z = ctypes.CDLL(name)
    ptr, uint, lng, integer = ctypes.c_void_p, ctypes.c_uint, ctypes.c_ulong, ctypes.c_int

    def bind(name, result, *args):
        f = getattr(z, name)
        f.argtypes, f.restype = args, result
        return f

    create_scanner = bind("zbar_image_scanner_create", ptr)
    destroy_scanner = bind("zbar_image_scanner_destroy", None, ptr)
    config = bind("zbar_image_scanner_set_config", integer, ptr, integer, integer, integer)
    create_image = bind("zbar_image_create", ptr)
    destroy_image = bind("zbar_image_destroy", None, ptr)
    fmt = bind("zbar_image_set_format", None, ptr, lng)
    size = bind("zbar_image_set_size", None, ptr, uint, uint)
    data = bind("zbar_image_set_data", None, ptr, ptr, lng, ptr)
    scan = bind("zbar_scan_image", integer, ptr, ptr)
    symbol = bind("zbar_image_first_symbol", ptr, ptr)
    content = bind("zbar_symbol_get_data", ctypes.c_char_p, ptr)
    with Image.open(image_path) as source:
        gray = source.convert("L")
        payload = gray.tobytes()
        pixels = ctypes.create_string_buffer(payload)
        scanner, img = create_scanner(), create_image()
        try:
            assert config(scanner, 0, 0, 0) == 0
            assert config(scanner, 64, 0, 1) == 0  # ZBAR_QRCODE only
            fmt(img, int.from_bytes(b"Y800", "little"))
            size(img, *gray.size)
            data(img, pixels, len(payload), None)
            if scan(scanner, img) != 1:
                raise AssertionError("Expected exactly one decodable QR.")
            return content(symbol(img)).decode("ascii")
        finally:
            destroy_image(img)
            destroy_scanner(scanner)


class QuietStaticHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def list_directory(self, path):
        self.send_error(404)
        return None


class CertificatesTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.site = self.root / "public"
        self.out = self.site / "certificaciones"
        self.template = self.root / "template.html"
        self.template.write_text("<html><title>Verificación ficticia</title></html>", encoding="utf-8")
        self.intake = self.root / "private.json"
        self.raw = {
            "holderName": "Persona Ficticia de QA", "courseId": "prueba", "issuanceId": "curso-prueba-recibo-1",
            "issuedDate": "2025-02-14",
            "issuerApproved": True, "publicNameAuthorized": True
        }

        self.course = {"id": "prueba", "title": "Diagnóstico simulado", "hours": 2, "modality": "presencial",
                       "certifiable": True, "href": "/prueba"}
        self.catalog = self.root / "courses.json"
        self.ledger = self.root / "ledger"

    def issue(self, *extra, publish=True, stdin=False):
        self.catalog.write_text(json.dumps({"version": 1, "courses": [self.course]}), encoding="utf-8")
        if not stdin:
            self.intake.write_text(json.dumps(self.raw), encoding="utf-8")
        return subprocess.run(
            [sys.executable, str(SCRIPT), "issue", "--public-dir", str(self.out),
             "--intake", "-" if stdin else str(self.intake), "--template", str(self.template),
             "--courses", str(self.catalog), "--ledger-dir", str(self.ledger),
             *(["--publish"] if publish else []), *extra],
            input=json.dumps(self.raw) if stdin else None, text=True, capture_output=True
        )

    def revoke(self, code):
        return subprocess.run(
            [sys.executable, str(SCRIPT), "revoke", "--public-dir", str(self.out), "--code", code, "--ledger-dir", str(self.ledger)],
            text=True, capture_output=True
        )

    def test_cli_http_qr_pdf_and_revocation(self):
        result = self.issue()
        self.assertEqual(result.returncode, 0, result.stderr)
        canonical = result.stdout.strip()
        match = re.fullmatch(r"https://carchecksxe[.]vercel[.]app/certificaciones/(CC-[A-F0-9]{24})/", canonical)
        self.assertIsNotNone(match)
        code = match.group(1)
        handler = partial(QuietStaticHandler, directory=self.site)
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
            worker = Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                base = f"http://127.0.0.1:{server.server_port}/certificaciones/"
                page = f"{base}{code}/"
                with urlopen(page) as response:
                    self.assertEqual(response.status, 200)
                with urlopen(page + "record.json") as response:
                    record = json.load(response)
                expected = {k: self.raw[k] for k in ("holderName", "issuedDate")}
                expected.update({k: self.course[k] for k in ("title", "hours", "modality")})
                self.assertEqual(record, {"version": 1, "status": "valid", "code": code,
                                          "pdfUrl": f"/certificaciones/{code}/certificado.pdf", **expected})
                with urlopen(page + "certificado.pdf") as response:
                    self.assertEqual(response.headers.get_content_type(), "application/pdf")
                    self.assertTrue(response.read().startswith(b"%PDF-"))
                with self.assertRaises(HTTPError) as no_listing:
                    urlopen(base)
                self.assertEqual(no_listing.exception.code, 404)
                with self.assertRaises(HTTPError) as missing:
                    urlopen(base + "CC-" + "4" * 24 + "/record.json")
                self.assertEqual(missing.exception.code, 404)
                pdf = self.out / code / "certificado.pdf"
                raster = self.root / "render"
                subprocess.run([shutil.which("pdftoppm") or "pdftoppm", "-png", "-singlefile", "-r", "150",
                                str(pdf), str(raster)], check=True, capture_output=True)
                self.assertEqual(scan_qr(raster.with_suffix(".png")), canonical)
                text = subprocess.check_output(["pdftotext", str(pdf), "-"], text=True)
                self.assertIn("Persona Ficticia de QA", text)
                self.assertIn("DIAGNÓSTICO SIMULADO", text)
                self.assertIn(code, text)
                for _ in range(2):
                    self.assertEqual(self.revoke(code).returncode, 0)
                with urlopen(page + "record.json") as response:
                    self.assertEqual(json.load(response), {"version": 1, "status": "revoked", "code": code})
                with self.assertRaises(HTTPError) as gone:
                    urlopen(page + "certificado.pdf")
                self.assertEqual(gone.exception.code, 404)
            finally:
                server.shutdown()
                worker.join()

    def test_private_intake_and_explicit_authorization(self):
        invalid_changes = [
            {"issuerApproved": False}, {"publicNameAuthorized": False}, {"email": "example@example.test"},
            {"issuedDate": "2025-02-29"}, {"issuedDate": "2099-12-01"}, {"courseId": "unknown"},
            {"holderName": "Persona\u202eprivada"}, {"holderName": "A" * 121},
        ]
        original = self.raw.copy()
        for change in invalid_changes:
            with self.subTest(change=change):
                self.raw = {**original, **change}
                self.assertNotEqual(self.issue().returncode, 0)
                self.assertFalse(self.out.exists())
        self.raw = original
        course = self.course.copy()
        for invalid in ({"certifiable": False}, {"hours": None}, {"hours": True}, {"hours": float("inf")},
                        {"modality": None}, {"modality": "offline"}):
            self.course = {**course, **invalid}
            with self.subTest(invalid=invalid):
                self.assertNotEqual(self.issue().returncode, 0)
                self.assertFalse(self.out.exists())
        self.course = course
        self.assertNotEqual(self.issue(publish=False).returncode, 0)
        self.assertFalse(self.out.exists())
        self.site.mkdir()
        self.intake = self.site / "private.json"
        self.assertNotEqual(self.issue().returncode, 0)
        self.assertFalse(self.out.exists())

    def test_public_demo_never_looks_issued(self):
        code = "CC-DE0000000000000000000001"
        path = SCRIPT.parents[1] / "public/certificaciones" / code
        self.assertEqual(json.loads((path / "record.json").read_text())["status"], "demo")
        self.assertEqual((path / "index.html").read_bytes(),
                         (SCRIPT.parents[1] / "scripts/certification-ui/certificate.template.html").read_bytes())
        text = subprocess.check_output(["pdftotext", str(path / "certificado.pdf"), "-"], text=True)
        self.assertIn("DEMO", text)
        self.assertIn("SIN VALIDEZ OFICIAL", text)
        raster = self.root / "demo"
        subprocess.run(["pdftoppm", "-png", "-singlefile", "-r", "150",
                        str(path / "certificado.pdf"), str(raster)], check=True, capture_output=True)
        self.assertEqual(scan_qr(raster.with_suffix(".png")), f"https://carchecksxe.vercel.app/certificaciones/{code}/")

    def test_approved_branding_and_replay(self):
        branding = self.root / "branding"
        branding.mkdir(mode=0o700)
        source = {"signerApproved": True, "sealApproved": False, "signerName": "Firma de prueba",
                  "sealLabel": "No publicar sello"}
        cfg = branding / "branding.json"
        cfg.write_text(json.dumps(source))
        Image.new("RGBA", (90, 30), (10, 20, 30, 255)).save(branding / "firma.png")
        outcome = self.issue("--branding-dir", str(branding))
        self.assertEqual(outcome.returncode, 0, outcome.stderr)
        code = outcome.stdout.strip().split("/")[-2]
        path = self.out / code
        record = json.loads((path / "record.json").read_text())
        self.assertEqual(record["signerName"], "Firma de prueba")
        self.assertNotIn("sealLabel", record)
        text = subprocess.check_output(["pdftotext", str(path / "certificado.pdf"), "-"], text=True)
        self.assertIn("Firma de prueba", text)
        self.assertNotIn("No publicar sello", text)
        self.assertEqual(outcome.stdout, self.issue("--branding-dir", str(branding)).stdout)
        cfg.write_text(json.dumps({**source, "signerName": "Cambio no reemite"}))
        self.assertNotEqual(self.issue("--branding-dir", str(branding)).returncode, 0)

    def test_approved_modules_only_and_public_repo_guard(self):
        self.course["modules"] = ["Herramientas de prueba", "Diagnóstico ficticio"]
        got = self.issue()
        self.assertEqual(got.returncode, 0, got.stderr)
        code = got.stdout.strip().split("/")[-2]
        folder = self.out / code
        self.assertEqual(json.loads((folder / "record.json").read_text())["modules"], self.course["modules"])
        text = subprocess.check_output(["pdftotext", str(folder / "certificado.pdf"), "-"], text=True)
        self.assertIn("Herramientas de prueba", text)
        self.assertIn("Diagnóstico ficticio", text)
        self.raw["issuanceId"] = "curso-prueba-otro-recibo-1"
        for bad in ([], ["x"]*5, ["a‮b"], ["x"*121], "No autorizado"):
            self.course["modules"] = bad
            self.assertNotEqual(self.issue().returncode, 0)
        self.course.pop("modules")
        self.out = SCRIPT.parents[1] / "public/certificaciones"
        self.assertNotEqual(self.issue().returncode, 0)
        self.assertEqual([d.name for d in self.out.iterdir() if d.is_dir()],
                         ["CC-DE0000000000000000000001"])

    def test_course_bound_countersignature(self):
        branding = self.root / "branding"
        branding.mkdir(mode=0o700)
        cfg = branding / "branding.json"
        # Fake marks and unrelated fictional entity: never real signature samples in QA.
        for filename in ("firma.png", "firma-secundaria.png", "insignia.png"):
            Image.new("RGBA", (90, 30), (10,20,30,255)).save(branding / filename)
        metadata = {"signerApproved": True, "signerName": "Firmante uno QA",
                    "coSignerApproved": True, "coSignerName": "Firmante dos QA",
                    "signerRole": "Entidad uno QA", "coSignerRole": "Entidad dos QA",
                    "endorsementApproved": True, "endorsementCourseId": "prueba",
                    "endorsementEntity": "Entidad ficticia QA",
                    "endorsementBadgeApproved": True, "endorsementBadgeLabel": "Insignia de prueba QA"}
        cfg.write_text(json.dumps(metadata))
        # Asset configuration alone cannot grant approval to the whole catalog.
        self.assertNotEqual(self.issue("--branding-dir", str(branding)).returncode, 0)
        self.course["endorsedBy"] = "Entidad ficticia QA"
        # A matching public/course configuration alone is not enough either.
        self.assertNotEqual(self.issue().returncode, 0)
        cfg.write_text(json.dumps({**metadata, "endorsementCourseId": "otro-curso"}))
        self.assertNotEqual(self.issue("--branding-dir", str(branding)).returncode, 0)
        cfg.write_text(json.dumps({**metadata, "coSignerApproved": False}))
        self.assertNotEqual(self.issue("--branding-dir", str(branding)).returncode, 0)
        cfg.write_text(json.dumps({**metadata, "endorsementBadgeApproved": False}))
        self.assertNotEqual(self.issue("--branding-dir", str(branding)).returncode, 0)
        cfg.write_text(json.dumps(metadata))
        result = self.issue("--branding-dir", str(branding))
        self.assertEqual(result.returncode, 0, result.stderr)
        code = result.stdout.strip().split("/")[-2]
        folder = self.out / code
        record = json.loads((folder/"record.json").read_text())
        for k in ("signerName","coSignerName","signerRole","coSignerRole"):
            self.assertEqual(record[k],metadata[k])
        self.assertEqual(record["endorsedBy"],metadata["endorsementEntity"])
        self.assertEqual(record["endorsementBadgeLabel"],metadata["endorsementBadgeLabel"])
        text = subprocess.check_output(["pdftotext",str(folder/"certificado.pdf"),"-"],text=True)
        for value in ("Firmante uno QA","Firmante dos QA","Entidad ficticia QA"):
            self.assertIn(value,text)
        self.assertEqual(result.stdout,self.issue("--branding-dir",str(branding)).stdout)
        cfg.write_text(json.dumps({**metadata, "coSignerName":"Cambio no aprobado"}))
        self.assertNotEqual(self.issue("--branding-dir",str(branding)).returncode,0)

    def test_private_preview_requires_demo_and_private_destination(self):
        from scripts.carcheck_certificates import generate_pdf
        record = {"status":"demo","code":"CC-DE0000000000000000000001",
                  "holderName":"Persona ficticia","title":"Curso ficticio",
                  "hours":8,"modality":"online","issuedDate":"2025-02-14"}
        path=self.root/"preview.pdf"
        generate_pdf(path,record,private_preview=True)
        text=subprocess.check_output(["pdftotext",str(path),"-"],text=True)
        self.assertIn("MUESTRA PRIVADA",text)
        self.assertIn("CURSO FICTICIO",text)
        with self.assertRaises(ValueError):
            generate_pdf(path,{**record,"status":"valid"},private_preview=True)
        with self.assertRaises(ValueError):
            generate_pdf(SCRIPT.parents[1]/"public"/"no-crear.pdf",record,private_preview=True)
        self.assertFalse((SCRIPT.parents[1]/"public"/"no-crear.pdf").exists())

    def test_distinct_code_and_unknown_revocation(self):
        self.raw.pop("issuedDate")
        one = self.issue(stdin=True)
        replay = self.issue()
        self.assertEqual(replay.stdout, one.stdout)
        self.assertNotEqual(self.issue("--ledger-dir", str(self.site / "public-private")).returncode, 0)
        original = self.raw.copy()
        self.raw["holderName"] = "Otrá Persona Ficticia"
        self.assertNotEqual(self.issue().returncode, 0)
        self.raw = {**original, "issuanceId": "curso-prueba-recibo-2"}
        two = self.issue()
        self.assertEqual((one.returncode, two.returncode), (0, 0))
        self.assertNotEqual(one.stdout, two.stdout)
        self.assertNotEqual(self.revoke("../private").returncode, 0)
        self.assertNotEqual(self.revoke("CC-" + "9" * 24).returncode, 0)
        self.assertEqual(len(list(self.out.iterdir())), 2)
        code = two.stdout.strip().split("/")[-2]
        self.assertEqual(self.revoke(code).returncode, 0)
        self.assertNotEqual(self.issue().returncode, 0)
        shutil.rmtree(self.out / code)
        self.assertNotEqual(self.issue().returncode, 0)
        self.assertFalse((self.out / code).exists())


if __name__ == "__main__":
    unittest.main()
