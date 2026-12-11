const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises'), path = require('node:path');
const host = process.env.SITE || 'http://carcheck-camera.test';
const output = process.env.CAPTURE;
const root = path.resolve('public');
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.ttf':'font/ttf'};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 if (!process.env.SITE) await ctx.route('**/*', async route => {
  const u=new URL(route.request().url());
  if(u.origin!==host) return route.abort();
  let file=path.resolve(root,'.'+u.pathname);
  if(!file.startsWith(root+'/'))return route.abort();
  try { if((await fs.stat(file)).isDirectory())file=path.join(file,'index.html'); }
  catch { return route.abort(); }
  return route.fulfill({path:file,contentType:types[path.extname(file)]||'application/octet-stream'});
 });
 const page=await ctx.newPage(), client=await ctx.newCDPSession(page);
 const count=page.locator('.station-count');
 const right=page.getByRole('button',{name:'Vehículo siguiente'});
 const left=page.getByRole('button',{name:'Vehículo anterior'});
 const heading=page.locator('.seven-heading');
 const waits=()=>page.waitForFunction(()=>!document.querySelector('.station-window').classList.contains('is-traveling'));
 const shot=async n=>{if(output)await page.screenshot({path:path.join(output,`frame-${String(n).padStart(3,'0')}.png`)});};
 await page.goto(host+'/siete/',{waitUntil:'domcontentloaded'});
 await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('.station-world .station-art img')].map(async im=>{im.loading='eager';await im.decode();}));});
 await page.getByRole('button',{name:'Pausar rotación automática'}).click();
 const caption=page.locator('.station-current-label');
 const quote=page.getByRole('link',{name:'Cotizá tu pack'});
 const position=await heading.boundingBox(), quotePosition=await quote.boundingBox();
 const captionPosition=await caption.evaluate(e=>[e.offsetLeft,e.offsetTop]);
 assert.ok(!(await count.evaluate(el=>{const r=el.getBoundingClientRect();return r.width>2&&r.height>2;})));
 assert.equal(await count.innerText(),'01 / 09');
 const measure=()=>page.evaluate(()=>{
  const [a,b]=[0,1].map(i=>document.querySelector(`[data-index="${i}"]`));
  return {a:a.getBoundingClientRect().left,b:b.getBoundingClientRect().left,
   opacity:[a,b].map(el=>getComputedStyle(el).opacity),
   live:[a.inert,b.inert]};
 });
 let frame=0;
 if(output){await fs.mkdir(output,{recursive:true});for(let j=0;j<8;j++)await shot(frame++);}
 const touch=(type,x)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y:528}]});
 await touch('touchStart',325);
 for(let j=1;j<=20;j++){
   await touch('touchMove',Math.round(325-j*13));
   if(output)await shot(frame++);
   if(j===15){
    const d=await measure();
    assert.ok(d.a< -130 && d.a> -215,JSON.stringify(d));
    assert.equal(Math.round(d.b-d.a),390);
    assert.deepEqual(d.opacity,['1','1']);
    assert.deepEqual(d.live,[false,true]);
    assert.equal(await count.innerText(),'01 / 09');
    assert.deepEqual(await heading.boundingBox(),position);
    assert.deepEqual(await quote.boundingBox(),quotePosition);
    assert.match(await caption.innerText(),/Volkswagen Amarok/);
    assert.equal(await page.locator('.station-slide:not([hidden]) .station-spot:visible').count(),0);
    // Reverse while holding the same pointer, then continue without releasing.
    if(!output){
     await touch('touchMove',230);
     await page.waitForFunction(previous=>document.querySelector('[data-index="0"]').getBoundingClientRect().left>previous+45,d.a);
     await touch('touchMove',130);
    }
   }
 }
 await touch('touchEnd');
 if(output){for(let j=0;j<15;j++)await shot(frame++);}
 await waits();
 assert.equal(await count.innerText(),'02 / 09');
 assert.match(await caption.innerText(),/Toyota Hilux/);
 // Label and CTA remain on the HUD, never inside the moving scene.
 assert.equal(await caption.evaluate(e=>e.offsetLeft),captionPosition[0]);
 assert.deepEqual(await quote.boundingBox(),quotePosition);
 assert.equal(await page.locator('.station-slide:not([hidden]) .station-spot:visible').count(),4);
 const settled=await measure();assert.equal(Math.round(settled.b),0);assert.deepEqual(settled.live,[true,false]);
 await left.click();
 const motion=await page.locator('.station-world').evaluate(node=>{
  const a=node.getAnimations()[0];return a&&{duration:a.effect.getTiming().duration,keys:a.effect.getKeyframes().map(k=>[k.offset,k.transform])};
 });
 assert.ok(motion.duration>=700);
 assert.deepEqual(motion.keys.map(k=>k[0]),[0,.52,.82,1]);
 await waits(); assert.equal(await count.innerText(),'01 / 09');
 await left.click(); await waits(); assert.equal(await count.innerText(),'09 / 09');
 await right.click(); await waits(); assert.equal(await count.innerText(),'01 / 09');
 await page.emulateMedia({reducedMotion:'reduce'});
 await right.click(); await waits(); assert.equal(await count.innerText(),'02 / 09');
 assert.equal(await page.locator('.station-world').evaluate(e=>e.getAnimations().length),0);
 await browser.close();
 console.log('OK camera follows touch, both bays shown at full opacity, fixed heading, settle, loop and reduced motion.');
})().catch(e=>{console.error(e);process.exit(1)});
