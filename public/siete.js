(() => {
  'use strict';
  const station = document.querySelector('.station');
  if (!station) return;
  const viewport = station.querySelector('.station-window');
  const runway = station.closest('.seven-hero-runway');
  const slides = [...station.querySelectorAll('.station-slide')];
  const dots = [...station.querySelectorAll('[data-to]')];
  const rotate = station.querySelector('[data-rotation]');
  const card = station.querySelector('.station-card');
  const contents = station.querySelector('.station-content');
  const demo = station.querySelector('.station-demo');
  const live = station.querySelector('.station-live');
  const count = station.querySelector('.station-count');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const galleryLength = slides.length;
  if (!galleryLength) return;
  let current = 0, point = null, timer = 0, viewed = false, hover = false;
  let running = !reduce.matches, frame = null, drag = null, suppressUntil = 0;
  let travel = null, cameraSlot = 0;
  const world = document.createElement('div');
  world.className = 'station-world';
  viewport.prepend(world);
  const labels = slides.map(slide => slide.querySelector('.station-label'));
  const caption = labels[0].cloneNode(true);
  caption.classList.add('station-current-label');
  viewport.append(caption);
  function captionAtCurrent() {
    caption.replaceChildren(...[...labels[current].children].map(child=>child.cloneNode(true)));
  }
  function dock(art, slot) {
    art.style.setProperty('--bay', slot);
    world.append(art);
  }
  slides.forEach((slide, slot) => dock(slide, slot));
  function ghost(slide, slot) {
    const shell = document.createElement('div');
    shell.className = 'station-slide station-ghost';
    shell.setAttribute('aria-hidden','true');
    shell.inert = true;
    shell.hidden = true;
    const art = slide.querySelector('.station-art').cloneNode(true);
    art.querySelectorAll('button,video').forEach(node=>node.remove());
    const image = art.querySelector('img');
    image.alt = '';
    image.loading = 'lazy';
    image.removeAttribute('fetchpriority');
    shell.append(art);
    dock(shell, slot);
  }
  if (galleryLength > 1) {
    ghost(slides[galleryLength-1], -1);
    ghost(slides[0], galleryLength);
  }
  function activate(slot) {
    runway?.classList.toggle('is-first',slot===0);
    slides.forEach((slide, i) => {
      slide.hidden = slide.inert = i !== slot;
      slide.setAttribute('aria-hidden', String(i !== slot));
    });
  }
  activate(0);
  const translate = (slot) => `translate3d(${-slot*100}%,0,0)`;
  function visualSlot() {
    const width = viewport.clientWidth;
    const matrix = getComputedStyle(world).transform;
    return width && matrix !== 'none' ? -new DOMMatrixReadOnly(matrix).m41/width : cameraSlot;
  }
  function stopTravel(slot) {
    // Commit the currently visible camera position before cancelling animation.
    cameraSlot = slot;
    world.style.transform = translate(slot);
    if (travel) { travel.cancel(); travel = null; }
  }
  function cameraTo(slot, animate = true) {
    const from = travel ? visualSlot() : cameraSlot;
    stopTravel(from);
    const distance = Math.abs(slot-from);
    if (reduce.matches || !animate || !world.animate || distance < .005) {
      stopTravel(current);
      viewport.classList.remove('is-traveling');
      captionAtCurrent();
      sceneScroll();
      return;
    }
    viewport.classList.add('is-traveling');
    const at = fraction => translate(from+(slot-from)*fraction);
    const move = world.animate([
      {transform:at(0),offset:0,easing:'cubic-bezier(.44,.03,.62,.73)'},
      {transform:at(.30),offset:.52,easing:'cubic-bezier(.4,.28,.67,.7)'},
      {transform:at(.87),offset:.82,easing:'cubic-bezier(.22,.59,.47,1)'},
      {transform:at(1),offset:1}
    ],{duration:Math.min(1290, 405+distance*340),fill:'forwards'});
    travel = move;
    move.onfinish = () => {
      if (travel !== move) return;
      // At either endpoint the duplicate view matches the real one exactly.
      stopTravel(current);
      viewport.classList.remove('is-traveling');
      captionAtCurrent();
      sceneScroll();
    };
  }
  function reachableSlot(next, from) {
    const candidates = [next];
    if (next === 0) candidates.push(galleryLength);
    if (next === galleryLength-1) candidates.push(-1);
    return candidates.reduce((best, candidate) => Math.abs(candidate-from) < Math.abs(best-from) ? candidate : best);
  }
  let exitClip = null, exitProgress = 0, detailAt = null, issuedTime = -1;
  let skipPeekForVisit = false;
  let exitAtlas=null, exitReady=false, heroFrame=null, frameIndex=-1;
  function warmExitAtlas(){
    if(exitAtlas||reduce.matches||current!==0||!runway?.dataset.amarokFrames)return;
    const img=new Image();img.decoding='async';exitAtlas=img;
    img.onload=()=>{exitReady=img.naturalWidth===3200&&img.naturalHeight===2160;sceneScroll();};
    img.src=runway.dataset.amarokFrames;
  }
  function clearHeroFrame(){
    heroFrame?.remove();heroFrame=null;frameIndex=-1;
  }
  function paintHeroFrame(plane,sequence){
    warmExitAtlas();
    if(!exitReady)return;
    const n=Math.round(29*Math.max(0,Math.min(1,sequence)));
    if(n<=0){clearHeroFrame();return;}
    if(!heroFrame){
      heroFrame=document.createElement('canvas');
      heroFrame.className='station-exit-motion station-exit-frames is-scrubbed';
      heroFrame.width=640;heroFrame.height=360;heroFrame.setAttribute('aria-hidden','true');
      plane.append(heroFrame);
    }
    if(frameIndex===n)return;
    const ctx=heroFrame.getContext('2d');
    if(!ctx){clearHeroFrame();return;}
    ctx.drawImage(exitAtlas,(n%5)*640,Math.floor(n/5)*360,640,360,0,0,640,360);
    heroFrame.dataset.frame=String(n);frameIndex=n;
  }
  const pad = (n) => String(n).padStart(2, '0');

  function paintTimer() {
    rotate.textContent = running ? 'Pausar' : 'Reproducir';
    rotate.setAttribute('aria-label', running ? 'Pausar rotación automática' : 'Iniciar rotación automática');
  }
  function arm() {
    window.clearTimeout(timer);
    if (!running || !viewed || hover || drag?.horizontal || !card.hidden || station.classList.contains('has-motor-map') || document.hidden || reduce.matches) return;
    timer = window.setTimeout(() => show(current + 1, false), 4000);
  }
  function pause() { running = false; paintTimer(); arm(); }
  function disposeExit() {
    if (!exitClip) return;
    const old = exitClip;
    exitClip = null;
    issuedTime = -1;
    old.remove(); old.pause(); old.removeAttribute('src'); old.load();
  }
  function syncExit() {
    const first=slides[0], hero=runway?.querySelector('.seven-main');
    if(!hero)return;
    const distance=Math.max(1,runway.offsetHeight-hero.offsetHeight);
    const run=Math.max(0,Math.min(1,(-runway.getBoundingClientRect().top)/distance));
    runway.style.setProperty('--amarok-run',current===0&&!reduce.matches?run.toFixed(3):'0');
    // Finish the departure before the sticky plane gives way to the page.
    exitProgress=Math.max(0,Math.min(1,(run-.01)/.92));
    if (!exitProgress) skipPeekForVisit=false;
    if (current!==0||point||travel||drag?.horizontal||reduce.matches||!viewed||!exitProgress){
      disposeExit();clearHeroFrame();return;
    }
    if(running)pause();
    const plane=first.querySelector('.station-composite');
    if(!plane)return;
    const src=first.dataset.hoodVideo,join=.28,p=exitProgress;
    const peek=p<join&&!skipPeekForVisit&&/^\.\.?\/assets\/siete\/[a-z0-9-]+\.mp4$/.test(src||'');
    if(!peek){
      disposeExit();
      paintHeroFrame(plane,skipPeekForVisit?p:Math.max(0,(p-join)/(1-join)));
      return;
    }
    clearHeroFrame();
    function renderTime(){
      if(!exitClip||exitClip.seeking||!Number.isFinite(exitClip.duration)||!exitClip.duration)return;
      const phase=exitProgress/join;
      const opening=phase<.42?phase/.42:phase<.63?1:(1-phase)/.37;
      const target=Math.max(0,Math.min(3.45,exitClip.duration-.07)*opening);
      if(!exitClip.seekable.length||exitClip.seekable.end(exitClip.seekable.length-1)<target)return;
      if(Math.abs(issuedTime-target)<.02||Math.abs(exitClip.currentTime-target)<.02)return;
      issuedTime=target;exitClip.currentTime=target;
    }
    if(!exitClip){
      const v=document.createElement('video');
      exitClip=v;v.className='station-exit-motion';
      v.muted=true;v.playsInline=true;v.preload='auto';v.dataset.phase='engine';
      v.setAttribute('aria-hidden','true');
      for(const event of ['loadedmetadata','loadeddata','canplay','progress'])v.addEventListener(event,renderTime);
      v.addEventListener('seeked',()=>{
        if(exitClip!==v)return;
        v.classList.toggle('is-scrubbed',v.currentTime>.045);
        v.classList.toggle('is-engine-peek',v.currentTime>=2.6);
        renderTime();
      });
      v.addEventListener('error',()=>{if(exitClip===v){skipPeekForVisit=true;disposeExit();sceneScroll();}},{once:true});
      plane.append(v);v.src=src;
    }else renderTime();
  }
  function clearDemo() {
    const old = station.querySelector('video.station-inline-motion');
    if (old) { old.remove(); old.pause(); old.removeAttribute('src'); old.load(); }
    station.querySelector('.station-open-still')?.remove();
    demo.hidden = true;
    demo.replaceChildren();
  }
  function closeCard(returnFocus = false) {
    const prev = point;
    if (point) point.setAttribute('aria-expanded','false');
    point = null;
    detailAt = null;
    card.hidden = true;
    contents.replaceChildren();
    clearDemo();
    if (returnFocus && prev && !prev.closest('[hidden]')) prev.focus();
    sceneScroll();
  }
  function warmNext() {
    if (navigator.connection?.saveData) return;
    // Warm both neighbors, including the last one when starting on the first slide.
    for (const offset of [-1, 1]) {
      const candidate = slides[(current + offset + galleryLength) % galleryLength].querySelector('.station-car img');
      if (candidate && !candidate.complete) {
        const prefetch = new Image();
        prefetch.fetchPriority = 'low'; prefetch.decoding = 'async'; prefetch.src = candidate.src;
      }
    }
  }
  function show(index, manual) {
    const next = ((index % galleryLength) + galleryLength) % galleryLength;
    if (manual) pause();
    if (station.classList.contains('has-motor-map')) station.dispatchEvent(new Event('motor:exit'));
    closeCard();
    if (next !== current) {
      if (current===0 && next!==0) { disposeExit();clearHeroFrame(); }
      current = next;
      activate(current);
      station.dispatchEvent(new CustomEvent('station:vehicle',{detail:{index:current}}));
      count.textContent = `${pad(current + 1)} / ${pad(galleryLength)}`;
      dots.forEach((b,i) => i === current ? b.setAttribute('aria-current','true') : b.removeAttribute('aria-current'));
      if (manual) live.textContent = slides[current].getAttribute('aria-label');
      warmNext();
    }
    cameraTo(reachableSlot(next,travel ? visualSlot() : cameraSlot));
    arm();
  }
  function diagram() {
    const d = document.createElement('div');
    d.className = 'station-diagram';
    d.innerHTML = '<svg viewBox="0 0 90 42" fill="none" aria-hidden="true"><path stroke="currentColor" stroke-width="2" d="M7 27h56l10 5h10l-5-12-20-7H39L22 27m17-14L20 2l-3 3 13 13"/><circle cx="24" cy="32" r="6" stroke="currentColor"/><circle cx="68" cy="34" r="6" stroke="currentColor"/></svg><span>Vista orientativa del compartimiento</span>';
    demo.replaceChildren(d);
    demo.hidden = false;
    return d;
  }
  function attachVideo(slide) {
    // A gesture reveals a local, reviewed clip in the same plane as the still.
    const src = slide.dataset.hoodVideo, fallback = slide.dataset.hoodStill;
    const plane = slide.querySelector('.station-composite');
    if (!plane || !/^\.\.?\/assets\/siete\/[a-z0-9-]+\.mp4$/.test(src || '')) return false;
    const video = document.createElement('video');
    function showStill() {
      if (!video.isConnected) return;
      video.remove();
      if (!/^\.\.?\/assets\/siete\/[a-z0-9-]+\.webp$/.test(fallback || '')) { diagram(); return; }
      const still = document.createElement('img');
      still.alt = 'Ilustración de la Amarok con el capó abierto';
      still.className = 'station-open-still';
      still.addEventListener('error', () => { if (still.isConnected) { still.remove(); diagram(); } }, {once:true});
      plane.append(still);
      still.src = fallback;
    }
    video.className = 'station-inline-motion';
    video.muted = true;
    video.playsInline = true;
    video.disablePictureInPicture = true;
    video.preload = 'metadata';
    video.setAttribute('aria-label','Ilustración: apertura del capó de la Amarok');
    plane.append(video);
    if (reduce.matches) { showStill(); return true; }
    video.addEventListener('playing', () => { if (video.isConnected) video.classList.add('is-playing'); },{once:true});
    video.addEventListener('ended', showStill, {once:true});
    video.addEventListener('error', showStill, {once:true});
    video.src = src;
    video.play().catch(showStill);
    return true;
  }
  function openCard(button) {
    const part = button.dataset.part;
    const slide = slides[current];
    if (!slide.contains(button)) return;
    const template = slide.querySelector(`template[data-detail="${part}"]`);
    if (!template) return;
    pause();
    if (point === button) { closeCard(true); return; }
    closeCard();
    contents.append(template.content.cloneNode(true));
    button.setAttribute('aria-expanded','true');
    point = button;
    detailAt = window.scrollY;
    disposeExit();clearHeroFrame();
    card.hidden = false;
    if (part === 'capo' && slide.dataset.name !== 'Porsche 911' && !attachVideo(slide)) diagram();
    live.textContent = `Ficha abierta: ${button.getAttribute('aria-label')}`;
  }

  station.addEventListener('motor:open',pause);
  station.querySelectorAll('.station-spot').forEach(b=>b.setAttribute('aria-controls','station-card'));
  station.querySelectorAll('.station-edge,.station-dots').forEach(el=>el.hidden=false);
  rotate.hidden = reduce.matches;
  if (location.hash==='#motor') {
    current=slides.findIndex(slide=>slide.hasAttribute('data-engine'));
    if(current < 0) current=0;
    activate(current); cameraTo(current,false); pause();
    count.textContent=`${pad(current+1)} / ${pad(galleryLength)}`;
    dots.forEach((b,i)=>i===current?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current'));
  }
  paintTimer();
  const first = slides[0].querySelector('.station-car img');
  function warmVisuals(){warmNext();warmExitAtlas();}
  if (first?.complete) warmVisuals(); else first?.addEventListener('load',warmVisuals,{once:true});
  rotate.addEventListener('click', () => { running = !running; paintTimer(); arm(); });
  station.addEventListener('focusin', (e) => { if (e.target !== rotate && (!e.relatedTarget || !station.contains(e.relatedTarget))) pause(); });
  station.addEventListener('pointerenter', (e) => { if (e.pointerType==='mouse') { hover=true; arm(); } });
  station.addEventListener('pointerleave', () => { hover=false; arm(); });
  station.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || performance.now() < suppressUntil) return;
    if (button.hasAttribute('data-dir')) {
      const dir=Number(button.dataset.dir); show(current+dir, true);
    } else if (button.hasAttribute('data-to')) {
      const ix=Number(button.dataset.to); show(ix, true);
    } else if (button.hasAttribute('data-part')) openCard(button);
    else if (button.matches('.station-close')) closeCard(true);
  });
  station.addEventListener('keydown', (e) => {
    if (e.key==='Escape' && point) { e.preventDefault();closeCard(true);return; }
    if (e.target !== viewport) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault(); const dir=e.key==='ArrowLeft'?-1:1; show(current+dir,true);
    } else if (e.key==='Home'|| e.key==='End') {
      e.preventDefault(); show(e.key==='Home'?0:galleryLength-1,true);
    }
  });
  viewport.addEventListener('dragstart', (event) => event.preventDefault());
  viewport.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('.station-edge,[data-lab-control]')) return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,slot:current,horizontal:false};
  },{passive:true});
  viewport.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId!==drag.id) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if (!drag.horizontal) {
      if (Math.abs(dy)>14 && Math.abs(dy)>Math.abs(dx)) { drag=null; return; }
      if (Math.abs(dx)<12 || Math.abs(dx)<Math.abs(dy)*1.35) return;
      drag.horizontal=true;
      pause(); closeCard(); disposeExit();
      drag.slot = travel ? visualSlot() : cameraSlot;
      stopTravel(drag.slot);
      viewport.setPointerCapture(e.pointerId);
      if (!reduce.matches) viewport.classList.add('is-traveling');
    }
    if (reduce.matches) return;
    const width=Math.max(1,viewport.clientWidth);
    stopTravel(Math.max(-1,Math.min(galleryLength,drag.slot-Math.max(-1,Math.min(1,dx/width)))));
  },{passive:true});
  function endGesture(e, cancelled = false) {
    if (!drag || e.pointerId!==drag.id) return;
    const dx=e.clientX-drag.x, moved=drag.horizontal;
    drag=null;
    if (!moved) return;
    if (!cancelled) suppressUntil=performance.now()+240;
    if (!cancelled && Math.abs(dx)>=Math.min(75,viewport.clientWidth*.15)) {
      show(current+(dx<0?1:-1),true);
    } else cameraTo(reachableSlot(current,cameraSlot));
  }
  viewport.addEventListener('pointerup', e=>endGesture(e),{passive:true});
  viewport.addEventListener('pointercancel', e=>endGesture(e,true),{passive:true});
  viewport.addEventListener('lostpointercapture', e=>{ if(e.target===viewport) endGesture(e,true); },{passive:true});

  function paintDepth() {
    frame=null;
    syncExit();
    if (reduce.matches) {
      viewport.style.removeProperty('--depth');
      viewport.style.removeProperty('--scroll-travel');
      return;
    }
    if (!viewed) return;
    const mask=viewport.getBoundingClientRect();
    const h=Math.max(1,window.innerHeight);
    const t=Math.max(0,Math.min(1,(h-mask.top)/(h+mask.height)));
    viewport.style.setProperty('--depth',t.toFixed(3));
    const travel=Math.max(0,Math.min(1,(-mask.top-4)/Math.max(145,mask.height*.49)));
    viewport.style.setProperty('--scroll-travel',travel.toFixed(3));
  }
  function sceneScroll() { if (frame===null) frame=requestAnimationFrame(paintDepth); }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      viewed=Boolean(entry?.isIntersecting && entry.intersectionRatio>=.35);
      sceneScroll(); arm();
    },{threshold:[0,.35]}).observe(viewport);
  }
  window.addEventListener('scroll',() => {
    if (point && detailAt !== null && Math.abs(window.scrollY-detailAt) > 6) {
      if (current===0 && point.dataset.part==='capo') skipPeekForVisit=true;
      closeCard();
    }
    sceneScroll();
  },{passive:true});
  window.addEventListener('resize',sceneScroll,{passive:true});
  document.addEventListener('visibilitychange',arm);
  reduce.addEventListener('change', () => { rotate.hidden = reduce.matches; if (reduce.matches) { pause(); cameraTo(current,false); } sceneScroll(); arm(); });
})();

