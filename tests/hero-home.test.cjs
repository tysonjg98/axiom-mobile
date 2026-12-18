'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createApp, html, root } = require('./support/app-harness.cjs');

const storyExample = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'axiom-story-example.json'), 'utf8'));
const chapter1Stories = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'algebra-kapitel-1-storypaket.json'), 'utf8'));

function heroHomeApi() {
  const context = {};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'hero-home.js'), 'utf8'), context);
  return context.AxiomHeroHome;
}

function rendererApi() {
  const context = {};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'pixel-assets.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'pixel-renderer.js'), 'utf8'), context);
  return context.AxiomPixelGame;
}

test('character name sanitization, defaults, length cap and HTML safety', () => {
  const api = heroHomeApi();
  assert.equal(api.displayName(null), 'Mein Hero');
  assert.equal(api.displayName({ name: '' }), 'Mein Hero');
  assert.equal(api.displayName({ name: '   ' }), 'Mein Hero');
  assert.equal(api.hasCustomName({ name: '' }), false);
  assert.equal(api.sanitizeName('  Lyra\t\n  von   Gauss  '), 'Lyra von Gauss');
  assert.equal(api.sanitizeName('A'.repeat(40)).length, api.MAX_NAME_LENGTH);
  assert.equal(api.displayName({ name: 'Noether' }), 'Noether');
  assert.equal(api.hasCustomName({ name: 'Noether' }), true);
});

test('Hero start page renders prominent hero stage, real stats, optional RPG slots and Lernen access', () => {
  const app = createApp();
  assert.equal(app.get('tab'), 'hero');
  const markup = app.markup();
  assert.match(markup, /class="card hero-stage-card"/);
  assert.match(markup, /id="hero-pixel-canvas"/);
  assert.match(markup, /LVL 1/);
  assert.match(markup, /Novize der Axiome/);
  assert.match(markup, /<h1>Mein Hero<\/h1>/);
  assert.match(markup, /data-action="hero-name-edit"/);
  assert.match(markup, /role="progressbar"/);
  assert.match(markup, /0 XP/);
  assert.match(markup, /100 XP bis Level 2/);
  assert.match(markup, /Lernziel:/);
  assert.match(markup, /Abenteuer fortsetzen/);
  assert.match(markup, /data-action="hero-continue"/);
  assert.match(markup, /data-action="learn-hub"/);
  assert.match(markup, /data-action="newquiz"/);
  assert.match(markup, /Fähigkeiten/);
  assert.match(markup, /Errungenschaften/);
  for (const slot of ['quests', 'skill-tree', 'equipment']) {
    assert.match(markup, new RegExp(`data-rpg-slot="${slot}"`));
  }
  assert.ok(app.markup().indexOf('id="hero-pixel-canvas"') < app.markup().indexOf('Fähigkeiten'), 'animierter Hero steht prominent oben');
  assert.match(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), /\.\/game\/hero-home\.js/);
  assert.match(html, /<script src="game\/hero-home\.js"><\/script>/);
});

test('character name can be edited on Mein Hero and in Settings, persists locally and survives backup/restore', () => {
  const app = createApp();
  app.click({ action: 'hero-name-edit' });
  assert.equal(app.get('editingHeroName'), true);
  assert.match(app.markup(), /id="hero-name-input"/);
  app.click({ action: 'hero-name-cancel' });
  assert.equal(app.get('editingHeroName'), false);

  app.click({ action: 'hero-name-edit' });
  assert.equal(app.submit('[data-hero-name-form]', '  Emmy <Noether>  '), true);
  assert.equal(app.get('state.hero.name'), 'Emmy <Noether>');
  assert.equal(app.get('state.rpg.character.name'), 'Emmy <Noether>');
  assert.match(app.markup(), /<h1>Emmy &lt;Noether&gt;<\/h1>/, 'HTML im Namen wird sicher escaped');

  const stored = JSON.parse(app.store['axiom-mobile-v1']);
  assert.equal(stored.hero.name, 'Emmy <Noether>');
  assert.equal(stored.rpg.character.name, 'Emmy <Noether>');

  // Rename via Settings › Charakter
  app.click({ action: 'settings-open' });
  app.click({ settings: 'character' });
  assert.match(app.markup(), /id="settings-hero-name-input"/);
  assert.equal(app.submit('[data-hero-name-form]', 'Ada'), true);
  assert.equal(app.get('state.hero.name'), 'Ada');
  assert.match(app.markup(), /Charaktername „Ada“ gespeichert/);

  // Reopen app from saved localStorage (persistence across reload)
  const reloaded = createApp({ storage: { ...app.store }, settle: false });
  assert.equal(reloaded.get('state.hero.name'), 'Ada');
  assert.match(reloaded.markup(), /<h1>Ada<\/h1>/);

  // Legacy backup without hero.name stays fully compatible
  const legacyBackup = JSON.parse(app.store['axiom-mobile-v1']);
  delete legacyBackup.hero.name;
  delete legacyBackup.rpg.character.name;
  const restored = createApp({ storage: { 'axiom-mobile-v1': JSON.stringify(legacyBackup) }, settle: false });
  assert.equal(restored.get('state.hero.name'), '');
  assert.match(restored.markup(), /<h1>Mein Hero<\/h1>/);
});

