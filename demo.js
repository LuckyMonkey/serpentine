import { formatLastVisited, mountSerpentine } from './src/index.ts';

const svg = (title, color) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 420"><rect width="800" height="420" fill="${color}"/><rect x="42" y="42" width="716" height="64" rx="12" fill="white" opacity=".8"/><text x="72" y="84" font-family="sans-serif" font-size="28" fill="#17202b">${title}</text><rect x="42" y="140" width="320" height="220" rx="14" fill="white" opacity=".65"/><rect x="390" y="140" width="368" height="26" rx="13" fill="white" opacity=".65"/><rect x="390" y="186" width="290" height="26" rx="13" fill="white" opacity=".5"/></svg>`)}`;
const icon = color => svg('icon', color);
const now = Date.now();
const data = [
  { name: 'Telemetry', url: 'https://telemetry.example.test', description: 'Live system signals and quiet anomalies.', favicon: icon('#b9d7ea'), screenshot: svg('Telemetry dashboard', '#d8ecf5'), lastVisited: now - 2 * 60 * 60 * 1000, visits: 42, meta: { 'On the page': 'Signals, alerts, uptime', Site: 'Telemetry' } },
  { name: 'Gateway', url: 'https://gateway.example.test', description: 'Routes and service health at a glance.', favicon: icon('#f1c6a8'), icon: icon('#e8a978'), lastVisited: now - 86400000, visits: 18, meta: { Category: 'Operations', Site: 'Gateway' } },
  { name: 'Camera Wall', url: 'https://cameras.example.test', description: 'A calm view of the rooms and entrances.', favicon: icon('#c8d5b9'), screenshot: svg('Camera wall', '#dce7c9'), lastVisited: now - 3 * 86400000, visits: 9, meta: { 'On the page': '12 feeds', Category: 'Home' } },
  { name: 'Task Queue', url: 'https://tasks.example.test', description: 'Small jobs waiting for a human hand.', favicon: icon('#d8b6df'), lastVisited: now - 5 * 86400000, visits: 31, meta: { Category: 'Work' } },
  { name: 'Patch Watch', url: 'https://patches.example.test', description: 'Security updates and release notes.', favicon: icon('#f0d88b'), lastVisited: now - 7 * 86400000, visits: 12, meta: { Site: 'Patch Watch', Category: 'Security' } },
  { name: 'Radio Mesh', url: 'https://radio.example.test', description: 'The local network’s long way around.', favicon: icon('#a9c9bb'), lastVisited: now - 10 * 86400000, meta: { Category: 'Infrastructure' } },
  { name: 'Archive', url: 'https://archive.example.test', description: 'Old notes, maps, and useful context.', favicon: icon('#d9c5a8'), lastVisited: now - 14 * 86400000, visits: 4, meta: { 'On the page': 'Notes and maps' } },
  { name: 'Weather', url: 'https://weather.example.test', description: 'The next few hours outside.', favicon: icon('#a9c3e2'), lastVisited: now - 2 * 86400000, visits: 25, meta: { Category: 'Home' } },
];

const stage = document.getElementById('serpentine-stage');
const status = document.getElementById('serpentine-status');
const panel = document.createElement('aside');
panel.className = 'demo-focus-panel';
const board = document.createElement('div');
board.className = 'demo-board';
stage.append(panel, board);

function showFocus(item) {
  const visual = document.createElement(item.screenshot || item.icon ? 'img' : 'div');
  visual.className = 'demo-focus-visual';
  if (visual instanceof HTMLImageElement) { visual.src = item.screenshot || item.icon; visual.alt = `${item.name} preview`; }
  else visual.textContent = item.name.slice(0, 1);
  const title = document.createElement('h2'); title.textContent = item.name;
  const host = document.createElement('p'); host.className = 'demo-focus-host'; host.textContent = new URL(item.url).hostname;
  const description = document.createElement('p'); description.textContent = item.description;
  const facts = document.createElement('p'); facts.className = 'demo-focus-facts'; facts.textContent = [formatLastVisited(item.lastVisited), item.visits && `${item.visits} visits`, ...Object.entries(item.meta || {}).map(([key, value]) => `${key}: ${value}`)].filter(Boolean).join(' · ');
  panel.replaceChildren(visual, title, host, description, facts);
}

const cards = data.map(item => {
  const card = document.createElement('article'); card.className = 'serpentine-card';
  const iconWell = document.createElement('span'); iconWell.className = 'demo-icon';
  const image = document.createElement('img'); image.src = item.favicon; image.alt = ''; iconWell.append(image);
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
