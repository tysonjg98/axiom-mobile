const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createApp } = require('./support/app-harness.cjs');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const starter = JSON.parse(fs.readFileSync(path.join(root, 'starter.json'), 'utf8'));
const schemaDoc = fs.readFileSync(path.join(root, 'LEARNING_PACKAGE_SCHEMA.md'), 'utf8');
const packageSchema = JSON.parse(schemaDoc.match(/## Maschinenlesbares Schema[\s\S]*?```json\r?\n([\s\S]*?)\r?\n```/)[1]);
const appScript = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const packageFunctions = appScript.slice(appScript.indexOf('const emptyHero='), appScript.indexOf('function packageContents'));

function api() {
  const rpgContext = {};
  vm.createContext(rpgContext);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'rpg-state.js'), 'utf8'), rpgContext);
  const storyContext = {};
  vm.createContext(storyContext);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'story-system.js'), 'utf8'), storyContext);
  const context = { FORMAT: 'axiom-pack-v1', starter, Date, Intl, JSON, Set, Object, Array, Number, String, Error, AxiomRpgState: rpgContext.AxiomRpgState, AxiomStorySystem: storyContext.AxiomStorySystem, AxiomPixelAssets: { bossesMeta: { frostwarden: {} } }, AxiomCombat: { LEVELS: { normal: { bossHp: 150 }, beginner: { bossHp: 100 }, hard: { bossHp: 200 }, legendary: { bossHp: 300 } } } };
  vm.createContext(context);
  vm.runInContext('let state;', context);
  vm.runInContext(`${packageFunctions};globalThis.packageApi={empty,importPack,deletePackageFromState,validBackup,stories:AxiomStorySystem,rpg:AxiomRpgState};`, context);
  return context.packageApi;
}

function concept(id, chapter = 'Algebra', related = []) {
  return { id, title: id, chapter, source: 'Satz 1', definition: `Definition ${id}`, intuition: 'Intuition', example: 'Beispiel', pitfall: 'Fehler', related };
}

function question(id, conceptId, text = id, chapter = 'Algebra') {
  return { id, concept: conceptId, chapter, category: 'Definition', source: 'Satz 1', question: text, options: ['Ja', 'Nein'], correct: [0], option_notes: ['Richtig', 'Falsch'], explanation: 'Begründung' };
}

function pack(id, version, concepts, questions, title = id) {
  return { format: 'axiom-pack-v1', id, version, title, source: 'Skript', concepts, questions };
}

test('app JavaScript, starter data and embedded starter stay in sync', () => {
  new vm.Script(appScript);
  const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  new vm.Script(serviceWorker);
  assert.match(serviceWorker, /axiom-mobile-2026-12-19-v64/);
  const embedded = JSON.parse(html.match(/<script id="starter" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(embedded.version, starter.version);
  assert.deepEqual(embedded.concepts.map(x => x.id), starter.concepts.map(x => x.id));
  assert.deepEqual(embedded.questions.map(x => x.id), starter.questions.map(x => x.id));
  assert.ok(packageSchema.properties.version);
  assert.ok(packageSchema.properties.stories, 'stories are an optional package field');
});

test('appending changed content requires a higher package version and preserves matching reviews', () => {
  const a = api();
  const initial = pack('chapter-a', '1.0.0', [concept('a')], [question('qa', 'a')]);
  let state = a.importPack(initial, a.empty()).next;
  state.reviews.qa = { tries: 4, correct: 3, streak: 2, due: 123 };
  assert.throws(() => a.importPack(pack('chapter-a', '1.0.0', [concept('a')], [question('qa', 'a', 'Revised')]), state), /Paketversion/);
  state = a.importPack(pack('chapter-a', '1.1.0', [concept('a')], [question('qa', 'a', 'Revised')]), state).next;
  assert.equal(state.reviews.qa.tries, 4);
  assert.equal(state.questions.qa.question, 'Revised');
});

test('optional stories import with packages and independent Story updates preserve quiz reviews', () => {
  const a = api();
  const story = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'axiom-story-example.json'), 'utf8').replace(/^\uFEFF/, ''));
  const basePack = pack('chapter-a', '1.0.0', [concept('a', story.chapter)], [question('qa', 'a', 'Frage A', story.chapter)]);
  let state = a.importPack(basePack, a.empty()).next;
  state.reviews.qa = { tries: 3, correct: 2, streak: 1, due: 123 };
  const embedded = { ...story };
  delete embedded.format;
  const withStory = { ...basePack, stories: [embedded] };
  state = a.importPack(withStory, state).next;
  assert.equal(state.packs['chapter-a'].version, '1.0.0', 'story versioning stays independent of package versioning');
  assert.equal(state.stories[story.id].title, story.title);
  assert.equal(state.reviews.qa.tries, 3);

  const update = { ...story, version: '1.0.1', title: 'Aktualisierte Beispielgeschichte' };
  const imported = a.stories.importDocument(update, state.stories);
  state.stories = imported.stories;
  assert.equal(imported.updated, 1);
  assert.equal(state.stories[story.id].title, update.title);
  assert.equal(state.reviews.qa.correct, 2);
  assert.throws(() => a.stories.importDocument({ ...update, title: 'Unversioniert geändert' }, state.stories), /höhere Versionsnummer/);
});

