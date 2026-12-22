// Serves /sitemap.xml (see vercel.json): the homepage and every word page,
// except words in _lib/unlisted.js.
import { listAll, slugOf } from './_lib/store.js';
import { SITE_URL } from './_lib/site.js';
import { UNLISTED } from './_lib/unlisted.js';
import { wordPath } from '../assets/text.js';

const MAX_URLS = 50000; // the sitemap format's limit

const entry = (path, date) => {
  const time = Date.parse(date);
  const lastmod = Number.isNaN(time) ? '' : `<lastmod>${new Date(time).toISOString()}</lastmod>`;
  return `  <url><loc>${SITE_URL}${path}</loc>${lastmod}</url>`;
};

export default async function handler(req, res) {
  try {
    // A word made twice has one page, which shows the newest.
    const seen = new Set(UNLISTED);
    const words = (await listAll()).filter(({ word, isRefusal }) => {
      const slug = slugOf(word);
      if (isRefusal || seen.has(slug)) return false;
      seen.add(slug);
      return true;
    });

    const urls = [entry('/'), ...words.map(w => entry(wordPath(w.word), w.createdAt))].slice(0, MAX_URLS);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
  } catch (e) {
    console.error('Sitemap error:', e.message);
    res.status(500).send('Could not build the sitemap.');
  }
}
