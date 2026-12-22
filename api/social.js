// Instagram and Facebook images for a word, as JPEG (the only format
// Instagram's publishing API accepts).
// /api/social?id=<word id>&format=post|story, or ?slug=<word> for the newest
// word with that spelling
import { ImageResponse } from '@vercel/og';
import sharp from 'sharp';
import { findById, findBySlug } from './_lib/store.js';
import { el, layoutWord, loadFonts } from './_lib/sign.js';
import { hyphenate } from '../assets/text.js';
import { shorten } from '../assets/caption.js';

const WIDTH = 1080;
// The profile grid trims 34px off each side of a 4:5 post, so SIDE stays clear of that.
const SIDE = 64;
const FORMATS = {
  post: { height: 1350, top: 64, bottom: 56 },
  // Instagram and Facebook lay their own controls over the top and bottom of a story.
  story: { height: 1920, top: 270, bottom: 350 }
};
const WORD_BOX = { width: 830, max: 176, min: 92, wrap: 88 };
const BIG_ONE_LINE = 120;
const BIG_WRAPS = [140, 124, 108];
const MAX_DEFINITION = 230;

const INK = '#0A0A0A';
const MUTED = '#4E5452';

// The sign is tall here, so a longer word goes on two or three big lines rather
// than one small one, as long as every line ends between the compound's parts.
function bigWord(word) {
  const oneLine = layoutWord(word, { ...WORD_BOX, min: BIG_ONE_LINE });
  if (oneLine.size >= BIG_ONE_LINE) return oneLine;
  const pieces = hyphenate(word.word, word.parts).split('\u00AD');
  for (const wrap of BIG_WRAPS) {
    const layout = layoutWord(word, { ...WORD_BOX, min: BIG_ONE_LINE, wrap });
    if (layout.lines.length <= Math.min(3, pieces.length) && layout.lines.every(endsAtPart(pieces))) return layout;
  }
  return layoutWord(word, WORD_BOX);
}

const endsAtPart = pieces => line => pieces.some(piece => line.replace(/-$/, '').endsWith(piece));

function sign(word) {
  const { family, size, lines } = bigWord(word);
  const pronunciation = word.pronunciation || '';
  const subSize = pronunciation.length > 60 ? 30 : pronunciation.length > 36 ? 36 : 42;

  return el('div', { flex: 1, padding: 20, borderRadius: 40, background: '#F7C600' },
    el('div', {
      flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14,
      padding: '24px 32px', border: `11px solid ${INK}`, borderRadius: 24, color: INK, textAlign: 'center'
    },
      word.article ? el('div', { fontSize: 56 }, word.article) : null,
      el('div', { flexDirection: 'column', alignItems: 'center', fontFamily: family, fontWeight: 700, fontSize: size, lineHeight: 1.04 },
        lines.map(line => el('div', {}, line))
      ),
      pronunciation ? el('div', { fontSize: subSize, lineHeight: 1.2, maxWidth: WORD_BOX.width }, pronunciation) : null
    )
  );
}

function parts(word) {
  const list = (word.parts || []).filter(p => p?.german);
  if (!list.length) return null;
  const size = list.length > 4 ? 28 : 36;
  return el('div', { flexWrap: 'wrap', justifyContent: 'center', gap: `${size * 0.4}px ${size * 0.55}px`, lineHeight: 1.2 },
    list.map((part, i) => el('div', { gap: size * 0.55 },
      i ? el('div', { fontSize: size, color: MUTED }, '+') : null,
      el('div', { flexDirection: 'column', alignItems: 'center' },
        el('div', { fontSize: size, fontWeight: 700, color: INK }, String(part.german)),
        part.meaning ? el('div', { fontSize: size * 0.8, color: MUTED }, String(part.meaning)) : null
      )
    ))
  );
}

function card(word, { height, top, bottom }) {
  const definition = shorten(word.definition, MAX_DEFINITION);
  return el('div', {
    width: WIDTH, height, flexDirection: 'column', gap: 44, padding: `${top}px ${SIDE}px ${bottom}px`,
    background: '#F4F4F2', fontFamily: 'D-DIN'
  },
    sign(word),
    parts(word),
    definition ? el('div', {
      justifyContent: 'center', textAlign: 'center', textWrap: 'balance', padding: '0 12px',
      fontFamily: 'Source Serif 4', fontSize: definition.length > 150 ? 40 : 46, lineHeight: 1.32, color: INK
    }, definition) : null,
    el('div', { justifyContent: 'center', fontSize: 32, fontWeight: 700, color: MUTED }, 'germanwordmaker.com')
  );
}

export default async function handler(req, res) {
  const format = FORMATS[req.query.format || 'post'];
  if (!format) return res.status(400).json({ error: 'format must be post or story' });

  try {
    const slug = String(req.query.slug || '');
    const id = String(req.query.id || '');
    const word = /^\d{1,20}$/.test(id) ? await findById(id) : slug ? await findBySlug(slug) : null;
    if (!word) return res.status(404).json({ error: 'Word not found' });

    const image = new ImageResponse(card(word, format), { width: WIDTH, height: format.height, fonts: await loadFonts() });
    const jpeg = await sharp(Buffer.from(await image.arrayBuffer()))
      .jpeg({ quality: 92, chromaSubsampling: '4:4:4' })
      .toBuffer();
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000');
    res.status(200).send(jpeg);
  } catch (e) {
    console.error('Social render error:', e.message);
    res.status(500).json({ error: 'Could not render the image' });
  }
}
