// UI3: the fridge homepage (and Frown's). fridge.local's serpentine of links, as small favicon pills; cards grow as
// they near the focused one, which opens up in place: its touch icon (the iOS home-screen icon), name, address and
// what it is. No side panel: everything happens on the track. Data: <script id="homepage-links"> (go's or
// fridge.local's fields). Cheap on purpose: one transform per card per frame (the engine's), the growing is a
// transform on the inner face, icon colours are never measured, and touch icons are fetched while the page is idle.
import { computeResponsiveLayout, mountSerpentine, normalizeCard } from '../src/index.ts';

/** Pill slots: 40 px high; phones get two columns (172 px), wide screens up to six (190 px). */
export const HOMEPAGE_SIZES = { maxWidth: 210, compactMaxWidth: 172, height: 40, compactHeight: 40, maxColumns: 4 };
/** Cards on the track at once (owner 2026-12-23: 4 x 4; phones 2 x 8). */
const AT_ONCE = 16;
/** px the focus's neighbours step aside so nothing overlaps: on a 56 px row pitch the opened card (2.3 rows of 40 px)
 *  and the grown neighbours (x1.16, x1.07) leave even ~4 px gaps down to the third card, which does not move. */
const PUSH = { 1: 17, 2: 10 };

function hostOf(url) {
  try { return new URL(url, window.location.href).hostname.replace(/^www\./, ''); } catch { return url; }
}
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const root = document.getElementById('serpentine-root');
const source = JSON.parse(document.getElementById('homepage-links')?.textContent || '[]');
const data = source.map(item => normalizeCard({ ...item, url: item.url || item.link }));

// The track is exactly as tall as 16 cards need (4 rows of 4; phones 8 rows of 2), never the whole window: fewer cards
// on screen, less to move. The smallest height whose layout shows 16 slots.
function fit() {
  const width = root.clientWidth || window.innerWidth;
  let height = 200;
  while (height < 1400 && computeResponsiveLayout(width, height, AT_ONCE, HOMEPAGE_SIZES).metrics.visibleSlotCount < AT_ONCE) height += 4;
  board.style.height = `${height}px`;
}
let fitWidth = window.innerWidth;
window.addEventListener('resize', () => {
  // Phones resize the window as the address bar slides; only a real change of size refits the track.
  if (window.innerWidth !== fitWidth) { fitWidth = window.innerWidth; fit(); }
});

const shell = el('div', 'shell');
// The page's bar already has a search box: when the host marks it (data-links-search), it also filters the track and
// there is no second box. Otherwise (Frown, fridge.local) the track brings its own.
const outside = document.querySelector('[data-links-search], #linksearch');
const search = outside || el('input', 'search');
if (!outside) {
  search.type = 'search';
  search.placeholder = 'Search links…';
  search.autocomplete = 'off';
  search.spellcheck = false;
  search.enterKeyHint = 'go';
  search.setAttribute('aria-label', 'Search links. Enter opens the first one.');
}
const board = el('nav', 'cards');
board.tabIndex = 0;
board.setAttribute('aria-label', 'Your links. Use the wheel, a swipe or the arrow keys to move.');
const hint = el('p', 'hint');
if (outside) shell.append(board, hint); else shell.append(search, board, hint);

// ---- touch icons: fetched once, while the page is idle, for the cards that may open; the browser keeps them a week
const fetched = new Set();
const idle = window.requestIdleCallback || (fn => setTimeout(fn, 200));
function prefetch(indexes) {
  const urls = indexes.map(i => data[i]?.touchIcon).filter(url => url && !fetched.has(url));
  if (!urls.length) return;
  idle(() => urls.forEach(url => { fetched.add(url); const image = new Image(); image.decoding = 'async'; image.src = url; }));
}
function wantTouch(index) {
  const card = cards[index];
  const item = data[index];
  if (!card || !item?.touchIcon || card.querySelector('.touch')) return;
  fetched.add(item.touchIcon);
  const image = el('img', 'touch');
  image.alt = '';
  image.decoding = 'async';
  image.addEventListener('load', () => card.classList.add('touch-ready'), { once: true });
  image.addEventListener('error', () => image.remove(), { once: true });
  image.src = item.touchIcon;
  card.querySelector('.icon').append(image);
}

function details(item) {
  const bits = [item.meta?.Category, hostOf(item.url)].filter(Boolean);
  return bits.join(' · ');
}