test('legacy backups gain a Story library while Story progress and imported stories round-trip', () => {
  const a = api();
  const story = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'axiom-story-example.json'), 'utf8').replace(/^\uFEFF/, ''));
  const old = a.validBackup({ format: 'axiom-backup-v1', packs: {}, concepts: {}, questions: {}, reviews: {} });
  assert.deepEqual(Object.keys(old.stories), []);
  const storedStory = { ...story };
  delete storedStory.format;
  const backup = a.validBackup({
    format: 'axiom-backup-v1', packs: {}, concepts: {}, questions: {}, reviews: {},
    stories: { [story.id]: storedStory },
    rpg: { storyProgress: { [story.id]: { storyVersion: '1.0.0', status: 'paused', currentSceneId: 'gate', visitedSceneIds: ['gate'], answers: { 'gate-check': { selected: [0], correct: true, attempts: 1 } }, updatedAt: 123 } } }
  });
  assert.equal(backup.stories[story.id].id, story.id);
  assert.equal(backup.rpg.storyProgress[story.id].currentSceneId, 'gate');
  assert.equal(backup.rpg.storyProgress[story.id].answers['gate-check'].correct, true);
});

test('package library renders version, chapter, import date, question count and actions', () => {
  const context = {
    view: { innerHTML: '' },
    state: {
      packs: { 'chapter-a': { id: 'chapter-a', title: 'Algebra A', source: 'Skript', version: '1.2.0', updatedAt: '2026-12-16T00:00:00.000Z' } },
      packContents: { 'chapter-a': { concepts: ['a'], questions: ['qa'], legacyUntracked: false } },
      concepts: { a: concept('a', 'Kapitel 2.4') },
      questions: { qa: question('qa', 'a', 'Frage A', 'Kapitel 2.4') }
    },
    importMode: 'append',
    title: () => '',
    settingsHeader: () => '',
    alertHtml: () => '',
    packageContents: id => context.state.packContents[id],
    packageChapters: id => ['Kapitel 2.4'],
    packageDate: () => '16. Dez. 2026',
    unassignedCounts: () => ({ concepts: 0, questions: 0 }),
    esc: value => String(value),
    button: (text, action, cls) => `<button class="${cls}" data-action="${action}">${text}</button>`,
    $: () => ({ onchange: null })
  };
  vm.createContext(context);
  const libraryFunction = appScript.slice(appScript.indexOf('function settingsData('), appScript.indexOf('function download('));
  vm.runInContext(libraryFunction, context);
  vm.runInContext("settingsData('home')", context);
  assert.match(context.view.innerHTML, /data-data-view="import"/);
  assert.match(context.view.innerHTML, /data-data-view="stories"/);
  assert.match(context.view.innerHTML, /data-data-view="packages"/);
  assert.match(context.view.innerHTML, /data-data-view="backup"/);
  vm.runInContext("settingsData('packages')", context);
  assert.match(context.view.innerHTML, /Algebra A/);
  assert.match(context.view.innerHTML, /Kapitel 2\.4/);
  assert.match(context.view.innerHTML, /Importiert: 16\. Dez\. 2026/);
  assert.match(context.view.innerHTML, /zuletzt aktualisiert: 16\. Dez\. 2026/);
  assert.match(context.view.innerHTML, /1 Fragen/);
  assert.match(context.view.innerHTML, /data-delete-pack="chapter-a"/);
  assert.match(context.view.innerHTML, /Backup exportieren/);
  assert.match(context.view.innerHTML, /data-action="settings-data-home"/);
  vm.runInContext("settingsData('import')", context);
  assert.match(context.view.innerHTML, /value="replace"/);
  assert.doesNotMatch(context.view.innerHTML, /Kapitel-1-Geschichten direkt importieren/);
  assert.match(context.view.innerHTML, /data-action="settings-data-home"/);
  // When no packages are installed, Ergänzen vs. Ersetzen select is hidden
  context.state.packs = {};
  vm.runInContext("settingsData('import')", context);
  assert.doesNotMatch(context.view.innerHTML, /id="import-mode"/, 'ohne bestehende Pakete keine verwirrende Ergänzen/Ersetzen-Auswahl');
});

