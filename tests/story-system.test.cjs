const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const sample = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'axiom-story-example.json'), 'utf8').replace(/^\uFEFF/, ''));
function api() {
  const context = {};
  vm.createContext(context);
  for (const file of ['audio-manager.js', 'story-system.js', 'story-controller.js', 'story-ui.js']) vm.runInContext(fs.readFileSync(path.join(root, 'game', file), 'utf8'), context, { filename: file });
  return { system: context.AxiomStorySystem, controller: context.AxiomStoryController, ui: context.AxiomStoryUI, audio: context.AxiomAudioManager };
}

test('standalone example validates, imports idempotently and updates only with its own higher version', () => {
  const { system } = api();
  assert.deepEqual(sample.scenes[0].audio, { musicId: 'story', dialogueEffectId: 'dialogue' });
  const first = system.importDocument(sample, {});
  assert.equal(first.added, 1);
  assert.equal(first.stories[sample.id].title, sample.title);
  assert.equal(system.importDocument(sample, first.stories).unchanged, 1);
  const updatedStory = { ...sample, version: '1.0.1', title: 'Neues Archivtor' };
  const update = system.importDocument(updatedStory, first.stories);
  assert.equal(update.updated, 1);
  assert.equal(update.stories[sample.id].title, 'Neues Archivtor');
  assert.throws(() => system.importDocument({ ...updatedStory, title: 'Unversioniert' }, update.stories), /höhere Versionsnummer/);
  assert.throws(() => system.importDocument({ ...sample, version: '0.9.0' }, update.stories), /neuer installiert/);
  assert.throws(() => system.validateStory({ ...sample, id: 'constructor' }), /gültige ID/);
  const reordered = Object.fromEntries(Object.entries(sample).reverse());
  assert.equal(system.importDocument(reordered, first.stories).unchanged, 1, 'JSON property order does not create a false story update');
});

test('stories embedded in a learning package import independently of package questions', () => {
  const { system } = api(), embedded = { ...sample };
  delete embedded.format;
  const result = system.importDocument({ format: 'axiom-pack-v1', stories: [embedded] }, {});
  assert.equal(result.added, 1);
  assert.equal(result.stories[sample.id].version, sample.version);
  assert.throws(() => system.importDocument({ format: 'axiom-pack-v1', concepts: [], questions: [] }, {}), /Keine Geschichte/);
});

test('scene progress pauses, resumes and permits a failed comprehension check to be retried', () => {
  const { system } = api();
  let progress = system.visit(system.emptyProgress(sample, 1), sample, 'gate', 2);
  assert.equal(progress.status, 'reading');
  assert.deepEqual(Array.from(progress.visitedSceneIds), ['gate']);
  progress = system.answer(progress, sample, 'gate-check', [1], 3);
  assert.equal(progress.answers['gate-check'].correct, false);
  assert.equal(progress.answers['gate-check'].attempts, 1);
  progress = system.answer(progress, sample, 'gate-check', [0], 4);
  assert.equal(progress.answers['gate-check'].correct, true);
  assert.equal(progress.answers['gate-check'].attempts, 2);
  progress = system.answer(progress, sample, 'gate-check', [1], 5);
  assert.equal(progress.answers['gate-check'].correct, true, 'a correct answer cannot be overwritten by a later replay');
  progress = system.pause(progress, sample, 6);
  assert.equal(progress.status, 'paused');
  progress = system.visit(progress, sample, progress.currentSceneId, 7);
  assert.equal(progress.status, 'reading');
  assert.equal(progress.answers['gate-check'].attempts, 2);
});

test('completion awards XP once per stable story ID and leaves existing quiz reviews untouched', () => {
  const { controller, system } = api();
  const state = { stories: { [sample.id]: sample }, rpg: { storyProgress: {} }, hero: { xp: 100 }, reviews: { n01: { tries: 4, correct: 3 } } };
  controller.visit(state, sample.id, 'gate', 10);
  const first = controller.complete(state, sample.id, 11);
  assert.equal(first.earnedXp, 5);
  assert.equal(state.hero.xp, 105);
  const replay = controller.complete(state, sample.id, 12);
  assert.equal(replay.earnedXp, 0);
  assert.equal(state.hero.xp, 105);
  assert.deepEqual(state.reviews.n01, { tries: 4, correct: 3 });
  const migrated = system.normalizeProgress(state.rpg.storyProgress[sample.id], { ...sample, version: '1.1.0' }, 13);
  assert.equal(migrated.currentSceneId, 'gate');
  assert.equal(migrated.rewardGrantedAt, 11);
});

