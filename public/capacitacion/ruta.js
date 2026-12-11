(() => {
  'use strict';
  const root = document.querySelector('.route-layout');
  if (!root) return;
  const panels = [...root.querySelectorAll('.lesson')];
  const links = [...root.querySelectorAll('[data-step]')];
  const menu = root.querySelector('.route-menu');
  const routeNav = root.querySelector('.route-nav');
  function menuOpen(open) {
    routeNav.dataset.open = open ? 'true' : 'false';
    menu.setAttribute('aria-expanded', String(open));
  }
  menu.addEventListener('click', () => menuOpen(menu.getAttribute('aria-expanded') !== 'true'));
  routeNav.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      menuOpen(false); menu.focus();
    }
  });
  const progress = document.querySelector('#progress');
  const count = document.querySelector('#progress-text');
  const previous = document.querySelector('#prev');
  const next = document.querySelector('#next');
  const finish = document.querySelector('#finish');
  const key = 'carcheck:diagnostico:v1';
  const ids = new Set(panels.map(panel => panel.id));
  const traces = [
    '0,49 80,49 160,48 240,49 320,49 400,47 480,49',
    '0,48 80,45 160,36 240,44 320,32 400,42 480,38',
    '0,48 80,34 160,53 240,19 320,50 400,29 480,44',
    '0,52 80,47 160,49 240,42 320,46 400,48 480,48'
  ];
  let data;
  try { data = JSON.parse(localStorage.getItem(key) || '{}'); } catch { data = {}; }
  if (!data || typeof data !== 'object') data = {};
  const done = new Set(Array.isArray(data.done) ? data.done.filter(id => ids.has(id)) : []);
  const answers = data.answers && typeof data.answers === 'object' ? data.answers : {};
  let current = 0;
  function persist() {
    try { localStorage.setItem(key, JSON.stringify({ last: panels[current].id, done: [...done], answers })); }
    catch { /* Reading still works when storage is unavailable. */ }
  }
  function progressView() {
    progress.value = done.size;
    count.value = done.size + ' de ' + panels.length;
    finish.hidden = done.size !== panels.length || current !== panels.length - 1;
    links.forEach((link, i) => link.dataset.complete = done.has(panels[i].id) ? 'yes' : 'no');
  }
  function show(index, focus = false) {
    current = Math.max(0, Math.min(panels.length - 1, index));
    panels.forEach((panel, i) => { panel.hidden = i !== current; });
    links.forEach((link, i) => {
      if (i === current) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    });
    previous.disabled = current === 0;
    next.textContent = current === panels.length - 1 ? 'Terminar recorrido' : 'Continuar →';
    progressView();
    persist();
    if (focus) {
      panels[current].querySelector('h2').focus({ preventScroll: true });
      panels[current].scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
  function open(index) {
    const i = Math.max(0, Math.min(panels.length - 1, index));
    if (location.hash !== '#' + panels[i].id) history.pushState(null, '', '#' + panels[i].id);
    show(i, true);
  }
  const position = () => panels.findIndex(p => '#' + p.id === location.hash);
  links.forEach((link, i) => link.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault(); menuOpen(false); open(i);
  }));
  window.addEventListener('hashchange', () => { const found = position(); if (found >= 0) show(found, true); });
  previous.addEventListener('click', () => open(current - 1));
  next.addEventListener('click', () => {
    done.add(panels[current].id);
    if (current < panels.length - 1) open(current + 1);
    else { progressView(); persist(); if (!finish.hidden) finish.scrollIntoView({ block: 'nearest' }); }
  });

  panels.forEach(panel => {
    const choices = JSON.parse(panel.querySelector('script[type="application/json"]').textContent);
    const type = panel.dataset.kind;
    const inputs = [...panel.querySelectorAll('input')];
    const state = panel.querySelector('.readout-state');
    const title = panel.querySelector('.readout-title');
    const body = panel.querySelector('.readout-body');
    const trace = panel.querySelector('.signal polyline');
    const recalled = answers[panel.id];
    if (type === 'checks' && Array.isArray(recalled)) inputs.forEach((input, i) => { input.checked = recalled.includes(i); });
    if (Number.isInteger(recalled) && recalled >= 0 && recalled < choices.length) {
      if (type === 'range') inputs[0].value = recalled;
      if (type === 'radio') inputs[recalled].checked = true;
    }
    function render(save) {
      if (type === 'checks') {
        const marked = inputs.flatMap((input, i) => input.checked ? [i] : []);
        state.textContent = marked.length + ' de ' + choices.length + ' marcados';
        title.textContent = marked.length === choices.length ? 'Registro listo para revisar' : 'Quedan datos por comprobar';
        body.textContent = marked.length === choices.length ? 'Completaste el ejemplo. Marcar los puntos no verifica un equipo o una licencia reales: guardá las fuentes para la comprobación.' : 'Pendiente: ' + choices.filter((_, i) => !marked.includes(i)).map(item => item[0]).join(' · ') + '.';
        trace.setAttribute('points', traces[marked.length]);
        if (save) answers[panel.id] = marked;
      } else {
        const i = type === 'range' ? Number(inputs[0].value) : Math.max(0, inputs.findIndex(input => input.checked));
        [state.textContent, title.textContent, body.textContent] = choices[i];
        trace.setAttribute('points', traces[i]);
        if (type === 'range') inputs[0].setAttribute('aria-valuetext', choices[i][0]);
        if (save) answers[panel.id] = i;
      }
      if (save) persist();
    }
    inputs.forEach(input => input.addEventListener('input', () => render(true)));
    render(false);
  });
  root.classList.add('enhanced');
  const direct = position();
  const remembered = panels.findIndex(p => p.id === data.last);
  show(direct >= 0 ? direct : Math.max(0, remembered));
})();
