(() => {
  'use strict';
  const station = document.querySelector('.station');
  if (!station) return;
  const viewport = station.querySelector('.station-window');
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
  let transition = null;
  const pad = (n) => String(n).padStart(2, '0');

  function paintTimer() {
    rotate.textContent = running ? 'Pausar' : 'Reproducir';
    rotate.setAttribute('aria-label', running ? 'Pausar rotación automática' : 'Iniciar rotación automática');
  }
  function arm() {
    window.clearTimeout(timer);
    if (!running || !viewed || hover || !card.hidden || document.hidden || reduce.matches) return;
    timer = window.setTimeout(() => show(current + 1, 1, false), 4000);
  }
  function pause() { running = false; paintTimer(); arm(); }
  function clearDemo() {
    const old = demo.querySelector('video');
    if (old) { old.pause(); old.removeAttribute('src'); old.load(); }
    demo.hidden = true;
    demo.replaceChildren();
  }
  function closeCard(returnFocus = false) {
    const prev = point;
    if (point) point.setAttribute('aria-expanded','false');
    point = null;
    card.hidden = true;
    contents.replaceChildren();
    clearDemo();
    if (returnFocus && prev && !prev.closest('[hidden]')) prev.focus();
  }
  function warmNext() {
    if (navigator.connection?.saveData) return;
    const candidate = slides[(current+1)%galleryLength].querySelector('.station-car img');
    if (candidate) { const prefetch = new Image(); prefetch.decoding='async'; prefetch.src=candidate.src; }
  }
  function show(index, direction, manual) {
    const next = ((index % galleryLength) + galleryLength) % galleryLength;
    if (manual) pause();
    closeCard();
    if (next === current) { arm(); return; }
    if (transition) transition.cancel();
    slides[current].hidden = true;
    current = next;
    const slide = slides[current];
    slide.hidden = false;
    if (!reduce.matches && slide.animate) transition = slide.animate([
      {transform:`translateX(${(direction < 0 ? -1 : 1) * 9}%)`,opacity:.28},
      {transform:'translateX(0)',opacity:1}
    ],{duration:340,easing:'cubic-bezier(.2,.65,.3,1)'});
    count.textContent = `${pad(current + 1)} / ${pad(galleryLength)}`;
    dots.forEach((b,i) => i === current ? b.setAttribute('aria-current','true') : b.removeAttribute('aria-current'));
    if (manual) live.textContent = slide.getAttribute('aria-label');
    warmNext();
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
  function attachVideo(slide, d) {
    // Only a reviewed, same-origin, relative MP4 may be enabled in this markup.
    // No URL configured = no request. The diagram always works without media.
    const src = slide.dataset.hoodVideo;
    if (!src || !/^\.\.\/assets\/siete\/[a-z0-9-]+\.mp4$/.test(src) || reduce.matches) return;
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.controls = true;
    video.preload = 'metadata';
    video.setAttribute('aria-label','Ilustración: apertura del capó');
    video.addEventListener('playing', () => { d.hidden = true; },{once:true});
    video.addEventListener('error',() => { if (video.isConnected) { video.remove(); d.hidden=false; } },{once:true});
    demo.append(video);
    video.src = src;
    video.play().catch(() => { if (video.isConnected) d.hidden = false; });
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
    card.hidden = false;
    if (part === 'capo' && slide.dataset.name !== 'Porsche 911') attachVideo(slide, diagram());
    live.textContent = `Ficha abierta: ${button.getAttribute('aria-label')}`;
  }

  station.querySelectorAll('.station-spot').forEach(b=>b.setAttribute('aria-controls','station-card'));
  station.querySelectorAll('.station-edge,.station-dots').forEach(el=>el.hidden=false);
  rotate.hidden = reduce.matches;
  paintTimer();
  const first = slides[0].querySelector('.station-car img');
  if (first?.complete) warmNext(); else first?.addEventListener('load',warmNext,{once:true});
  rotate.addEventListener('click', () => { running = !running; paintTimer(); arm(); });
  station.addEventListener('focusin', (e) => { if (e.relatedTarget && !station.contains(e.relatedTarget) || !e.relatedTarget) pause(); });
  station.addEventListener('pointerenter', (e) => { if (e.pointerType==='mouse') { hover=true; arm(); } });
  station.addEventListener('pointerleave', () => { hover=false; arm(); });
  station.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || performance.now() < suppressUntil) return;
    if (button.hasAttribute('data-dir')) {
      const dir=Number(button.dataset.dir); show(current+dir, dir, true);
    } else if (button.hasAttribute('data-to')) {
      const ix=Number(button.dataset.to); show(ix, ix<current?-1:1, true);
    } else if (button.hasAttribute('data-part')) openCard(button);
    else if (button.matches('.station-close')) closeCard(true);
  });
  station.addEventListener('keydown', (e) => {
    if (e.key==='Escape' && point) { e.preventDefault();closeCard(true);return; }
    if (e.target !== viewport) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault(); const dir=e.key==='ArrowLeft'?-1:1; show(current+dir,dir,true);
    } else if (e.key==='Home'|| e.key==='End') {
      e.preventDefault(); show(e.key==='Home'?0:galleryLength-1,e.key==='Home'?-1:1,true);
    }
  });
  viewport.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.pointerType==='mouse') return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  },{passive:true});
  viewport.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId!==drag.id) return;
    const x=e.clientX-drag.x, y=e.clientY-drag.y; drag=null;
    if (Math.abs(x)>40 && Math.abs(x)>Math.abs(y)*1.35) {
      suppressUntil=performance.now()+350;
      const dir=x<0?1:-1; show(current+dir,dir,true);
    }
  },{passive:true});
  viewport.addEventListener('pointercancel', () => { drag=null; },{passive:true});

  function paintDepth() {
    frame=null;
    if (reduce.matches) { viewport.style.removeProperty('--depth'); return; }
    if (!viewed) return;
    const mask=viewport.getBoundingClientRect();
    const h=Math.max(1,window.innerHeight);
    const t=Math.max(0,Math.min(1,(h-mask.top)/(h+mask.height)));
    viewport.style.setProperty('--depth',t.toFixed(3));
  }
  function sceneScroll() { if (frame===null) frame=requestAnimationFrame(paintDepth); }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      viewed=Boolean(entry?.isIntersecting && entry.intersectionRatio>=.35);
      sceneScroll(); arm();
    },{threshold:[0,.35]}).observe(viewport);
  }
  window.addEventListener('scroll',sceneScroll,{passive:true});
  window.addEventListener('resize',sceneScroll,{passive:true});
  document.addEventListener('visibilitychange',arm);
  reduce.addEventListener('change', () => { rotate.hidden = reduce.matches; if (reduce.matches) pause(); sceneScroll(); arm(); });
})();
