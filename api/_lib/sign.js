// The Ortsschild lettering, shared by the image routes (api/og.js, api/social.js).
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { EM_BOLD, EM_CONDENSED, letterWidth } from '../../assets/text.js';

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

// Same rule as the site: always one line. Below `min` the word switches to the
// condensed cut, then shrinks as far as it needs to.
export function layoutWord(word, { width, max, min }) {
  const fit = em => Math.min(max, width / (letterWidth(word.word) * em));
  const bold = fit(EM_BOLD);
  return bold >= min ? { family: 'D-DIN', size: bold } : { family: 'D-DIN Condensed', size: fit(EM_CONDENSED) };
}

// Keeps the pronunciation smaller than a very long word.
export const subSizeFor = (size, usual) => Math.max(20, Math.min(usual, size * 0.7));