const cards = data.map((item, index) => {
  const card = el('a', 'card');
  card.href = item.url;
  if (item.house) card.classList.add('house');
  const face = el('span', 'face');
  const icon = el('span', 'icon');
  icon.setAttribute('aria-hidden', 'true');
  icon.append(el('span', 'letter', (item.name || '?').trim().slice(0, 1).toUpperCase()));
  if (item.favicon) {
    const image = el('img', 'favicon');
    image.alt = '';
    image.decoding = 'async';
    if (index > 48) image.loading = 'lazy';
    image.addEventListener('load', () => card.classList.add('icon-ready'), { once: true });
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = item.favicon;
    icon.append(image);
  }
  const copy = el('span', 'copy');
  copy.append(el('span', 'name', item.name || hostOf(item.url)), el('span', 'host', details(item)));
  if (item.description) copy.append(el('span', 'about', item.description));
  face.append(icon, copy);
  card.append(face);
  return card;
});
board.append(...cards);
root.replaceChildren(shell);
fit();

// ---- the neighbours step aside along the track, away from the opened card
let pushed = [];
function arrange(position) {
  pushed.forEach(card => { card.style.removeProperty('--push-x'); card.style.removeProperty('--push-y'); card.removeAttribute('data-near'); });
  pushed = [];
  const here = view?.slotCenter(position);
  for (const d of [-2, -1, 1, 2]) {
    const index = shown[position + d];
    if (index === undefined) continue;
    const card = cards[index];
    if (Math.abs(d) === 2) card.setAttribute('data-near', '');
    const there = view?.slotCenter(position + d);
    if (here && there) {
      const dx = there.x - here.x;
      const dy = there.y - here.y;
      const amount = PUSH[Math.abs(d)];
      if (Math.abs(dy) >= Math.abs(dx)) card.style.setProperty('--push-y', `${Math.sign(dy) * amount}px`);
      else card.style.setProperty('--push-x', `${Math.sign(dx) * amount}px`);
    }
    pushed.push(card);
  }
}

let view = null;
let shown = cards.map((_, index) => index);
function mount(indexes) {
  view?.destroy();
  view = null;
  shown = indexes;
  const set = new Set(indexes);
  cards.forEach((card, index) => { card.hidden = !set.has(index); });
  view = mountSerpentine(board, indexes.map(index => cards[index]), (first, last, total) => {
    hint.textContent = !total ? (search.value ? 'Nothing matches.' : 'No links yet.') : last - first + 1 === total ? (total === 1 ? "1 link" : `All ${total} links`) : `${first}–${last} of ${total}`;
  }, position => {
    [position - 2, position - 1, position, position + 1, position + 2].forEach(p => shown[p] !== undefined && wantTouch(shown[p]));
    prefetch(shown.slice(Math.max(0, position - 6), position + 7));
    arrange(position);
  }, { sizes: HOMEPAGE_SIZES, spring: 18 });
  // Phones: the focus sits mid-track and stays there while a finger moves the links past it.
  const middle = window.innerWidth < 600 ? Math.min(indexes.length - 1, Math.floor(view.visibleCount() / 4)) : 0;
  if (middle > 0) view.focus(middle); else arrange(0);
  prefetch(shown.slice(0, view.visibleCount() + 6));
}
mount(shown);

function matches(item, words) {
  const text = `${item.name} ${hostOf(item.url)} ${item.description || ''} ${Object.values(item.meta || {}).join(' ')}`.toLowerCase();
  return words.every(word => text.includes(word));
}
let searchTimer = 0;
let lastQuery = '';
function runSearch() {
  const query = search.value.trim().toLowerCase();
  if (query === lastQuery) return;
  lastQuery = query;
  const words = query.split(/\s+/).filter(Boolean);
  mount(words.length ? data.flatMap((item, index) => matches(item, words) ? [index] : []) : data.map((_, index) => index));
}
search.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(runSearch, 80); });
search.addEventListener('search', runSearch);   // the clear (x) button
if (!outside) {
  search.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); runSearch(); if (shown.length) window.location.href = data[shown[0]].url; }
    if (event.key === 'Escape') { search.value = ''; runSearch(); }
    if (event.key === 'ArrowDown') { event.preventDefault(); board.focus(); }
  });
}
// Typing anywhere on the page (nowhere else to type) starts a search.
document.addEventListener('keydown', event => {
  if (event.target !== document.body || event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
  search.focus();
});
document.documentElement.classList.add('js-ready');
