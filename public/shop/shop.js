(() => {
'use strict';
const qs=s=>document.querySelector(s), box=qs('.viewport'), track=qs('.track');
const q=qs('#q'), category=qs('#category'), brand=qs('#brand'), sort=qs('#sort'), grid=qs('#products'), results=qs('#results');
const prev=qs('#prev'),next=qs('#next'),motion=matchMedia('(prefers-reduced-motion: reduce)');
const fmt=new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS'});
const soft=s=>String(s).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const shopBase=new URL('.',document.currentScript.src);
const whatsapp=qs('[data-shop-whatsapp]').href;
function askAbout(product){
 const link=new URL(whatsapp);
 link.searchParams.set('text', 'Hola, equipo de CAR CHECK. Quiero consultar por disponibilidad y compatibilidad de '+product.name+'.');
 return link.href;
}
const base=new URL('media/',shopBase).href;
const fallbackArt=p=>base+({pack:'pack',tablet:'scanner',hand:'hand',dongle:'interface'}[p.kind]||'scanner')+'.webp';
const label=(tag,value,cls)=>{const node=document.createElement(tag);node.textContent=value||'';if(cls)node.className=cls;return node;};
const money=p=>fmt.format(p.priceCents/100)+' ARS';
let items=[],featured=[],productImages={},current=-1,tickId=0;
const photoKind=p=>{
 const asset=Object.hasOwn(productImages,p.id)?productImages[p.id]:null;
 return asset&&/^products\/[a-z0-9-]+\.webp$/.test(asset.file)?asset:null;
};
const imageCaption=(p,asset)=>{
 if(asset?.kind==='ai-generated')return 'Imagen generada';
 if(asset?.kind==='photo-approved')return 'Foto del producto';
 return p.kind==='pack'?'Portada del pack':'Ilustración';
};
const hasFeaturedImage=asset=>asset?.kind==='ai-generated'||asset?.kind==='pack-cover';
function active(){
 const i=Math.max(0,Math.min(featured.length-1,Math.round(box.scrollLeft/Math.max(1,box.clientWidth))));
 if(i===current||!featured[i])return;
 current=i;const p=featured[i];
 qs('#feat-category').textContent=p.category.toUpperCase();qs('#feat-name').textContent=p.name;
 qs('#feat-price').textContent=money(p);qs('#feat-link').href='#p-'+p.id;qs('#feat-link').textContent='Ver ficha';
 qs('#feat-image-kind').textContent=imageCaption(p,track.children[i]?.classList.contains('has-generated-art')?photoKind(p):null);
 qs('#slide-num').textContent=`${i+1} / ${featured.length}`;prev.disabled=i===0;next.disabled=i===featured.length-1;
}
function jump(i){
 const n=Math.max(0,Math.min(featured.length-1,i));box.scrollTo({left:n*box.clientWidth,behavior:motion.matches?'instant':'smooth'});
}
function filter(){
 const needle=soft(q.value).trim();
 let matches=items.filter(p=>(!category.value||p.category===category.value)&&(!brand.value||p.brand===brand.value)&&(!needle||soft(p.name+' '+p.brand+' '+p.category).includes(needle)));
 if(sort.value)matches.sort((a,b)=>(sort.value==='asc'?1:-1)*(a.priceCents-b.priceCents));
 const frag=document.createDocumentFragment();
 for(const p of matches){
  const card=label('article','','product');card.id='p-'+p.id;
  const visual=label('div','','visual'), im=label('img'), caption=label('span','Ilustración');
  const asset=photoKind(p);
  if(asset){
   visual.classList.add('has-product-image');
   im.width=720;im.height=460;
   caption.textContent=imageCaption(p,asset);
   im.addEventListener('error',()=>{
    visual.classList.remove('has-product-image');
    caption.textContent='Ilustración de referencia';
    im.src=fallbackArt(p);
   },{once:true});
   im.src=new URL(asset.file,base).href;
  }else{
   im.src=fallbackArt(p);caption.textContent='Ilustración de referencia';
  }
  im.alt='';im.loading='lazy';im.decoding='async';visual.append(im,caption);
  const info=label('div','','info'),a=label('a','Consultar disponibilidad','action');a.href=askAbout(p);a.setAttribute('aria-label','Consultar disponibilidad de '+p.name+' por WhatsApp');
  info.append(label('p',p.brand+' / '+p.category,'kicker'),label('h3',p.name),label('p',p.summary,'summary'),label('p',money(p),'price'),a);
  card.append(visual,info);frag.append(card);
 }
 grid.replaceChildren(frag);
 results.textContent=matches.length?`${matches.length} ${matches.length===1?'resultado':'resultados'}`:'No encontramos coincidencias. Probá con otra marca o borrá un filtro.';
}
function vertical(){
 tickId=0;if(motion.matches){track.querySelectorAll('.bay').forEach(b=>b.removeAttribute('style'));return;}
 const h=qs('.hero'),root=qs('.runway');
 const p=Math.max(0,Math.min(1,-root.getBoundingClientRect().top/Math.max(1,root.offsetHeight-h.offsetHeight)));
 const zoom=1+.12*Math.min(1,p/.55);
 for(const [i,bay] of [...track.children].entries()){
  const x=Math.max(0,(p-.18)/.82);const dir=i%2===0?-1:1;
  bay.style.setProperty('--device-x',`${dir*x*x*box.clientWidth*(.76+(i%3)*.12)}px`);
  bay.style.setProperty('--device-zoom',zoom.toFixed(3));
  bay.style.setProperty('--device-opacity',String(Math.min(1,(1-p)*6)));
 }
 track.dataset.progress=p.toFixed(3);
}
function onVertical(){if(!tickId)tickId=requestAnimationFrame(vertical);}
function options(select,values){for(const v of [...new Set(values)].sort((a,b)=>a.localeCompare(b,'es')))select.add(new Option(v,v));}
async function init(){
 try{
  const [r,media]=await Promise.all([
   fetch(new URL('catalog.json',shopBase)),
   fetch(new URL('product-images.json',shopBase)).then(response=>response.ok?response.json():null).catch(()=>null)
  ]);
  if(!r.ok)throw Error('No disponible');
  const data=await r.json();
  productImages=media?.schema===1&&typeof media.images==='object'&&media.images?media.images:{};
  items=data.items.filter(p=>p.currency==='ARS'&&Number.isSafeInteger(p.priceCents)&&p.priceCents>0);
  featured=data.featured.map(id=>items.find(x=>x.id===id)).filter(Boolean);
  for(const [i,p] of featured.entries()){
   const bay=label('div','','bay');bay.setAttribute('role','group');bay.setAttribute('aria-label',`${i+1} de ${featured.length}: ${p.name}`);
   const im=label('img','','device'), asset=photoKind(p), fallback=base+'box-'+(i+1)+'.webp';
   if(hasFeaturedImage(asset)){
    bay.classList.add('has-generated-art');
    im.addEventListener('error',()=>{
     bay.classList.remove('has-generated-art');
     if(current===i)qs('#feat-image-kind').textContent=imageCaption(p,null);
     im.src=fallback;
    },{once:true});
   }
   im.alt='';im.decoding='async';im.loading=i===0?'eager':'lazy';
   if(i===0)im.fetchPriority='high';
   im.src=hasFeaturedImage(asset)?new URL(asset.file,base).href:fallback;
   bay.append(im);track.append(bay);
  }
  options(category,items.map(p=>p.category));options(brand,items.map(p=>p.brand));
  filter();active();onVertical();
 }catch(e){results.textContent='No pudimos cargar el catálogo. Volvé a intentar o escribinos por WhatsApp.';}
}
let gesture=null;
box.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return;
 gesture={id:e.pointerId,x:e.clientX,y:e.clientY,left:box.scrollLeft,slot:Math.round(box.scrollLeft/box.clientWidth),horizontal:false};
},{passive:true});
box.addEventListener('pointermove',e=>{
 if(!gesture||gesture.id!==e.pointerId)return;
 const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
 if(!gesture.horizontal){
  if(Math.abs(dy)>16&&Math.abs(dy)>Math.abs(dx)){gesture=null;return;}
  if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.3)return;
  gesture.horizontal=true;box.classList.add('is-dragging');box.setPointerCapture(e.pointerId);
 }
 box.scrollLeft=gesture.left-dx;
},{passive:true});
function release(e,cancelled=false){
 if(!gesture||gesture.id!==e.pointerId)return;
 const g=gesture;gesture=null;
 if(!g.horizontal)return;
 box.classList.remove('is-dragging');
 const dx=e.clientX-g.x;
 const dest=g.slot+(!cancelled&&Math.abs(dx)>Math.min(60,box.clientWidth*.18)?(dx<0?1:-1):0);
 jump(dest);
}
box.addEventListener('pointerup',release,{passive:true});
box.addEventListener('pointercancel',e=>release(e,true),{passive:true});
box.addEventListener('lostpointercapture',e=>{if(e.target===box)release(e,true);},{passive:true});
box.addEventListener('scroll',active,{passive:true});
prev.addEventListener('click',()=>jump(current-1));next.addEventListener('click',()=>jump(current+1));
box.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();jump(current+(e.key==='ArrowLeft'?-1:1));}});
qs('.filters').addEventListener('submit',e=>e.preventDefault());
q.addEventListener('input',filter);[category,brand,sort].forEach(x=>x.addEventListener('change',filter));
qs('#feat-link').addEventListener('click',()=>{q.value=category.value=brand.value='';filter();});
window.addEventListener('scroll',onVertical,{passive:true});window.addEventListener('resize',()=>{if(current>=0)box.scrollLeft=current*box.clientWidth;onVertical();},{passive:true});
motion.addEventListener('change',onVertical);
init();
})();
