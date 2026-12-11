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
  await p.locator('.station-slide:not([hidden])').getByRole('button',{name:'Capó',exact:true}).click();
  if(broken){
   await p.waitForFunction(()=>!document.querySelector('.station-demo video'));
   assert.equal(await p.locator('.station-diagram').isVisible(),true);
  }else{
   const video=p.locator('.station-demo video');
   await video.waitFor();
   await p.waitForFunction(()=>document.querySelector('.station-demo video')?.currentTime>0.08,null,{timeout:6000});
   assert.equal(await p.locator('.station-diagram').isVisible(),false);
  }
  assert.equal(videos.length,1);
  await p.getByRole('button',{name:'Vehículo anterior'}).click();
  assert.equal(await p.locator('.station-count').innerText(),'08 / 08');
  assert.equal(await p.locator('.station-demo video').count(),0);
  assert.equal(await p.locator('#station-card').isVisible(),false);
  console.log('OK clip al tocar, sin preload y limpia al cambiar',broken?'(fallback con error de video)':'(reproduce y oculta fallback)');
  await c.close();
 }
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
