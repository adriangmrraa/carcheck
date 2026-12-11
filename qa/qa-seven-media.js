const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
(async()=>{
 const base=path.resolve(process.argv[2]||'public');
 const b=await chromium.launch({executablePath:'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const broken of [false,true]){
  const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await c.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.hostname!=='carcheck-fixture.test')return r.abort();
   let local=path.resolve(base,'.'+u.pathname);
   if(!local.startsWith(base+'/'))return r.abort();
   if(fs.existsSync(local)&&fs.statSync(local).isDirectory())local=path.join(local,'index.html');
   if(broken&&u.pathname.endsWith('.mp4'))return r.abort();
   if(!fs.existsSync(local))return r.abort();
   const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.ttf':'font/ttf','.png':'image/png','.mp4':'video/mp4'};
   return r.fulfill({path:local,contentType:mime[path.extname(local)]||'application/octet-stream'});
  });
  const p=await c.newPage();const videos=[];
  p.on('request',r=>{if(r.url().endsWith('.mp4'))videos.push(r.url())});
  await p.goto('http://carcheck-fixture.test/siete/',{waitUntil:'domcontentloaded'});assert.equal(videos.length,0);
  await p.getByRole('button',{name:'Faro',exact:true}).click();assert.equal(videos.length,0);
  const initialY=await p.evaluate(()=>scrollY);
  await p.locator('.station-slide:not([hidden])').getByRole('button',{name:'Capó',exact:true}).click();
  assert.equal(await p.evaluate(()=>scrollY),initialY);
  assert.match(await p.locator('#station-card').innerText(),/Capó · Volkswagen Amarok/);
  assert.ok((await p.locator('#station-card').boundingBox()).height <= 128);
  if(broken){
   await p.locator('.station-composite .station-open-still').waitFor();
   assert.equal(await p.locator('.station-composite video').count(),0);
  }else{
   const video=p.locator('.station-composite video');
   await video.waitFor();
   await p.waitForFunction(()=>document.querySelector('.station-composite video')?.currentTime>0.08,null,{timeout:6000});
   assert.equal(await p.locator('#station-card video').count(),0);
   const art=await p.locator('.station-slide:not([hidden]) .station-composite').boundingBox(), mov=await video.boundingBox();
   assert.ok(Math.abs(art.x-mov.x)<1 && Math.abs(art.y-mov.y)<1 && Math.abs(art.width-mov.width)<1);
  }
  assert.equal(videos.length,1);
  await p.evaluate(()=>window.scrollTo({top:32,behavior:'instant'}));
  await p.waitForFunction(()=>document.querySelector('#station-card').hidden);
  assert.equal(await p.locator('.station-inline-motion,.station-open-still').count(),0);
  await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await p.locator('.station-slide:not([hidden])').getByRole('button',{name:'Inyección',exact:true}).click();
  assert.match(await p.locator('#station-card').innerText(),/Inyección · Volkswagen Amarok/);
  await p.getByRole('button',{name:'Conector OBD',exact:true}).click();
  assert.match(await p.locator('#station-card').innerText(),/Conector OBD · Volkswagen Amarok/);
  await p.getByRole('button',{name:'Vehículo anterior'}).click();
  assert.equal(await p.locator('.station-count').innerText(),'09 / 09');
  assert.equal(await p.locator('.station-composite video').count(),0);
  assert.equal(await p.locator('#station-card').isVisible(),false);
  console.log('OK clip al tocar, sin preload y limpia al cambiar',broken?'(fallback con error de video)':'(reproduce y oculta fallback)');
  await c.close();
 }
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