test('replacement removes obsolete content but retains reviews and shared or referenced concepts', () => {
  const a = api();
  let state = a.importPack(pack('first', '1.0.0', [concept('a'), concept('b'), concept('c')], [question('qa', 'a'), question('qb', 'b'), question('qc', 'c')]), a.empty()).next;
  state = a.importPack(pack('second', '1.0.0', [concept('b', 'Algebra', ['a'])], [question('qx', 'b')]), state).next;
  state.reviews.qa = { tries: 3, correct: 2, streak: 1, due: 123 };
  state.reviews.qb = { tries: 1, correct: 0, streak: 0, due: 123 };
  const revised = a.importPack(pack('first', '1.1.0', [concept('a')], [question('qa', 'a', 'Reworded')]), state, 'replace');
  assert.equal(revised.next.reviews.qa.tries, 3);
  assert.equal(revised.next.reviews.qb, undefined);
  assert.equal(revised.next.questions.qb, undefined);
  assert.equal(revised.next.questions.qc, undefined);
  assert.equal(revised.next.concepts.c, undefined);
  assert.ok(revised.next.concepts.b);
  assert.ok(revised.next.concepts.a, 'concept a is still referenced by package second');
  const deleted = a.deletePackageFromState(revised.next, 'first');
  assert.equal(deleted.next.questions.qa, undefined);
  assert.equal(deleted.next.reviews.qa, undefined);
  assert.ok(deleted.next.concepts.a);
  assert.ok(deleted.next.questions.qx);
});

test('legacy backup migration maps starter and a uniquely attributable older package', () => {
  const a = api();
  const old = {
    format: 'axiom-backup-v1',
    packs: {
      [starter.id]: { id: starter.id, title: starter.title, source: starter.source },
      legacy: { id: 'legacy', title: 'Other Chapter', source: 'Old source' }
    },
    concepts: Object.fromEntries([...starter.concepts, concept('old-c', 'Other Chapter')].map(x => [x.id, x])),
    questions: Object.fromEntries([...starter.questions, question('old-q', 'old-c', 'Old question', 'Other Chapter')].map(x => [x.id, x])),
    reviews: {}
  };
  const migrated = a.validBackup(old);
  assert.equal(migrated.packs.legacy.version, '1.0.0');
  assert.equal(migrated.packContents[starter.id].questions.length, starter.questions.length);
  assert.deepEqual(Array.from(migrated.packContents.legacy.questions), ['old-q']);
});

