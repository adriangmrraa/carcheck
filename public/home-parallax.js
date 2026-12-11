/* Decorative homepage photos follow viewport progress in either direction. */
(() => {
  const sections = [...document.querySelectorAll('[data-home-parallax]')];
  if (!sections.length || !window.matchMedia || !('IntersectionObserver' in window)) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set();
  let frame = 0;
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = x => x * x * (3 - 2 * x);

  function paint() {
    frame = 0;
    if (reduced.matches) return;
    const vh = window.innerHeight;
    const views = [...visible].map(section => [section, section.getBoundingClientRect()]);
    for (const [section, view] of views) {
      const progress = clamp((vh - view.top) / Math.max(1, vh + view.height));
      const envelope = smooth(clamp(Math.min(progress, 1 - progress) / .34));
      section.style.setProperty('--cc-photo-alpha', (.82 * envelope).toFixed(3));
      section.style.setProperty('--cc-photo-travel', (2 * progress - 1).toFixed(3));
    }
  }

  function queue() {
    if (!frame && visible.size && !reduced.matches) frame = requestAnimationFrame(paint);
  }

  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visible.add(target);
      else {
        visible.delete(target);
        if (!reduced.matches) target.style.setProperty('--cc-photo-alpha', '0');
      }
    }
    queue();
  }, { rootMargin: '60px 0px' });

  function syncPreference() {
    for (const section of sections) {
      if (reduced.matches) {
        observer.unobserve(section);
        section.style.removeProperty('--cc-photo-alpha');
        section.style.removeProperty('--cc-photo-travel');
      } else {
        section.style.setProperty('--cc-photo-alpha', '0');
        observer.observe(section);
      }
    }
    if (reduced.matches) {
      visible.clear();
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue, { passive: true });
  if (reduced.addEventListener) reduced.addEventListener('change', syncPreference);
  else if (reduced.addListener) reduced.addListener(syncPreference);
  syncPreference();
})();
