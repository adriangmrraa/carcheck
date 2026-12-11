(() => {
  'use strict';
  const gallery = document.querySelector('.seven-gallery');
  if (!gallery) return;
  const track = gallery.querySelector('.seven-track');
  const slides = [...track.querySelectorAll('.seven-slide')];
  const controls = gallery.querySelector('.seven-controls');
  const count = gallery.querySelector('.seven-count');
  const status = gallery.querySelector('[role="status"]');
  if (slides.length < 2) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const dots = [...controls.querySelectorAll('[data-to]')];
  const pad = (n) => String(n).padStart(2, '0');
  let current = 0;
  let requested = 0;
  let frame = null;
  let settle = null;
  controls.hidden = false;
  function redraw(announce) {
    const actual = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / Math.max(1, track.clientWidth))));
    if (actual !== current) {
      current = actual;
      count.textContent = `${pad(current + 1)} / ${pad(slides.length)}`;
      dots.forEach((b,i) => i === current ? b.setAttribute('aria-current','true') : b.removeAttribute('aria-current'));
    }
    if (announce) {
      requested = current;
      status.textContent = slides[current].getAttribute('aria-label');
    }
  }
  function go(i) {
    requested = (i + slides.length) % slides.length;
    const jump = Math.abs(requested - current) > 2;
    const pos = slides[requested].offsetLeft - slides[0].offsetLeft;
    track.scrollTo({left:pos, behavior:reduced.matches || jump ? 'instant' : 'smooth'});
  }
  controls.addEventListener('click', (event) => {
    const option = event.target.closest('button');
    if (!option) return;
    if (option.hasAttribute('data-prev')) go(requested - 1);
    else if (option.hasAttribute('data-next')) go(requested + 1);
    else go(Number(option.dataset.to));
  });
  track.addEventListener('keydown',(event) => {
    switch (event.key) {
    case 'ArrowLeft': go(requested - 1); break;
    case 'ArrowRight': go(requested + 1); break;
    case 'Home': go(0); break;
    case 'End': go(slides.length - 1); break;
    default: return;
    }
    event.preventDefault();
  });
  track.addEventListener('scroll', () => {
    if (frame === null) frame = requestAnimationFrame(() => {frame = null; redraw(false);});
    clearTimeout(settle);
    settle = setTimeout(() => redraw(true), 180);
  },{passive:true});
  window.addEventListener('resize', () => {
    track.scrollTo({left:slides[requested].offsetLeft - slides[0].offsetLeft, behavior:'instant'});
  },{passive:true});
})();
