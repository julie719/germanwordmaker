// DOM-free text helpers, shared by the browser and the server (and unit-tested).

// A word's length in average letters, counting wide ones for more, so it can be
// sized to fit without measuring it. Multiply by EM_* (with a little headroom)
// and the font size for its width.
export const EM_BOLD = 0.49;
export const EM_CONDENSED = 0.39;

export function letterWidth(word) {
  return [...word].reduce((sum, letter) =>
    sum + (/[mw]/i.test(letter) ? 1.8 : letter !== letter.toLowerCase() ? 1.25 : 1), 0);
}

// "Der Satz. (The sentence.)" -> { german: 'Der Satz.', english: 'The sentence.' }
// The English is the last balanced (...) group at the end, which may itself
// contain parentheses.
export function splitExample(example = '') {
  const text = String(example).trim();
  if (!text.endsWith(')')) return { german: text, english: '' };
  let depth = 0;
  for (let i = text.length - 1; i >= 0; i--) {
    if (text[i] === ')') depth++;
    else if (text[i] === '(' && --depth === 0) {
      const german = text.slice(0, i).trim();
      return german ? { german, english: text.slice(i + 1, -1).trim() } : { german: text, english: '' };
    }
  }
  return { german: text, english: '' };
}

export const wordPath = word => `/word/${encodeURIComponent(word)}`;

// The page title leads with the feeling, since that is what people search for:
// 'German word for “fear of missing out”: Verpassungsangst'
const MAX_TITLE_CONCEPT = 70;

export function wordTitle({ word, concept }) {
  let feeling = String(concept || '')
    .replace(/\s+/g, ' ')
    .replace(/["“”„]/g, '')
    .trim()
    .replace(/[\s.,;:]+$/, '');
  if (!feeling) return `${word} | German Word Maker`;
  const chars = [...feeling];
  if (chars.length > MAX_TITLE_CONCEPT) {
    const cut = chars.slice(0, MAX_TITLE_CONCEPT).join('');
    feeling = `${cut.replace(/\s+\S*$/, '').replace(/[\s.,;:]+$/, '')}…`;
  }
  return `German word for “${feeling}”: ${word}`;
}

export function ratingLabel({ avg = 0, count = 0 } = {}) {
  if (!count) return 'No ratings yet';
  return `${avg.toFixed(1)} from ${count} ${count === 1 ? 'rating' : 'ratings'}`;
}
