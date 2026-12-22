// Small shared pieces: markup helper, buttons, icons, brand marks.
import htm from 'htm';
import { BRAND } from './brand.js';

export const { createElement, useState, useEffect, useLayoutEffect, useRef, memo } = window.React;
export const html = htm.bind(createElement);

export const Wordmark = () => html`<svg class="wordmark" viewBox=${BRAND.wordmark.box} role="img" aria-label="Halden"><path d=${BRAND.wordmark.d} fill-rule="evenodd" /></svg>`;
export const Crown = () => html`<svg class="crown" viewBox=${BRAND.crown.box} aria-hidden="true"><path d=${BRAND.crown.d} /></svg>`;

const follow = e => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
};

/** Steel button: a highlight follows the pointer. */
export function Button({ children, quiet, ...rest }) {
  return html`<button type="button" class=${quiet ? 'btn btn--quiet' : 'btn'} onPointerMove=${follow} ...${rest}><span>${children}</span></button>`;
}

const ICONS = {
  minus: 'M5 12h14', plus: 'M5 12h14M12 5v14', close: 'M6 6l12 12M18 6L6 18', expand: 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5',
  menu: 'M4 9h16M4 15h16', up: 'M12 19V5M6 11l6-6 6 6',
};
export const Icon = ({ name }) => html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d=${ICONS[name]} /></svg>`;
