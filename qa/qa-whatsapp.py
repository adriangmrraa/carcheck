"""Smoke-test Car Check WhatsApp links without transmitting any message."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit,parse_qs
from playwright.sync_api import sync_playwright,expect
import os

root=Path(__file__).resolve().parents[1]/'public'
class Static(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(root),**kw)
    def log_message(self,*_):pass
    def do_GET(self):
        if urlsplit(self.path).path=='/shop':self.path='/shop/index.html'
        super().do_GET()
web=ThreadingHTTPServer(('127.0.0.1',0),Static)
Thread(target=web.serve_forever,daemon=True).start()
origin=os.getenv('SITE',f'http://127.0.0.1:{web.server_port}').rstrip('/')
def destination(raw):
    url=urlsplit(raw)
    assert (url.scheme,url.netloc,url.path)==('https','wa.me','/5493564410709'),raw
    return parse_qs(url.query).get('text',[''])[0]

with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
    for w in [320,390,1440]:
        c=b.new_context(viewport={'width':w,'height':844},is_mobile=w<500,has_touch=w<500,reduced_motion='reduce')
        interceptions=[]
        def whatsapp(route):
            interceptions.append(destination(route.request.url))
            route.fulfill(status=200,content_type='text/plain',body='Interceptado: no se envió nada.')
        c.route('https://wa.me/**',whatsapp)
        page=c.new_page();page.set_default_timeout(8500)
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        assert page.goto(origin+'/',wait_until='domcontentloaded').status==200
        quote=page.get_by_role('link',name='Cotizá tu pack')
        assert 'cotizar el pack' in destination(quote.get_attribute('href'))
        destination(page.locator('.seven-header-call').get_attribute('href'))
        page.get_by_role('button',name='Abrir menú').click()
        expect(page.locator('a.seven-drawer-call')).to_be_visible()
        destination(page.locator('a.seven-drawer-call').get_attribute('href'))
        page.keyboard.press('Escape')
        assert 'equipos' in destination(page.get_by_role('link',name='Consultar por equipos').get_attribute('href'))
        page.locator('#city').fill('Córdoba')
        page.locator('#equipment').fill('Autel MX900')
        page.get_by_role('button',name='Preparar mensaje').click()
        expect(page.locator('#whatsapp')).to_be_visible()
        message=destination(page.locator('#whatsapp').get_attribute('href'))
        assert 'Córdoba' in message and 'Autel MX900' in message
        quote.click();page.wait_for_url('https://wa.me/**')
        assert interceptions and 'cotizar' in interceptions[-1]
        page.goto(origin+'/shop',wait_until='domcontentloaded')
        expect(page.locator('.product')).to_have_count(41)
        expect(page.locator('.bay')).to_have_count(10)
        for card in page.locator('.product').all():
            product=card.locator('h3').inner_text()
            assert product in destination(card.locator('a.action').get_attribute('href'))
        page.locator('.product a.action').first.click()
        page.wait_for_url('https://wa.me/**')
        assert 'Autel MX900' in interceptions[-1]
        assert not errors,errors
        c.close()
    c=b.new_context(java_script_enabled=False)
    page=c.new_page()
    for route in ['/','/uno/','/dos/','/tres/','/cuatro/','/cinco/','/seis/','/clasica/','/capacitacion/','/shop']:
        assert page.goto(origin+route,wait_until='domcontentloaded').status==200
        assert page.locator('a[href^=tel]').count()==0
        for link in page.locator('a[href^="https://wa.me/"]').all():destination(link.get_attribute('href'))
        if page.locator('#interest').count():expect(page.locator('#interest button[type=submit]')).to_be_disabled()
    b.close()
print('WhatsApp verificado en 320, 390 y 1440, 41 productos, formulario, menú y enlaces estáticos; sin mensajes enviados.')