test('ambiguous legacy content is retained when an old package is deleted', () => {
  const a = api();
  const old = {
    format: 'axiom-backup-v1',
    packs: {
      one: { id: 'one', title: 'First package', source: 'Old source' },
      two: { id: 'two', title: 'Second package', source: 'Old source' }
    },
    concepts: { x: concept('x', 'Unmapped'), y: concept('y', 'Unmapped') },
    questions: { qx: question('qx', 'x', 'Question X', 'Unmapped'), qy: question('qy', 'y', 'Question Y', 'Unmapped') },
    reviews: { qx: { tries: 1, correct: 1, streak: 1, due: 123 } }
  };
  const migrated = a.validBackup(old);
  assert.equal(migrated.packContents.one.legacyUntracked, true);
  const deleted = a.deletePackageFromState(migrated, 'one');
  assert.ok(deleted.next.questions.qx);
  assert.equal(deleted.next.reviews.qx.tries, 1);
  assert.equal(deleted.unassigned.questions, 2);
});

test('mapped content is protected while another package has unresolved legacy ownership', () => {
  const a = api();
  let state = a.importPack(pack('known', '1.0.0', [concept('known-concept')], [question('known-question', 'known-concept')]), a.empty()).next;
  state.packs.ambiguous = { id: 'ambiguous', title: 'Older package', source: 'Old source', version: '1.0.0' };
  state.packContents.ambiguous = { concepts: [], questions: [], legacyUntracked: true };
  const deleted = a.deletePackageFromState(state, 'known');
  assert.equal(deleted.removedQuestions, 0);
  assert.ok(deleted.next.questions['known-question']);
  assert.ok(deleted.next.concepts['known-concept']);
  assert.equal(deleted.unassigned.questions, 1);
});

test('backup round-trip preserves package ownership and starter deletion choice', () => {
  const a = api();
  let state = a.importPack(pack('starter-test', '1.0.0', [concept('a')], [question('qa', 'a')]), a.empty()).next;
  state.reviews.qa = { tries: 2, correct: 1, streak: 0, due: 123 };
  const restored = a.validBackup(state);
  assert.deepEqual(Array.from(restored.packContents['starter-test'].questions), ['qa']);
  assert.equal(restored.reviews.qa.tries, 2);
  const builtIn = a.validBackup({
    format: 'axiom-backup-v1',
    packs: { [starter.id]: { id: starter.id, title: starter.title, source: starter.source } },
    concepts: Object.fromEntries(starter.concepts.map(x => [x.id, x])),
    questions: Object.fromEntries(starter.questions.map(x => [x.id, x])),
    reviews: {}
  });
  assert.equal(a.deletePackageFromState(builtIn, starter.id).next.suppressedStarter, true);
});

