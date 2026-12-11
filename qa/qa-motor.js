const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const base=path.resolve('public'),origin='http://carcheck-motor.test';
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.ttf':'font/ttf','.png':'image/png'};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const [w,h] of [[320,640],[390,844],[1440,900]]){
  const c=await browser.newContext({viewport:{width:w,height:h},hasTouch:w<500,isMobile:w<500,reducedMotion:'reduce'});
  await c.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==origin)return r.abort();
   let f=path.resolve(base,'.'+u.pathname);
   if(!f.startsWith(base+'/'))return r.abort();
   try{if((await fs.stat(f)).isDirectory())f=path.join(f,'index.html');}catch{return r.abort();}
   return r.fulfill({path:f,contentType:mime[path.extname(f)]||'application/octet-stream'});
  });
  const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/siete/#motor',{waitUntil:'domcontentloaded'});
  const active=p.locator('.station-slide:not([hidden])');
  assert.equal(await active.getAttribute('data-index'),'8');
  await active.locator('.station-car img').evaluate(i=>i.decode());
  assert.equal(await p.locator('.station-count').isVisible(),false);
  const console=p.locator('.motor-console');
  const stage=console.locator('.motor-stage'), inspect=console.locator('.motor-info');
  await p.getByRole('button',{name:'Explorar zona de distribución'}).click();
  assert.match(await inspect.innerText(),/carcasa lateral/);
  await p.getByRole('button',{name:'Cerrar mapa del motor'}).click();
  await p.getByRole('button',{name:'Explorá el motor'}).click();
  assert.ok(await console.isVisible());
  assert.equal(await p.evaluate(()=>scrollY),0);
  await console.getByRole('button',{name:'Sensor de leva (CMP)',exact:true}).click();
  assert.match(await inspect.innerText(),/G40/);
  await console.getByRole('button',{name:'Acercar mapa'}).click();
  assert.equal(await stage.getAttribute('data-zoom'),'1.50');
  await console.getByRole('button',{name:'Centrar mapa'}).click();
  assert.equal(await stage.getAttribute('data-zoom'),'1.00');
  if(w===390){
   const s=await c.newCDPSession(p),b=await stage.boundingBox(),x=Math.round(b.x+b.width/2), y=Math.round(b.y+b.height/2);
   const touches=(d)=>[{id:1,x:x-d,y},{id:2,x:x+d,y}];
   await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:touches(27)});
   for(const d of [37,43,53,64])await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:touches(d)});
   await p.waitForFunction(()=>Number(document.querySelector('.motor-stage').dataset.zoom)>1.6);
   await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   assert.equal(await active.getAttribute('data-index'),'8');
   assert.equal(await p.evaluate(()=>scrollY),0);
  }
  for(const [zone,id,expected] of [['Aire y turbo','maf',/Si equipa MAF/],['Combustible','bomba',/módulo del tanque/],['En el auto','impacto',/No puentear/]]){
    await console.getByRole('button',{name:zone,exact:true}).click();
    await console.locator('select').selectOption(id);
    assert.match(await inspect.innerText(),expected);
  }
  await console.getByRole('button',{name:'Motor',exact:true}).click();
  await console.locator('select').selectOption('cmp');
  if(w!==320&&process.env.CAPTURE)await p.screenshot({path:`/tmp/CAR-CHECK-motor-${w}.jpg`,type:'jpeg',quality:87});
  await console.getByRole('button',{name:'Ver ejemplo P0340'}).click();
  await p.locator('dialog.carcheck-dts[open]').waitFor();
  assert.match(await p.locator('dialog.carcheck-dts').innerText(),/P0340/);
  await p.keyboard.press('Escape');
  assert.equal(await console.isVisible(),true);
  await console.getByRole('button',{name:'Cerrar mapa del motor'}).click();
  await p.getByRole('button',{name:'Vehículo siguiente'}).click();
  assert.equal(await active.getAttribute('data-index'),'0');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  assert.deepEqual(errors,[]);
  await c.close();
  global.console.log('OK',w,'motor, zonas, pines, DTS, zoom y salida');
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
