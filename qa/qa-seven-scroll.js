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
 if(u.pathname==='/siete/'){const html=fs.readFileSync(f,'utf8');return r.fulfill({contentType:'text/html; charset=utf-8',body:html.includes('data-exit-video=')?html:html.replace('data-index="0"','data-index="0" data-exit-video="../assets/siete/amarok-capo-09.mp4"')});}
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
const video=p.locator('.station-exit-motion');
assert.equal(await video.count(),0);
await p.evaluate(()=>window.scrollTo({top:252,behavior:'instant'}));
if(reduce){await p.waitForTimeout(500);assert.equal(await video.count(),0);}
else{
 await p.waitForFunction(()=>{const v=document.querySelector('.station-exit-motion');return v?.dataset.phase==='departure'&&v.currentTime>2.5;},{},{timeout:6000});
 assert.equal(await video.evaluate(v=>v.paused),true);
 await p.waitForFunction(()=>document.querySelector('.station-exit-motion')?.classList.contains('is-scrubbed'));
 assert.equal(await p.getByRole('button',{name:'Capó',exact:true}).isVisible(),false);

 await p.evaluate(()=>window.scrollTo({top:103,behavior:'instant'}));
 await p.waitForFunction(()=>{const v=document.querySelector('.station-exit-motion');return v?.dataset.phase==='engine'&&v.currentTime>1;},null,{timeout:6000});
 await p.evaluate(()=>window.scrollTo({top:70,behavior:'instant'}));
 await p.waitForFunction(()=>document.querySelector('.station-exit-motion')?.classList.contains('is-engine-peek'),null,{timeout:6000});
 assert.equal(await video.evaluate(v=>v.paused),true);
 await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 await p.waitForFunction(()=>!document.querySelector('.station-exit-motion'));
 const count=p.locator('.station-count');assert.equal(await count.innerText(),'01 / 08');
 assert.equal(await p.getByRole('button',{name:'Capó',exact:true}).isVisible(),true);
 await p.getByRole('button',{name:'Vehículo siguiente'}).click();
 await p.evaluate(()=>window.scrollTo({top:252,behavior:'instant'}));
 assert.equal(await count.innerText(),'02 / 08');assert.equal(await video.count(),0);
}
assert.deepEqual(errors,[]);
console.log('OK scrub '+(reduce?'reduced motion without media':'forward, reverse, first car only, no autoplay'));
await c.close();}
await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