test('hero state survives backups and older backups receive fresh hero defaults', () => {
  const a = api();
  let state = a.importPack(pack('hero-test', '1.0.0', [concept('hero-term')], [question('hero-question', 'hero-term')]), a.empty()).next;
  state.hero = { xp: 165, skills: { strength: 10, intelligence: 15, defense: 0, dexterity: 0, magic: 0, endurance: 15 }, totalCorrect: 8, combo: 2, bestCombo: 3, settings: { animations: false, sounds: true, music: true, dialogueSounds: true, musicVolume: .2, effectsVolume: .6, dialogueVolume: .3, musicMode: 'manual', selectedMusicId: 'baby-bear-v1' } };
  const restored = a.validBackup(state);
  assert.equal(restored.hero.xp, 165);
  assert.equal(restored.hero.skills.endurance, 15);
  assert.equal(restored.hero.settings.animations, false);
  assert.equal(restored.hero.settings.sounds, true);
  assert.equal(restored.hero.settings.music, true);
  assert.equal(restored.hero.settings.dialogueSounds, true);
  assert.equal(restored.hero.settings.musicVolume, .2);
  assert.equal(restored.hero.settings.effectsVolume, .6);
  assert.equal(restored.hero.settings.dialogueVolume, .3);
  assert.equal(restored.hero.settings.musicMode, 'manual');
  assert.equal(restored.hero.settings.selectedMusicId, 'baby-bear-v1');
  assert.equal(restored.rpg.version, 1);
  const old = { ...state };
  delete old.hero;
  delete old.rpg;
  const upgraded = a.validBackup(old);
  assert.equal(upgraded.hero.xp, 0);
  assert.equal(upgraded.hero.settings.animations, true);
  assert.equal(upgraded.hero.settings.music, true, 'older backups without hero audio default to random music on');
  assert.equal(upgraded.hero.settings.musicVolume, .28);
  assert.equal(upgraded.hero.settings.musicMode, 'random');
  assert.equal(upgraded.hero.settings.selectedMusicId, 'fantasy-orchestral-theme-v1');
  const explicitMuted = a.validBackup({ ...state, hero: { ...state.hero, settings: { ...state.hero.settings, music: false } } });
  assert.equal(explicitMuted.hero.settings.music, false, 'explicitly muted music in backup is preserved');
  assert.equal(upgraded.rpg.version, 1, 'older backups receive a fresh, versioned RPG projection');
});

test('active quiz snapshots, selected answers, explanation state and selection survive backup restore', () => {
  const a = api();
  let state = a.importPack(pack('quiz-save', '1.0.0', [concept('term', '2.4 Normalteiler')], [question('qa', 'term', 'Original question', '2.4 Normalteiler')]), a.empty()).next;
  const snapshot = { ...state.questions.qa, question: 'Frozen quiz wording' };
  state.questions.qa.question = 'Updated package wording';
  state.activeQuiz = {
    ids: ['qa'], i: 0, correct: 2, incorrect: 1, selected: [1], answered: true, ok: false, order: [1, 0],
    questions: { qa: snapshot }, concepts: { term: state.concepts.term }, reviewSnapshots: {},
    selection: { chapters: ['2.4 Normalteiler'], category: 'Zusammenhang', mode: 'due', count: 10 },
    combo: 1, heroEvent: { kind: 'wrong', xp: 0, combo: 0 }
  };
  const restored = a.validBackup(state);
  assert.equal(restored.activeQuiz.questions.qa.question, 'Frozen quiz wording');
  assert.deepEqual(Array.from(restored.activeQuiz.order), [1, 0]);
  assert.deepEqual(Array.from(restored.activeQuiz.selected), [1]);
  assert.equal(restored.activeQuiz.answered, true);
  assert.equal(restored.activeQuiz.incorrect, 1);
  assert.equal(restored.activeQuiz.selection.category, 'Zusammenhang');
  assert.equal(restored.activeQuiz.combo, 1);
  assert.equal(restored.activeQuiz.status, 'paused', 'a reloaded round is ready to resume');
});

test('legacy backups without an active quiz remain compatible', () => {
  const a = api();
  const legacy = a.validBackup({ format: 'axiom-backup-v1', packs: {}, concepts: {}, questions: {}, reviews: {} });
  assert.equal(legacy.activeQuiz, null);
  assert.equal(legacy.lastQuizSelection, null);
  const withRepeat = a.validBackup({ ...legacy, lastQuizSelection: { chapters: ['2.4'], category: 'Definition', mode: 'due', count: 5 } });
  assert.equal(withRepeat.lastQuizSelection.category, 'Definition');
  assert.deepEqual(Array.from(withRepeat.lastQuizSelection.chapters), ['2.4']);
});

