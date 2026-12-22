// Share image for a word: the word on an Ortsschild, 1200x630.
// /api/og?slug=<word> for a word; no slug renders the site's own card.
import { ImageResponse } from '@vercel/og';
import { findBySlug } from './_lib/store.js';
import { el, layoutWord, loadFonts } from './_lib/sign.js';

const WIDTH = 1200;
const HEIGHT = 630;
const TEXT_WIDTH = 940;
const WORD_BOX = { width: TEXT_WIDTH, max: 168, min: 76, wrap: 68 };

const SITE_WORD = {
  word: 'Wortmacher',
  article: 'der',
  pronunciation: 'VORT-makh-er',
  parts: [{ german: 'Wort' }, { german: 'Macher' }]
};

function card(word) {
  const { family, size, lines } = layoutWord(word, WORD_BOX);
  const pronunciation = word.pronunciation || '';
  const subSize = pronunciation.length > 70 ? 26 : pronunciation.length > 40 ? 30 : 36;

  return el('div', {
    width: WIDTH, height: HEIGHT, display: 'flex', flexDirection: 'column',
    padding: '40px 40px 0', background: '#F4F4F2', fontFamily: 'D-DIN'
  },
    el('div', {
      flex: 1, display: 'flex', padding: 18, borderRadius: 34, background: '#F7C600'
    },
      el('div', {
        flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        gap: 10, padding: '24px 44px', border: '9px solid #0A0A0A', borderRadius: 20, color: '#0A0A0A', textAlign: 'center'
      },
        word.article ? el('div', { fontSize: 44, fontWeight: 400 }, word.article) : null,
        el('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: family, fontWeight: 700, fontSize: size, lineHeight: 1.02 },
          lines.map(line => el('div', { display: 'flex' }, line))
        ),
        pronunciation ? el('div', { fontSize: subSize, fontWeight: 400, lineHeight: 1.2, maxWidth: TEXT_WIDTH }, pronunciation) : null
      )
    ),
    el('div', {
      height: 92, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      fontSize: 30, color: '#4E5452', padding: '0 6px'
    },
      el('div', { display: 'flex' }, 'germanwordmaker.com'),
      el('div', { display: 'flex', fontWeight: 700, color: '#0A0A0A' }, 'German Word Maker')
    )
  );
}

export default async function handler(req, res) {
  const slug = String(req.query.slug || '');
  let word = SITE_WORD;
  if (slug) {
    try {
      word = (await findBySlug(slug)) || SITE_WORD;
    } catch (e) {
      console.error('OG lookup error:', e.message);
    }
  }

  try {
    const image = new ImageResponse(card(word), { width: WIDTH, height: HEIGHT, fonts: await loadFonts() });
    const png = Buffer.from(await image.arrayBuffer());
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', word === SITE_WORD && slug
      ? 's-maxage=60'
      : 'public, max-age=86400, s-maxage=31536000, immutable');
    res.status(200).send(png);
  } catch (e) {
    console.error('OG render error:', e.message);
    res.status(500).json({ error: 'Could not render the image' });
  }
}
