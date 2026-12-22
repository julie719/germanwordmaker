import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { driveScript } from '../assets/drive-script.js';
import { feedKey, feedKeyMatches } from '../api/_lib/admin.js';

// Just enough of Google Apps Script to run the script.
function google({ words, failOn }) {
  const files = [], props = {}, triggers = [], keys = [];
  const folder = { getId: () => 'f1', isTrashed: () => false, createFile: (f, text) => files.push(text === undefined ? f.name : `${f}: ${text}`) };
  const g = {
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    ScriptApp: {
      getProjectTriggers: () => [...triggers], deleteTrigger: t => triggers.splice(triggers.indexOf(t), 1),
      newTrigger: name => ({ timeBased: () => ({ everyMinutes: n => ({ create: () => triggers.push(`${name}/${n}`) }) }) })
    },
    DriveApp: { createFolder: () => { files.push('FOLDER'); return folder; }, getFolderById: () => folder },
    UrlFetchApp: { fetch: (url, o) => {
      if (url.includes('feed=1')) { keys.push(o.headers.Authorization); return { getContentText: () => JSON.stringify({ words }) }; }
      if (url === failOn) throw new Error('image failed');
      return { getBlob: () => ({ setName(n) { this.name = n; return this; } }) };
    } }
  };
  vm.createContext(g);
  vm.runInContext(driveScript({ site: 'https://x.de', key: 'k1' }), g);
  return { g, files, triggers, keys, props };
}
const word = id => ({ id, name: `Wort ${id}`, caption: 'Hallo', post: `p${id}`, story: `s${id}` });

test('the script saves each approved word once and sets one timer', () => {
  const { g, files, triggers, keys } = google({ words: [word('1')] });
  g.start(); g.start(); g.saveApproved();
  assert.deepEqual(files, ['FOLDER', 'Wort 1 - post.jpg', 'Wort 1 - story.jpg', 'Wort 1 - caption.txt: Hallo']);
  assert.deepEqual(triggers, ['saveApproved/15']);
  assert.equal(keys[0], 'Bearer k1');
});

test('a word whose picture fails is left for the next run', () => {
  const { g, files, props } = google({ words: [word('1')], failOn: 's1' });
  assert.throws(() => g.saveApproved());
  assert.deepEqual(files, ['FOLDER']);
  assert.equal(props['1'], undefined);
});

test('the feed opens only with its own key', () => {
  process.env.SOCIAL_PASSWORD = 'richtig';
  const req = authorization => ({ headers: { authorization } });
  assert.equal(feedKeyMatches(req(`Bearer ${feedKey()}`)), true);
  assert.equal(feedKeyMatches(req('Bearer richtig')), false);
  assert.equal(feedKeyMatches({ headers: {} }), false);
  delete process.env.SOCIAL_PASSWORD;
  assert.equal(feedKeyMatches(req('Bearer ')), false);
});