test('active boss fight snapshots pause on restore and keep its answer and review state', () => {
  const a = api();
  let state = a.importPack(pack('fight-save', '1.0.0', [concept('term', '2.4 Normalteiler')], [question('qa', 'term', 'Frozen fight question', '2.4 Normalteiler')]), a.empty()).next;
  const snapshot = { ...state.questions.qa, question: 'Frozen fight question' };
  state.questions.qa.question = 'Updated package wording';
  state.battle = {
    status: 'active', config: { course: 'Algebra', chapters: ['2.4 Normalteiler'], category: 'Definition', boss: 'frostwarden', difficulty: 'normal' },
    questions: [snapshot], reviewSnapshots: { qa: { tries: 2, correct: 1, streak: 1, due: 123 } }, questionIndex: 0,
    heroHp: 88, heroMaxHp: 100, bossHp: 132, bossMaxHp: 150, combo: 1, special: 25, specialArmed: false,
    usedQuestionIds: ['qa'], round: { questionId: 'qa', heroAnswered: true, heroCorrect: true, heroOption: 0, bossAnswered: false, bossCorrect: null, bossOption: null, thinkMs: 18000, remainingMs: 6400, effects: [] }, outcome: null
  };
  const restored = a.validBackup(state);
  assert.equal(restored.battle.status, 'paused');
  assert.equal(restored.battle.questions[0].question, 'Frozen fight question');
  assert.equal(restored.battle.round.heroAnswered, true);
  assert.equal(restored.battle.round.heroCorrect, true);
  assert.equal(restored.battle.round.remainingMs, 6400);
  assert.equal(restored.battle.heroHp, 88);
  assert.equal(restored.battle.bossHp, 132);
  assert.equal(restored.battle.reviewSnapshots.qa.tries, 2);
});

test('empty localStorage starts without auto-importing starter, shows upload CTA on Mein Hero, and switches to normal learning entry after JSON upload', async () => {
  const app = createApp({ withStarter: false, settle: false });
  assert.equal(app.get('allQ().length'), 0, 'keine Fragen beim leeren Erststart');
  assert.equal(app.get('Object.keys(state.packs).length'), 0, 'kein Startpaket automatisch importiert');

  const initialMarkup = app.markup();
  assert.match(initialMarkup, /Lade hier die JSON-Datei hoch/, 'Import-Button auf Mein Hero sichtbar');
  assert.equal(app.has({ action: 'hero-import' }), true);
  assert.doesNotMatch(initialMarkup, /Abenteuer fortsetzen/);

  // Clicking the upload CTA directly opens the JSON file picker
  app.click({ action: 'hero-import' });
  assert.equal(app.fileInput.clicks, 1);

  // Simulating uploading a JSON learning package via #file.onchange
  const samplePack = pack('upload-pack', '1.0.0', [concept('term-u1', '1.1 Einführung')], [question('qu1', 'term-u1', 'Was ist ein Körper?', '1.1 Einführung')]);
  const fakeFile = { size: 512, text: async () => JSON.stringify(samplePack) };
  await app.fileInput.onchange({ target: { files: [fakeFile], value: 'upload.json' } });

  assert.equal(app.get('allQ().length'), 1, 'Frage aus hochgeladener JSON-Datei wurde importiert');
  assert.equal(app.get('settingsOpen'), false, 'nach Direkt-Upload bleibt man auf Mein Hero');
  assert.equal(app.visibleTab(), 'hero');

  const afterMarkup = app.markup();
  assert.doesNotMatch(afterMarkup, /Lade hier die JSON-Datei hoch/, 'Upload-Button verschwindet nach erfolgreichem Import');
  assert.match(afterMarkup, /Abenteuer fortsetzen/, 'normaler Lern-Einstieg erscheint nach dem Upload');
});

