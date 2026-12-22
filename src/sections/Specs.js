import { html, useEffect, useRef } from '../ui.js';
import { SPECS } from '../content.js';
import * as stage from '../stage.js';

const num = v => String(v).replace('.', ',');
const Figure = ({ value, unit, label }) => html`<div class="figure"><p><b data-count=${value}>${num(value)}</b> ${unit}</p><span>${label}</span></div>`;

// dimension lines in the coordinates of the watch: [from, to, label, helper lines, label offset]
const LINES = {
  front: [
    [[-20.5, -42, 0], [20.5, -42, 0], '41 мм', [[[-20.5, 0, 0], [-20.5, -43.5, 0]], [[20.5, 0, 0], [20.5, -43.5, 0]]], [0, 20]],
    [[-29, -23.9, 0], [-29, 23.9, 0], '48 мм', [[[-13, 23.9, 0], [-30.5, 23.9, 0]], [[-13, -23.9, 0], [-30.5, -23.9, 0]]], [-34, 5]],
    [[-10.4, 41, 0], [10.4, 41, 0], '21 мм', [[[-10.4, 27, 0], [-10.4, 42.5, 0]], [[10.4, 27, 0], [10.4, 42.5, 0]]], [0, -10]],
  ],
  side: [[[0, 41, 6.3], [0, 41, -5.9], '12,2 мм', [[[0, 14, 6.3], [0, 42.5, 6.3]], [[0, 20, -5.9], [0, 42.5, -5.9]]], [0, -10]]],
};

/** Dimension lines are projected with the camera of the 3D scene, so they always touch the real edges. */
function Dimensions() {
  const svg = useRef();
  useEffect(() => {
    const groups = [['front', 1], ['side', 2]].map(([k, at]) => ({ at, g: svg.current.querySelector(`[data-set=${k}]`), lines: LINES[k] }));
    let wasOn = false;
    stage.onceReady(engine => {
      engine.onDraw = e => {
        const d = stage.shot.dim, on = d > 0.02;
        if (!on && !wasOn) return;
        wasOn = on;
        for (const { at, g, lines } of groups) {
          const o = Math.max(0, 1 - Math.abs(d - at) * 4) * stage.shot.vis;
          g.style.opacity = o;
          if (!o) continue;
          lines.forEach(([a, b, , help, [dx, dy]], i) => {
            const n = g.children[i], p = e.project(...a), q = e.project(...b), seg = (u, v) => `M${u[0].toFixed(1)} ${u[1].toFixed(1)}L${v[0].toFixed(1)} ${v[1].toFixed(1)}`;
            n.children[0].setAttribute('d', seg(p, q) + help.map(([u, v]) => seg(e.project(...u), e.project(...v))).join(''));
            n.children[1].setAttribute('x', (p[0] + q[0]) / 2 + dx); n.children[1].setAttribute('y', (p[1] + q[1]) / 2 + dy);
          });
        }
      };
    });
  }, []);
  return html`<svg class="dimensions" ref=${svg} aria-hidden="true">${Object.entries(LINES).map(([k, lines]) => html`<g key=${k} data-set=${k} style=${{ opacity: 0 }}>${lines.map(([, , label]) => html`<g key=${label}><path /><text>${label}</text></g>`)}</g>`)}</svg>`;
}

export const Specs = () => html`
  <section id="specs" class="specs">
    <${Dimensions} />
    <div class="spec" data-shot="spec-front">
      <div class="spec__copy layer" data-reveal><h2>${SPECS.title}</h2>${SPECS.front.figures.map(f => html`<${Figure} key=${f.label} ...${f} />`)}</div>
    </div>
    <div class="spec" data-shot="spec-side">
      <div class="spec__copy layer" data-reveal>${SPECS.side.figures.map(f => html`<${Figure} key=${f.label} ...${f} />`)}</div>
    </div>
    <div class="sheet layer" data-shot="spec-list">
      <dl data-reveal>${SPECS.list.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
    </div>
  </section>`;
