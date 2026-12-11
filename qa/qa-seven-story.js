const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const root=path.resolve('public'),host='http://carcheck-story.test';
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.ttf':'font/ttf','.png':'image/png'};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.origin!==host)return r.abort();
  let f=path.resolve(root,'.'+u.pathname);
  if(!f.startsWith(root+'/'))return r.abort();
  try{if((await fs.stat(f)).isDirectory())f=path.join(f,'index.html');}catch{return r.abort();}
  return r.fulfill({path:f,contentType:mime[path.extname(f)]||'application/octet-stream'});
 });
 const p=await ctx.newPage(), errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const box=p.locator('.amarok-scroll'), stage=box.locator('.amarok-scroll-stage');
 const settle=()=>p.waitForFunction(()=>!document.querySelector('.station-window').classList.contains('is-traveling'));
 const top=()=>p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
 const go=async ratio=>p.evaluate(r=>{
  const c=document.querySelector('.amarok-scroll'),s=c.querySelector('.amarok-scroll-stage');
  scrollTo({top:scrollY+c.getBoundingClientRect().top+(c.offsetHeight-s.offsetHeight)*r,behavior:'instant'});
 },ratio);
 await p.goto(host+'/siete/',{waitUntil:'domcontentloaded'});
 await p.locator('[data-rotation]').click();
 await go(.25);
 await p.waitForFunction(()=>Number(document.querySelector('.amarok-scroll-stage').dataset.frame)>3);
 const start=Number(await stage.getAttribute('data-frame'));
 // 30 WebP atlas frames actually paint to a canvas, not to a video tag.
 const firstPixels=await stage.locator('canvas').evaluate(c=>c.toDataURL());
 assert.ok(await stage.evaluate(e=>e.classList.contains('has-frame')));
 assert.equal(await box.locator('video').count(),0);
 await go(.7);
 await p.waitForFunction(()=>document.querySelector('.amarok-scroll-stage').dataset.frame==='29');
 assert.notEqual(await stage.locator('canvas').evaluate(c=>c.toDataURL()),firstPixels);
 await go(.97);
 await p.waitForFunction(()=>Number(document.querySelector('.amarok-scroll-stage').style.getPropertyValue('--obd'))>.9);
 await stage.locator('.amarok-obd img').evaluate(i=>i.decode());
 if(process.env.CAPTURE) await p.screenshot({path:'/tmp/CAR-CHECK-scroll-obd.jpg',type:'jpeg',quality:86});
 await go(.26);
 await p.waitForFunction(()=>Number(document.querySelector('.amarok-scroll-stage').dataset.frame)<12);
 assert.ok(Number(await stage.getAttribute('data-frame'))<=start+3);
 await top();
 const names=['Toyota Hilux','BMW X6','Porsche 911','Dodge Viper','Mitsubishi Lancer','Kia Rio','Mitsubishi Montero'];
 for(const name of names){
  await p.getByRole('button',{name:'Ver '+name,exact:true}).click();await settle();
  assert.equal(await stage.getAttribute('data-model'),name);
  const plane=p.locator('.station-slide:not([hidden]) .station-matched');
  const before=await plane.evaluate(el=>getComputedStyle(el).transform);
  await p.evaluate(()=>scrollTo({top:120,behavior:'instant'}));
  await p.waitForFunction(a=>getComputedStyle(document.querySelector('.station-slide:not([hidden]) .station-matched')).transform!==a,before);
  const photo=await p.locator('.station-slide:not([hidden]) .station-art img').getAttribute('src');
  assert.equal(await box.locator('.amarok-scroll-photo img').getAttribute('src'),new URL(photo,host+'/siete/').href);
  await top();
 }
 await p.getByRole('button',{name:'Ver BMW X6'}).click();await settle();
 await go(.5);
 await p.waitForFunction(()=>Number(document.querySelector('.amarok-scroll-stage').style.getPropertyValue('--run'))>.45);
 assert.equal(await stage.getAttribute('data-frame'),'0');
 const assets=await p.locator('.seven-story-visual img').evaluateAll(nodes=>nodes.map(i=>i.src));
 assert.equal(assets.length,5);
 assert.ok(assets.every(x=>x.endsWith('box-x6-09.webp')));
 await top();
 await p.getByRole('button',{name:'Ver Banco de motores'}).click();await settle();
 assert.ok(!(await box.isVisible()));
 assert.equal(await p.locator('.seven-story-visual:not([hidden])').count(),0);
 assert.deepEqual(errors,[]);
 await browser.close();
 console.log('OK 30 cuadros, reversa, vista Launch desde abajo, movimiento de los siete autos, continuidad visual y taller sin recorrido.');
})().catch(e=>{console.error(e);process.exit(1)});
