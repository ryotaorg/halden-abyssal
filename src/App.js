import { html, Crown, Icon, Wordmark, memo, useEffect, useRef, useState } from './ui.js';
import { NAV } from './content.js';
import { calm, playIntro, start } from './stage.js';
import { jumpTo, setupScroll } from './choreography.js';
import { Hero } from './sections/Hero.js';
import { Design, Engineering } from './sections/Story.js';
import { Explore } from './sections/Explore.js';
import { Specs } from './sections/Specs.js';
import { Finale } from './sections/Finale.js';

const { gsap, ScrollTrigger } = window;
const MODEL_SIZE = 1206428;

function Nav() {
  const [open, setOpen] = useState(false), [active, setActive] = useState(null);
  useEffect(() => {
    const t = NAV.map(({ id }) => ScrollTrigger.create({ trigger: '#' + id, start: 'top 50%', end: 'bottom 50%', onToggle: s => setActive(a => s.isActive ? id : a === id ? null : a) }));
    return () => t.forEach(x => x.kill());
  }, []);
  useEffect(() => { document.documentElement.classList.toggle('menu-open', open); }, [open]);
  const go = id => { setOpen(false); jumpTo(id); };
  return html`
    <header class="nav">
      <a href="#top" class="nav__logo" onClick=${e => { e.preventDefault(); go('top'); }}><${Crown} /><${Wordmark} /></a>
      <nav aria-label="Разделы">${NAV.map(n => html`<a key=${n.id} href=${'#' + n.id} aria-current=${active === n.id ? 'true' : undefined} onClick=${e => { e.preventDefault(); go(n.id); }}>${n.label}</a>`)}</nav>
      <button type="button" class="nav__menu" aria-expanded=${open} aria-label=${open ? 'Закрыть меню' : 'Открыть меню'} onClick=${() => setOpen(!open)}><${Icon} name=${open ? 'close' : 'menu'} /></button>
    </header>`;
}

// the page itself never re-renders: scroll animation owns it
const Page = memo(() => html`<main><${Hero} /><${Design} /><${Engineering} /><${Explore} /><${Specs} /><${Finale} /></main>`, () => true);

export function App() {
  const canvas = useRef(), bar = useRef();
  const [state, setState] = useState('loading');

  useEffect(() => {
    history.scrollRestoration = 'manual';
    scrollTo(0, 0);
    document.documentElement.classList.add('is-locked');
    start(canvas.current, got => { bar.current.style.transform = `scaleX(${Math.min(1, got / MODEL_SIZE)})`; })
      .then(() => { setState('ready'); document.documentElement.classList.remove('is-locked'); setupScroll(); opening(); })
      .catch(err => { console.error(err); setState('error'); });
  }, []);

  return html`
    <div class="backdrop" aria-hidden="true"><i></i></div>
    <canvas ref=${canvas} id="stage" role="img" aria-label="3D-модель часов Halden Abyssal"></canvas>
    <${Nav} />
    <${Page} />
    <div id="veil" aria-hidden="true"></div>
    ${state !== 'ready' && html`<div class="loader" role="status"><${Crown} />${state === 'error' ? html`<p>Модель не загрузилась. Обновите страницу.</p>` : html`<i><b ref=${bar}></b></i><p class="sr">Загрузка</p>`}</div>`}`;
}

function opening() {
  const tl = playIntro();
  if (calm) return;
  tl.from('.hero__title .char i', { yPercent: 112, duration: 1.5, ease: 'expo.out', stagger: { each: 0.045, from: 'center' } }, 1.0)
    .from('.hero__foot > *', { y: 26, autoAlpha: 0, duration: 1.1, ease: 'power3.out', stagger: 0.1 }, 1.9)
    .from('.nav', { autoAlpha: 0, duration: 1 }, 1.9);
}
