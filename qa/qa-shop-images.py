"""Verify WebP coverage by SKU and the real Shop browser flow."""
from pathlib import Path
from PIL import Image
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
import hashlib
import json
import os

STATIC=Path(__file__).resolve().parents[1]/'public'
SHOP=STATIC/'shop'
items=json.loads((SHOP/'catalog.json').read_text())['items']
images=json.loads((SHOP/'product-images.json').read_text())['images']
assert len(items)==len(images)==len({i['id'] for i in items})
assert set(images)=={i['id'] for i in items}
hashes=set()
for entry in images.values():
    file=SHOP/'media'/entry['file']
    hashes.add(hashlib.sha256(file.read_bytes()).digest())
    with Image.open(file) as im:
        assert im.format=='WEBP' and im.size==(entry['width'],entry['height'])
    assert file.stat().st_size < (65000 if entry['kind']=='ai-generated' else 45000)
assert len(hashes)==len(items)
featured=json.loads((SHOP/'catalog.json').read_text())['featured']
generated={ident for ident,v in images.items() if v['kind']=='ai-generated'}
covers={ident for ident,v in images.items() if v['kind']=='pack-cover'}
assert covers=={i['id'] for i in items if i['kind']=='pack'}
assert len(generated)==36 and generated.isdisjoint(covers)

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw): super().__init__(*a,directory=str(STATIC),**kw)
    def log_message(self,*_): pass
    def do_GET(self):
        if urlparse(self.path).path=='/shop':
            self.path='/shop/index.html'
        super().do_GET()

@contextmanager
def site():
    if os.getenv('SITE'):
        yield os.environ['SITE'].rstrip('/');return
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    Thread(target=server.serve_forever,daemon=True).start()
    try: yield f'http://127.0.0.1:{server.server_port}'
    finally: server.shutdown();server.server_close()

with site() as origin, sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
    for width,path in ((320,'/shop'),(390,'/shop/'),(1440,'/shop')):
        context=browser.new_context(viewport={'width':width,'height':844},has_touch=width<500,is_mobile=width<500,reduced_motion='reduce')
        page=context.new_page(); errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        assert page.goto(origin+path,wait_until='domcontentloaded').status==200
        expect(page.locator('.bay')).to_have_count(10)
        expect(page.locator('.product img')).to_have_count(len(items))
        expect(page.locator('.product .visual span').get_by_text('Imagen generada',exact=True)).to_have_count(len(generated))
        for idx,ident in enumerate(featured):
            expected=images[ident]['file']
            if ident in generated or ident in covers:
                assert page.locator('.bay img').nth(idx).get_attribute('src').endswith('/'+expected)
        expect(page.locator('#feat-image-kind')).to_have_text('Imagen generada')
        page.locator('#next').click()
        expect(page.locator('#feat-image-kind')).to_have_text('Portada del pack')
        page.locator('.bay img').nth(1).evaluate('(i)=>i.decode()')
        page.locator('#prev').click()
        expect(page.locator('#feat-image-kind')).to_have_text('Imagen generada')
        page.locator('.bay img').first.evaluate('(i)=>i.decode()')
        if os.getenv('SNAP_DIR') and width==390:
            page.screenshot(path=str(Path(os.environ['SNAP_DIR'])/'carcheck-hero-390.jpg'))
        assert page.evaluate("new Set([...document.querySelectorAll('.product img')].map(i=>i.src)).size")==len(items)
        page.locator('.product img').evaluate_all("async imgs=>{for(const i of imgs)i.loading='eager'; await Promise.all(imgs.map(i=>i.decode()));}")
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        if os.getenv('SNAP_DIR') and width==390:
            page.locator('.product').first.scroll_into_view_if_needed()
            page.screenshot(path=str(Path(os.environ['SNAP_DIR'])/'carcheck-cards-390.jpg'))
        page.locator('#q').fill('mx900')
        matches=page.locator('.product img')
        assert matches.count()>=2
        assert len(set(matches.evaluate_all('imgs=>imgs.map(i=>i.src)')))==matches.count()
        page.locator('.product img').evaluate_all("async imgs=>{for(const i of imgs)i.loading='eager'; await Promise.all(imgs.map(i=>i.decode()));}")
        assert not errors,errors
        context.close()
    context=browser.new_context()
    page=context.new_page()
    page.route('**/'+images['scanner-autel-mx900']['file'],lambda r:r.fulfill(status=404,body='not found'))
    page.goto(origin+'/shop',wait_until='domcontentloaded')
    card=page.locator('#p-scanner-autel-mx900')
    card.scroll_into_view_if_needed()
    expect(card.locator('.visual span')).to_have_text('Ilustración de referencia')
    expect(page.locator('#feat-image-kind')).to_have_text('Ilustración')
    assert card.locator('img').evaluate('(i)=>i.decode().then(()=>i.naturalWidth>0)')
    context.close()
    context=browser.new_context()
    page=context.new_page()
    page.route('**/product-images.json',lambda r:r.fulfill(status=404,body='not found'))
    page.goto(origin+'/shop',wait_until='domcontentloaded')
    expect(page.locator('.product')).to_have_count(len(items))
    expect(page.locator('.product .visual span').first).to_have_text('Ilustración de referencia')
    browser.close()
print(f'{len(items)} imágenes WebP distintas, 3 tamaños, carrusel intacto, filtros y respaldo por archivo y manifiesto.')
