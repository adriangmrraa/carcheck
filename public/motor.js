(() => {
  'use strict';
  const lab=document.querySelector('[data-engine]');
  if (!lab) return;
  const station=lab.closest('.station');
  const base=new URL('.',document.currentScript.src);
  const audi=(page)=>'https://static.nhtsa.gov/odi/tsbs/2013/SB-10067764-2280.pdf#page='+page;
  const electric='https://static.nhtsa.gov/odi/tsbs/2013/MC-10242677-9999.pdf';
  const bosch='https://www.bosch-mobility.com/en/solutions/sensors/overview-powertrain-sensors/';
  const maf='https://www.hella.com/techworld/es/informacion-tecnica/sensores-y-actuadores/revision-del-medidor-de-la-masa-de-aire/';
  const ac='https://www.hella.com/techworld/en/technical/car-air-conditioning/change-air-conditioning-compressor/';
  const srs='https://static.nhtsa.gov/odi/tsbs/2014/MC-10122167-9999.pdf#page=25';
  // Coordinates refer to original instructional diagrams, not to the generated background photo.
  // Audi course figures establish adjacency; chassis and optional fittings are separately marked.
  const zones=[
    {id:'motor',name:'Motor',alt:'Corte funcional de culata, bloque y lado de distribución',
      items:[
      ['tapa','Tapa de válvulas',316,107,'Mecánica','Sobre la culata. Separa la zona de los árboles de levas del exterior. No es la cubierta plástica decorativa.','Mantiene contenido el aceite de la parte alta del motor. Buscá rastros de fuga antes de atribuir una pérdida a la junta.',audi(19)],
      ['distribucion','Distribución',155,166,'Mecánica','Bajo la carcasa lateral de distribución. En el EA888 Gen. 3 es por cadena. El lado que ves en el auto depende de cómo esté montado el motor.','Sincroniza cigüeñal y levas. Una falla de correlación no prueba por sí sola desgaste de cadena. Leé DTC y datos de sincronización de la variante.',audi(11)],
      ['cmp','Sensor de leva (CMP)',452,103,'Sensor','En la culata o su tapa, frente al blanco del árbol. En la figura de Audi el G40 está en la parte alta, separado del CKP.','Identifica la fase del motor. Para evaluar señal, distinguí el tipo de sensor y compará con el patrón de fábrica; no uses valores ni pines genéricos.',audi(19)],
      ['ckp','Sensor de cigüeñal (CKP)',466,246,'Sensor','El G28 del esquema de Audi se muestra en la zona baja del bloque. En otros motores puede estar junto al volante o la polea, según dónde lea la rueda fónica.','Da revoluciones y referencia de giro. Como primera comprobación, mirá si el escáner registra RPM al arranque y contrastá la forma de onda con el manual.',audi(11)],
      ['ect','Temperatura de refrigerante',494,166,'Sensor','En contacto con refrigerante, normalmente en una salida, culata o carcasa termostática. Audi identifica G62 en el circuito del motor; G83 es el del radiador en esta referencia.','Informa temperatura a la ECU. Con el motor completamente frío, compará el dato de escáner con temperatura ambiente como prueba de coherencia, no como especificación.',audi(35)],
      ['compresor','Compresor de aire acondicionado',112,272,'Accesorio','Si es de arrastre mecánico, seguí la correa de accesorios hasta el compresor y sus dos cañerías. La posición exacta y el accionamiento cambian; algunos son eléctricos.','Comprime y hace circular refrigerante. No abras el circuito; el servicio requiere estación de recuperación y especificación del vehículo.',ac]
    ]},
    {id:'aire',name:'Aire y turbo',alt:'Circuito conceptual de admisión, turbo, intercooler y mariposa',
      items:[
      ['maf','MAF / caudalímetro',172,153,'Sensor opcional','Si equipa MAF, va en el conducto después del filtro y antes del motor; en muchas arquitecturas turbo, antes del compresor. Este punto es una comparación didáctica, no afirma que el EA888 mostrado use MAF físico.','Mide masa de aire. Revisá conector y ducto, y compará datos en vivo con referencias del fabricante. MAF no es lo mismo que MAP.',maf],
      ['turbo','Turbo',252,149,'Conjunto','La turbina está del lado del escape. En el EA888 ilustrado, su carcasa se monta directamente a la culata en la salida de escape. El compresor conecta con la admisión.','Aprovecha el escape para comprimir aire. Antes de condenarlo por baja presión, compará presión pedida y real y revisá el trayecto de carga según el manual.',audi(53)],
      ['wastegate','Actuador de wastegate',307,118,'Actuador','Junto al turbo, conectado a la válvula de descarga de la turbina. El ejemplo usa un actuador eléctrico; no todos los turbos hacen lo mismo.','Regula el paso de gases que evita la turbina. Los datos de posición y presión deben interpretarse según la estrategia de la ECU.',audi(53)],
      ['intercooler','Intercooler',392,231,'Intercambiador','Entre la salida del compresor y el motor. Puede estar delante del radiador, arriba del motor o integrado en la admisión, según diseño.','Enfría el aire comprimido. Si falta presión, revisá ductos y uniones con el método del fabricante.',audi(51)],
      ['mariposa','Cuerpo mariposa',494,208,'Actuador','En la entrada del múltiple de admisión. En este esquema turbo está después del intercooler, antes del múltiple.','Dosifica aire en este motor naftero. Compará posición solicitada y real con el escáner. No fuerces la placa ni le apliques tensión directa.',audi(52)],
      ['map','MAP e IAT',544,121,'Sensor','MAP mide presión en el múltiple; IAT mide temperatura del aire. En la referencia Audi G71 y G42 comparten alojamiento; G31 es un sensor de presión de carga distinto, antes de la mariposa.','Ayudan a calcular carga y densidad de aire. Contrastá lecturas con el motor detenido y con el procedimiento de la versión.',audi(53)]
    ]},
    {id:'combustible',name:'Combustible',alt:'Recorrido funcional del tanque, bomba de alta, riel e inyectores directos',
      items:[
      ['bomba','Bomba del tanque',111,210,'Actuador','En este sistema, la bomba eléctrica de alimentación forma parte del módulo del tanque. Está fuera del vano y no hay un acceso universal debajo del asiento.','Envía nafta a la etapa de alta. Los diagnósticos separan alimentación eléctrica, mando y presión de suministro. No abras líneas sin procedimiento.',audi(57)],
      ['bomba-alta','Bomba de alta presión',242,143,'Actuador','Montada en la parte alta del motor, accionada mecánicamente por un árbol de levas en la referencia. No es la bomba eléctrica del tanque.','Eleva la presión hacia el riel. Compará consignas y lecturas con datos de servicio; no aflojes una línea para verificar si sale combustible.',audi(57)],
      ['riel','Riel y sensor de presión',487,94,'Conjunto y sensor','El riel va junto a la culata y distribuye combustible a los inyectores. El sensor mide presión en ese riel, no en el tanque.','La ECU usa esta lectura para controlar presión. Compará presión pedida y real; un código no distingue por sí solo sensor, suministro o control.',audi(57)],
      ['inyectores','Inyectores directos',383,177,'Actuadores','Se montan en la culata y su punta descarga dentro de la cámara. La inyección indirecta descarga en el puerto y no usa esta misma ubicación.','Dosifican combustible por cilindro. Antes de culpar a un inyector, contrastá fallos de combustión con encendido, compresión y alimentación.',audi(57)]
    ]},
    {id:'vehiculo',name:'En el auto',alt:'Planta orientativa del vehículo, con vano, cabina y tanque separados',
      items:[
      ['bateria','Batería de 12 V',145,152,'Alimentación','En el dibujo está en el vano como ejemplo. También puede ir en baúl o bajo un asiento; buscala en el manual por modelo, año y equipamiento.','Alimenta arranque y módulos. Para evaluar el estado, usá un comprobador y las especificaciones de batería, no solo un voltaje aislado.',electric],
      ['fusilera','Fusilera',116,212,'Protecciones','Puede haber más de una. Una caja suele estar en el vano y otra puede estar en el habitáculo. Usá el mapa de la tapa o del manual; la posición del dibujo no identifica un fusible.','Protege circuitos. Si se abre, buscá la causa y usá solo el tipo y amperaje indicado; nunca la puentes.',electric],
      ['ecu','ECU / computadora del motor',166,208,'Unidad de control','La ECU suele identificarse por sus conectores de mazo y el código del módulo. Según modelo puede ir en el vano, zona del cortafuegos o compartimiento protegido. No confundas ECU con ABS, BCM o módulo SRS.','Interpreta sensores y gobierna actuadores. Antes de diagnosticarla, consultá el esquema específico de sus alimentaciones, masas y redes.',electric],
      ['impacto','Sensor de impacto (SRS)',78,158,'Seguridad · fuera del motor','Los frontales pueden ir en estructura delantera; un sensor lateral puede estar en la puerta. Audi muestra sensores de presión laterales en los paneles internos de puerta del A3 2015. No hay un único punto.','Informa al módulo de airbag. No puentear, alimentar, medir ni probar conectores de SRS con herramientas genéricas. Consultá a un técnico y el procedimiento oficial.',srs],
      ['tanque','Tanque y módulo de combustible',451,176,'Conjunto · fuera del motor','El tanque está separado del motor. Su forma, posición y acceso varían con la carrocería y la tracción; en el sistema Audi de referencia aloja la etapa de alimentación.','Relacioná este módulo con la bomba de baja y no con el riel de alta. Ver el apartado Combustible para seguir el recorrido.',audi(57)]
    ]}
  ];
  const $=(q,from=lab)=>from.querySelector(q);
  const entry=$('.motor-enter'), close=$('.motor-close'), box=$('.motor-console');
  const stage=$('.motor-stage'), plane=$('.motor-plane'), marks=$('.motor-markers');
  const img=$('img',plane), tabs=$('.motor-zones'), info=$('.motor-info'), select=$('#motor-selector');
  const mode=$('.motor-mode'), photo=lab.querySelector('.station-composite');
  const previews=[...lab.querySelectorAll('[data-motor-preview]')];
  for(const b of previews){b.setAttribute('aria-controls','motor-console');b.setAttribute('aria-pressed','false');}
  const zoomLabel=$('[data-motor-zoom="0"]');
  let opener=null, current=0, selected='', scale=1, shiftX=0, shiftY=0, gesture=null, swallowUntil=0;
  const fingers=new Map();
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const el=(tag,text,cls)=>{
    const node=document.createElement(tag);
    if(text)node.textContent=text;
    if(cls)node.className=cls;
    return node;
  };
  function update(){
    const limX=(scale-1)*plane.offsetWidth*.5,limY=(scale-1)*plane.offsetHeight*.5;
    shiftX=clamp(shiftX,-limX,limX);shiftY=clamp(shiftY,-limY,limY);
    plane.style.transform=`translate(${shiftX}px,${shiftY}px) scale(${scale})`;
    stage.dataset.zoom=scale.toFixed(2);
    zoomLabel.textContent=`${Number(scale.toFixed(1))}×`;
    $('[data-motor-zoom="-1"]').disabled=scale<=1;
    $('[data-motor-zoom="1"]').disabled=scale>=3;
  }
  function zoomAt(next,atX,atY,start={scale,x:shiftX,y:shiftY}){
    const b=stage.getBoundingClientRect();
    const px=atX-b.left-b.width*.5,py=atY-b.top-b.height*.5;
    scale=clamp(next,1,3);
    const ratio=scale/start.scale;
    shiftX=px-(px-start.x)*ratio;shiftY=py-(py-start.y)*ratio;
    update();
  }
  function reset(){scale=1;shiftX=shiftY=0;update();}
  function showPiece(id) {
    const item=zones[current].items.find(x=>x[0]===id);
    selected=item?.[0]||'';
    select.value=selected;
    lab.dataset.motorActive=selected;
    const live=previews.find(b=>b.dataset.motorPreview===selected);
    for(const b of previews)b.setAttribute('aria-pressed',String(b===live));
    photo.style.setProperty('--motor-x',live?.style.getPropertyValue('--x')||'48%');
    photo.style.setProperty('--motor-y',live?.style.getPropertyValue('--y')||'53%');
    for(const marker of marks.children)marker.setAttribute('aria-pressed',String(marker.dataset.motorPart===selected));
    if(!item){
      info.replaceChildren(el('h3','Elegí una pieza'),el('p','Tocá un punto del motor o elegí una pieza en la lista. El esquema técnico es opcional.'));
      return;
    }
    const [,name,,,kind,location,check,source]=item;
    const link=el('a','Fuente técnica ↗');link.href=source;link.target='_blank';link.rel='noopener';
    const definition=el('dl');
    definition.append(el('dt','Dónde suele ir'),el('dd',location),el('dt','Función / qué observar'),el('dd',check));
    const details=el('details');
    details.append(el('summary','Ubicación, diagnóstico y fuente'),definition,link);
    const compact={
      tapa:'Sella la parte alta del motor y contiene el aceite.',
      distribucion:'Coordina el giro del cigüeñal y los árboles de levas.',
      turbo:'Comprime el aire de admisión aprovechando la energía de escape.'
    };
    info.replaceChildren(el('p',kind,'motor-type'),el('h3',name),el('p',compact[id]||check.match(/^.*?(?:\.\s|$)/)[0].trim(),'motor-summary'),details);
    const related={cmp:'P0340',ckp:'P0335',maf:'P0101',ect:'P0117',turbo:'P0299'}[id];
    if(related){
      const dtc=el('button',`Ver ejemplo ${related}`,'motor-dtc');
      dtc.type='button';dtc.dataset.carcheckDts='';dtc.dataset.dtcCode=related;
      details.append(dtc);
    }
    info.scrollTop=0;
  }
  function setZone(i){
    current=i;
    const z=zones[i];
    img.src=new URL(`assets/motor/${z.id}.svg`,base);
    img.alt=z.alt;
    [...tabs.children].forEach((t,index)=>t.setAttribute('aria-pressed',String(i===index)));
    marks.replaceChildren();select.replaceChildren(new Option('Ver piezas de esta zona',''));
    for(const [index,[id,name,x,y]] of z.items.entries()){
      const b=el('button',String(index+1),'motor-pin');
      b.type='button';b.dataset.motorPart=id;
      b.setAttribute('aria-label',name);b.title=name;
      b.style.left=`${x/6}%`;b.style.top=`${y/3.6}%`;
      marks.append(b);select.add(new Option(`${index+1}. ${name}`,id));
    }
    showPiece(z.items[0][0]);reset();
  }
  for(const [i,z] of zones.entries()){
    const b=el('button',z.name);b.type='button';b.addEventListener('click',()=>setZone(i));tabs.append(b);
  }
  function setDiagram(on){
    box.classList.toggle('is-diagram',on);
    stage.hidden=!on;
    mode.textContent=on?'Volver a la foto':'Ver esquema';
    mode.setAttribute('aria-pressed',String(on));
    if(on)reset();
  }
  mode.addEventListener('click',()=>setDiagram(stage.hidden));
  function closeMap(returnFocus){
    if(box.hidden)return;
    box.hidden=true;setDiagram(false);entry.setAttribute('aria-expanded','false');
    station.classList.remove('has-motor-map');
    fingers.clear();gesture=null;
    if(returnFocus)(opener||entry).focus({preventScroll:true});
  }
  function openMap(from,part){
    if(lab.hidden||lab.closest('.is-traveling'))return;
    opener=from;
    box.hidden=false;setDiagram(false);
    station.classList.add('has-motor-map');
    entry.setAttribute('aria-expanded','true');
    station.dispatchEvent(new Event('motor:open'));
    setZone(part==='turbo'?1:0);
    if(part)showPiece(part);
    close.focus({preventScroll:true});
  }
  entry.addEventListener('click',()=>openMap(entry));
  for(const button of lab.querySelectorAll('[data-motor-preview]')){
    button.addEventListener('click',()=>{
      const part=button.dataset.motorPreview;
      if(box.hidden){openMap(button,part);return;}
      setDiagram(false);
      const i=zones.findIndex(z=>z.items.some(x=>x[0]===part));
      if(i!==current)setZone(i);
      showPiece(part);
    });
  }
  close.addEventListener('click',()=>closeMap(true));
  station.addEventListener('motor:exit',()=>closeMap(false));
  box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMap(true);}});
  marks.addEventListener('click',e=>{
    const b=e.target.closest('[data-motor-part]');
    if(b&&performance.now()>=swallowUntil)showPiece(b.dataset.motorPart);
  });
  select.addEventListener('change',()=>showPiece(select.value));
  $('.motor-zoom').addEventListener('click',e=>{
    const b=e.target.closest('[data-motor-zoom]');if(!b)return;
    const by=Number(b.dataset.motorZoom),r=stage.getBoundingClientRect();
    if(!by){reset();return;}
    zoomAt(scale+by*.5,r.left+r.width*.5,r.top+r.height*.5);
  });
  const metric=()=>{
    const [a,b]=[...fingers.values()];
    if(!a)return null;
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}:{x:a.x,y:a.y,d:0};
  };
  function captureGesture(){
    const m=metric();gesture=m&&{m,scale,x:shiftX,y:shiftY,pinch:fingers.size>1};
  }
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.target.closest('.motor-zoom')||fingers.size>=2)return;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    // Transfer only once movement is real so taps on a marker retain their target.
    captureGesture();
  });
  stage.addEventListener('pointermove',e=>{
    if(!fingers.has(e.pointerId)||!gesture)return;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const now=metric(),g=gesture;
    if(g.pinch&&g.m.d>0&&now.d>0){
      const r=stage.getBoundingClientRect();
      const startX=g.m.x-r.left-r.width/2,startY=g.m.y-r.top-r.height/2;
      const next=clamp(g.scale*now.d/g.m.d,1,3),ratio=next/g.scale;
      scale=next;
      shiftX=now.x-r.left-r.width/2-(startX-g.x)*ratio;
      shiftY=now.y-r.top-r.height/2-(startY-g.y)*ratio;
      swallowUntil=performance.now()+350;update();
    }else if(g.scale>1&&Math.hypot(now.x-g.m.x,now.y-g.m.y)>5){
      if(!stage.hasPointerCapture(e.pointerId))stage.setPointerCapture(e.pointerId);
      shiftX=g.x+now.x-g.m.x;shiftY=g.y+now.y-g.m.y;
      swallowUntil=performance.now()+350;update();
    }
  });
  function release(e){if(fingers.delete(e.pointerId))captureGesture();}
  stage.addEventListener('pointerup',release);
  stage.addEventListener('pointercancel',release);
  stage.addEventListener('lostpointercapture',e=>{if(e.target===stage)release(e);});
  window.addEventListener('resize',()=>{if(!box.hidden)update();},{passive:true});
})();
