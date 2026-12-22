import { html, Button, Icon, useEffect, useRef, useState } from '../ui.js';
import { COLLECTION, FINALE, FOOTER } from '../content.js';
import { changeLook, grab, release, shot, user } from '../stage.js';
import { jumpTo } from '../choreography.js';

const { gsap, ScrollTrigger } = window;

/** Closing scene. The collection shows the same watch in three finishes. */
export function Finale() {
  const root = useRef(), area = useRef(), look = useRef('graphite');
  const [open, setOpen] = useState(false), [current, setCurrent] = useState('graphite');

  const wear = id => { if (id === look.current) return; changeLook(look.current, id); look.current = id; setCurrent(id); };
  const show = on => {
    setOpen(on);
    // the watch rises to the middle of the screen
    if (on) gsap.to(user, { ox: -shot.ox, oy: -shot.oy + 0.07, k: 1.5, duration: 1.4, ease: 'power3.inOut', overwrite: 'auto' });
    else { release(); wear('graphite'); }
  };
  useEffect(() => grab(area.current), []);
  useEffect(() => {
    if (!open) return;
    const t = ScrollTrigger.create({ trigger: root.current, start: 'top 45%', onLeaveBack: () => show(false) });
    const key = e => { if (e.key === 'Escape') show(false); };
    addEventListener('keydown', key);
    return () => { t.kill(); removeEventListener('keydown', key); };
  }, [open]);

  return html`
    <section class=${`finale ${open ? 'finale--open' : ''}`} id="finale" ref=${root} data-shot="finale">
      <div class="grab" ref=${area}></div>
      <div class="finale__text layer" data-reveal>
        <h2 lang="en">${FINALE.title.map(l => html`<span key=${l}>${l}</span>`)}</h2>
        <p class="finale__name">${FINALE.name}</p>
        <${Button} onClick=${() => show(true)}>${FINALE.cta}<//>
      </div>
      <div class="collection layer" aria-hidden=${!open} inert=${open ? undefined : ''}>
        <div class="collection__items" role="radiogroup" aria-label="Исполнения Halden Abyssal">
          ${COLLECTION.map(c => html`
            <button type="button" key=${c.id} role="radio" aria-checked=${current === c.id} onClick=${() => wear(c.id)}>
              <i style=${{ background: `linear-gradient(135deg, ${c.swatch[0]} 50%, ${c.swatch[1]} 50%)` }}></i><b>${c.name}</b><span>${c.text}</span>
            </button>`)}
        </div>
        <button type="button" class="round" aria-label="Закрыть коллекцию" onClick=${() => show(false)}><${Icon} name="close" /></button>
      </div>
      <footer class="layer"><p>${FOOTER}</p><button type="button" class="round" aria-label="Наверх" onClick=${() => jumpTo('top')}><${Icon} name="up" /></button></footer>
    </section>`;
}
