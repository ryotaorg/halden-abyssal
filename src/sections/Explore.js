import { html, Icon, useEffect, useRef, useState } from '../ui.js';
import { EXPLORE } from '../content.js';
import { engine, grab, look, moveCloser, release, rotateTo, setOpen, setZoom, turnBezel, view, zoomBy, zoomLevel } from '../stage.js';

const { gsap, ScrollTrigger } = window;
const PX = 3;      // pixels of the scale per degree

/** Free camera with its own controls: a degree scale, zoom, camera stops, bracelet and bezel. */
export function Explore() {
  const root = useRef(), area = useRef(), scale = useRef(), value = useRef(), zoom = useRef(), full = useRef(false);
  const [preset, setPreset] = useState('hero'), [open, setStrap] = useState(false), [locked, setLocked] = useState(false);

  useEffect(() => grab(area.current, { onStart: () => setPreset(null), onDouble: moveCloser, wheel: () => full.current }), []);

  // the scale and the slider follow the camera
  useEffect(() => {
    let shown = null;
    const sync = () => {
      const r = root.current.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const deg = Math.round(((view.az % 360) + 360) % 360) % 360, key = view.az.toFixed(2) + view.d.toFixed(1);
      if (key === shown) return;
      shown = key;
      scale.current.style.setProperty('--shift', `${-view.az * PX}px`);
      scale.current.setAttribute('aria-valuenow', deg);
      value.current.textContent = `${deg}°`;
      if (document.activeElement !== zoom.current) zoom.current.value = zoomLevel();
    };
    gsap.ticker.add(sync);
    const leave = ScrollTrigger.create({ trigger: root.current, start: 'top 70%', end: 'bottom 30%', onLeave: reset, onLeaveBack: reset });
    function reset() { release(); setPreset('hero'); setStrap(false); }
    return () => { gsap.ticker.remove(sync); leave.kill(); };
  }, []);

  useEffect(() => {
    full.current = locked;
    if (locked) root.current.scrollIntoView();
    document.documentElement.classList.toggle('is-locked', locked);
    if (!locked) return;
    const key = e => { if (e.key === 'Escape') setLocked(false); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [locked]);

  const drag = e => {
    const from = view.az, x = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId); setPreset(null);
    const move = ev => rotateTo(from - (ev.clientX - x) / PX), el = e.currentTarget;
    const end = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  };
  const keys = e => {
    const d = { ArrowLeft: -10, ArrowRight: 10 }[e.key];
    if (d) { e.preventDefault(); setPreset(null); rotateTo(view.az + d); }
  };
  const choose = id => { setPreset(id); setStrap(id === 'caseback'); look(id); };

  return html`
    <section class=${`explore ${locked ? 'explore--full' : ''}`} id="explore" ref=${root} data-shot="explore">
      <div class="grab" ref=${area}></div>
      <div class="explore__head layer" data-reveal><h2>${EXPLORE.title}</h2><p>${EXPLORE.hint}</p></div>
      <button type="button" class="round explore__full layer" aria-pressed=${locked} aria-label=${locked ? 'Закрыть полный экран' : 'Во весь экран'} onClick=${() => setLocked(!locked)}><${Icon} name=${locked ? 'close' : 'expand'} /></button>
      <div class="deck layer">
        <div class="deck__turn">
          <output ref=${value}>336°</output>
          <div class="scale" ref=${scale} role="slider" tabindex="0" aria-label="Поворот часов" aria-valuemin="0" aria-valuemax="360" aria-valuenow="336" onPointerDown=${drag} onKeyDown=${keys}></div>
        </div>
        <div class="deck__stops" role="toolbar" aria-label="Ракурсы">
          ${EXPLORE.presets.map(p => html`<button type="button" key=${p.id} aria-pressed=${preset === p.id} onClick=${() => choose(p.id)}>${p.label}</button>`)}
        </div>
        <div class="deck__tools">
          <div class="zoom">
            <button type="button" class="round" aria-label="Отдалить" onClick=${() => zoomBy(1.3)}><${Icon} name="minus" /></button>
            <input ref=${zoom} type="range" id="zoom" min="0" max="1" step="0.01" defaultValue="0.24" aria-label="Приближение" onInput=${e => setZoom(+e.target.value)} />
            <button type="button" class="round" aria-label="Приблизить" onClick=${() => zoomBy(0.77)}><${Icon} name="plus" /></button>
          </div>
          <button type="button" class="tool" onClick=${turnBezel}>Повернуть безель</button>
          <button type="button" class="tool" aria-pressed=${open} onClick=${() => { setStrap(!open); setOpen(!open); }}>${open ? 'Застегнуть браслет' : 'Раскрыть браслет'}</button>
        </div>
      </div>
    </section>`;
}
