import { html, Crown, Icon, Wordmark, memo, useEffect, useRef, useState } from './ui.js';
import { LANGS, NAV, UI, lang, setLang } from './content.js';
import { calm, playIntro, start } from './stage.js';
import { jumpTo, relayout, setupScroll } from './choreography.js';
import { Hero } from './sections/Hero.js';
import { Design, Engineering } from './sections/Story.js';
import { Explore } from './sections/Explore.js';
import { Specs } from './sections/Specs.js';
import { Finale } from './sections/Finale.js';

const { gsap, ScrollTrigger } = window;
const MODEL_SIZE = 1206428;

/** EN opens a short list with the other languages. */
function LangMenu({ onPick }) {
  const root = useRef(), [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const out = e => { if (!root.current.contains(e.target)) setOpen(false); };
    const key = e => { if (e.key === 'Escape') { setOpen(false); root.current.firstElementChild.focus(); } };
    addEventListener('pointerdown', out); addEventListener('focusin', out); addEventListener('keydown', key);
    return () => { removeEventListener('pointerdown', out); removeEventListener('focusin', out); removeEventListener('keydown', key); };
  }, [open]);
  const pick = l => { setOpen(false); onPick(l); root.current.firstElementChild.focus(); };
  return html`
    <div class=${`lang ${open ? 'lang--open' : ''}`} ref=${root}>
      <button type="button" class="lang__toggle" aria-expanded=${open} aria-label=${`${LANGS[lang].label}, ${UI.language}: ${LANGS[lang].name}`} onClick=${() => setOpen(!open)}>${LANGS[lang].label}</button>
      <div class="lang__list">${Object.keys(LANGS).filter(l => l !== lang).map(l => html`<button type="button" key=${l} lang=${l} aria-label=${`${LANGS[l].label}, ${LANGS[l].name}`} onClick=${() => pick(l)}>${LANGS[l].label}</button>`)}</div>
    </div>`;
}

function Nav({ onLang }) {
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
      <nav aria-label=${UI.sections}>${NAV.map(n => html`<a key=${n.id} href=${'#' + n.id} aria-current=${active === n.id ? 'true' : undefined} onClick=${e => { e.preventDefault(); go(n.id); }}>${n.label}</a>`)}</nav>
      <${LangMenu} onPick=${onLang} />
      <button type="button" class="nav__menu" aria-expanded=${open} aria-label=${open ? UI.closeMenu : UI.openMenu} onClick=${() => setOpen(!open)}><${Icon} name=${open ? 'close' : 'menu'} /></button>
    </header>`;
}

// the page re-renders only for a new language: scroll animation owns it
const Page = memo(() => html`<main><${Hero} /><${Design} /><${Engineering} /><${Explore} /><${Specs} /><${Finale} /></main>`, (a, b) => a.lang === b.lang);

export function App() {
  const canvas = useRef(), bar = useRef();
  const [state, setState] = useState('loading'), [current, setCurrent] = useState(lang);
  const changeLang = l => { setLang(l); setCurrent(l); };
  // text of another length moves the sections, the camera path has to follow
  useEffect(() => { if (state === 'ready') relayout(); }, [current]);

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
    <canvas ref=${canvas} id="stage" role="img" aria-label=${UI.canvas}></canvas>
    <${Nav} onLang=${changeLang} />
    <${Page} lang=${current} />
    <div id="veil" aria-hidden="true"></div>
    ${state !== 'ready' && html`<div class="loader" role="status"><${Crown} />${state === 'error' ? html`<p>${UI.failed}</p>` : html`<i><b ref=${bar}></b></i><p class="sr">${UI.loading}</p>`}</div>`}`;
}

function opening() {
  const tl = playIntro();
  if (calm) return;
  tl.from('.hero__title .char i', { yPercent: 112, duration: 1.5, ease: 'expo.out', stagger: { each: 0.045, from: 'center' } }, 1.0)
    .from('.hero__foot > *', { y: 26, autoAlpha: 0, duration: 1.1, ease: 'power3.out', stagger: 0.1 }, 1.9)
    .from('.nav', { autoAlpha: 0, duration: 1 }, 1.9);
}
