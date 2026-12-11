'use strict';
// Add verified international business digits here only after owner confirms the publication.
const businessWhatsApp = '';
const menu=document.querySelector('#menu'), toggle=document.querySelector('.nav-toggle'), form=document.querySelector('#interest');
const fb=document.querySelector('#feedback'), out=document.querySelector('#output'), msg=document.querySelector('#message'), wa=document.querySelector('#whatsapp');
function navigation(open){menu.classList.toggle('open',open);toggle.setAttribute('aria-expanded',String(open));}
if(menu && toggle){
 toggle.addEventListener('click',()=>navigation(toggle.getAttribute('aria-expanded')!=='true'));
 menu.addEventListener('click',e=>{if(e.target.closest('a'))navigation(false);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')navigation(false);});
}
const sevenDrawer=document.getElementById('seven-menu'), sevenDrawerTrigger=document.querySelector('.seven-menu-open');
if(sevenDrawer && sevenDrawerTrigger && typeof sevenDrawer.showModal==='function'){
 sevenDrawerTrigger.addEventListener('click',()=>{
  if(sevenDrawer.open)return;
  sevenDrawer.showModal();
  sevenDrawerTrigger.setAttribute('aria-expanded','true');
 });
 sevenDrawer.addEventListener('close',()=>sevenDrawerTrigger.setAttribute('aria-expanded','false'));
 sevenDrawer.addEventListener('click',e=>{
  if(e.target.closest('.seven-menu-close, a')){sevenDrawer.close();return;}
  if(e.target!==sevenDrawer)return;
  const {left,right,top,bottom}=sevenDrawer.getBoundingClientRect();
  if(e.clientX<left || e.clientX>right || e.clientY<top || e.clientY>bottom)sevenDrawer.close();
 });
}
document.querySelectorAll('[data-service]').forEach(link=>link.addEventListener('click',()=>{form.service.value=link.dataset.service;}));
form.addEventListener('submit',e=>{e.preventDefault();if(!form.reportValidity())return;
 const data=new FormData(form), line=(k)=>String(data.get(k)||'').trim();
 const s=['Hola, equipo de CAR CHECK. Quiero consultar por '+line('service').toLowerCase()+'.','Localidad: '+line('city'),line('equipment')?'Equipo: '+line('equipment'):null,line('need')?'Quiero resolver: '+line('need'):null].filter(Boolean).join('\n');
 msg.value=s;out.hidden=false;fb.textContent='Mensaje preparado. No se envió.';
 if(/^\d{8,15}$/.test(businessWhatsApp)){wa.href='https://wa.me/'+businessWhatsApp+'?text='+encodeURIComponent(s);wa.hidden=false;}
});
document.querySelector('#copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(msg.value);fb.textContent='Mensaje copiado.';}catch{msg.focus();msg.select();fb.textContent='Seleccioné el mensaje para copiarlo.';}});

// UI motion is optional. Layout, copy and actions never depend on it.
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const precisePointer=window.matchMedia('(hover: hover) and (pointer: fine)');
const hero=document.querySelector('.hero');
let frame=0, pointer=null, bounds=null;
const clamp=(amount,min,max)=>Math.max(min,Math.min(max,amount));
function clearHeroLight(){
 if(frame)cancelAnimationFrame(frame); frame=0; pointer=null; bounds=null;
 hero.classList.remove('responding');
}
function paintHeroLight(){
 frame=0;
 if(!pointer||!bounds||!bounds.width||!bounds.height)return;
 const [clientX,clientY]=pointer;
 hero.style.setProperty('--cursor-x',clamp((clientX-bounds.left)/bounds.width*100,0,100)+'%');
 hero.style.setProperty('--cursor-y',clamp((clientY-bounds.top)/bounds.height*100,0,100)+'%');
 hero.classList.add('responding');
}
hero.addEventListener('pointerenter',event=>{
 if(!precisePointer.matches||reducedMotion.matches||event.pointerType!=='mouse')return;
 bounds=hero.getBoundingClientRect();
});
hero.addEventListener('pointermove',event=>{
 if(!precisePointer.matches||reducedMotion.matches||event.pointerType!=='mouse')return;
 if(!bounds)bounds=hero.getBoundingClientRect();
 pointer=[event.clientX,event.clientY];
 if(!frame)frame=requestAnimationFrame(paintHeroLight);
},{passive:true});
hero.addEventListener('pointerleave',clearHeroLight);
window.addEventListener('scroll',clearHeroLight,{passive:true});
window.addEventListener('resize',clearHeroLight,{passive:true});
precisePointer.addEventListener('change',clearHeroLight);
const entrants=[];
let revealObserver=null;
function clearRevealMotion(){
 if(revealObserver)revealObserver.disconnect();
 revealObserver=null;
 for(const animation of entrants.splice(0))animation.cancel();
}
function fadeInOnScroll(){
 if(reducedMotion.matches||revealObserver||!('IntersectionObserver' in window)||typeof Element.prototype.animate!=='function')return;
 const groups=document.querySelectorAll('[data-reveal-group]');
 revealObserver=new IntersectionObserver(entries=>{
   for(const entry of entries){
     if(!entry.isIntersecting)continue;
     const item=entry.target;
     revealObserver.unobserve(item);
     if(item.dataset.revealed==='true'||item.matches(':focus-within'))continue;
     item.dataset.revealed='true';
     const animation=item.animate(
       [{opacity:.55,transform:'translateY(13px)'},{opacity:1,transform:'translateY(0)'}],
       {duration:400,delay:Number(item.dataset.revealDelay||0),easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'}
     );
     entrants.push(animation);
     animation.addEventListener('finish',()=>{
       const index=entrants.indexOf(animation);if(index>=0)entrants.splice(index,1);
     },{once:true});
   }
 },{threshold:.14});
 for(const group of groups){
   [...group.children].forEach((item,index)=>{
     if(item.matches('h2,.eyebrow'))return;
     item.dataset.revealDelay=String(Math.min(index,3)*45);
     revealObserver.observe(item);
   });
 }
}
reducedMotion.addEventListener('change',()=>{
 clearHeroLight();
 if(reducedMotion.matches)clearRevealMotion();else fadeInOnScroll();
});
fadeInOnScroll();
