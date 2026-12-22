// Scroll choreography: one GSAP timeline drives the camera through every [data-shot] on the page.
import { calm, shot, release } from './stage.js';
import { shotFor } from './shots.js';
import { num } from './content.js';

const { gsap, ScrollTrigger, ScrollToPlugin } = window;
gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
ScrollTrigger.config({ ignoreMobileResize: true });

let timeline = null;

function buildCamera() {
  timeline?.scrollTrigger?.kill(); timeline?.kill();
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const keys = [...document.querySelectorAll('[data-shot]')].map(el => {
    const r = el.getBoundingClientRect();
    return { at: gsap.utils.clamp(0, max, r.top + scrollY + r.height / 2 - innerHeight / 2), view: shotFor(el.dataset.shot) };
  }).sort((a, b) => a.at - b.at);
  timeline = gsap.timeline({ scrollTrigger: { start: 0, end: max, scrub: calm ? true : 0.9 } });
  timeline.set(shot, { ...keys[0].view, immediateRender: false }, 0);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1], span = b.at - a.at, hold = span * 0.13;
    if (span < 1) continue;
    timeline.fromTo(shot, { ...a.view }, { ...b.view, duration: span - hold * 2, ease: 'power2.inOut', immediateRender: false }, a.at + hold);
  }
  timeline.set({}, {}, max);
  Object.assign(shot, shotAt(keys, scrollY));
}
// view at the current scroll position before the first scroll event
function shotAt(keys, y) { let k = keys[0]; for (const q of keys) if (q.at <= y + 1) k = q; return k.view; }

function reveals() {
  if (calm) return;
  for (const group of document.querySelectorAll('[data-reveal]')) {
    gsap.from(group.children, {
      y: 44, autoAlpha: 0, duration: 1.1, ease: 'power3.out', stagger: 0.09,
      scrollTrigger: { trigger: group, start: 'top 82%', toggleActions: 'play none none reverse' },
    });
  }
  for (const el of document.querySelectorAll('[data-count]')) {
    const end = +el.dataset.count, digits = end % 1 ? 1 : 0, n = { v: 0 };
    const show = () => { el.textContent = num(n.v, digits); };
    gsap.to(n, { v: end, duration: 1.6, ease: 'power3.out', onUpdate: show, scrollTrigger: { trigger: el, start: 'top 85%', toggleActions: 'play none none reset' } });
  }
}

export function setupScroll() {
  buildCamera(); reveals();
  let w = innerWidth, h = innerHeight, t;
  addEventListener('resize', () => {
    clearTimeout(t);
    // phone browsers change the height while scrolling: only real changes count
    t = setTimeout(() => { if (innerWidth === w && Math.abs(innerHeight - h) < 140) return; w = innerWidth; h = innerHeight; buildCamera(); ScrollTrigger.refresh(); }, 180);
  });
  document.fonts?.ready.then(() => { buildCamera(); ScrollTrigger.refresh(); });
}

/** After a change of language: rebuilds the camera path only if the page became longer or shorter. */
let length = 0;
export function relayout() {
  const now = document.documentElement.scrollHeight;
  if (now === length) return;
  length = now; buildCamera(); ScrollTrigger.refresh();
}

/** Near sections scroll smoothly, distant ones change through black. */
export function jumpTo(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const y = Math.round(el.getBoundingClientRect().top + scrollY + (+el.dataset.offset || 0) * innerHeight);
  release(0.6);
  if (calm) return scrollTo(0, y);
  if (Math.abs(y - scrollY) < innerHeight * 1.6) return gsap.to(window, { scrollTo: { y, autoKill: true }, duration: 1.3, ease: 'power3.inOut' });
  const cut = () => { scrollTo(0, y); ScrollTrigger.update(); timeline.scrollTrigger.getTween?.()?.progress(1); };
  gsap.timeline().to('#veil', { autoAlpha: 1, duration: 0.45, ease: 'power2.in' }).add(cut).add(cut, '+=0.12').to('#veil', { autoAlpha: 0, duration: 0.9, ease: 'power2.out' }, '+=0.15');
}
