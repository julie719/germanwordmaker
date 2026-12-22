import { h } from './dom.js';
import { socialCaption } from './caption.js';
import { driveScript } from './drive-script.js';
import { EM_BOLD, letterWidth, wordPath } from './text.js';

const PAGE_SIZE = 12;
const TABS = {
  review: { label: 'To review', empty: 'Nothing left to review.' },
  approved: { label: 'Approved', empty: 'No approved words waiting to be posted.' },
  posted: { label: 'Posted', empty: 'Nothing marked as posted yet.' },
  skipped: { label: 'Skipped', empty: 'No skipped words.' },
  all: { label: 'All words', empty: 'No words match.' }
};

const login = document.getElementById('login');
const password = document.getElementById('password');
const tabs = document.getElementById('tabs');
const status = document.getElementById('status');
const grid = document.getElementById('grid');
const more = document.getElementById('more');
const search = document.getElementById('search');
const sort = document.getElementById('sort');
const finder = document.getElementById('finder');
const drive = document.getElementById('drive');
const copyScript = document.getElementById('copy-script');

let lists = null;
// /social#all opens the plain list straight away, without loading any images.
const tabFromUrl = () => (Object.hasOwn(TABS, location.hash.slice(1)) ? location.hash.slice(1) : 'review');
let tab = tabFromUrl();
let shown = PAGE_SIZE;

