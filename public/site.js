'use strict';
// Add verified international business digits here only after owner confirms the publication.
const businessWhatsApp = '';
const menu=document.querySelector('#menu'), toggle=document.querySelector('.nav-toggle'), form=document.querySelector('#interest');
const fb=document.querySelector('#feedback'), out=document.querySelector('#output'), msg=document.querySelector('#message'), wa=document.querySelector('#whatsapp');
function navigation(open){menu.classList.toggle('open',open);toggle.setAttribute('aria-expanded',String(open));}
toggle.addEventListener('click',()=>navigation(toggle.getAttribute('aria-expanded')!=='true'));
menu.addEventListener('click',e=>{if(e.target.closest('a'))navigation(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape')navigation(false);});
document.querySelectorAll('[data-service]').forEach(link=>link.addEventListener('click',()=>{form.service.value=link.dataset.service;}));
form.addEventListener('submit',e=>{e.preventDefault();if(!form.reportValidity())return;
 const data=new FormData(form), line=(k)=>String(data.get(k)||'').trim();
 const s=['Hola, equipo de CAR CHECK. Quiero consultar por '+line('service').toLowerCase()+'.','Localidad: '+line('city'),line('equipment')?'Equipo: '+line('equipment'):null,line('need')?'Quiero resolver: '+line('need'):null].filter(Boolean).join('\n');
 msg.value=s;out.hidden=false;fb.textContent='Mensaje preparado. No se envió.';
 if(/^\d{8,15}$/.test(businessWhatsApp)){wa.href='https://wa.me/'+businessWhatsApp+'?text='+encodeURIComponent(s);wa.hidden=false;}
});
document.querySelector('#copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(msg.value);fb.textContent='Mensaje copiado.';}catch{msg.focus();msg.select();fb.textContent='Seleccioné el mensaje para copiarlo.';}});
