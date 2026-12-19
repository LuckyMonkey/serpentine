// UI2: the fridge homepage with fridge.local's cards (wide, a square icon well, the icon's own colour), the
// focus-tiers details (the neighbours show their description and touch icon; the focused card is highlighted and
// the framed panel beside the track shows everything about it), a search box, and cards that spring up into the end
// of the track and fly out of the top of it. Data: <script id="homepage-links"> (fridge.local's fields, or go's).
import { CARD_SIZES, formatLastVisited, mountSerpentine, normalizeCard } from '../src/index.ts';
import { faviconPalette } from '../src/favicon.ts';

const PALETTE_KEY = 'serpentine-palettes-v1';
const PALETTE_MAX = 400;

// Icon colours are measured once per icon and remembered: reading pixels back from a canvas on every visit costs
// a GPU round trip per card, and a remembered colour paints with the card instead of popping in after the icon.
const palettes = (() => {
  try { return new Map(Object.entries(JSON.parse(localStorage.getItem(PALETTE_KEY) || '{}'))); } catch { return new Map(); }
})();
let paletteSave = 0;
function rememberPalette(src, palette) {
  palettes.set(src, palette);
  if (palettes.size > PALETTE_MAX) palettes.delete(palettes.keys().next().value);
  clearTimeout(paletteSave);
  paletteSave = setTimeout(() => {
    try { localStorage.setItem(PALETTE_KEY, JSON.stringify(Object.fromEntries(palettes))); } catch { /* full or private */ }
  }, 800);
}
function applyPalette(card, palette) {
  if (!palette) return;
  card.style.setProperty('--icon-edge', palette.edge);
  card.style.setProperty('--icon-tint', palette.tint);
  card.style.setProperty('--card-ink', palette.ink);
}
function measurePalette(image, card) {
  if (palettes.has(image.src)) return applyPalette(card, palettes.get(image.src));
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, 32, 32);
    const palette = faviconPalette(context.getImageData(0, 0, 32, 32).data, 32, 32);
    rememberPalette(image.src, palette || null);
    applyPalette(card, palette);
  } catch { /* cross-origin or undecodable icons keep the neutral palette */ }
}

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

// The homepage owns the rest of the window: the track must fit on screen, or cards would enter and leave below the
// fold where nobody sees them (the root is then sized to what is left under the page header).
function fit() {
  const top = root.getBoundingClientRect().top + window.scrollY;
  root.style.height = `${Math.max(360, window.innerHeight - top - 8)}px`;
}
fit();
window.addEventListener('resize', fit);

const shell = el('div', 'shell');
const search = el('input', 'search');
search.type = 'search';
search.placeholder = 'Search links…';
search.autocomplete = 'off';
search.spellcheck = false;
search.setAttribute('aria-label', 'Search links. Enter opens the first one.');
const track = el('nav', 'track');
track.setAttribute('aria-label', 'Your links');
const board = el('div', 'cards');
board.tabIndex = 0;
board.setAttribute('aria-label', 'Your links. Use the wheel or the arrow keys to move one place.');
const hint = el('p', 'hint');
const panel = el('aside', 'focus-panel');
panel.setAttribute('aria-live', 'polite');
track.append(board);
shell.append(search, track, panel, hint);

function iconSource(item) {
  return item.touchIcon || item.icon || item.favicon;
}

// The touch icon (sharp, 180 px) is only fetched for the cards that show it: the focused one and its neighbours.
function wantTouch(index) {
  const card = cards[index];
  const item = data[index];
  if (!card || !item?.touchIcon || card.querySelector('.icon-touch')) return;
  const image = el('img', 'icon-touch');
  image.alt = '';
  image.decoding = 'async';
  image.addEventListener('load', () => card.classList.add('touch-ready'), { once: true });
  image.addEventListener('error', () => image.remove(), { once: true });
  image.src = item.touchIcon;
  card.querySelector('.icon-well').append(image);
}

const cards = data.map((item, index) => {
  const card = el('a', 'card');
  card.href = item.url;   // no title tooltip: the browser already shows the address, and the details card everything else
  if (item.house) card.classList.add('hero');   // the house's own front page (go sends house; fridge.local's hero is a picture)
  const well = el('span', 'icon-well');
  well.setAttribute('aria-hidden', 'true');
  well.append(el('span', 'icon-fallback', (item.name || '?').trim().slice(0, 1).toUpperCase()));
  if (item.favicon) {
    const image = el('img', 'favicon');
    image.alt = '';
    image.decoding = 'async';
    if (index > 40) image.loading = 'lazy';
    const cached = palettes.get(item.favicon);
    if (cached) applyPalette(card, cached);
    image.addEventListener('load', () => {
      card.classList.add('icon-ready');
      // A hand-picked icon (64 px, or a drawing) fills the well, as on fridge.local; a 16 px favicon stays sharp in the middle.
      if (image.naturalWidth >= 48 || /\.svg(\?|$)/i.test(item.favicon)) image.classList.add('full');
      if (!cached) measurePalette(image, card);
    }, { once: true });
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = item.favicon;
    well.append(image);
  }
  const copy = el('span', 'copy');
  copy.append(el('span', 'name', item.name), el('span', 'url', item.description || hostOf(item.url)));
  card.append(well, copy);
  card.dataset.index = String(index);
  return card;
});
board.append(...cards);
root.replaceChildren(shell);

