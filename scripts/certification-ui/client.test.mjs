import assert from 'node:assert/strict';
import {test} from 'node:test';
import {normalizeCode,projectRecord,safePdf,projectCourses,shareLinks} from '../../public/certificaciones/verificar.mjs';
const code='CC-79D07A4CBB578E3CF034BE5C';
const directory='https://carcheck.example/certificaciones/'+code+'/';
test('only exact certificate code shape, accepting paste with harmless case/outer spaces',()=>{
  assert.equal(normalizeCode(' '+code.toLowerCase()+' '),code);
  for(const raw of ['test','AA'+code,code+'/','CC- <svg onload=alert(1)>',null])assert.equal(normalizeCode(raw),null);
});
test('invalid and wrong-code data fail closed; revoked returns no holder or PDF',()=>{
  assert.equal(projectRecord({code:'CC-wrong',status:'valid'},code),null);
  assert.equal(projectRecord({version:1,code,status:'valid',title:'Curso',holderName:'Titular de prueba',issuedDate:'2028-02-31'},code),null);
  assert.deepEqual(projectRecord({version:1,code,status:'revoked',holderName:'Titular de prueba',pdfUrl:'./certificado.pdf'},code),{code,status:'revoked'});
});
test('valid public payload requires approved hours and modality, but not signature',()=>{
  const view=projectRecord({version:1,code,status:'valid',title:'Curso',holderName:'Titular de prueba',issuedDate:'2028-02-29',hours:2.5,modality:'presencial',contactEmail:'test@example.invalid'},code);
  assert.equal(view.hours,2.5);
  assert.equal(view.modality,'Presencial');
  assert.equal(projectRecord({version:1,code,status:'valid',title:'Curso',holderName:'Persona de prueba',issuedDate:'2028-02-29'},code),null);
  assert.equal(view.signerName,null);
  assert.equal(Object.hasOwn(view,'contactEmail'),false);
});
test('PDF URL must be a same-origin PDF sibling of the exact code route',()=>{
  assert.equal(safePdf('certificado.pdf',directory),directory+'certificado.pdf');
  for(const raw of ['https://else.example/x.pdf','javascript:alert(1)','../external.pdf','certificado.pdf?key=x','file%2FPDF.pdf','sub/extra.pdf'])assert.equal(safePdf(raw,directory),null);
});
test('catalog loads only official route shapes with explicit numeric hours or no value',()=>{
  const courses=Array.from({length:4},(_,i)=>({id:'curso-'+i,title:'Curso '+i,href:'/cursos/#launch',hours:null,modality:null}));
  assert.equal(projectCourses({version:1,courses},'https://carcheck.example')[3].hours,null);
  assert.equal(projectCourses({version:1,courses:[...courses,{...courses[0],id:'nuevo'}]},'https://carcheck.example').length,5);
  assert.equal(projectCourses({version:1,courses:[{...courses[0],href:'https://else.example/cursos/'},...courses.slice(1)]},'https://carcheck.example'),null);
});
test('share action preloads only verification URL, never holder name or recipient',()=>{
  const links=shareLinks(code,'https://carcheck.example');
  for(const href of [links.whatsapp,links.email])assert.ok(decodeURIComponent(href).includes(directory));
  assert.ok(links.whatsapp.startsWith('https://wa.me/?'));
  assert.ok(links.email.startsWith('mailto:?'));
  assert.equal(shareLinks('bad','https://carcheck.example'),null);
});

test('demo can be found but never normalizes to issued',()=>{
  const actual='CC-DE0000000000000000000001';
  const view=projectRecord({version:1,code:actual,status:'demo',title:'Inyección electrónica general',holderName:'Persona de Prueba',issuedDate:'2026-12-12',hours:2,modality:'presencial'},actual);
  assert.equal(view.status,'demo');
});
