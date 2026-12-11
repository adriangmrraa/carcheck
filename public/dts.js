(() => {
'use strict';
const sae='https://saemobilus.sae.org/standards/j2012_202509-diagnostic-trouble-code-definitions';
const ford='https://www.fordservicecontent.com/Ford_Content/catalog/motorcraft/OBD_System_Operation_Update.pdf';
const fordDiesel='https://www.fordservicecontent.com/Ford_Content/catalog/motorcraft/DOBDSM803.pdf#page=19';
const gm='https://gsitlc.ext.gm.com/gmspo/mode6/pdf/';
const O2=gm+'2013/13OBDG05A%20Engine%20Diagnostics.pdf#page=114';
const MIL=gm+'2013/13OBDG01%20Engine%20Diagnostics.pdf#page=167';
const AIR=gm+'2023/23OBDG06A.pdf#page=45';
// Explanations are original summaries, not an OEM table or a copy of the SAE annex.
const families={
 maf:['Sobre el conducto de admisión, después del filtro de aire, si el motor usa caudalímetro.','Leé masa de aire en datos en vivo y contrastá la tendencia con la carga y RPM. Si se mide en el conector, identificá primero si el sensor entrega tensión, frecuencia o una señal digital.',['Aire filtrado','MAF','ECU']],
 map:['En el múltiple de admisión o conectado a él. En motores turbo puede haber sensores adicionales en los conductos de carga.','Con contacto puesto y motor apagado compará el MAP con la presión barométrica, si el escáner muestra ambos datos. Contrastá con el manual antes de medir terminales.',['Admisión','MAP','ECU']],
 iat:['En el paso de aire de admisión; puede estar integrado en el MAF o MAP.','Con el motor frío después de varias horas, compará la temperatura de admisión con la ambiental. No apliques un voltaje externo para simular el sensor.',['Aire de entrada','IAT','ECU']],
 ect:['En un conducto de refrigerante del motor, cerca de la culata o de una carcasa de salida, según la versión.','Con motor frío compará temperatura de refrigerante y ambiente. Observá si el valor sube de forma coherente. No abras el circuito caliente.',['Refrigerante','ECT','ECU']],
 tps:['El sensor puede formar parte del cuerpo de mariposa; la pista del pedal está en el conjunto del acelerador.','Usá los porcentajes de posición en datos en vivo y comprobá una transición sin saltos. El código y el manual identifican qué pista controla.',['Pedal/mariposa','Posición A','ECU']],
 o2:['En el escape, antes o después del catalizador, según banco y número de sensor.','Identificá si es una sonda convencional o de banda ancha. Una lectura de banda ancha no se interpreta igual que la tensión de una sonda convencional. Compará la señal con la del manual y revisá su arnés en frío.',['Gases de escape','Sonda O₂','ECU']],
 mixture:['Es una condición del banco 1, no una pieza: admisión, alimentación y escape pueden estar involucrados.','Guardá los datos congelados; compará correcciones corta y larga entre ralentí y carga si las condiciones son seguras. Buscá aire no medido y corroborá alimentación según el protocolo del vehículo.',['Aire y nafta','Combustión','Sonda / ECU']],
 pressure:['El sensor de presión normalmente se enrosca en el riel de combustible; su posición y acceso dependen de la versión.','Compará presión solicitada y medida en el escáner bajo las condiciones permitidas por el manual. No aflojes cañerías ni puentes terminales para probarlo.',['Bomba / riel','Sensor FRP','ECU']],
 injector:['En el cilindro indicado, montado hacia el puerto de admisión o la cámara según el sistema.','Registrá el DTC y revisá visualmente la ficha y el ramal con el vehículo quieto. No apliques 12 V al inyector ni abras el riel; el método y herramienta son específicos.',['ECU / driver','Inyector','Cilindro']],
 boost:['En la trayectoria del aire desde el compresor hasta la admisión; presión, conductos y control del turbo se revisan en conjunto.','En condiciones admitidas por el manual, compará presión objetivo y medida; no aumentes la carga para intentar reproducir una falla. Con motor frío, buscá manguitos flojos o dañados.',['Turbo','Sensor de presión','ECU']],
 misfire:['En el conjunto del motor o en el cilindro indicado. La numeración la define el fabricante.','Registrá los contadores de fallos y datos congelados. Diagnóstico diferencial: chispa, combustible, aire y compresión. Si el testigo parpadea, evitá cargar el motor y detenete en un lugar seguro.',['Cilindro','Variación de RPM','ECU']],
 ckp:['Frente a la rueda fónica del cigüeñal, cerca de la polea o del volante; algunas ruedas son internas.','Mirar RPM detectadas durante el arranque es un primer dato, no una prueba concluyente. El osciloscopio permite verificar la señal según el tipo de CKP y el patrón del fabricante.',['Rueda fónica','Sensor CKP','ECU']],
 cmp:['Sobre la culata, cerca de un extremo del árbol de levas o de su rueda de referencia.','Compará la sincronización indicada por el escáner y, si el manual lo pide, el patrón CMP frente al CKP con osciloscopio. No deduzcas un pinout por el número de cables.',['Árbol de levas','Sensor CMP','ECU']],
 coil:['En la bujía de cada cilindro o en un paquete de bobinas, según diseño. «A» se identifica en el manual.','Revisá la ficha y si hay otros códigos eléctricos. La comprobación de mando requiere el procedimiento y el equipo adecuados; no manipules la alta tensión con el motor en marcha.',['ECU / mando','Bobina','Bujía']],
 egr:['Entre el escape y la admisión, a veces junto a un enfriador. No todos los motores llevan una válvula externa.','Compará consigna de EGR y respuesta de posición, flujo o presión según el sistema. No anules EGR ni supongas que el flujo bajo siempre es la válvula.',['Escape','Paso de EGR','Admisión']],
 cat:['En el escape del banco 1; los sensores de comparación suelen ubicarse antes y después del catalizador.','Antes de condenar el catalizador, revisá códigos de mezcla y fallos de combustión y verificá que no haya fugas ni fallas de sondas. Usá los resultados del monitor si están disponibles.',['Sonda anterior','Catalizador','Sonda posterior']],
 evap:['Abarca tanque, tapa o cuello de carga, canister y válvulas de purga/venteo. La distribución depende del auto.','Revisá el cierre del cuello, si corresponde, y mangueras visibles. Para confirmar la pérdida se usa el procedimiento EVAP aprobado, sin humo improvisado ni presión no especificada.',['Tanque','Canister / válvulas','Admisión']],
 speed:['La velocidad puede venir de la transmisión o calcularse en el módulo ABS a partir de las ruedas.','Compará la velocidad informada por los módulos con el escáner. Un P0500 no identifica por sí solo qué sensor o enlace origina la señal.',['Sensor o ABS','Dato de velocidad','ECU']],
 mil:['El testigo de motor está en el tablero. La ECU puede mandarlo por un circuito dedicado o enviar la orden por red, según la arquitectura.','Probá si el testigo hace su autochequeo con contacto y consultá fallas de tablero y ECU. Si existe una prueba de actuador oficial, compará mando y respuesta; para un circuito dedicado usá el diagrama exacto antes de medir.',['ECU / orden','Cable o red','Testigo MIL']]
};
const entries=[
 ['P0100','Problema en el circuito del caudalímetro (MAF)','maf',131,'Buscá fallas del conector, alimentación o señal antes de reemplazar el caudalímetro.'],
 ['P0101','La lectura del caudalímetro queda fuera de lo esperado','maf',AIR,'Compará con la presión de admisión y revisá si hay fugas o restricciones de aire.'],
 ['P0102','Señal baja del caudalímetro (MAF)','maf',131,'Señal baja no significa automáticamente poco aire; revisá el ramal y sus condiciones de prueba.'],
 ['P0103','Señal alta del caudalímetro (MAF)','maf',131,'Observá si la señal queda alta de forma fija y comprobá el circuito según la versión.'],
 ['P0106','Lectura MAP/barométrica fuera de rango o poco coherente','map',82,'Revisá la consistencia de las lecturas antes de atribuirlo a un sensor dañado.'],
 ['P0112','Señal baja del sensor de temperatura de aire de admisión','iat',122,'Diferenciá una lectura eléctrica anormal de la temperatura real.'],
 ['P0113','Señal alta del sensor de temperatura de aire de admisión','iat',122,'Un conector abierto es una posibilidad en algunos diseños, no una confirmación.'],
 ['P0116','Lectura de temperatura de refrigerante fuera del comportamiento esperado','ect',fordDiesel,'Comprobá el comportamiento desde el arranque en frío y las condiciones registradas por la ECU.'],
 ['P0117','Señal baja del circuito de temperatura de refrigerante','ect',fordDiesel,'Una indicación alta de temperatura puede venir de la señal eléctrica; no ignores un recalentamiento real.'],
 ['P0118','Señal alta del circuito de temperatura de refrigerante','ect',fordDiesel,'Con el motor frío, inspeccioná primero ficha y cableado accesible.'],
 ['P0120','Falla en la pista A de posición del acelerador o la mariposa','tps',110,'No fuerces la mariposa electrónica ni presupongas que el problema es el pedal.'],
 ['P0130','Falla del circuito de sonda lambda: banco 1, sensor 1','o2',30,'El sensor 1 suele quedar antes del catalizador. Confirmá el banco por el cilindro 1.'],
 ['P0134','No se detecta actividad en la sonda lambda: banco 1, sensor 1','o2',31,'Revisá si hubo condiciones válidas para el monitor; contemplá temperatura, arnés y estado de la sonda.'],
 ['P0160','Sin actividad en la sonda lambda: banco 2, sensor 2','o2',O2,'Si el motor tiene una sola bancada, confirmá el código y el módulo que leyó el escáner antes de buscar una segunda sonda por este nombre.',
 'Con el escape frío, revisá fichas y ramal. Con datos en vivo y las condiciones que pide el manual, observá si la señal queda inmóvil y compará con otra sonda equivalente; no esperes la misma oscilación que en la sonda anterior. Considerá calentador, alimentación, masa y un circuito abierto antes de pedir una sonda.'],
 ['P0171','Mezcla demasiado pobre en el banco 1','mixture',18,'No indica que haya que cambiar la sonda: primero descartá aire no medido, presión insuficiente u otras causas.'],
 ['P0191','Señal de presión del riel fuera de rango o rendimiento esperado','pressure',129,'Contrastar objetivo contra dato medido ayuda a distinguir alimentación, medición y control; el código no identifica por sí solo cuál falla.'],
 ['P0201','Falla en el circuito del inyector del cilindro 1','injector',103,'Es una falla de circuito: no demuestra que el inyector esté tapado.'],
 ['P0234','Sobrepresión de carga del turbo o compresor','boost',91,'Causas posibles incluyen control de sobrealimentación incorrecto o una lectura errónea de presión.'],
 ['P0299','Presión de carga insuficiente del turbo o compresor','boost',91,'Revisá fugas y el control de carga antes de cambiar el turbo.'],
 ['P0300','Fallos de combustión aleatorios o en varios cilindros','misfire',5,'No equivale necesariamente a falla de bujías o bobinas.'],
 ['P0301','Fallo de combustión detectado en el cilindro 1','misfire',5,'Confirmá qué cilindro es el 1 y si la falla coincide con un código de inyector, bobina o mezcla.'],
 ['P0335','Falla en el circuito A del sensor de cigüeñal (CKP)','ckp',139,'Revisá si el escáner detecta RPM durante arranque y si hay fallas de sincronización asociadas.'],
 ['P0340','Falla en el circuito A del sensor de árbol de levas (CMP)','cmp',140,'Puede involucrar arnés, lectura de la rueda o el sensor; no diagnostica por sí solo la distribución.'],
 ['P0351','Falla en el circuito de mando de la bobina de encendido A','coil',141,'Confirmá qué cilindro corresponde a la bobina A en ese vehículo.'],
 ['P0401','La recirculación de gases de escape (EGR) no alcanza el flujo esperado','egr',59,'Una obstrucción o una medición de flujo incorrecta pueden dar el mismo código.'],
 ['P0420','Eficiencia del catalizador por debajo del umbral en el banco 1','cat',2,'El código no es un pedido de reemplazo: confirmá las condiciones del monitor.'],
 ['P0442','El control de vapores de combustible detectó una fuga pequeña','evap',7,'No indica el lugar de la fuga. Empezá por el cierre del tanque y las conexiones visibles.'],
 ['P0455','El control de vapores de combustible detectó una fuga grande','evap',7,'El circuito no retiene la prueba o no logra el vacío esperado en el sistema descrito por el fabricante.'],
 ['P0500','Falla en la señal de velocidad del vehículo','speed',162,'La señal puede originarse en distintos módulos. Identificá quién la emite antes de buscar una pieza.'],
 ['P0650','Falla en el control del testigo de avería del motor (MIL)','mil',MIL,'No es un sensor: el problema afecta al mando o a la confirmación del testigo «Check Engine».',
 'Registrá código, módulo y estado del testigo. Compará la orden MIL del escáner con lo que muestra el tablero. Si hay mando y no hay luz, investigá tablero, alimentación, masa o comunicación según el diagrama; no reemplaces la ECU por este código solo.']
];
const index=new Map(entries.map(entry=>[entry[0],entry]));
const examples=['P0650','P0160','P0335','P0340','P0101','P0299'];
const categories={P:'tren motriz',B:'carrocería',C:'chasis',U:'comunicación entre módulos'};
const create=(tag,value,className)=>{
 const n=document.createElement(tag);
 if(value!=null)n.textContent=value;
 if(className)n.className=className;
 return n;
};
const link=(url,text)=>{
 const a=create('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
};
const empty=(value='')=>value.trim().toUpperCase().replace(/\s+/g,'');
const launcher=create('button','DTS','carcheck-dts-open');
launcher.type='button';launcher.setAttribute('aria-label','DTS: buscar códigos de falla');
launcher.setAttribute('aria-haspopup','dialog');launcher.dataset.carcheckDts='';
const dialog=create('dialog',null,'carcheck-dts');
dialog.id='carcheck-dts';dialog.setAttribute('aria-labelledby','carcheck-dts-title');
const head=create('header',null,'carcheck-dts-header'), heading=create('div');
const title=create('h2','Buscador de códigos de falla');title.id='carcheck-dts-title';
heading.append(create('p','CAR CHECK / DTS','carcheck-dts-kicker'),title);
const close=create('button','×','carcheck-dts-close');close.type='button';close.setAttribute('aria-label','Cerrar buscador');
head.append(heading,close);
const main=create('div',null,'carcheck-dts-main');
const form=create('form');
const label=create('label','Código DTC','carcheck-dts-label');label.htmlFor='carcheck-dts-input';
const row=create('div',null,'carcheck-dts-query');
const field=create('input');field.type='search';field.id=label.htmlFor;field.maxLength=16;
field.placeholder='P0650';field.autocomplete='off';field.autocapitalize='characters';field.spellcheck=false;
field.setAttribute('aria-describedby','carcheck-dts-help');
const find=create('button','Buscar');find.type='submit';row.append(field,find);
const help=create('p','Pegá el código del escáner. Ejemplos: P0160, P0650 o P0650-00.','carcheck-dts-help');help.id='carcheck-dts-help';
form.append(label,row,help);
const suggest=create('div',null,'carcheck-dts-suggest');suggest.setAttribute('role','group');suggest.setAttribute('aria-label','Códigos sugeridos');
const result=create('section',null,'carcheck-dts-result');result.setAttribute('aria-live','polite');
const foot=create('footer');
foot.append(document.createTextNode(`Base inicial: ${entries.length} códigos genéricos de motor. P = tren motriz · B = carrocería · C = chasis · U = comunicaciones. Algunas definiciones dependen de la marca y del módulo. `),link(sae,'Alcance de SAE J2012 ↗'));
main.append(form,suggest,result,foot);dialog.append(head,main);document.body.append(launcher,dialog);
let returnFocus=null;
const graphic=labels=>{
 const fig=create('figure');
 const ns='http://www.w3.org/2000/svg';
 const make=(name,attrs,value)=>{
  const node=document.createElementNS(ns,name);
  for(const [key,v] of Object.entries(attrs))node.setAttribute(key,v);
  if(value)node.textContent=value;
  return node;
 };
 const svg=make('svg',{viewBox:'0 0 534 58',role:'img','aria-label':'Esquema funcional orientativo: '+labels.join(' → ')});
 labels.forEach((word,i)=>{
  const x=i*184;
  svg.append(make('rect',{x:x+1,y:6,width:164,height:43,rx:5,fill:i===1?'#51222d':'#22232c',stroke:i===1?'#ff8d91':'#675e6a'}));
  svg.append(make('text',{x:x+83,y:32,'text-anchor':'middle',fill:'#fff5f6','font-size':18,'font-family':'system-ui,sans-serif'},word));
  if(i<2)svg.append(make('path',{d:`M${x+168} 27h12m-4-4 4 4-4 4`,fill:'none',stroke:'#ff8d91','stroke-width':2}));
 });
 fig.append(svg,create('figcaption','Esquema funcional para entender el sistema, no plano eléctrico ni pinout.'));
 return fig;
};
function rows(fields){
 const dl=create('dl');
 fields.forEach(([key,value])=>dl.append(create('dt',key),create('dd',value)));
 return dl;
}
function show(value){
 const q=empty(value);
 const match=/^([PBCU][0-3][0-9A-F]{3})(?:[:-]([0-9A-F]{2}))?$/.exec(q);
 result.replaceChildren();
 if(!match){
  field.setAttribute('aria-invalid','true');
  result.append(create('h3','Revisá el código'),create('p','Usá una letra P, B, C o U y cuatro caracteres, como P0650. Si el escáner agrega un sufijo, pegalo como P0650-00.'));
  return;
 }
 field.removeAttribute('aria-invalid');
 const [,code,suffix]=match;
 const record=index.get(code);
 if(!record){
  result.append(create('p',`${code} / ${categories[code[0]]}`,'carcheck-dts-kicker'),create('h3','No está en la base verificada'),
   create('p','No deducimos el significado por el número. Para buscarlo en el manual correcto, anotá marca, modelo, año, motor y módulo que lo leyó, además del código completo con su sufijo si aparece.'));
  return;
 }
 const [,description,family,source,next,more]=record;
 const [location,check,labels]=families[family];
 const o2post=code==='P0160'?'En el escape del banco 2, después del catalizador en la configuración habitual. Buscá ese banco en el manual: no equivale siempre a un lado fijo.':location;
 const section=code==='P0160'?['Catalizador B2','Sonda B2S2','ECU']:labels;
 result.append(create('p',`${code} / ${categories[code[0]]}`,'carcheck-dts-kicker'),create('h3',description),
  ...(suffix?[create('p',`Dato del escáner: ${q}. Se muestra la definición base; el significado del sufijo ${suffix} depende del fabricante y del módulo.`,'carcheck-dts-help')]:[]),
  graphic(section),
  rows([['Dónde buscar',o2post],['Qué revisar',next],['Cómo comprobar',more||check]]),
  create('p','Un código guía el diagnóstico: no confirma una pieza ni una reparación. Para pines, valores y procedimientos exactos, verificá el manual de marca, modelo, año, motor y módulo.','carcheck-dts-help'),
  link(typeof source==='number'?ford+'#page='+source:source,String(source).startsWith(gm)?'Monitor de referencia · GM ↗':'Monitor de referencia · Ford ↗'));
}
function choices(){
 const q=empty(field.value);
 const options=q?entries.filter(e=>e[0].startsWith(q)).slice(0,6).map(e=>e[0]):examples;
 suggest.replaceChildren(...options.map(code=>{
  const b=create('button',code);b.type='button';b.addEventListener('click',()=>{
   field.value=code; field.focus({preventScroll:true});choices();show(code);
  });return b;
 }));
}
form.addEventListener('submit',e=>{e.preventDefault();show(field.value);choices();});
field.addEventListener('input',()=>{field.removeAttribute('aria-invalid');choices();result.replaceChildren();});
document.addEventListener('click',e=>{
 const trigger=e.target.closest('[data-carcheck-dts]');
 if(!trigger||dialog.open)return;
 e.preventDefault();
 returnFocus=trigger;
 dialog.showModal();choices();field.focus({preventScroll:true});
 if(trigger.dataset.dtcCode){field.value=trigger.dataset.dtcCode;choices();show(field.value);}
});
close.addEventListener('click',()=>dialog.close());
dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dialog.close();}});
dialog.addEventListener('close',()=>{if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});});
})();
