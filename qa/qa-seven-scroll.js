// Test the production clips with a local server fixture including HTTP byte ranges.
const {chromium}=require('playwright'), fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
(async()=>{
const root=path.resolve('public');
const br=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']});
for(const reduce of [false,true]){
const c=await br.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:reduce?'reduce':'no-preference'});
await c.route('**/*',async r=>{
 const u=new URL(r.request().url());if(u.hostname!=='car-scrub.test')return r.abort();
 let f=path.resolve(root,'.'+u.pathname);if(!f.startsWith(root+'/'))return r.abort();
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 if(!fs.existsSync(f))return r.abort();
 if(u.pathname==='/siete/')return r.fulfill({contentType:'text/html; charset=utf-8',path:f});
 if(u.pathname.endsWith('.mp4')){
  const bytes=fs.readFileSync(f), range=/^bytes=(\d+)-(\d*)$/.exec(r.request().headers()['range']||'');
  const origin=range?Number(range[1]):0, end=range?.[2]?Math.min(Number(range[2]),bytes.length-1):bytes.length-1;
  const body=bytes.subarray(origin,end+1), headers={'content-type':'video/mp4','accept-ranges':'bytes','content-length':String(body.length)};
  if(range)headers['content-range']=`bytes ${origin}-${end}/${bytes.length}`;
  return r.fulfill({status:range?206:200,headers,body});
 }
 const types={'.css':'text/css','.js':'application/javascript','.webp':'image/webp','.png':'image/png','.ttf':'font/ttf','.mp4':'video/mp4'};
 return r.fulfill({path:f,contentType:types[path.extname(f)]||'application/octet-stream'});
});
const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto('http://car-scrub.test/siete/',{waitUntil:'domcontentloaded'});
const video=p.locator('video.station-exit-motion'), frames=p.locator('canvas.station-exit-frames');
const art=p.locator('[data-amarok] .station-composite');
const rawY=async()=> (await art.boundingBox()).y;
const startY=await rawY();
const label=p.locator('.station-current-label'), cta=p.getByRole('link',{name:'Cotizá tu pack'});
const labelY=(await label.boundingBox()).y, ctaY=(await cta.boundingBox()).y;
const progress=async ratio=>p.evaluate(q=>{
 const r=document.querySelector('.seven-hero-runway'), frame=r.querySelector('.seven-main');
 scrollTo({top:(r.offsetHeight-frame.offsetHeight)*q,behavior:'instant'});
},ratio);
assert.equal(await video.count(),0);
if(reduce){
 await p.evaluate(()=>scrollTo({top:260,behavior:'instant'}));
 assert.equal(await video.count(),0);
 assert.equal(await frames.count(),0);
 assert.ok(Math.abs(await rawY()-startY)>200);
}else{
 await progress(.48);
 await p.waitForFunction(()=>Number(document.querySelector('canvas.station-exit-frames')?.dataset.frame)>3);
 const start=Number(await frames.getAttribute('data-frame'));
 const pixels=await frames.evaluate(c=>c.toDataURL());
 assert.equal(await video.count(),0);
 assert.ok(Math.abs(await rawY()-startY)<=1);
 assert.ok((await label.boundingBox()).y<labelY-35);
 assert.ok((await cta.boundingBox()).y<ctaY-35);
 assert.ok((await p.locator('#detalle').boundingBox()).y>=844);
 assert.equal(await p.getByRole('button',{name:'Capó',exact:true}).isVisible(),false);
 await progress(.95);
 await p.waitForFunction(()=>document.querySelector('canvas.station-exit-frames')?.dataset.frame==='29');
 assert.ok(Math.abs(await rawY()-startY)<=1);
 assert.notEqual(await frames.evaluate(c=>c.toDataURL()),pixels);
 if(process.env.CAPTURE)await p.screenshot({path:'/tmp/CAR-CHECK-pinned-end.jpg',type:'jpeg',quality:87});
 await progress(1.27);
 assert.ok(await rawY()<startY-60);
 assert.ok((await p.locator('#detalle').boundingBox()).y<844);
 await progress(.49);
 await p.waitForFunction(q=>Number(document.querySelector('canvas.station-exit-frames')?.dataset.frame)<q+3,start);
 assert.ok(Math.abs(await rawY()-startY)<=1);
 if(process.env.CAPTURE)await p.screenshot({path:'/tmp/CAR-CHECK-pinned-mid.jpg',type:'jpeg',quality:87});
 await progress(.16);
 await p.waitForFunction(()=>{const v=document.querySelector('video.station-exit-motion');return v?.dataset.phase==='engine'&&v.currentTime>2.5;},null,{timeout:7000});
 assert.equal(await video.evaluate(v=>v.paused),true);
 await progress(0);
 await p.waitForFunction(()=>!document.querySelector('.station-exit-motion'));
 assert.equal(await p.getByRole('button',{name:'Capó',exact:true}).isVisible(),true);
 await p.getByRole('button',{name:'Vehículo siguiente'}).click();
 await p.waitForFunction(()=>!document.querySelector('.station-window').classList.contains('is-traveling'));
 await p.evaluate(()=>scrollTo({top:252,behavior:'instant'}));
 assert.equal(await p.locator('.station-count').innerText(),'02 / 09');
 assert.equal(await frames.count(),0);
}
assert.deepEqual(errors,[]);
console.log('OK scrub '+(reduce?'reduced motion without media':'forward, reverse, first car only, no autoplay'));
await c.close();}
await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
