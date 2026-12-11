"""Chromium smoke for the actual release entry. SITE optionally tests deployed URLs."""
from pathlib import Path
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
import os

PUBLIC = Path(__file__).resolve().parents[1] / 'public'

class Static(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(PUBLIC), **kw)
    def log_message(self, *_):
        pass
    def do_GET(self):
        if urlparse(self.path).path in ('/siete','/siete/'):
            self.send_response(307)
            query = urlparse(self.path).query
            self.send_header('Location', '/' + ('?' + query if query else ''))
            self.end_headers()
            return
        super().do_GET()

@contextmanager
def site():
    if os.environ.get('SITE'):
        yield os.environ['SITE'].rstrip('/')
        return
    server=ThreadingHTTPServer(('127.0.0.1',0),Static)
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        yield f'http://127.0.0.1:{server.server_port}'
    finally:
        server.shutdown()
        server.server_close()

with site() as base, sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    for width,height in ((320,640),(390,844),(1440,900)):
        context=browser.new_context(viewport={'width':width,'height':height},has_touch=width<500,is_mobile=width<500,reduced_motion='reduce')
        context.route('https://maps.google.com/**',lambda r:r.abort())
        page=context.new_page()
        page.set_default_timeout(8500)
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.on('response',lambda resp:errors.append(f'{resp.status} {resp.url}') if resp.url.startswith(base+'/') and resp.status>=400 else None)
        assert page.goto(base+'/',wait_until='domcontentloaded').status == 200
        assert urlparse(page.url).path=='/'
        assert page.locator('meta[name=robots][content*=noindex]').count()==0
        expect(page.locator('.station-count')).to_have_text('01 / 09')
        page.locator('.station-slide:not([hidden]) .station-car img').evaluate('(img)=>img.decode()')
        opener=page.get_by_role('button',name='Abrir menú')
        drawer=page.locator('#seven-menu')
        opener.click()
        expect(drawer).to_be_visible()
        expect(drawer.get_by_role('button',name='Cerrar menú')).to_be_focused()
        shop=drawer.get_by_role('link',name='Shop Packs y equipos de diagnóstico')
        assert shop.locator('svg').count()==1
        page.keyboard.press('Escape')
        expect(drawer).not_to_be_visible()
        if os.getenv("SNAP_DIR"):
            opener.click()
            page.screenshot(path=str(Path(os.environ["SNAP_DIR"])/f"menu-{width}.png"))
            page.keyboard.press("Escape")
        expect(opener).to_be_focused()
        opener.click()
        drawer.get_by_role('link',name='El pack').click()
        expect(drawer).not_to_be_visible()
        assert urlparse(page.url).fragment=='pack'
        page.goto(base+'/',wait_until='domcontentloaded')
        opener.click()
        shop.click()
        page.wait_for_url('**/shop**')
        expect(page.locator('.bay')).to_have_count(10)
        page.locator('.bay').first.locator('img').evaluate('(img)=>img.decode()')
        page.get_by_role('link',name='El garage').click()
        page.wait_for_url(base+'/')
        for alias in ('/siete','#motor','/siete/#motor'):
            path=alias if alias.startswith('/') else '/'+alias
            page.goto(base+path,wait_until='domcontentloaded')
            assert urlparse(page.url).path=='/'
            if '#motor' in alias:
                assert urlparse(page.url).fragment=='motor'
                expect(page.locator('.station-slide[data-engine]')).to_be_visible()
        page.get_by_role('button',name='Explorá el motor').click()
        pane=page.locator('#motor-console')
        expect(pane).to_be_visible()
        expect(pane.locator('.motor-stage')).not_to_be_visible()
        pane.locator('select').select_option('cmp')
        expect(pane.locator('.motor-info h3')).to_contain_text('CMP')
        pane.locator("summary").click()
        pane.get_by_role('button',name='Ver ejemplo P0340').click()
        expect(page.locator('dialog.carcheck-dts[open]')).to_contain_text('P0340')
        page.keyboard.press('Escape')
        expect(pane).to_be_visible()
        pane.locator('.motor-mode').click()
        expect(pane.locator('.motor-stage')).to_be_visible()
        pane.get_by_role('button',name='Acercar mapa').click()
        expect(pane.locator('.motor-stage')).to_have_attribute('data-zoom','1.50')
        pane.locator('.motor-close').click()
        expect(pane).not_to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        assert not errors,errors
        print(f'OK {width}x{height}: root, legacy #motor, drawer/focus, shop, real motor, DTS, zoom',flush=True)
        context.close()
    browser.close()