function fact(list, key, value) {
  if (!value) return;
  list.append(el('dt', '', key), el('dd', '', value));
}

function showPanel(index) {
  const item = data[index];
  const card = cards[index];
  if (!item) { panel.hidden = true; panel.replaceChildren(); return; }
  panel.hidden = false;
  panel.style.setProperty('--icon-tint', card.style.getPropertyValue('--icon-tint') || '#e4e7ed');
  panel.style.setProperty('--icon-edge', card.style.getPropertyValue('--icon-edge') || '#faf9f6');
  const visual = el('div', 'focus-visual');
  const source = item.screenshot || iconSource(item);
  const letter = el('span', 'focus-letter', (item.name || '?').trim().slice(0, 1).toUpperCase());
  visual.append(letter);
  if (source) {
    const image = el('img', item.screenshot ? 'focus-shot' : 'focus-icon');
    image.alt = '';
    image.decoding = 'async';
    image.addEventListener('load', () => { letter.remove(); image.classList.add('ready'); }, { once: true });
    // A missing touch icon falls back to the favicon before the letter.
    image.addEventListener('error', () => {
      if (item.favicon && image.src !== new URL(item.favicon, location.href).href) image.src = item.favicon; else image.remove();
    });
    image.src = source;
    visual.append(image);
  }
  const title = el('h2', '', item.name);
  const host = el('p', 'focus-host', hostOf(item.url));
  const description = el('p', 'focus-description', item.description || '');
  const facts = el('dl');
  Object.entries(item.meta || {}).forEach(([key, value]) => fact(facts, key, value));
  fact(facts, 'Last visited', formatLastVisited(item.lastVisited));
  if (item.visits !== undefined) fact(facts, 'Visits', String(item.visits));
  const open = el('a', 'focus-open', 'Open');
  open.href = item.url;
  const address = el('a', 'focus-url', item.url);
  address.href = item.url;
  panel.replaceChildren(visual, title, host, description, facts, open, address);
  panel.classList.remove('is-changing');
  void panel.offsetWidth;   // restart the short fade-in for every new focus
  panel.classList.add('is-changing');
}

let view = null;
let shown = cards.map((_, index) => index);
function mount(indexes) {
  view?.destroy();
  shown = indexes;
  const set = new Set(indexes);
  cards.forEach((card, index) => { card.hidden = !set.has(index); });
  const subset = indexes.map(index => cards[index]);
  view = mountSerpentine(board, subset, (first, last, total) => {
    hint.textContent = !total ? (search.value ? 'nothing matches' : 'no links yet') : last - first + 1 === total ? `all ${total} links` : `${first}–${last} of ${total} · wheel or ↑ ↓ to move`;
  }, position => {
    const index = shown[position];
    [position - 1, position, position + 1].forEach(p => shown[p] !== undefined && wantTouch(shown[p]));
    showPanel(index);
  }, { sizes: CARD_SIZES, spring: 26 });
  if (!indexes.length) showPanel(-1);
}
mount(shown);

function matches(item, words) {
  const text = `${item.name} ${hostOf(item.url)} ${item.description || ''} ${Object.values(item.meta || {}).join(' ')}`.toLowerCase();
  return words.every(word => text.includes(word));
}
let searchTimer = 0;
search.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    mount(words.length ? data.flatMap((item, index) => matches(item, words) ? [index] : []) : data.map((_, index) => index));
  }, 90);
});
search.addEventListener('keydown', event => {
  if (event.key === 'Enter' && shown.length) window.location.href = data[shown[0]].url;
  if (event.key === 'Escape') { search.value = ''; search.dispatchEvent(new Event('input')); }
  if (event.key === 'ArrowDown') { event.preventDefault(); board.focus(); }
});
// Typing anywhere on the page starts a search, as on fridge.local.
document.addEventListener('keydown', event => {
  if (event.target !== document.body || event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
  search.focus();
});
document.documentElement.classList.add('js-ready');
