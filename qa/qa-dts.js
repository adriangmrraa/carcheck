const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve('public');
const site = process.env.SITE || 'https://carcheck-dts.test';
const routes=['/','/uno/','/dos/','/tres/','/cuatro/','/cinco/','/seis/','/siete/','/capacitacion/','/capacitacion/diagnostico-sin-adivinar/','/capacitacion/recursos/'];
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 try {
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  if(!process.env.SITE)await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==site)return route.abort();
   let file=path.resolve(root,'.'+u.pathname);
   if(file!==root&&!file.startsWith(root+path.sep))return route.abort();
   try{if((await fs.stat(file)).isDirectory())file=path.join(file,'index.html');}catch{return route.abort();}
   const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf','.txt':'text/plain'};
   return route.fulfill({path:file,contentType:mime[path.extname(file)]||'application/octet-stream'});
  });
  const page=await context.newPage();
  const trigger=page.getByRole('button',{name:'DTS: buscar códigos de falla'});
  const dialog=page.getByRole('dialog',{name:'Buscador de códigos de falla'});
  for(const route of routes){
   await page.goto(site+route,{waitUntil:'domcontentloaded'});
   assert.equal(await trigger.count(),1,route);
   const start=await trigger.boundingBox();
   await page.evaluate(()=>{window.scrollTo(0,document.documentElement.scrollHeight);});
   await page.waitForFunction(()=>getComputedStyle(document.querySelector('.carcheck-dts-open')).position==='fixed');
   const finish=await trigger.boundingBox();
   assert.equal(Math.round(start.y),Math.round(finish.y),route);
   assert.equal(await dialog.isVisible(),false,route);
  }
  await page.goto(site+'/siete/',{waitUntil:'domcontentloaded'});
  await trigger.tap();
  const field=dialog.getByRole('searchbox',{name:'Código DTC'});
  const result=dialog.locator('.carcheck-dts-result');
  await field.fill('P01');
  assert.ok(await dialog.getByRole('button',{name:'P0101',exact:true}).isVisible());
  await dialog.getByRole('button',{name:'P0101',exact:true}).tap();
  assert.match(await result.innerText(),/lectura del caudalímetro/);
  await field.fill(' p0160-00 ');
  await field.press('Enter');
  assert.match(await result.innerText(),/banco 2, sensor 2/);
  assert.match(await result.innerText(),/significado del sufijo 00/);
  assert.ok(await result.getByRole('img',{name:/Catalizador B2/}).isVisible());
  assert.match(await result.getByRole('link',{name:/GM/}).getAttribute('href'),/#page=114$/);
  if(process.env.DTS_CAPTURE)await page.screenshot({path:process.env.DTS_CAPTURE});
  await field.fill('P0650');await dialog.getByRole('button',{name:'Buscar',exact:true}).tap();
  assert.match(await result.innerText(),/No es un sensor/);
  assert.match(await result.innerText(),/Cable o red/);
  await field.fill('U1FFF');await field.press('Enter');
  assert.match(await result.innerText(),/comunicación entre módulos/i);
  assert.match(await result.innerText(),/No está en la base verificada/);
  await field.fill('123');await field.press('Enter');assert.equal(await field.getAttribute('aria-invalid'),'true');
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.activeElement?.classList.contains('carcheck-dts-open'));
  await trigger.tap();await dialog.getByRole('button',{name:'Cerrar buscador'}).tap();await dialog.waitFor({state:'hidden'});
  console.log('OK DTS 11 rutas, botón fijo, diálogo táctil, sugerencias, P0160 con sufijo, P0650, código desconocido, inválido y foco.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