async function api(body, query = '') {
  const res = await fetch(`/api/approvals${query}`, body && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Try again.'), { status: res.status });
  return data;
}

const imageUrl = (word, format) => `/api/social?id=${word.id}&format=${format}`;

const button = (label, onClick, style = 'btn-quiet') =>
  h('button', { class: `btn ${style}`, type: 'button', onClick }, label);

const download = (word, format, label) =>
  h('a', { class: 'btn btn-quiet', href: imageUrl(word, format), download: `${word.word}-${format}.jpg` }, label);

async function copyCaption(word, copy) {
  try {
    await navigator.clipboard.writeText(socialCaption(word));
    copy.textContent = 'Copied';
  } catch {
    copy.textContent = 'Couldn’t copy';
  }
  setTimeout(() => { copy.textContent = 'Copy caption'; }, 1600);
}

// Moves the word straight away, and puts it back if saving fails.
async function decide(word, from, to) {
  const at = lists[from].indexOf(word);
  if (at < 0) return;
  lists[from].splice(at, 1);
  lists[to].unshift(word);
  render();
  try {
    await api({ id: word.id, decision: to === 'review' ? null : to });
  } catch (e) {
    lists[to].splice(lists[to].indexOf(word), 1);
    lists[from].splice(at, 0, word);
    render();
    status.textContent = `${word.word} wasn’t saved. ${e.message}`;
    if (e.status === 401) showLogin();
  }
}

// The first click asks, the second removes. It forgets the first after a while.
async function remove(word, control) {
  if (!control.dataset.sure) {
    control.dataset.sure = 'yes';
    control.textContent = 'Remove for good?';
    setTimeout(() => {
      delete control.dataset.sure;
      control.textContent = 'Remove from site';
    }, 5000);
    return;
  }
  control.disabled = true;
  try {
    await api({ id: word.id, remove: true });
    for (const key of Object.keys(lists)) lists[key] = lists[key].filter(w => w.id !== word.id);
    render();
    status.textContent = `${word.word} was removed.`;
  } catch (e) {
    control.disabled = false;
    status.textContent = `${word.word} wasn’t removed. ${e.message}`;
    if (e.status === 401) showLogin();
  }
}

// Search takes a word, part of what someone typed, or a pasted link.
function matches(word) {
  let query = search.value.trim();
  try { query = decodeURIComponent(query.replace(/^\S*\/word\//, '').replace(/[/?#].*$/, '')); } catch {}
  query = query.toLowerCase();
  return !query || `${word.word} ${word.concept || ''}`.toLowerCase().includes(query);
}

const actions = word => [...decisions(word), button('Remove from site', e => remove(word, e.currentTarget), 'btn-quiet btn-danger')];

function decisions(word) {
  if (tab === 'all') return [];
  const move = (label, to, style) => button(label, () => decide(word, tab, to), style);
  if (tab === 'review') return [move('Approve', 'approved', 'btn-primary'), move('Skip', 'skipped')];
  if (tab === 'skipped') return [move('Back to review', 'review')];
  return [
    download(word, 'post', 'Save post'),
    download(word, 'story', 'Save story'),
    button('Copy caption', e => copyCaption(word, e.currentTarget)),
    tab === 'approved' ? move('Mark as posted', 'posted', 'btn-primary') : move('Not posted', 'approved'),
    tab === 'approved' && move('Back to review', 'review')
  ];
}

const day = word => {
  const date = new Date(word.createdAt || Number(word.id));
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

const row = word => h('li', { class: 'word-row' },
  h('span', { class: 'word-row-word', style: `--ems: ${(letterWidth(word.word) * EM_BOLD).toFixed(2)}` },
    h('a', { href: wordPath(word.word), target: '_blank', rel: 'noopener', lang: 'de' }, word.word)),
  h('span', { class: 'word-row-concept' }, word.concept || ''),
  h('span', { class: 'word-row-date' }, day(word)),
  h('span', { class: 'word-row-action' }, actions(word))
);

const card = word => h('li', { class: 'social-card' },
  h('img', { src: imageUrl(word, 'post'), alt: `${word.word}: ${word.definition || ''}`, width: 1080, height: 1350, loading: 'lazy' }),
  word.concept && h('p', { class: 'social-concept' }, 'Someone typed: ', h('q', {}, word.concept)),
  h('div', { class: 'social-actions' }, actions(word))
);

// Cards already on the page are kept, so images don't flash on every click.
let cards = new Map();

function render() {
  const all = tab === 'all';
  const list = all ? lists.all.filter(matches) : lists[tab];
  if (all && sort.value === 'az') list.sort((a, b) => a.word.localeCompare(b.word, 'de'));
  if (all && sort.value === 'long') list.sort((a, b) => b.word.length - a.word.length);
  finder.hidden = !all;
  drive.hidden = tab !== 'approved';
  grid.className = all ? 'word-rows' : 'social-grid';
  const visible = all ? list : list.slice(0, shown);
  const next = new Map(visible.map(word => [word.id, cards.get(word.id) || (all ? row(word) : card(word))]));
  cards.forEach((el, id) => { if (!next.has(id)) el.remove(); });
  [...next.values()].forEach((el, i) => { if (grid.children[i] !== el) grid.insertBefore(el, grid.children[i] || null); });
  cards = next;

  tabs.replaceChildren(...Object.entries(TABS).map(([key, { label }]) =>
    h('button', { type: 'button', 'data-tab': key, 'aria-pressed': String(key === tab) }, `${label} (${lists[key].length})`)));
  status.textContent = list.length ? '' : TABS[tab].empty;
  more.hidden = list.length <= visible.length;
}

function showLogin() {
  login.hidden = false;
  tabs.hidden = true;
  finder.hidden = true;
  drive.hidden = true;
  more.hidden = true;
  grid.replaceChildren();
  cards = new Map();
  password.focus();
}

async function load() {
  try {
    lists = await api();
    login.hidden = true;
    tabs.hidden = false;
    render();
  } catch (e) {
    status.textContent = e.status === 401 ? '' : e.message;
    if (e.status === 401) showLogin();
  }
}

login.addEventListener('submit', async e => {
  e.preventDefault();
  status.textContent = '';
  try {
    await api({ password: password.value });
    password.value = '';
    await load();
  } catch (err) {
    status.textContent = err.message;
  }
});

function openTab(next) {
  if (next === tab || !lists) return;
  tab = next;
  shown = PAGE_SIZE;
  grid.replaceChildren();
  cards = new Map();
  render();
}

tabs.addEventListener('click', e => {
  const next = e.target.closest('button')?.dataset.tab;
  if (!next) return;
  history.replaceState(null, '', `#${next}`);
  openTab(next);
  tabs.querySelector('[aria-pressed="true"]').focus();
});

addEventListener('hashchange', () => openTab(tabFromUrl()));

// Fetched when the section opens, so copying is instant (browsers only allow it
// straight after a click).
let script = '';
drive.addEventListener('toggle', async () => {
  if (!drive.open || script) return;
  try {
    script = driveScript(await api(null, '?drive=1'));
  } catch (e) {
    status.textContent = e.message;
  }
});

copyScript.addEventListener('click', async () => {
  try {
    if (!script) throw new Error();
    await navigator.clipboard.writeText(script);
    copyScript.textContent = 'Copied';
  } catch {
    copyScript.textContent = 'Couldn’t copy, try again';
  }
  setTimeout(() => { copyScript.textContent = 'Copy script'; }, 2000);
});

search.addEventListener('input', render);
sort.addEventListener('change', render);

more.addEventListener('click', () => {
  shown += PAGE_SIZE;
  render();
});

load();