test('blank or literal null/undefined localStorage values fall back cleanly to an empty first start without starter auto-import', () => {
  for (const raw of ['', '   ', 'null', 'undefined']) {
    const app = createApp({ withStarter: false, settle: false, storage: { 'axiom-mobile-v1': raw } });
    assert.equal(app.get('allQ().length'), 0);
    assert.equal(app.get('Object.keys(state.packs).length'), 0);
    assert.equal(app.get('notice'), '', `kein Fehlermeldungsbanner für localStorage=${JSON.stringify(raw)}`);
    assert.match(app.markup(), /Lade hier die JSON-Datei hoch/);
  }
});

test('coins, unlocked shop items, loadout, potions, daily quests and trophies round-trip in backups and legacy backups receive clean defaults', () => {
  const a = api();
  // Legacy backup completely missing coins, economy, inventory, loadout, dailyQuests and new trophies
  const legacy = a.validBackup({
    format: 'axiom-backup-v1',
    packs: {},
    concepts: {},
    questions: {},
    reviews: {},
    hero: { xp: 150, totalCorrect: 12, combo: 2, bestCombo: 4 }
  });
  assert.equal(legacy.hero.coins, 0);
  assert.equal(legacy.rpg.economy.coins, 0);
  assert.equal(legacy.rpg.economy.gold, 0);
  assert.deepEqual(Array.from(legacy.rpg.inventory), []);
  assert.equal(legacy.rpg.loadout.weapon, 'blade-standard');
  assert.equal(legacy.rpg.loadout.title, '');
  assert.equal(legacy.rpg.dailyQuests.totalClaimed, 0);
  assert.deepEqual(Object.keys(legacy.rpg.grimoire.entries), [], 'Alt-Backup ohne Grimoire erhält leeres Grimoire');

  // Full RPG backup round-trip preserves coins, items, potions, loadout, dailyQuests, grimoire and trophies
  const enriched = JSON.parse(JSON.stringify(legacy));
  enriched.hero.coins = 145;
  enriched.rpg.economy = { gold: 145, coins: 145 };
  enriched.rpg.inventory = [
    { id: 'blade-crystal', qty: 1, acquiredAt: 1000 },
    { id: 'title-pioneer', qty: 1, acquiredAt: 1100 },
    { id: 'potion-heal', qty: 2, acquiredAt: 1200 }
  ];
  enriched.rpg.loadout = { weapon: 'blade-crystal', title: 'title-pioneer' };
  enriched.rpg.dailyQuests = { date: '2026-12-18', claimed: ['daily-5-correct'], totalClaimed: 4 };
  enriched.rpg.grimoire = { entries: { 'concept:normal': { id: 'concept:normal', kind: 'concept', title: 'Normalteiler', conceptId: 'normal', storyId: 's1', formula: 'gN = Ng', discoveredAt: 1500 } } };
  enriched.rpg.achievements = { 'combo-10': { unlockedAt: 2000 }, 'daily-quest-master': { unlockedAt: 2100 } };

  const restored = a.validBackup(enriched);
  assert.equal(restored.hero.coins, 145);
  assert.equal(restored.rpg.economy.coins, 145);
  assert.equal(restored.rpg.economy.gold, 145);
  assert.equal(restored.rpg.inventory.length, 3);
  assert.equal(restored.rpg.inventory.find(x => x.id === 'potion-heal').qty, 2);
  assert.equal(restored.rpg.loadout.weapon, 'blade-crystal');
  assert.equal(restored.rpg.loadout.title, 'title-pioneer');
  assert.equal(restored.rpg.dailyQuests.totalClaimed, 4);
  assert.equal(restored.rpg.grimoire.entries['concept:normal'].title, 'Normalteiler');
  assert.equal(restored.rpg.grimoire.entries['concept:normal'].discoveredAt, 1500);
  assert.equal(restored.rpg.achievements['combo-10'].unlockedAt, 2000);
  assert.equal(restored.rpg.achievements['daily-quest-master'].unlockedAt, 2100);
});
