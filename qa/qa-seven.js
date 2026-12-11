const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const host=process.env.SITE||'http://carcheck-local.test';
const rootPath=require('node:path').resolve('public');
const path=require('node:path'); const fs=require('node:fs');
const names=['Volkswagen Amarok','Toyota Hilux','BMW X6','Porsche 911','Dodge Viper','Mitsubishi Lancer','Kia Rio','Mitsubishi Montero'];
(async()=>{
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
for(const w of [320,390,768,1440]){
 const c=await b.newContext({viewport:{width:w,height:w<850?843:960},isMobile:w<700,hasTouch:w<700, reducedMotion:w===768?'reduce':'no-preference'});
 let mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf'};
 if(!process.env.SITE)await c.route('http://carcheck-local.test/**',async r=>{const u=new URL(r.request().url());let f=path.resolve(rootPath,'.'+u.pathname);if(!f.startsWith(rootPath+'/')&&f!==rootPath)return r.abort(); if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f))return r.fulfill({status:404,body:'Not found'});return r.fulfill({status:200,contentType:mime[path.extname(f)]||'application/octet-stream',path:f});});
 const p=await c.newPage();
 await p.route('https://maps.google.com/**',q=>q.abort());
 const errs=[]; p.on('pageerror',e=>errs.push(e.message));p.on('response',r=>{if(r.url().startsWith(host)&&r.status()>=400)errs.push(r.url()+' '+r.status())});
 const response=await p.goto(host+'/siete/',{waitUntil:'domcontentloaded'});
 assert.equal(response.status(),200);
 await p.locator('.seven-arrow').first().waitFor();
 assert.equal(await p.locator('.seven-slide').count(),8);
 const root=await c.newPage(); await root.route('https://maps.google.com/**',q=>q.abort());await root.goto(host+'/',{waitUntil:'domcontentloaded'});
 const ht=async(q,s)=>(await q.locator(s).innerText()).replace(/\s+/g,' ').trim();
 for(const sel of ['h1','.hero-pain'])assert.equal(await ht(p,sel),await ht(root,sel));
 assert.equal(await ht(p,'.seven-copy p:nth-child(2)'),await ht(root,'.hero-inner p:nth-of-type(2)'));
 assert.equal(await ht(p,'.hero-note'),await ht(root,'.hero-note'));
 assert.equal(await ht(p,'#pack'),await ht(root,'#pack'));
 assert.equal(await root.locator('.seven-track').count(),0);
 await root.close();
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),false,'viewport overflow at '+w);
 await p.waitForFunction(()=>document.querySelector('.seven-scene').naturalWidth>0);
 assert.equal(await p.locator('.seven-count').innerText(),'01 / 08');
 await p.screenshot({path:'qa/siete-'+w+'.png',animations:'disabled'});
 await p.getByRole('button',{name:'Vehículo siguiente'}).click(); await p.waitForFunction(()=>document.querySelector('.seven-count').textContent==='02 / 08');
 for(const [i,n] of names.entries()){
   await p.getByRole('button',{name:'Ver '+n,exact:true}).click();
   await p.waitForFunction(t=>document.querySelector('.seven-count').textContent===t, String(i+1).padStart(2,'0')+' / 08');
   await p.waitForFunction(i=>[...document.querySelectorAll('.seven-slide')][i].querySelectorAll('img').length && Array.from(document.querySelectorAll('.seven-slide')[i].querySelectorAll('img')).every(im=>im.naturalWidth>0),i,{timeout:6000});
 }
 await p.locator('#seven-track').focus(); await p.keyboard.press('Home');
 await p.waitForFunction(()=>document.querySelector('.seven-count').textContent==='01 / 08');
 if(w===390){
  const session=await c.newCDPSession(p);
  const box=await p.locator('.seven-art').first().boundingBox(); const y=Math.round(box.y+box.height*.5);let x=Math.round(box.x+box.width*.84);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  for(let i=1;i<=8;i++){await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-i*31,y}]});await p.waitForTimeout(16)}
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await p.waitForFunction(()=>document.querySelector('.seven-count').textContent!=='01 / 08');
 }
 await p.getByRole('link',{name:'Cotizá tu pack'}).click();
 await p.waitForFunction(()=>location.hash==='#consulta');
 assert.deepEqual(errs,[]);
 console.log('OK',w,'px: copy, sin desbordes, 8 imágenes, navegación y CTA'+(w===390?', swipe real':''));
 await c.close();
}
await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
