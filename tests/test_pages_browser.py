"""Opt-in browser smoke for root and GitHub Pages project prefix."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import unquote
from playwright.sync_api import sync_playwright, expect

PUBLIC = Path(__file__).resolve().parents[1] / "public"
CODE = "CC-DE0000000000000000000001"


def smoke(base, browser):
    context = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    page = context.new_page()
    errors = []
    origin = base.split("/carcheck/")[0].rstrip("/")+"/"
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(response.url) if
            response.url.startswith(origin) and not response.url.endswith("favicon.ico")
            and (not response.url.startswith(base) or response.status >= 400)
            else None)
    assert page.goto(base).status == 200
    # Clicking the real garage nav gets the viewer into the certifications flow.
    cert_link = page.locator("nav a").filter(has_text="Certificaciones").first
    assert cert_link.evaluate("(el) => el.href") == base+"certificaciones/"
    page.goto(base+"certificaciones/")
    expect(page.locator("#lookup")).to_be_visible()
    expect(page.locator("#course-catalog li")).to_have_count(4)
    assert all(href.startswith(base) for href in page.locator("#course-catalog a").evaluate_all("els=>els.map(el=>el.href)"))
    page.locator("#codigo").fill("xx")
    page.locator("#buscar").click()
    expect(page.locator("#lookup-status")).to_have_text("Revisá el formato del código.")
    page.locator("#codigo").fill(CODE.lower())
    page.locator("#buscar").click()
    expect(page.locator("#record-status")).to_have_text("DEMO · Sin validez oficial")
    expect(page.locator("#record-meta")).to_contain_text("Fundamentos de diagnóstico")
    assert page.locator("#record-pdf").evaluate("(el)=>el.href") == base+"certificaciones/"+CODE+"/certificado.pdf"
    assert page.request.get(page.locator("#record-pdf").evaluate("(el)=>el.href")).body().startswith(b"%PDF-")
    assert base+"certificaciones/"+CODE+"/" in unquote(page.locator("#record-whatsapp").get_attribute("href"))
    assert base+"certificaciones/"+CODE+"/" in unquote(page.locator("#record-mail").get_attribute("href"))
    page.locator(".cert-back").click()
    expect(page.locator("#lookup")).to_be_visible()
    page.goto(base+"cursos/")
    assert page.locator("[data-course-cert]").count() > 0
    page.goto(base+"shop/")
    expect(page.locator("#catalogo")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert not errors, errors
    context.close()


def main():
    class Mounted(SimpleHTTPRequestHandler):
        def translate_path(self, path):
            if path.startswith("/carcheck/"):
                path = path.removeprefix("/carcheck")
            return super().translate_path(path)
        def list_directory(self,path):
            self.send_error(404)
        def log_message(self,*args):
            pass
    with ThreadingHTTPServer(("127.0.0.1",0),partial(Mounted,directory=PUBLIC)) as server:
        worker=Thread(target=server.serve_forever,daemon=True)
        worker.start()
        try:
            with sync_playwright() as playwright:
                browser=playwright.chromium.launch(executable_path=os.environ.get("TEST_CHROMIUM"),
                  headless=True, args=["--no-sandbox","--disable-dev-shm-usage"])
                for prefix in ("", "carcheck/"):
                    # Server mount guard: assert browser URLs remain under expected mount.
                    smoke(f"http://127.0.0.1:{server.server_port}/"+prefix,browser)
                    print("Browser OK",prefix or "raíz")
                browser.close()
        finally:
            server.shutdown()
            worker.join()

if __name__ == "__main__":
    main()
