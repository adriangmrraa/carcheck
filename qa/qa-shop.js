const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{
const root=path.resolve('public'), b=await chromium.launch({executablePath:'/tmp/chromium',headless:true,args:['--no-sandbox']});
const cat=JSON.parse(fs.readFileSync('public/shop/catalog.json'));
assert.equal(cat.featured.length,10);
assert.equal(new Set(cat.items.map(x=>x.id)).size,cat.items.length);
for(const p of cat.items){assert.equal(p.priceCents,Math.floor((p.referenceCents*70+50)/100));assert.equal(p.currency,'ARS');}
for(const [width,entry] of [[320,'/shop/'],[390,'/shop'],[1440,'/shop'],[1440,'/shop/']]){
const c=await b.newContext({viewport:{width,height:844},hasTouch:width<500,isMobile:width<500});
await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname!=='shop-fixture.test')return r.abort();let f=path.join(root,u.pathname);if(!f.startsWith(root+'/')||!fs.existsSync(f))return r.abort();if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');const contentType={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.webp':'image/webp','.png':'image/png','.json':'application/json'}[path.extname(f)]||'application/octet-stream';return r.fulfill({path:f,contentType})});
const p=await c.newPage(), errors=[];p.on('pageerror',e=>errors.push(e.message));
const failures=[];
p.on('response',r=>{if(r.url().startsWith('http://shop-fixture.test/')&&r.status()>=400)failures.push(r.url());});
await p.goto('http://shop-fixture.test'+entry,{waitUntil:'domcontentloaded'});
assert.equal(await p.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(10, 13, 18)');
assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.track')).display),'flex');
await p.waitForFunction(()=>document.querySelectorAll('.bay').length===10);
await p.locator('.bay').first().locator('img').evaluate(e=>e.decode());
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
assert.equal(await p.locator('.product').count(),cat.items.length);
await p.getByRole('button',{name:'Siguiente',exact:true}).click();
await p.waitForFunction(()=>document.querySelector('#slide-num').textContent==='2 / 10');
assert.match(await p.locator('#feat-name').innerText(),/Pack 4/);
if(width===390){
 await p.waitForFunction(()=>{const b=document.querySelector('.viewport'); return Math.abs(b.scrollLeft-b.clientWidth)<2;});
 const cd=await c.newCDPSession(p),t=type=>({type,touchPoints:[]});
 await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:337,y:427}]});
 for(let j=1;j<=10;j++){await cd.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:337-j*24,y:427}]});await p.waitForTimeout(19);}
 await cd.send('Input.dispatchTouchEvent',t('touchEnd'));
 await p.waitForFunction(()=>document.querySelector('#slide-num').textContent==='3 / 10');
}
await p.evaluate(()=>scrollTo({top:195,behavior:'instant'}));
await p.waitForFunction(()=>Number(document.querySelector('.track').dataset.progress)>.25);
assert.notEqual(await p.locator('.bay').nth(1).locator('.device').evaluate(e=>getComputedStyle(e).transform),'none');
await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
if(process.env.CAPTURE&&width===390){await p.waitForFunction(()=>Number(document.querySelector('.track').dataset.progress)<.03);await p.screenshot({path:'/tmp/carcheck-shop-mobile.jpg',type:'jpeg',quality:92});}
await p.locator('#category').selectOption('Packs de actualización');
assert.equal(await p.locator('.product').count(),5);
const packImages = await p.locator('.visual--pack img').evaluateAll(async es=>Promise.all(es.map(async e=>{await e.decode();return [e.src,e.naturalWidth,e.naturalHeight]})));
assert.equal(new Set(packImages.map(a=>a[0])).size,5);
for(const [src,w,h] of packImages){assert.ok(src.includes('/shop/media/packs/'));assert.equal(w,1120);assert.equal(h,630);}
assert.deepEqual(await p.locator('.visual--pack span').allTextContents(),Array(5).fill('Ilustración'));
assert.match(await p.locator('.product').first().innerText(),/Pack/);
if(process.env.CAPTURE&&width===390){await p.locator('#catalogo').scrollIntoViewIfNeeded();await p.screenshot({path:'/tmp/carcheck-shop-filters.jpg',type:'jpeg',quality:90});}
await p.locator('#category').selectOption('');
await p.locator('#q').fill('mx900');
assert.ok(await p.locator('.product').count()>0);
await p.locator('#sort').selectOption('asc');
await p.locator('#q').fill('not found xxx');
assert.equal(await p.locator('.product').count(),0);
assert.match(await p.locator('#results').innerText(),/No encontramos/);
assert.equal(await p.locator('video').count(),0);
assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
await c.close();
console.log('OK',entry,width,'10 destacados, 70%, swipe/avance, salida WebP, filtros y sin carrito');
}
await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