test('visual-novel reader renders local art, dialogue, math, references and interactive checkpoints', () => {
  const { system, ui } = api(), state = { rpg: { storyProgress: {}, storySettings: { typewriter: true } }, concepts: { normal: { id: 'normal', title: 'Normalteiler' } }, questions: { n01: { id: 'n01', chapter: sample.chapter, category: 'Definition', question: 'Welche Bedingung definiert Normalität?' } } };
  const progress = system.visit(system.emptyProgress(sample, 1), sample, 'gate', 2);
  let markup = '', mounted = null;
  const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  ui.reader({
    state, story: sample, progress, sceneIndex: 0, view: { set innerHTML(value) { markup = value; } },
    title: (_label, headline, sub) => `<h1>${esc(headline)}</h1><p>${esc(sub)}</p>`,
    button: (label, action) => `<button data-action="${esc(action)}">${esc(label)}</button>`, esc,
    $: () => ({}), mount: (_canvas, options) => { mounted = options; }, world: 'moonarchive', stage: 1, animations: true,
    typewriter: true, selections: { 'gate-check': [0] }, editingQuestion: ''
  });
  assert.match(markup, /Das Tor des Archivs/);
  assert.match(markup, /Mathematische Erkenntnis/);
  assert.match(markup, /gN = Ng/);
  assert.match(markup, /data-story-concept="normal"/);
  assert.match(markup, /data-story-train="n01"/);
  assert.match(markup, /data-story-choice="gate-check"/);
  assert.match(markup, /data-action="story-answer"/);
  assert.match(markup, /story-typing/);
  assert.equal(mounted.scene, 'story');
  assert.equal(mounted.world, 'moonarchive');
  assert.equal(mounted.cast.length, 2);

  const unsafe = { ...sample, scenes: sample.scenes.map(scene => ({ ...scene, dialogues: scene.dialogues.map(line => ({ ...line, text: '<img src=x onerror=alert(1)>' })) })) };
  ui.reader({
    state, story: unsafe, progress, sceneIndex: 0, view: { set innerHTML(value) { markup = value; } },
    title: (_label, headline) => `<h1>${esc(headline)}</h1>`, button: (label, action) => `<button data-action="${esc(action)}">${esc(label)}</button>`,
    esc, $: () => ({}), mount() {}, world: 'ruins', stage: 0, animations: false, typewriter: false, selections: {}, editingQuestion: ''
  });
  assert.doesNotMatch(markup, /<img src=x/);
  assert.match(markup, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('Story list offers independent import when empty and resume choices when populated', () => {
  const { ui } = api();
  let markup = '';
  const app = {
    state: { rpg: { storyProgress: { [sample.id]: { currentSceneId: 'gate', visitedSceneIds: ['gate'], status: 'paused' } } } },
    location: { label: '2.4 Normalteiler', chapterNames: [sample.chapter] }, course: { label: 'Algebra' }, view: { set innerHTML(value) { markup = value; } },
    title: (_label, headline) => `<h1>${headline}</h1>`, button: (label, action) => `<button data-action="${action}">${label}</button>`, esc: value => String(value)
  };
  ui.list({ ...app, stories: [] });
  assert.match(markup, /data-action="story-import"/);
  assert.match(markup, /keine Geschichte importiert/);
  ui.list({ ...app, stories: [sample] });
  assert.match(markup, /data-story-open="algebra-normalteiler-gate-example"/);
  assert.match(markup, /Pausiert · Szene 1/);
  assert.match(markup, /data-action="story-back"/);
});

test('schema and sample files document both story import formats and remain valid JSON', () => {
  const { audio } = api();
  const schemaDoc = fs.readFileSync(path.join(root, 'LEARNING_PACKAGE_SCHEMA.md'), 'utf8');
  const packageSchema = JSON.parse(schemaDoc.match(/## Maschinenlesbares Schema[\s\S]*?```json\r?\n([\s\S]*?)\r?\n```/)[1]);
  const standaloneSchema = JSON.parse(fs.readFileSync(path.join(root, 'schemas', 'axiom-story-v1.schema.json'), 'utf8'));
  assert.ok(packageSchema.properties.stories);
  assert.ok(packageSchema.$defs.story.properties.scenes);
  assert.ok(packageSchema.anyOf.some(condition => condition.properties?.stories?.minItems === 1), 'story-only packages are documented');
  assert.ok(packageSchema.$defs.storyScene.properties.application, 'applications are part of the portable scene schema');
  assert.ok(packageSchema.$defs.storyScene.properties.audio, 'scene audio is an optional import field');
  assert.ok(packageSchema.$defs.sceneAudio.properties.musicId.enum.includes('region-frostpeak'));
  assert.deepEqual(packageSchema.$defs.sceneAudio.properties.musicId.enum.slice().sort(), Array.from(audio.MUSIC_IDS).sort());
  assert.deepEqual(packageSchema.$defs.sceneAudio.properties.enterEffectId.enum.slice().sort(), Object.keys(audio.EFFECTS).sort());
  assert.equal(standaloneSchema.properties.format.const, 'axiom-story-v1');
  assert.ok(standaloneSchema.$defs.storyQuestion.properties.optionNotes);
  assert.ok(standaloneSchema.$defs.storyScene.properties.audio);
  assert.equal(systemSafeStory(sample), true);
  const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(serviceWorker.includes('./examples/axiom-story-example.json'));
  assert.ok(serviceWorker.includes('./examples/algebra-kapitel-1-storypaket.json'));
});

test('story scene audio IDs survive legacy normalization and reject malformed audio objects', () => {
  const { system } = api(), scene = sample.scenes[0];
  const legacy = { ...sample, version: 1, subject: sample.lecture, scenes: [{ ...scene, background_id: scene.backgroundId }] };
  const normalized = system.normalizeStory(legacy);
  assert.deepEqual(normalized.scenes[0].audio, { musicId: 'story', dialogueEffectId: 'dialogue' });
  assert.throws(() => system.validateStory({ ...sample, scenes: [{ ...scene, audio: { arbitraryUrl: 'https://example.com/song.mp3' } }] }), /Audioauswahl/);
  assert.throws(() => system.validateStory({ ...sample, scenes: [{ ...scene, audio: { musicId: 'bad id' } }] }), /Audio-ID/);
  assert.throws(() => system.validateStory({ ...sample, scenes: [{ ...scene, audio: { musicId: 'unknown-track' } }] }), /Unbekannte Audio-ID/);
});

function systemSafeStory(story) {
  const { system } = api();
  return system.validateStory(story) === story;
}

test('Grimoire discovers entries idempotently from lexiconRefs and optional grimoireEntries, renders formal drawer in reader and tab in Lexikon without locking content', () => {
  const { createApp } = require('./support/app-harness.cjs');
  const { system } = api();

  // 1. Optional grimoireEntries validate cleanly while existing stories without them stay valid
  assert.equal(systemSafeStory(sample), true, 'bestehende Story ohne grimoireEntries bleibt 100 % gültig');
  const richStory = {
    ...sample,
    id: 'grimoire-rich-story',
    scenes: [{
      ...sample.scenes[0],
      grimoireEntries: [{
        id: 'rune-normalteiler',
        title: 'Rune des Normalteilers',
        conceptId: 'normal',
        formula: 'gN = Ng ∀g ∈ G',
        statement: 'Links- und Rechtsnebenklassen stimmen überein.',
        proofIdea: 'Konjugation mit g und g⁻¹ liefert Gleichheit.',
        example: 'Jede Untergruppe abelscher Gruppen ist normal.',
        pitfall: 'Verlangt kein elementweises Kommutieren.',
        source: 'Def. 2.4.1, S. 35'
      }]
    }]
  };
  assert.equal(system.validateStory(richStory), richStory);
  assert.throws(() => system.validateStory({ ...richStory, scenes: [{ ...richStory.scenes[0], grimoireEntries: [{ id: 'bad id', title: 'X' }] }] }), /Grimoire-Eintrag/);

  // 2. End-to-end Grimoire discovery in Story Reader + Lexikon Grimoire view + idempotency
  const app = createApp();
  app.context.__story = sample;
  app.run('state.stories=AxiomStorySystem.importDocument(__story,state.stories).stories;save(state,true)');
  app.run(`openStory(${JSON.stringify(sample.id)})`);

  // Before toggling: atmospheric Grimoire bar invites entry, formal drawer closed
  let markup = app.markup();
  assert.match(markup, /story-grimoire-bar/);
  assert.match(markup, /Ins Grimoire eintragen/);
  assert.doesNotMatch(markup, /class="story-grimoire-panel"/);

  // Clicking "Ins Grimoire eintragen" records entry and opens formal Definition/Satz/Beispiel/Denkfehler
  app.click({ action: 'story-grimoire-toggle' });
  markup = app.markup();
  assert.match(markup, /class="story-grimoire-panel"/);
  assert.match(markup, /Im Abenteuer entdeckt/);
  assert.match(markup, /Definition \/ Satz/);
  assert.match(markup, /Typischer Denkfehler/);
  assert.match(markup, /Normalteiler/);
  const discoveredBefore = app.get("state.rpg.grimoire.entries['concept:normal'].discoveredAt");
  assert.ok(discoveredBefore > 0);

  // Idempotency: re-discovering the same scene does not duplicate or overwrite discoveredAt
  const secondResult = app.get(`AxiomStoryController.discoverGrimoire(state, ${JSON.stringify(sample.id)}, 'gate', ${discoveredBefore + 5000})`);
  assert.equal(secondResult.added, 0, 'Grimoire-Entdeckung ist idempotent');
  assert.equal(app.get("state.rpg.grimoire.entries['concept:normal'].discoveredAt"), discoveredBefore);

  // Open full Grimoire tab inside Lexikon (all concepts remain freely accessible under "Alle Begriffe")
  app.click({ action: 'grimoire-open' });
  assert.equal(app.get('tab'), 'learn');
  assert.equal(app.get('learnView'), 'lexicon');
  assert.equal(app.get('lexiconMode'), 'grimoire');
  markup = app.markup();
  assert.match(markup, /Buch der mathematischen Magie/);
  assert.match(markup, /data-grimoire-card="concept:normal"/);
  assert.match(markup, /Im Lexikon öffnen/);
  assert.match(markup, /Zur Geschichte/);

  // Switching to "Alle Begriffe" shows all 10 concepts freely with Grimoire discovery badge
  app.click({ lexiconMode: 'all' });
  assert.equal(app.get('lexiconMode'), 'all');
  assert.match(app.markup(), /Alle Begriffe \(10\)/, 'keine Inhaltssperren im Lexikon');
  assert.match(app.markup(), /✦ Grimoire/);
});
