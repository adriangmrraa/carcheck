const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const host = process.env.SITE || 'http://carcheck-local.test';
const root=path.resolve('public'), mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf','.mp4':'video/mp4'};
const names=['Volkswagen Amarok','Toyota Hilux','BMW X6','Porsche 911','Dodge Viper','Mitsubishi Lancer','Kia Rio','Mitsubishi Montero'];
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
for(const w of [320,390,768,1440]){
 const c=await b.newContext({viewport:{width:w,height:w<850?844:900},isMobile:w<600,hasTouch:w<600,reducedMotion:w===768?'reduce':'no-preference'});
 if(!process.env.SITE)await c.route(host+'/**',async r=>{const u=new URL(r.request().url());let f=path.resolve(root,'.'+u.pathname);if(!f.startsWith(root+'/')&&f!==root)return r.abort();if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f))return r.fulfill({status:404,body:'Not found'});return r.fulfill({status:200,contentType:mime[path.extname(f)]||'application/octet-stream',path:f});});
 await c.route('https://maps.google.com/**',q=>q.abort());
 const p=await c.newPage();const errors=[], videos=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(r.url().endsWith('.mp4'))videos.push(r.url())});
 p.on('response',r=>{if(r.url().startsWith(host)&&r.status()>=400)errors.push(r.status()+' '+r.url())});
 const r=await p.goto(host+'/',{waitUntil:'domcontentloaded'});assert.equal(r.status(),200);
 const active=p.locator('.station-slide:not([hidden])');
 const count=p.locator('.station-count');
 const previous=p.getByRole('button',{name:'Vehículo anterior'});
 const next=p.getByRole('button',{name:'Vehículo siguiente'});
 const card=p.locator('#station-card');
 const rotate=p.locator('[data-rotation]');
 assert.equal(await count.innerText(),'01 / 09');
 assert.equal(await active.count(),1);
 assert.equal(await active.getAttribute('data-name'),names[0]);
 const art=await active.locator('.station-art').boundingBox();
 assert.ok(art.width >= w-1 && art.height>=844*(w<850?1:0));

 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),false);
 await p.waitForFunction(()=>document.querySelector('.station-slide:not([hidden]) img').naturalWidth>0);
 await p.screenshot({path:'qa/siete-09-'+w+'.png',animations:'disabled'});
 if(w===390){
   await p.waitForFunction(()=>document.querySelector('.station-count').textContent==='02 / 09',null,{timeout:6200});
   const depth=await p.locator('.station-window').evaluate(el=>el.style.getPropertyValue('--depth'));
   await p.evaluate(()=>window.scrollTo({top:160,behavior:'instant'}));
   await p.waitForFunction(d=>document.querySelector('.station-window').style.getPropertyValue('--depth')!==d,depth);
   assert.equal(await count.innerText(),'02 / 09');
   await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'})); await p.waitForTimeout(150);
 }
 if(w===768){assert.equal(await rotate.isVisible(),false);assert.equal(await p.locator('.station-window').evaluate(el=>el.style.getPropertyValue('--depth')),'');}
 await p.getByRole('button',{name:'Ver Volkswagen Amarok'}).click();
 await active.getByRole('button',{name:'Faro',exact:true}).click();
 assert.equal(await card.isVisible(),true);
 assert.match(await card.innerText(),/Faro · Volkswagen Amarok/);
 if(w===390){await p.waitForTimeout(4200); assert.equal(await count.innerText(),'01 / 09');}
 await previous.click();
 assert.equal(await count.innerText(),'09 / 09');assert.equal(await card.isVisible(),false);
 await next.click();assert.equal(await count.innerText(),'01 / 09');
 await active.getByRole('button',{name:'Capó',exact:true}).click();
 if(w===768) await active.locator('.station-open-still').waitFor();
 else assert.equal(await active.locator('.station-composite video').count(),1);
 if(!(await active.getAttribute('data-hood-video')))assert.equal(videos.length,0);
 await p.keyboard.press('Escape');assert.equal(await card.isVisible(),false);
 assert.equal(await active.getByRole('button',{name:'Capó',exact:true}).evaluate(el=>el===document.activeElement),true);
 for(const [i,n] of names.entries()){
   await p.getByRole('button',{name:'Ver '+n,exact:true}).click();
   assert.equal(await count.innerText(),String(i+1).padStart(2,'0')+' / 09');
   await p.waitForFunction(()=>!document.querySelector('.station-window').classList.contains('is-traveling'));
   await p.waitForFunction(()=>Array.from(document.querySelectorAll('.station-slide:not([hidden]) .station-car > img')).every(im=>im.naturalWidth>0));
   const photo = active.locator('.station-composite > img');
   assert.equal(await photo.count(),1);
   assert.match(await photo.getAttribute('src'),/box-[a-z0-9]+-09\.webp$/);
   await photo.evaluate(img=>img.decode());
   assert.deepEqual(await photo.evaluate(img=>[img.naturalWidth,img.naturalHeight]),[1200,675]);
   if(i>0){
     for(const pin of await active.locator('.station-pin-plane button').all()){
       const box=await pin.boundingBox();
       assert.ok(box && box.x>=0 && box.x+box.width<=w+1, n+' pin is within the visible scene');
     }
     await active.getByRole('button',{name:'Faro',exact:true}).click();
     assert.match(await card.innerText(),new RegExp('Faro · '+n));
     await p.keyboard.press('Escape');
   }
   if(w===390||w===1440)await p.screenshot({path:'qa/box09-'+w+'-'+i+'.jpg',type:'jpeg',quality:83,animations:'disabled'});
 }
 await p.getByRole('button',{name:'Ver Porsche 911'}).click();
 await active.getByRole('button',{name:'Motor trasero',exact:true}).click();
 assert.match(await card.innerText(),/tapa delantera es el acceso al baúl/);
 await p.locator('.station-window').focus(); await p.keyboard.press('Home');
 assert.equal(await count.innerText(),'01 / 09');
 await p.waitForFunction(()=>!document.querySelector('.station-window').classList.contains('is-traveling'));
 if(w===390){
   const cdp=await c.newCDPSession(p);
   const a=await active.locator('.station-art').boundingBox();const x=Math.round(a.x+a.width*.8),y=Math.round(a.y+a.height*.2);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   for(let j=1;j<=7;j++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-25*j,y}]});await p.waitForTimeout(17);}
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await p.waitForFunction(()=>document.querySelector('.station-count').textContent==='02 / 09');
 }
 const home=await c.newPage();await home.goto(host+'/clasica/',{waitUntil:'domcontentloaded'});
 for(const selector of ['h1','.hero-pain','#pack'])assert.equal(await p.locator(selector).innerText(), await home.locator(selector).innerText());
 assert.equal(await home.locator('.station-window').count(),0);
 const quote = new URL(await p.getByRole('link',{name:'Cotizá tu pack'}).getAttribute('href'));
 assert.equal(quote.origin,'https://wa.me');
 assert.equal(quote.pathname,'/5493564410709');
 assert.match(quote.searchParams.get('text'),/cotizar el pack/i);
 assert.deepEqual(errors,[]);
 console.log('OK',w,'px: una escena, bucle, fichas, copy y CTA'+(w===390?', scroll, swipe y 4 s':''));
 await c.close();
}
await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
