import { formatLastVisited, mountSerpentine, normalizeCard } from '../src/index.ts';
import { faviconPalette } from '../src/favicon.ts';

const palettes = new Map();
function colorFromIcon(image, card) {
  try {
    let palette = palettes.get(image.src);
    if (!palettes.has(image.src)) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 32;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0, 32, 32);
      palette = faviconPalette(context.getImageData(0, 0, 32, 32).data, 32, 32);
      palettes.set(image.src, palette);
    }
    if (!palette) return;
    card.style.setProperty('--icon-edge', palette.edge);
    card.style.setProperty('--icon-tint', palette.tint);
    card.style.setProperty('--card-ink', palette.ink);
  } catch { /* Cross-origin or undecodable icons retain the neutral palette. */ }
}

function hostOf(url) {
  try { return new URL(url, window.location.href).hostname; } catch { return url; }
}

function iconSource(data) {
  return data.touchIcon || data.icon || data.favicon;
}

function fact(key, value) {
  const fragment = document.createDocumentFragment();
  const term = document.createElement('dt');
  term.textContent = key;
  const detail = document.createElement('dd');
  detail.textContent = value;
  fragment.append(term, detail);
  return fragment;
}

function makeFocusPanel(panel, data) {
  if (!data) { panel.hidden = true; panel.replaceChildren(); return; }
  panel.classList.add('is-changing');
  window.requestAnimationFrame(() => panel.classList.remove('is-changing'));
  panel.hidden = false;
  const visual = document.createElement(data.screenshot || iconSource(data) ? 'img' : 'div');
  visual.className = 'focus-visual';
  if (visual instanceof HTMLImageElement) {
    visual.src = data.screenshot || iconSource(data);
    visual.alt = data.screenshot ? `Screenshot of ${data.name}` : `${data.name} icon`;
  } else {
    visual.textContent = data.name.slice(0, 1).toUpperCase();
    visual.setAttribute('aria-hidden', 'true');
  }
  const title = document.createElement('h2');
  title.textContent = data.name;
  const host = document.createElement('p');
  host.className = 'focus-host';
  host.textContent = hostOf(data.url);
  const description = document.createElement('p');
  description.className = 'focus-description';
  description.textContent = data.description || 'No description provided.';
  const facts = document.createElement('dl');
  const visited = formatLastVisited(data.lastVisited);
  if (visited) facts.append(fact('Last visited', visited));
  if (data.visits !== undefined) facts.append(fact('Visits', String(data.visits)));
  Object.entries(data.meta || {}).forEach(([key, value]) => facts.append(fact(key, value)));
  const link = document.createElement('a');
  link.className = 'focus-url';
  link.href = data.url;
  link.textContent = data.url;
  panel.replaceChildren(visual, title, host, description, facts, link);
}

const root = document.getElementById('serpentine-root');
const source = JSON.parse(document.getElementById('homepage-links')?.textContent || '[]');
const data = source.map(item => normalizeCard({ ...item, url: item.url || item.link }));
const shell = document.createElement('nav');
shell.className = 'shell';
shell.tabIndex = 0;
shell.setAttribute('aria-label', 'Fridge links. Use the wheel or arrow keys to move one position.');
const panel = document.createElement('aside');
panel.className = 'focus-panel';
panel.setAttribute('aria-live', 'polite');
const board = document.createElement('div');
board.className = 'cards';
const hint = document.createElement('p');
hint.className = 'hint';
const cards = data.map(item => {
  const card = document.createElement('a');
  card.className = 'card';
  if (item.favicon) card.classList.add('has-favicon');
  if (item.touchIcon) card.classList.add('has-touch-icon');
  if (item.icon) card.classList.add('has-icon');
  card.href = item.url;
  card.title = item.url;
  const icon = document.createElement('span');
  icon.className = 'icon-well';
  icon.setAttribute('aria-hidden', 'true');
  const addIcon = (className, source) => {
    if (!source) return;
    const image = document.createElement('img');
    image.className = className;
    image.src = source;
    image.alt = '';
    image.decoding = 'async';
    image.addEventListener('load', () => colorFromIcon(image, card), { once: true });
    icon.append(image);
  };
  addIcon('favicon', item.favicon);
  addIcon('icon-large', item.icon);
  addIcon('icon-touch', item.touchIcon);
  const fallback = document.createElement('span');
  fallback.className = 'icon-fallback';
  fallback.textContent = (item.name || '?').trim().slice(0, 1).toUpperCase();
  icon.append(fallback);
  const copy = document.createElement('span');
  copy.className = 'copy';
  const name = document.createElement('span');
  name.className = 'name';
  name.textContent = item.name;
  const description = document.createElement('span');
  description.className = 'url';
  description.textContent = item.description || hostOf(item.url);
  copy.append(name, description);
  card.append(icon, copy);
  board.append(card);
  return card;
});
shell.append(panel, board, hint);
root.replaceChildren(shell);
const view = mountSerpentine(board, cards, (first, last, total) => {
  hint.textContent = !total ? 'no links' : last - first + 1 === total ? 'all links visible' : `${first}–${last} of ${total} · wheel or ↑ ↓ to move`;
}, index => makeFocusPanel(panel, data[index]));
if (data.length) makeFocusPanel(panel, data[0]);
document.documentElement.classList.add('js-ready');
