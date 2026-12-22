// DOM-free text for social posts, shared by the browser and the server (and unit-tested).
import { splitExample } from './text.js';

// Trims to whole sentences where possible, else to whole words with an ellipsis.
export function shorten(text = '', max) {
  text = String(text).replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const sentence = cut.match(/^.*[.!?](?=\s)/)?.[0];
  if (sentence && sentence.length > max / 3) return sentence;
  return `${cut.slice(0, -1).replace(/\s+\S*$/, '').replace(/[\s.,;:–-]+$/, '')}…`;
}

// Instagram allows few hashtags per post, so keep this to five.
const HASHTAGS = '#German #LearnGerman #GermanWords #Deutsch #Wordplay';

export function socialCaption(word) {
  const { german, english } = splitExample(word.example);
  const parts = (word.parts || [])
    .filter(p => p?.german)
    .map(p => (p.meaning ? `${p.german} (${p.meaning})` : p.german))
    .join(' + ');
  return [
    [word.article, word.word].filter(Boolean).join(' '),
    word.definition,
    parts,
    [german, english].filter(Boolean).join('\n'),
    'What feeling needs a German word? Make your own at germanwordmaker.com',
    HASHTAGS
  ].filter(Boolean).join('\n\n');
}
