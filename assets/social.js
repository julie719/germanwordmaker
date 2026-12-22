import { h } from './dom.js';
import { socialCaption } from './caption.js';

const PAGE_SIZE = 12;
const grid = document.getElementById('grid');
const status = document.getElementById('status');
const more = document.getElementById('more');
const seg = document.getElementById('sort');

let sort = 'new';
let offset = 0;
let seq = 0;
let shown = new Set();

const imageUrl = (word, format) => `/api/social?slug=${encodeURIComponent(word.word)}&format=${format}`;

const download = (word, format, label) =>
  h('a', { class: 'btn btn-quiet', href: imageUrl(word, format), download: `${word.word}-${format}.jpg` }, label);

function card(word) {
  const copy = h('button', { class: 'btn btn-quiet', type: 'button' }, 'Copy caption');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(socialCaption(word));
      copy.textContent = 'Copied';
    } catch {
      copy.textContent = 'Couldn’t copy';
    }
    setTimeout(() => { copy.textContent = 'Copy caption'; }, 1600);
  });
  return h('li', { class: 'social-card' },
    h('img', { src: imageUrl(word, 'post'), alt: `${word.word}: ${word.definition || ''}`, width: 1080, height: 1350, loading: 'lazy' }),
    h('div', { class: 'social-actions' },
      download(word, 'post', 'Save post'), download(word, 'story', 'Save story'), copy)
  );
}

async function load() {
  const request = ++seq;
  more.disabled = true;
  status.textContent = 'Loading…';
  try {
    const res = await fetch(`/api/gallery?sort=${sort}&offset=${offset}&limit=${PAGE_SIZE}`);
    if (!res.ok) throw new Error();
    const page = await res.json();
    if (request !== seq) return;
    for (const word of page.words) {
      // A word made twice has one image.
      const slug = word.word.trim().toLowerCase();
      if (shown.has(slug)) continue;
      shown.add(slug);
      grid.append(card(word));
    }
    more.hidden = page.nextOffset == null;
    offset = page.nextOffset ?? offset;
    status.textContent = shown.size ? '' : 'No words yet.';
  } catch {
    if (request !== seq) return;
    more.hidden = false;
    status.textContent = 'Couldn’t load the words. Try again.';
  } finally {
    if (request === seq) more.disabled = false;
  }
}

more.addEventListener('click', load);
seg.addEventListener('click', e => {
  const next = e.target.closest('button')?.dataset.sort;
  if (!next || next === sort) return;
  sort = next;
  offset = 0;
  shown = new Set();
  seg.dataset.active = sort;
  seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sort === sort)));
  grid.replaceChildren();
  more.hidden = true;
  load();
});

load();
