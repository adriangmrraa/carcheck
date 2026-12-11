(() => {
  "use strict";
  const carousel = document.querySelector("[data-garage]");
  if (!carousel) return;
  const viewport = carousel.querySelector("[data-window]");
  const track = carousel.querySelector("[data-track]");
  const controls = carousel.querySelector("[data-controls]");
  const panels = Array.from(track.querySelectorAll("[data-bay]"));
  const buttons = Array.from(controls.querySelectorAll("[data-go]"));
  const status = controls.querySelector("[data-status]");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  if (panels.length < 2 || panels.length !== buttons.length) return;
  let current = 0;
  let touch = null;
  let scrollFrame = 0;
  let suppressClick = false;
  const pad = n => String(n).padStart(2,"0");
  const motion = (name,value) => viewport.style.setProperty(name,`${value}px`);
  const resetMotion = () => { motion("--bay-x",0); motion("--bay-y",0); motion("--bay-scroll",0); };
  function show(index, announce = true) {
    const next = (index + panels.length) % panels.length;
    if (next !== current && panels[current].contains(document.activeElement)) viewport.focus();
    current = next;
    track.style.setProperty("--bay-position", String(current));
    panels.forEach((panel,i) => {
      const visible = i === current;
      panel.inert = !visible;
      if (visible) panel.removeAttribute("aria-hidden");
      else panel.setAttribute("aria-hidden", "true");
      buttons[i].setAttribute("aria-pressed", String(visible));
    });
    if (announce) status.textContent = `${pad(current+1)} / ${pad(panels.length)} · ${panels[current].querySelector(".bay-caption > strong").textContent}`;
  }
  carousel.classList.add("garage-enhanced");
  controls.hidden = false;
  show(0,false);
  controls.querySelector("[data-prev]").addEventListener("click", () => show(current-1));
  controls.querySelector("[data-next]").addEventListener("click", () => show(current+1));
  buttons.forEach((button,i) => button.addEventListener("click",() => show(i)));
  viewport.addEventListener("keydown", event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.target !== viewport) return;
    const targets = {ArrowLeft: current-1, ArrowRight: current+1, Home: 0, End: panels.length-1};
    if (!(event.key in targets)) return;
    event.preventDefault();
    show(targets[event.key]);
  });
  viewport.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.pointerType === "mouse") return;
    touch = {id:event.pointerId,x:event.clientX,y:event.clientY};
  });
  viewport.addEventListener("pointercancel", () => { touch = null; });
  viewport.addEventListener("pointerup", event => {
    if (!touch || touch.id !== event.pointerId) return;
    const dx = event.clientX-touch.x, dy = event.clientY-touch.y;
    touch = null;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)*1.35) {
      show(current+(dx < 0 ? 1 : -1));
      suppressClick = true;
      setTimeout(() => { suppressClick = false; },300);
    }
  });
  viewport.addEventListener("click", event => {
    if (!suppressClick) return;
    event.preventDefault();
    suppressClick = false;
  },true);
  viewport.addEventListener("pointermove", event => {
    if (reduce.matches || event.pointerType !== "mouse") return;
    const box = viewport.getBoundingClientRect();
    motion("--bay-x", (event.clientX-box.left-box.width/2)/box.width * 22);
    motion("--bay-y", (event.clientY-box.top-box.height/2)/box.height * 14);
  },{passive:true});
  viewport.addEventListener("pointerleave", () => { motion("--bay-x",0); motion("--bay-y",0); });
  window.addEventListener("scroll",() => {
    if (reduce.matches || scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      const box = viewport.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) return;
      const delta = (innerHeight/2-box.top-box.height/2)/18;
      motion("--bay-scroll",Math.max(-22,Math.min(22,delta)));
    });
  },{passive:true});
  reduce.addEventListener("change", resetMotion);
})();