test('character name appears in boss fights and in story dialogue lines for the hero', () => {
  const app = createApp();
  app.click({ action: 'hero-name-edit' });
  app.submit('[data-hero-name-form]', 'Klara');

  // Boss fight shows custom Hero name in HP bar, arena aria-label and completion summary
  app.click({ tab: 'learn' });
  app.click({ action: 'world-map' });
  app.click({ action: 'battle-setup' });
  app.click({ action: 'battle-start' });
  const battleMarkup = app.markup();
  assert.match(battleMarkup, /<b>Klara<\/b>/);
  assert.match(battleMarkup, /aria-label="Klara links gegen Frostwächter rechts/);
  assert.match(battleMarkup, /aria-label="Lebenspunkte Klara"/);

  // Complete battle as defeat to check outcome message uses custom name
  app.run("state.battle.status='complete';state.battle.outcome='boss';state.battle.heroHp=0;render()");
  assert.match(app.markup(), /Klara wurde besiegt\./);
  assert.match(app.markup(), /Klara 0 LP · Frostwächter/);

  // Story reader replaces generic "Dein Hero" speaker with custom name, keeping NPC names untouched
  app.context.__ch1 = chapter1Stories;
  app.run('state.stories=AxiomStorySystem.importDocument(__ch1,state.stories).stories;save(state,true)');
  const firstStoryId = Object.keys(app.get('state.stories'))[0];
  app.run(`openStory(${JSON.stringify(firstStoryId)})`);
  const storyMarkup = app.markup();
  assert.match(storyMarkup, /<b>Eldrin<\/b>/, 'NPC-Name bleibt unverändert');
  assert.match(storyMarkup, /<b>Klara<\/b>/, 'generischer Hero-Sprecher nutzt den gewählten Charakternamen');
});

test('Abenteuer fortsetzen chooses paused quiz first without restarting it', () => {
  const app = createApp();
  app.click({ tab: 'learn' });
  app.click({ action: 'newquiz' });
  app.click({ action: 'start' });
  const option = app.buttons().find(button => button.dataset.option !== undefined);
  app.click({ option: option.dataset.option });
  const expectedIds = app.get('JSON.stringify(session.ids)');
  const expectedSelected = app.get('JSON.stringify(session.selected)');

  app.click({ action: 'pause' });
  app.click({ tab: 'hero' });
  assert.match(app.markup(), /Pausiertes Quiz fortsetzen/);
  assert.match(app.markup(), /data-action="resume">Abenteuer fortsetzen/);

  app.click({ action: 'resume' });
  assert.equal(app.get('tab'), 'learn');
  assert.equal(app.get('learnView'), 'quiz');
  assert.equal(app.get('JSON.stringify(session.ids)'), expectedIds, 'pausiertes Quiz wird nicht neu gestartet');
  assert.equal(app.get('JSON.stringify(session.selected)'), expectedSelected);
  assert.equal(app.get('session.status'), 'active');
});

test('Abenteuer fortsetzen resumes an in-progress story, due repetitions, or the next chapter', () => {
  // 1. In-progress story
  const storyApp = createApp();
  storyApp.context.__story = storyExample;
  storyApp.run('state.stories=AxiomStorySystem.importDocument(__story,state.stories).stories;save(state,true)');
  const storyId = Object.keys(storyApp.get('state.stories'))[0];
  storyApp.run(`openStory(${JSON.stringify(storyId)});pauseStory();navigate('hero')`);
  assert.match(storyApp.markup(), /Beispiel: Das Tor des Archivs/);
  assert.match(storyApp.markup(), /Aktuelles Lernziel · Geschichte/);
  storyApp.click({ action: 'hero-continue' });
  assert.equal(storyApp.get('tab'), 'learn');
  assert.equal(storyApp.get('learnView'), 'story');
  assert.equal(storyApp.get('activeStoryId'), storyId);

  // 2. Due repetitions (tried questions with due <= now)
  const dueApp = createApp();
  dueApp.run("state.reviews.n01={tries:2,correct:1,streak:0,due:Date.now()-1000};state.reviews.n02={tries:1,correct:0,streak:0,due:Date.now()-1000};save(state,true);render()");
  assert.match(dueApp.markup(), /2 fällige Wiederholungen bearbeiten/);
  assert.match(dueApp.markup(), /2 fällig/);
  dueApp.click({ action: 'hero-continue' });
  assert.equal(dueApp.get('tab'), 'learn');
  assert.equal(dueApp.get('learnView'), 'quiz');
  assert.equal(dueApp.get('selection.mode'), 'due');

  // 3. Next uncompleted chapter (fresh state, no due repetitions yet)
  const chapterApp = createApp();
  assert.match(chapterApp.markup(), /Aktuelles Lernziel · Nächstes Kapitel/);
  assert.match(chapterApp.markup(), /2\.4 Normalteiler und Isomorphiesätze/);
  chapterApp.click({ action: 'hero-continue' });
  assert.equal(chapterApp.get('tab'), 'learn');
  assert.equal(chapterApp.get('learnView'), 'quiz');
  assert.deepEqual(Array.from(chapterApp.get('selection.chapters')), ['2.4 Normalteiler und Isomorphiesätze']);
  assert.equal(chapterApp.get('selection.mode'), 'due');

  // 4. All questions mastered -> free practice
  const api = heroHomeApi();
  const future = Date.now() + 86400000;
  const mastered = api.resolveAdventure(
    { reviews: { q1: { tries: 2, correct: 2, streak: 2, due: future } }, rpg: { storyProgress: {} }, stories: {} },
    { questions: [{ id: 'q1', chapter: 'Kapitel 1' }], concepts: [{ id: 'c1' }], chapters: ['Kapitel 1'] }
  );
  assert.equal(mastered.adventure.kind, 'practice');
  assert.equal(mastered.stats.accuracy, 100);
  assert.equal(mastered.stats.dueReviews, 0);

  // 5. Empty state -> direct JSON upload prompt
  const empty = api.resolveAdventure({ reviews: {}, rpg: {}, stories: {} }, { questions: [], concepts: [], chapters: [] });
  assert.equal(empty.adventure.kind, 'empty');
  assert.equal(empty.adventure.action, 'hero-import');
  assert.equal(empty.adventure.ctaLabel, 'Lade hier die JSON-Datei hoch');
});

test('pixel renderer supports future external sprite sheets and falls back cleanly to built-in hero art', () => {
  const renderer = rendererApi();
  const calls = [];
  const ctx = {
    clearRect() {},
    fillRect(...args) { calls.push(['fill', ...args]); },
    drawImage(...args) { calls.push(['image', ...args]); },
    save() {}, restore() {}, translate() {}, scale() {},
    globalAlpha: 1, fillStyle: '', imageSmoothingEnabled: true
  };
  const canvas = { width: 320, height: 180, style: {}, getContext: () => ctx, hasAttribute: () => true, setAttribute() {} };

  // Built-in fallback when no sheet is registered
  renderer.draw(canvas, { scene: 'hero', world: 'frostpeak', stage: 0, sceneEffect: 'idle', animate: false }, 0);
  assert.equal(calls.filter(c => c[0] === 'image').length, 0);
  assert.ok(calls.filter(c => c[0] === 'fill').length > 250);

  // Register an external sprite sheet and verify crisp frame calculation & drawImage call
  const mockImg = { complete: true, naturalWidth: 256, naturalHeight: 64 };
  assert.equal(renderer.registerSpriteSheet('hero-stage-0', {
    image: mockImg,
    frameWidth: 64,
    frameHeight: 64,
    scale: 1,
    animations: { idle: { row: 0, frames: 4, fps: 4 } }
  }), true);

  const frame0 = renderer.resolveSpriteFrame('hero', 'idle', 0, { stage: 0, animate: true });
  const frame2 = renderer.resolveSpriteFrame('hero', 'idle', 500, { stage: 0, animate: true });
  assert.equal(frame0.sx, 0);
  assert.equal(frame2.sx, 128);

  calls.length = 0;
  renderer.draw(canvas, { scene: 'hero', world: 'ruins', stage: 0, sceneEffect: 'idle', animate: true }, 500);
  const imageCalls = calls.filter(c => c[0] === 'image');
  assert.equal(imageCalls.length, 1);
  assert.equal(imageCalls[0][2], 128, 'renders the animated frame from the sprite sheet');
  assert.equal(ctx.imageSmoothingEnabled, false, 'keeps pixel art crisp');
});

test('optional RPG module registry allows future phases to plug into Quests, Skill Tree and Equipment', () => {
  const api = heroHomeApi();
  assert.deepEqual(Array.from(api.modules(), m => m.id), ['quests', 'skill-tree', 'equipment']);
  assert.equal(api.registerModule({ id: 'quests', icon: '✦', title: 'Quests', status: '1 aktiv', detail: 'Bearbeite 3 fällige Fragen.' }), true);
  assert.equal(api.modules().find(m => m.id === 'quests').status, '1 aktiv');
});
