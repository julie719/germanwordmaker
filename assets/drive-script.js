// The Google Apps Script that copies approved words into Google Drive. It runs in
// Julie's own Google account, so the site never gets access to her Drive.
// /social fills in the key and shows it for copying.
export const driveScript = ({ site, key }) => `// German Word Maker: saves approved words to Google Drive.
// Run "start" once. After that it checks for new words every 15 minutes.
// Keep this script private: the key below can read your approved words.

const SITE = '${site}';
const KEY = '${key}';
const FOLDER = 'German Word Maker posts';
const MAX_PER_RUN = 20;

function start() {
  ScriptApp.getProjectTriggers().forEach(trigger => ScriptApp.deleteTrigger(trigger));
  ScriptApp.newTrigger('saveApproved').timeBased().everyMinutes(15).create();
  saveApproved();
}

function saveApproved() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const saved = PropertiesService.getScriptProperties();
    const response = UrlFetchApp.fetch(SITE + '/api/approvals?feed=1', { headers: { Authorization: 'Bearer ' + KEY } });
    const words = JSON.parse(response.getContentText()).words.filter(word => !saved.getProperty(word.id));
    if (!words.length) return;

    const folder = getFolder();
    words.slice(0, MAX_PER_RUN).forEach(word => {
      // Fetch both pictures before saving, so a failure never leaves half a word.
      const post = UrlFetchApp.fetch(word.post).getBlob().setName(word.name + ' - post.jpg');
      const story = UrlFetchApp.fetch(word.story).getBlob().setName(word.name + ' - story.jpg');
      folder.createFile(post);
      folder.createFile(story);
      folder.createFile(word.name + ' - caption.txt', word.caption);
      saved.setProperty(word.id, 'saved');
    });
  } finally {
    lock.releaseLock();
  }
}

// Remembers the folder by its id, so it can be renamed or moved.
function getFolder() {
  const saved = PropertiesService.getScriptProperties();
  const id = saved.getProperty('folder');
  if (id) {
    try {
      const folder = DriveApp.getFolderById(id);
      if (!folder.isTrashed()) return folder;
    } catch (e) {}
  }
  const folder = DriveApp.createFolder(FOLDER);
  saved.setProperty('folder', folder.getId());
  return folder;
}
`;
