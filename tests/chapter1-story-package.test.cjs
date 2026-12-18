const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const packageFile = path.join(root, 'examples', 'algebra-kapitel-1-storypaket.json');
const document = JSON.parse(fs.readFileSync(packageFile, 'utf8'));
const appHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function api() {
  const context = {};
  vm.createContext(context);
  for (const file of ['audio-manager.js', 'pixel-assets.js', 'pixel-renderer.js', 'story-system.js', 'story-ui.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, 'game', file), 'utf8'), context, { filename: file });
  }
  return { system: context.AxiomStorySystem, ui: context.AxiomStoryUI, game: context.AxiomPixelGame, assets: context.AxiomPixelAssets };
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

test('chapter 1 is a normal-import story-only package assigned to subsections 1.1–1.3', () => {
  const { system } = api();
  assert.match(appHtml, /storyImportMode\|\|AxiomStorySystem\.isStoryDocument\(p\)/, 'the regular file picker routes Story-only JSON to the Story importer');
  assert.match(appHtml, /href="\.\/examples\/algebra-kapitel-1-storypaket\.json"/, 'chapter 1 example story package remains downloadable in Geschichten importieren');
  assert.doesNotMatch(appHtml, /Kapitel-1-Geschichten direkt importieren/, 'verwirrender Direkt-Import-Button im Lernpaket-Bereich entfernt');
  const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(serviceWorker, /axiom-mobile-2026-12-19-v53/);
  assert.match(serviceWorker, /\.\/game\/file-reader\.js/);
  assert.match(serviceWorker, /\.\/examples\/algebra-kapitel-1-storypaket\.json/);
  assert.equal(system.isStoryDocument(document), true);
  assert.deepEqual(Array.from(document.concepts), []);
  assert.deepEqual(Array.from(document.questions), []);
  const imported = system.importDocument(document, {});
  assert.equal(imported.added, 3);
  assert.equal(imported.updated, 0);
  assert.equal(imported.unchanged, 0);
  assert.deepEqual(
    Object.values(imported.stories).map(story => story.chapter),
    ['1.1 Konstruierbarkeit mit Zirkel und Lineal', '1.2 Algebraische Körpererweiterungen', '1.3 Einfache Körpererweiterungen']
  );
  for (const chapter of Object.values(imported.stories).map(story => story.chapter)) {
    assert.equal(system.storiesForLocation(imported.stories, 'Algebra', [chapter]).length, 1);
  }
  assert.equal(system.importDocument(document, imported.stories).unchanged, 3, 'reimporting the package does not duplicate stories');
});

test('the legacy authoring fields convert to the canonical story fields without dropping educational content', () => {
  const { system } = api();
  const legacy = {
    format: 'axiom-pack-v1', id: 'legacy-story-pack', version: 1, title: 'Legacy', source: 'Skript', concepts: [], questions: [],
    stories: [{
      id: 'legacy-story', version: 1, subject: 'Algebra', chapter: '1.1 Konstruktion', title: 'Altes Tor',
      description: 'Kurztext', rewards: { xp: 7, title: 'Tor', award_once: true }, scenes: [{
        id: 'legacy-scene', title: 'Eingang', background_id: 'ruins-gate', character_id: 'eldrin', narration: 'Erzählung',
        dialogues: [{ character_id: 'eldrin', speaker: 'Eldrin', text: 'Dialog' }], explanation: 'Mathetext', formulas: ['x² = 1'],
        application: 'Anwendung', source: 'Satz 1', lexicon_refs: ['term-1'], quiz_refs: ['question-1'],
        challenge: { question: 'Prüffrage?', options: ['Ja', 'Nein'], correct: [0], option_notes: ['Richtig', 'Falsch'], explanation: 'Begründung' }
      }]
    }]
  };
  assert.equal(system.isStoryDocument(legacy), true);
  const imported = system.importDocument(legacy, {}), story = imported.stories['legacy-story'], scene = story.scenes[0], question = scene.questions[0];
  assert.equal(story.version, '1.0.0');
  assert.equal(story.lecture, 'Algebra');
  assert.equal(scene.backgroundId, 'ruins-gate');
  assert.equal(scene.characterId, 'eldrin');
  assert.equal(scene.narratorText, 'Erzählung');
  assert.equal(scene.dialogues[0].text, 'Dialog');
  assert.equal(scene.mathematicalExplanation, 'Mathetext');
  assert.deepEqual(Array.from(scene.formulas), ['x² = 1']);
  assert.equal(scene.application, 'Anwendung');
  assert.equal(scene.source, 'Satz 1');
  assert.deepEqual(Array.from(scene.quizRefs), ['question-1']);
  assert.equal(question.prompt, 'Prüffrage?');
  assert.deepEqual(Array.from(question.optionNotes), ['Richtig', 'Falsch']);
  assert.equal(story.rewards[0].amount, 7);
});

test('all 24 scenes and 11 embedded comprehension questions render with their local pixel backgrounds and characters', () => {
  const { system, ui, game, assets } = api();
  const imported = system.importDocument(document, {}), stories = Object.values(imported.stories);
  assert.equal(stories.reduce((count, story) => count + story.scenes.length, 0), 24);
  const questions = stories.flatMap(story => story.scenes.flatMap(scene => scene.questions || []));
  assert.equal(questions.length, 11);
  assert.equal(new Set(questions.map(question => question.id)).size, 11);

  let renderedScenes = 0, renderedQuestions = 0;
  const ctx = { fillRect() {}, clearRect() {}, save() {}, restore() {}, translate() {}, scale() {} };
  const canvas = { width: 0, height: 0, style: {}, setAttribute() {}, hasAttribute: () => true, getContext: () => ctx };
  const state = { concepts: {}, questions: {}, rpg: { storyProgress: {}, storySettings: { typewriter: false } } };
  for (const story of stories) {
    assert.equal(system.validateStory(story, true), story);
    for (let index = 0; index < story.scenes.length; index++) {
      const scene = story.scenes[index], bg = assets.storyBackgrounds[scene.backgroundId];
      assert.ok(bg && assets.worlds[bg.world], `missing local background ${scene.backgroundId}`);
      for (const characterId of [scene.characterId, ...(scene.dialogues || []).map(line => line.characterId)].filter(Boolean)) {
        assert.ok(assets.characters[characterId] || assets.bosses[characterId] || characterId === 'hero', `missing local character ${characterId}`);
      }
      const progress = system.visit(system.emptyProgress(story, 1), story, scene.id, 2);
      let markup = '', mounted = null;
      ui.reader({
        state, story, progress, sceneIndex: index, view: { set innerHTML(value) { markup = value; } },
        title: (_label, title) => `<h1>${esc(title)}</h1>`, button: (label, action) => `<button data-action="${esc(action)}">${esc(label)}</button>`,
        esc, $: () => ({}), mount: (_element, options) => { mounted = options; }, world: bg.world, stage: 1,
        animations: false, typewriter: false, selections: {}, editingQuestion: ''
      });
      assert.ok(scene.title && markup.includes(esc(scene.title)), `scene ${scene.id} title is visible`);
      for (const content of [scene.narratorText, ...(scene.dialogues || []).map(line => line.text), scene.mathematicalExplanation, ...(scene.formulas || []), scene.application, scene.source]) {
        if (content) assert.ok(markup.includes(esc(content)), `scene ${scene.id} preserves content: ${content.slice(0, 40)}`);
      }
      assert.equal(mounted.backgroundId, scene.backgroundId);
      assert.equal(mounted.world, bg.world);
      game.draw(canvas, mounted, 100 + index);
      renderedScenes++;

      for (const question of scene.questions || []) {
        const answered = system.answer(progress, story, question.id, question.correct, 3);
        ui.reader({
          state, story, progress: answered, sceneIndex: index, view: { set innerHTML(value) { markup = value; } },
          title: (_label, title) => `<h1>${esc(title)}</h1>`, button: (label, action) => `<button data-action="${esc(action)}">${esc(label)}</button>`,
          esc, $: () => ({}), mount: (_element, options) => { mounted = options; }, world: bg.world, stage: 1,
          animations: false, typewriter: false, selections: {}, editingQuestion: ''
        });
        assert.ok(markup.includes(esc(question.prompt)), `question ${question.id} is visible`);
        for (const note of question.optionNotes || []) assert.ok(markup.includes(esc(note)), `question ${question.id} preserves option feedback`);
        renderedQuestions++;
      }
    }
  }
  assert.equal(renderedScenes, 24);
  assert.equal(renderedQuestions, 11);
});
