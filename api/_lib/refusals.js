// What a visitor gets when the moderator blocks their idea: a real-sounding word
// about having typed it. Written by hand, so the reply can't repeat the offense.
const REFUSALS = [
  {
    word: 'Tippfingerscham', article: 'die', pronunciation: 'TIP-fing-er-shahm',
    parts: [{ german: 'Tippfinger', meaning: 'typing finger' }, { german: 'Scham', meaning: 'shame' }],
    definition: 'The shame of a finger that has just typed something it can’t defend.',
    example: 'Er las seinen Satz noch einmal und spürte die Tippfingerscham. (He read his sentence again and felt the typing finger’s shame.)'
  },
  {
    word: 'Niveauabsturz', article: 'der', pronunciation: 'nee-VOH-ahp-shtoorts',
    parts: [{ german: 'Niveau', meaning: 'standards' }, { german: 'Absturz', meaning: 'crash' }],
    definition: 'The sudden drop in standards between having a thought and typing it.',
    example: 'Nach drei Wörtern kam der Niveauabsturz. (After three words came the crash in standards.)'
  },
  {
    word: 'Geschmacksverirrungsnachweis', article: 'der', pronunciation: 'guh-SHMAHKS-fer-ear-oongs-nahkh-vise',
    parts: [{ german: 'Geschmacksverirrung', meaning: 'lapse of taste' }, { german: 'Nachweis', meaning: 'proof' }],
    definition: 'Written proof of a lapse of taste, usually supplied by the person responsible.',
    example: 'Das Textfeld enthielt einen klaren Geschmacksverirrungsnachweis. (The text box contained clear proof of a lapse of taste.)'
  },
  {
    word: 'Abschickreue', article: 'die', pronunciation: 'AHP-shik-roy-uh',
    parts: [{ german: 'abschicken', meaning: 'to send' }, { german: 'Reue', meaning: 'regret' }],
    definition: 'Regret that arrives exactly one second after pressing the button.',
    example: 'Kaum hatte sie geklickt, kam die Abschickreue. (She had barely clicked when the sender’s regret arrived.)'
  },
  {
    word: 'Wörterbuchhausverbot', article: 'das', pronunciation: 'VUR-ter-bookh-HOWS-fer-boht',
    parts: [{ german: 'Wörterbuch', meaning: 'dictionary' }, { german: 'Hausverbot', meaning: 'ban from the premises' }],
    definition: 'Being banned from a dictionary before your word even gets in.',
    example: 'Für diese Idee gab es sofort Wörterbuchhausverbot. (That idea earned an immediate ban from the dictionary.)'
  },
  {
    word: 'Provokationsgähnen', article: 'das', pronunciation: 'pro-vo-kah-TSYOHNS-gay-nen',
    parts: [{ german: 'Provokation', meaning: 'provocation' }, { german: 'Gähnen', meaning: 'yawning' }],
    definition: 'The yawn a machine would give, if it could, when someone tries to shock it.',
    example: 'Die Maschine antwortete nur mit Provokationsgähnen. (The machine answered only with a provocation yawn.)'
  }
];

export const refusalWord = () => ({ ...REFUSALS[Math.floor(Math.random() * REFUSALS.length)], isRefusal: true });
