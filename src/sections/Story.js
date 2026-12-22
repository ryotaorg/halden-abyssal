import { html } from '../ui.js';
import { DESIGN, ENGINEERING } from '../content.js';

/** A camera stop: while its text is on screen the camera rests on one detail. */
const Step = ({ shot, side, name, title, text }) => html`
  <article class=${`step step--${side}`} data-shot=${shot}>
    <div class="copy" data-reveal>
      ${name && html`<p class="copy__name">${name}</p>`}
      <h3>${title}</h3>
      <p>${text}</p>
    </div>
  </article>`;

export const Design = () => html`
  <section id="design">
    <div class="opening" data-shot="design-intro">
      <div class="opening__text layer" data-reveal><h2>${DESIGN.title}</h2><p>${DESIGN.text}</p></div>
    </div>
    ${DESIGN.steps.map(s => html`<${Step} key=${s.shot} ...${s} />`)}
  </section>`;

export const Engineering = () => html`
  <section id="engineering">
    <div class="opening opening--centre" data-shot="eng-intro">
      <div class="opening__text layer" data-reveal><h2 class="caps">${ENGINEERING.title}</h2></div>
    </div>
    ${ENGINEERING.steps.map(s => html`<${Step} key=${s.shot} ...${s} />`)}
  </section>`;
