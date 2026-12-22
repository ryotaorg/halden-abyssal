import { html, Button, useEffect, useRef } from '../ui.js';
import { HERO, DEPTH } from '../content.js';
import { grab } from '../stage.js';
import { jumpTo } from '../choreography.js';

const Word = ({ text }) => html`<span class="word">${[...text].map((c, i) => html`<span class="char" key=${i}><i>${c}</i></span>`)}</span>`;

/** The name stands behind the watch: the canvas is transparent and lies above the title. */
export function Hero() {
  const area = useRef();
  useEffect(() => grab(area.current), []);
  return html`
    <section class="hero" id="top" data-shot="hero">
      <h1 class="hero__title" aria-label="Halden Abyssal"><${Word} text="HALDEN" /><${Word} text="ABYSSAL" /></h1>
      <div class="grab" ref=${area}></div>
      <div class="hero__foot layer">
        <p class="hero__lead">${HERO.lead}</p>
        <${Button} onClick=${() => jumpTo('explore')}>${HERO.cta}<//>
        <p class="hero__depth">${DEPTH}</p>
      </div>
    </section>`;
}
