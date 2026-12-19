import { formatLastVisited, mountSerpentine } from './src/index.ts';

const svg = (title, color) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 420"><rect width="800" height="420" fill="${color}"/><rect x="42" y="42" width="716" height="64" rx="12" fill="white" opacity=".8"/><text x="72" y="84" font-family="sans-serif" font-size="28" fill="#17202b">${title}</text><rect x="42" y="140" width="320" height="220" rx="14" fill="white" opacity=".65"/><rect x="390" y="140" width="368" height="26" rx="13" fill="white" opacity=".65"/><rect x="390" y="186" width="290" height="26" rx="13" fill="white" opacity=".5"/></svg>`)}`;
const icon = color => svg('icon', color);
const now = Date.now();
const categories = [
  ['Operations', ['Telemetry', 'Gateway', 'Status Board', 'Deployments', 'Runbooks', 'Incident Log', 'Service Map', 'On Call'], '#b9d7ea'],
  ['Home', ['Camera Wall', 'Weather', 'Energy', 'Front Door', 'Garden', 'Grocery List', 'Radio Mesh', 'House Notes'], '#c8d5b9'],
  ['Work', ['Task Queue', 'Calendar', 'Mailroom', 'Drafts', 'Research', 'Meeting Notes', 'Roadmap', 'People'], '#d8b6df'],
  ['Security', ['Patch Watch', 'Access', 'Audit Trail', 'Vault', 'Keys', 'Backups', 'Threats', 'Policy'], '#f0d88b'],
  ['Reference', ['Archive', 'Maps', 'Recipes', 'Library', 'Dictionary', 'Changelog', 'Bookmarks', 'Field Guide'], '#d9c5a8'],
  ['Projects', ['Workshop', 'Prototypes', 'Sketchbook', 'Materials', 'Measurements', 'Shipments', 'Budget', 'Launch Pad'], '#a9c3e2']
];
const data = categories.flatMap(([category, names, color], categoryIndex) => names.map((name, index) => ({
  name,
  url: `https://${name.toLowerCase().replaceAll(' ', '-')}.example.test`,
  description: `${category} links, notes, and useful context.`,
  favicon: icon(color),
  ...(index % 3 === 0 ? { icon: icon('#e8a978') } : {}),
  ...(index % 5 === 0 ? { touchIcon: icon('#dce7c9') } : {}),
  ...(categoryIndex === 0 && index === 0 ? { screenshot: svg('Telemetry dashboard', '#d8ecf5') } : {}),
  lastVisited: now - (index + categoryIndex + 1) * 86400000,
  visits: index * 3 + categoryIndex + 1,
  meta: { Category: category }
})));

const stage = document.getElementById('serpentine-stage');
const status = document.getElementById('serpentine-status');
const panel = document.createElement('aside');
panel.className = 'demo-focus-panel';
const board = document.createElement('div');
board.className = 'demo-board';
stage.append(panel, board);

function showFocus(item) {
  const source = item.screenshot || item.touchIcon || item.icon || item.favicon;
  const visual = document.createElement(source ? 'img' : 'div');
  visual.className = 'demo-focus-visual';
  if (visual instanceof HTMLImageElement) { visual.src = source; visual.alt = `${item.name} preview`; }
  else visual.textContent = item.name.slice(0, 1);
  const title = document.createElement('h2'); title.textContent = item.name;
  const host = document.createElement('p'); host.className = 'demo-focus-host'; host.textContent = new URL(item.url).hostname;
  const description = document.createElement('p'); description.textContent = item.description;
  const facts = document.createElement('p'); facts.className = 'demo-focus-facts'; facts.textContent = [formatLastVisited(item.lastVisited), item.visits && `${item.visits} visits`, ...Object.entries(item.meta || {}).map(([key, value]) => `${key}: ${value}`)].filter(Boolean).join(' · ');
  panel.replaceChildren(visual, title, host, description, facts);
}

const cards = data.map(item => {
  const card = document.createElement('article'); card.className = 'serpentine-card';
  if (item.favicon) card.classList.add('has-favicon');
  if (item.icon) card.classList.add('has-icon');
  if (item.touchIcon) card.classList.add('has-touch-icon');
  const iconWell = document.createElement('span'); iconWell.className = 'demo-icon';
  for (const [className, source] of [['demo-favicon', item.favicon], ['demo-icon-large', item.icon], ['demo-icon-touch', item.touchIcon]]) {
    if (!source) continue;
    const image = document.createElement('img'); image.className = className; image.src = source; image.alt = '';
    iconWell.append(image);
  }
  const fallback = document.createElement('span'); fallback.className = 'demo-icon-fallback'; fallback.textContent = item.name[0]; iconWell.append(fallback);
  const copy = document.createElement('span'); copy.className = 'demo-card-copy';
  const name = document.createElement('span'); name.className = 'demo-card-name'; name.textContent = item.name;
  const description = document.createElement('span'); description.className = 'demo-card-description'; description.textContent = item.description;
  copy.append(name, description); card.append(iconWell, copy); board.append(card); return card;
});
const view = mountSerpentine(board, cards, (first, last, total) => {
  status.textContent = `${first}–${last} of ${total}`;
  document.getElementById('previous').disabled = first === 1;
  document.getElementById('next').disabled = last === total;
}, index => showFocus(data[index]));
document.getElementById('previous').addEventListener('click', () => view.step(-1));
document.getElementById('next').addEventListener('click', () => view.step(1));