// Separate full-width scenes between content sections. Their pictures, not
// the page copy, enter the viewport as a function of vertical scroll.
(() => {
  const station=document.querySelector('.station');
  if(!station)return;
  const scenes=[...document.querySelectorAll('[data-scroll-beat]')];
  const models=[...station.querySelectorAll('.station-slide[data-index]')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let raf=0;
  function tick(){if(!raf)raf=requestAnimationFrame(draw);}
  function draw(){
    raf=0;
    const h=Math.max(1,innerHeight);
    for(const scene of scenes){
      if(scene.hidden)continue;
      const top=scene.getBoundingClientRect().top;
      const p=reduced.matches?1:Math.max(0,Math.min(1,(h*.96-top)/(h*.58)));
      const smooth=p*p*(3-2*p);
      scene.style.setProperty('--scene',smooth.toFixed(3));
    }
  }
  function select(index){
    const slide=models[index];
    const inLab=Boolean(slide?.hasAttribute('data-engine'));
    for(const scene of scenes)scene.hidden=inLab;
    tick();
  }
  station.addEventListener('station:vehicle',e=>select(e.detail.index));
  select(Number(station.querySelector('.station-slide[data-index]:not([hidden])')?.dataset.index||0));
  window.addEventListener('scroll',tick,{passive:true});
  window.addEventListener('resize',tick,{passive:true});
  reduced.addEventListener('change',tick);
})();
