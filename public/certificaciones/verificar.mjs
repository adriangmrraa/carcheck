const CODE = /^CC-[A-F0-9]{24}$/;
const MODALITY = Object.freeze({presencial:'Presencial', online:'Online', mixta:'Mixta'});
const durationFormatter = new Intl.NumberFormat('es-AR',{maximumFractionDigits:2});
const dateFormatter = new Intl.DateTimeFormat('es-AR',{dateStyle:'long',timeZone:'UTC'});
export function normalizeCode(input) {
  if(typeof input!=='string')return null;
  const code=input.trim().toUpperCase();
  return CODE.test(code)?code:null;
}
function short(value) {
  return typeof value==='string' && value.trim().length>0 && value.length<=200 &&
    !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value) ? value.trim():null;
}
function isoDay(s) {
  if(typeof s!=='string'||!/^\d{4}-\d\d-\d\d$/.test(s))return null;
  const t=Date.parse(s+'T00:00:00.000Z');
  return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s ? s:null;
}
export function projectRecord(record,code) {
  if(!record||record.version!==1||!CODE.test(code)||record.code!==code)return null;
  if(record.status==='revoked')return Object.freeze({code,status:'revoked'});
  if(!['valid','demo'].includes(record.status))return null;
  const title=short(record.title),holderName=short(record.holderName),issuedDate=isoDay(record.issuedDate);
  if(!title||!holderName||!issuedDate)return null;
  const hours=typeof record.hours==='number' && Number.isFinite(record.hours) && record.hours>0 && record.hours<=10000 ? record.hours:null;
  if(hours===null || !Object.hasOwn(MODALITY,record.modality))return null;
  if(record.endorsedBy!==undefined &&
      (record.status!=='valid'||![record.endorsedBy,record.signerName,record.coSignerName,record.signerRole,record.coSignerRole].every(short)))return null;
  const modules=record.modules===undefined?[]:record.modules;
  if(!Array.isArray(modules)||modules.length>4||modules.some(item=>!short(item)))return null;
  return Object.freeze({code,status:record.status,title,holderName,issuedDate,hours,modules:Object.freeze(modules.map(short)),
    modality:MODALITY[record.modality], signerName:short(record.signerName), coSignerName:short(record.coSignerName),
    signerRole:short(record.signerRole), coSignerRole:short(record.coSignerRole), endorsedBy:short(record.endorsedBy),
    sealLabel:short(record.sealLabel), endorsementBadgeLabel:short(record.endorsementBadgeLabel), pdfUrl: typeof record.pdfUrl==='string'?record.pdfUrl:null});
}
export function safePdf(candidate,dir) {
  if(typeof candidate!=='string'||candidate.length>512||candidate.includes('\\'))return null;
  try {
    const source=new URL(candidate,dir),base=new URL(dir);
    const name=source.pathname.slice(base.pathname.length);
    if(source.origin!==base.origin||source.username||source.password||source.search||source.hash||
       !source.pathname.startsWith(base.pathname)||!/^[A-Za-z0-9._-]+\.pdf$/i.test(name))return null;
    return source.href;
  } catch{return null;}
}
const root = new URL('./',import.meta.url);
const siteBase = new URL('../',root);
async function findRecord(code,signal) {
  const target=new URL(code+'/record.json',root);
  const response=await fetch(target,{cache:'no-store',credentials:'same-origin',redirect:'error',signal});
  if(response.status===404||response.status===410)return null;
  if(!response.ok)throw new Error('unavailable');
  return projectRecord(await response.json(),code);
}
export function shareLinks(code,origin){
  if(!CODE.test(code))return null;
  const url=new URL('certificaciones/'+code+'/',new URL('./',origin.endsWith('/')?origin:origin+'/')).href;
  const body='Verificá el certificado de CAR CHECK: '+url;
  return {whatsapp:'https://wa.me/?text='+encodeURIComponent(body),email:'mailto:?subject='+encodeURIComponent('Certificación CAR CHECK')+'&body='+encodeURIComponent(body)};
}
function state(el,value,msg){el.dataset.state=value;el.textContent=msg;}
export function projectCourses(record,origin) {
  if(record?.version!==1||!Array.isArray(record.courses)||record.courses.length<1||record.courses.length>200)return null;
  const ids=new Set();
  const result=[];
  for(const course of record.courses){
    const id=short(course?.id), title=short(course?.title);
    if(!id||!title||ids.has(id)||typeof course.href!=='string')return null;
    let target;
    try{
      const base=new URL(origin.endsWith('/')?origin:origin+'/');
      if(!/^\/(?:capacitacion|cursos)\/?(?:#[A-Za-z0-9_-]+)?$/.test(course.href))return null;
      target=new URL(course.href.slice(1),base);
      if(target.origin!==base.origin||target.username||target.password||target.search||
        !['capacitacion/','capacitacion','cursos/','cursos'].map(path=>new URL(path,base).pathname).includes(target.pathname))return null;
    }catch{return null;}
    ids.add(id);
    result.push({id,title,href:target.href,certifiable:course.certifiable===true,
      modality:typeof course.modality==='string' && Object.hasOwn(MODALITY,course.modality) ? MODALITY[course.modality]:null,
      hours:typeof course.hours==='number'&&Number.isFinite(course.hours)&&course.hours>0&&course.hours<=10000?course.hours:null});
  }
  return result;
}
async function catalog(){
  const list=document.getElementById('course-catalog');
  if(!list)return;
  try{
    const response=await fetch(new URL('courses.json',root),{credentials:'same-origin',redirect:'error'});
    if(!response.ok)return;
    const courses=projectCourses(await response.json(),siteBase.href);
    if(!courses)return;
    const frag=document.createDocumentFragment();
    for(const [i,course] of courses.entries()){
      const item=document.createElement('li'),anchor=document.createElement('a'),no=document.createElement('b'),description=document.createElement('span'),title=document.createElement('strong'),attr=document.createElement('span'),arrow=document.createElement('i');
      anchor.href=course.href;
      no.setAttribute('aria-hidden','true');no.textContent=String(i+1).padStart(2,'0');
      title.textContent=course.title;
      attr.textContent=(course.modality ? course.modality + ' · ': '')+(course.hours===null?'Carga horaria: a confirmar':durationFormatter.format(course.hours)+' h');
      arrow.setAttribute('aria-hidden','true');arrow.textContent='↗';
      description.append(title,attr);anchor.append(no,description,arrow);item.append(anchor);frag.append(item);
    }
    list.replaceChildren(frag);
  }catch{/* Keep the static official links on a transport error. */}
}
function page() {
  void catalog();
  const form=document.getElementById('lookup');
  if(form) {
    form.hidden=false;
    const input=document.getElementById('codigo'),msg=document.getElementById('lookup-status'),button=document.getElementById('buscar');
    let busy=null;
    input.addEventListener('input',()=>{
      busy?.abort();busy=null;button.disabled=false;
      input.removeAttribute('aria-invalid');state(msg,'','');
    });
    form.addEventListener('submit',async e=>{
      e.preventDefault();busy?.abort();
      const code=normalizeCode(input.value);
      if(!code){input.setAttribute('aria-invalid','true');state(msg,'error','Revisá el formato del código.');input.focus();return;}
      input.removeAttribute('aria-invalid');
      const request=new AbortController();busy=request;button.disabled=true;state(msg,'wait','Verificando el código…');
      try {
        const record=await findRecord(code,request.signal);
        if(busy!==request)return;
        if(!record){state(msg,'error','No encontramos un certificado para ese código. Revisalo y volvé a intentar.');return;}
        location.assign(new URL(code+'/',root).href);
      } catch {
        if(busy===request&&!request.signal.aborted)state(msg,'error','No pudimos verificarlo ahora. Volvé a intentar.');
      } finally {if(busy===request){busy=null;button.disabled=false;}}
    });
  }
  const msg=document.getElementById('record-status');
  if(!msg)return;
  const directory=location.pathname.split('/').filter(Boolean);
  if(directory.at(-1)==='index.html')directory.pop();
  const code=normalizeCode(directory.at(-1));
  if(!code||directory.at(-2)!=='certificaciones'){state(msg,'error','Código no encontrado.');return;}
  state(msg,'wait','Verificando el código…');
  const panel=document.getElementById('record-valid'),pdf=document.getElementById('record-pdf');
  const whatsapp=document.getElementById('record-whatsapp'),mail=document.getElementById('record-mail');
  let generation=0;
  async function refresh(){
    const key=++generation;
    panel.hidden=true;pdf.hidden=true;pdf.removeAttribute('href');
    whatsapp.removeAttribute('href');mail.removeAttribute('href');
    document.getElementById('record-course').textContent='';
    document.getElementById('record-meta').replaceChildren();
    try {
      const record=await findRecord(code);
      if(key!==generation)return;
      if(!record){state(msg,'error','No encontramos un certificado para ese código.');return;}
      if(record.status==='revoked'){state(msg,'revoked','Este certificado ya no está vigente.');return;}
      state(msg,record.status==='demo'?'demo':'valid',record.status==='demo'?'DEMO · Sin validez oficial':'Certificado vigente');
      document.getElementById('record-course').textContent=record.title;
      const meta=document.getElementById('record-meta');
      const items=[['Titular',record.holderName],['Fecha de emisión',dateFormatter.format(new Date(record.issuedDate+'T00:00:00.000Z'))],['Código',record.code]];
      if(record.hours!==null)items.push(['Carga horaria',durationFormatter.format(record.hours)+' h']);
      if(record.modality)items.push(['Modalidad',record.modality]);
      if(record.modules.length)items.push(['Temario',record.modules.map((module,i)=>String(i+1)+'. '+module).join(' · ')]);
      if(record.status==='valid'&&record.signerName)items.push([record.signerRole||'Responsable',record.signerName]);
      if(record.status==='valid'&&record.coSignerName)items.push([record.coSignerRole||'Segundo firmante',record.coSignerName]);
      if(record.status==='valid'&&record.endorsedBy)items.push(['Homologación',record.endorsedBy]);
      if(record.status==='valid'&&record.endorsedBy&&record.endorsementBadgeLabel)items.push(['Insignia de aval',record.endorsementBadgeLabel]);
      if(record.status==='valid'&&record.sealLabel)items.push(['Sello',record.sealLabel]);
      if(record.status==='demo')items.push(['Alcance','Datos ficticios. No acredita participación ni carga horaria.']);
      for(const [label,value] of items){
        const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
        dt.textContent=label;dd.textContent=value;row.append(dt,dd);meta.append(row);
      }
      // Legacy issued records store a root-relative URL. Only the exact
      // matching certificate file can be rebased to a project-subpath host.
      const pdfCandidate=record.pdfUrl==='/certificaciones/'+code+'/certificado.pdf'
        ? 'certificado.pdf':record.pdfUrl;
      const href=safePdf(pdfCandidate,new URL(code+'/',root));
      if(href){pdf.href=href;pdf.hidden=false;}
      const share=shareLinks(record.code,siteBase.href);
      whatsapp.href=share.whatsapp;mail.href=share.email;
      panel.hidden=false;
    } catch {if(key===generation)state(msg,'error','No pudimos verificarlo ahora. Recargá para volver a intentar.');}
  }
  window.addEventListener('pageshow',event=>{if(event.persisted){state(msg,'wait','Verificando el código…');void refresh();}});
  void refresh();
}
if(typeof document!=='undefined')page();
