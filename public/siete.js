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
  let exitClip = null, exitProgress = 0, detailAt = null, issuedTime = -1;
  let exitSource = '', skipPeekForVisit = false;
  const pad = (n) => String(n).padStart(2, '0');

  function paintTimer() {
    rotate.textContent = running ? 'Pausar' : 'Reproducir';
    rotate.setAttribute('aria-label', running ? 'Pausar rotación automática' : 'Iniciar rotación automática');
  }
  function arm() {
    window.clearTimeout(timer);
    if (!running || !viewed || hover || !card.hidden || document.hidden || reduce.matches) return;
    timer = window.setTimeout(() => show(current + 1, false), 4000);
  }
  function pause() { running = false; paintTimer(); arm(); }
  function disposeExit() {
    if (!exitClip) return;
    const old = exitClip;
    exitClip = null;
    exitSource = '';
    issuedTime = -1;
    old.remove(); old.pause(); old.removeAttribute('src'); old.load();
  }
  function syncExit() {
    const first = slides[0], departure = first.dataset.exitVideo;
    const valid = src => /^\.\.\/assets\/siete\/[a-z0-9-]+\.mp4$/.test(src || '');
    if (!valid(departure)) return;
    const rect = viewport.getBoundingClientRect();
    exitProgress = Math.max(0,Math.min(1,(-rect.top-6)/Math.max(185,rect.height*.40)));
    if (!exitProgress) skipPeekForVisit = false;
    if (current !== 0 || point || reduce.matches || !viewed || !exitProgress) { disposeExit(); return; }
    if (running) pause();
    const plane = first.querySelector('.station-composite');
    if (!plane) return;
    // Match the closed first frame of each clip at the join. The capó opens,
    // holds briefly, and closes in reverse before the pickup starts rolling.
    const p = exitProgress, join = .42;
    const peek = p < join && !skipPeekForVisit && valid(first.dataset.hoodVideo);
    const src = peek ? first.dataset.hoodVideo : departure;
    if (exitClip && exitSource !== src) disposeExit();
    function renderTime() {
      if (!exitClip || exitClip.seeking || !Number.isFinite(exitClip.duration) || !exitClip.duration) return;
      const duration = exitClip.duration, q = exitProgress;
      let position;
      if (exitSource === first.dataset.hoodVideo) {
        const phase=q/join;
        const opening=phase<.42 ? phase/.42 : phase<.63 ? 1 : (1-phase)/.37;
        position=Math.min(3.45,duration-.07)*Math.max(0,opening);
      } else {
        const travel=skipPeekForVisit?q:Math.max(0,(q-join)/(1-join));
        // The generated clip holds on the empty bay; keep that hold short in scroll distance.
        const halt = parseFloat(first.dataset.exitHold), end = .86;
        position = Number.isFinite(halt) && halt > 0 && halt < duration
          ? (travel <= end ? (travel/end)*halt : halt+((travel-end)/(1-end))*(duration-halt))
          : travel*duration;
      }
      const target = Math.max(0,Math.min(duration-.06,position));
      if (!exitClip.seekable.length || exitClip.seekable.end(exitClip.seekable.length-1) < target) return;
      if (Math.abs(issuedTime-target) < .02 || Math.abs(exitClip.currentTime-target) < .02) return;
      issuedTime = target;
      exitClip.currentTime = target;
    }
    if (!exitClip) {
      const v = document.createElement('video');
      exitClip = v;
      exitSource = src;
      v.className = 'station-exit-motion';
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('aria-hidden','true');
      if (peek) v.dataset.phase = 'engine';
      else v.dataset.phase = 'departure';
      v.addEventListener('loadedmetadata',renderTime);
      v.addEventListener('loadeddata',renderTime);
      v.addEventListener('canplay',renderTime,{once:true});
      v.addEventListener('progress',renderTime);
      v.addEventListener('seeked',() => {
        if (exitClip!==v) return;
        if (v.currentTime > .035) v.classList.add('is-scrubbed');
        v.classList.toggle('is-engine-peek',v.dataset.phase==='engine'&&v.currentTime>=2.6);
        renderTime();
      });
      v.addEventListener('error',() => { if (exitClip===v) { if (peek) skipPeekForVisit=true; else first.removeAttribute('data-exit-video'); disposeExit(); sceneScroll(); } },{once:true});
      plane.append(v);
      v.src=src;
    } else renderTime();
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
    closeCard();
    if (next === current) { arm(); return; }
    if (transition) transition.cancel();
    slides[current].hidden = true;
    if (current===0 && next!==0) disposeExit();
    current = next;
    const slide = slides[current];
    slide.hidden = false;
    if (!reduce.matches && slide.animate) transition = slide.animate([
      // Keep the garage still when the vehicle changes.
      {opacity:.76}, {opacity:1}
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
  function attachVideo(slide) {
    // A gesture reveals a local, reviewed clip in the same plane as the still.
    const src = slide.dataset.hoodVideo, fallback = slide.dataset.hoodStill;
    const plane = slide.querySelector('.station-composite');
    if (!plane || !/^\.\.\/assets\/siete\/[a-z0-9-]+\.mp4$/.test(src || '')) return false;
    const video = document.createElement('video');
    function showStill() {
      if (!video.isConnected) return;
      video.remove();
      if (!/^\.\.\/assets\/siete\/[a-z0-9-]+\.webp$/.test(fallback || '')) { diagram(); return; }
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
    disposeExit();
    card.hidden = false;
    if (part === 'capo' && slide.dataset.name !== 'Porsche 911' && !attachVideo(slide)) diagram();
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
  viewport.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.pointerType==='mouse') return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  },{passive:true});
  viewport.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId!==drag.id) return;
    const x=e.clientX-drag.x, y=e.clientY-drag.y; drag=null;
    if (Math.abs(x)>40 && Math.abs(x)>Math.abs(y)*1.35) {
      suppressUntil=performance.now()+350;
      const dir=x<0?1:-1; show(current+dir,true);
    }
  },{passive:true});
  viewport.addEventListener('pointercancel', () => { drag=null; },{passive:true});

  function paintDepth() {
    frame=null;
    syncExit();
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
  window.addEventListener('scroll',() => {
    if (point && detailAt !== null && Math.abs(window.scrollY-detailAt) > 6) {
      if (current===0 && point.dataset.part==='capo') skipPeekForVisit=true;
      closeCard();
    }
    sceneScroll();
  },{passive:true});
  window.addEventListener('resize',sceneScroll,{passive:true});
  document.addEventListener('visibilitychange',arm);
  reduce.addEventListener('change', () => { rotate.hidden = reduce.matches; if (reduce.matches) pause(); sceneScroll(); arm(); });
})();
