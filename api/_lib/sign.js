// The Ortsschild lettering, shared by the image routes (api/og.js, api/social.js).
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { hyphenate } from '../../assets/text.js';

// Average advance widths (em) of German words in D-DIN, with some headroom.
const EM_BOLD = 0.53;
const EM_CONDENSED = 0.43;
const EM_WRAP = 0.42;

let fonts;
export function loadFonts() {
  const dir = path.join(process.cwd(), 'api/_fonts');
  fonts ??= Promise.all(['D-DIN.otf', 'D-DIN-Bold.otf', 'D-DINCondensed-Bold.otf', 'SourceSerif4-Regular.ttf', 'SourceSerif4-Italic.ttf'].map(f => readFile(path.join(dir, f))))
    .then(([regular, bold, condensed, serif, serifItalic]) => [
      { name: 'D-DIN', data: regular, weight: 400, style: 'normal' },
      { name: 'D-DIN', data: bold, weight: 700, style: 'normal' },
      { name: 'D-DIN Condensed', data: condensed, weight: 700, style: 'normal' },
      { name: 'Source Serif 4', data: serif, weight: 400, style: 'normal' },
      { name: 'Source Serif 4', data: serifItalic, weight: 400, style: 'italic' }
    ]);
  return fonts;
}

// Satori wants every div to be an explicit flex container.
export const el = (type, style, ...children) => {
  const kids = children.flat().filter(c => c != null && c !== '');
  return { type, props: { style: { display: 'flex', ...style }, children: kids.length === 1 ? kids[0] : kids } };
};

// Same rule as the site: fit on one line, else condensed, else wrap between
// the compound's parts. `max` and `min` bound the one-line size, `wrap` is the
// size once the word has to break.
export function layoutWord(word, { width, max, min, wrap }) {
  const length = [...word.word].length;
  const fit = em => Math.min(max, width / (length * em));
  let size = fit(EM_BOLD);
  if (size >= min) return { family: 'D-DIN', size, lines: [word.word] };
  size = fit(EM_CONDENSED);
  if (size >= min) return { family: 'D-DIN Condensed', size, lines: [word.word] };

  size = wrap;
  const perLine = Math.floor(width / (size * EM_WRAP)) - 1;
  const lines = [];
  let line = '';
  for (const piece of hyphenate(word.word, word.parts).split('­')) {
    if (line && [...line].length + [...piece].length > perLine) {
      lines.push(`${line}-`);
      line = '';
    }
    line += piece;
    while ([...line].length > perLine + 1) {
      lines.push(`${[...line].slice(0, perLine).join('')}-`);
      line = [...line].slice(perLine).join('');
    }
  }
  lines.push(line);
  return { family: 'D-DIN Condensed', size, lines };
}
