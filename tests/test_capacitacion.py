"""Browser smoke test. Requires Playwright and TEST_CHROMIUM; BASE_URL is optional."""
import contextlib,functools,http.server,os,threading
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

root=Path(__file__).resolve().parents[1]
server=None
base=os.environ.get("BASE_URL")
if not base:
    handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=root/"public")
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f"http://127.0.0.1:{server.server_port}"
base=base.rstrip("/")
route="/capacitacion/diagnostico-sin-adivinar/"
with sync_playwright() as p:
    def launch():
        return p.chromium.launch(executable_path=os.environ.get("TEST_CHROMIUM"),headless=True,
            args=["--no-zygote","--single-process","--disable-dev-shm-usage","--disable-gpu","--use-gl=disabled","--disable-gpu-compositing","--disable-software-rasterizer"])
    browser=launch()
    context=browser.new_context(reduced_motion="reduce")
    page=context.new_page()
    failures=[]
    page.on("pageerror",lambda err:failures.append(str(err)))
    page.on("response",lambda res: failures.append(res.url) if res.status>=400 and res.url.startswith(base) and not res.url.endswith("favicon.ico") else None)
    for width,height in [(320,740),(390,844),(844,390),(1024,768),(1440,990)]:
        page.set_viewport_size({"width":width,"height":height})
        assert page.goto(base+"/capacitacion/").status==200
        expect(page.locator("h1")).to_contain_text("la pieza, medí.")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        if os.getenv("SNAP_DIR") and width in [390,1440]:
            page.screenshot(path=str(Path(os.environ["SNAP_DIR"])/f"portal-{width}.png"))
        page.get_by_role("link",name="Empezar la ruta").click()
        page.evaluate("localStorage.clear()")
        page.goto(base+route+"#codigo")
        expect(page.locator("#codigo")).to_be_visible()
        expect(page.locator("#licencias")).to_be_hidden()
        if width <= 670:
            menu=page.get_by_role("button",name="Ver las 7 etapas")
            expect(page.locator("#etapas")).to_be_hidden()
            menu.click()
            expect(page.locator("#etapas")).to_be_visible()
            page.keyboard.press("Escape")
            expect(page.locator("#etapas")).to_be_hidden()
        page.locator('#codigo input[value="2"]').check()
        expect(page.locator("#codigo .readout-title")).to_have_text("Prueba reproducible")
        page.get_by_role("button",name="Continuar").click()
        expect(page.locator("#progress-text")).to_have_text("1 de 7")
        slider=page.get_by_role("slider")
        slider.focus()
        page.keyboard.press("End")
        expect(page.locator("#lecturas .readout-title")).to_have_text("La lectura en vivo volvió al estado inicial")
        svg=page.locator("#lecturas .signal polyline")
        assert svg.get_attribute("points")!="0,48 80,48 160,48 240,48 320,48 400,48 480,48"
        page.reload()
        expect(page.get_by_role("slider")).to_have_attribute("aria-valuetext","Vuelta a la normalidad")
        page.goto(base+route+"#licencias")
        expect(page.locator("#licencias")).to_be_visible()
        for c in page.locator("#licencias input").all(): c.check()
        expect(page.locator("#licencias .readout-title")).to_have_text("Registro listo para revisar")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        if os.getenv("SNAP_DIR") and width in [390,1440]:
            page.screenshot(path=str(Path(os.environ["SNAP_DIR"])/f"ruta-{width}.png"),full_page=True)
        page.locator("#licencias input").first.uncheck()
        expect(page.locator("#licencias .readout-title")).to_have_text("Quedan datos por comprobar")
        page.goto(base+route+"#practica-en-el-auto")
        expect(page.get_by_role("heading",name="Una práctica que después podés repetir")).to_be_visible()
        page.get_by_role("link",name="Abrir ficha práctica").click()
        expect(page.get_by_role("link",name="Descargar ficha de diagnóstico")).to_have_attribute("download","")
        assert page.request.get(base+"/capacitacion/recursos/ficha-de-diagnostico.txt").ok
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),width
        print("OK",width,height)
    for old in ["/","/uno/","/dos/","/tres/","/cuatro/","/cinco/","/seis/"]:
        assert page.request.get(base+old).ok,old
    assert page.request.get(base+"/sitemap.xml").ok
    assert not failures,failures
    context.close()
    # This also covers static content when client scripting fails or is disabled.
    browser.close()
    browser=launch()
    plain=browser.new_context(java_script_enabled=False)
    page=plain.new_page()
    page.goto(base+route+"#licencias")
    expect(page.get_by_role("heading",name="Compatibilidad, licencia y suscripción")).to_be_visible()
    expect(page.locator(".stage-nav")).to_be_hidden()
    plain.close()
    browser.close()
    print("OK sin JavaScript")
    browser=launch()
    mobile=browser.new_context(has_touch=True,is_mobile=True,viewport={"width":390,"height":844})
    page=mobile.new_page()
    page.goto(base+route+"#ia")
    page.locator("#ia label").last.tap()
    expect(page.locator("#ia .readout-title")).to_have_text("Una observación del vehículo")
    print("OK asistencia IA en táctil")
    browser.close()
if server: server.shutdown()
