'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createApp, html, root } = require('./support/app-harness.cjs');

const storyExample = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'axiom-story-example.json'), 'utf8'));

function learningWorldApi() {
  const context = {};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'world-map.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'learning-world.js'), 'utf8'), context);
  return { worldMap: context.AxiomWorldMap, learningWorld: context.AxiomLearningWorld };
}

function rpgStateApi() {
  const context = {};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'rpg-state.js'), 'utf8'), context);
  return context.AxiomRpgState;
}

test('Lernen renders the three sections in exact order: Dungeon, Bossarena, Freies Training', () => {
  const app = createApp();
  app.click({ tab: 'learn' });
  const markup = app.markup();
  const idxDungeon = markup.indexOf('lw-dungeon-section');
  const idxArena = markup.indexOf('lw-arena-section');
  const idxTraining = markup.indexOf('lw-training-section');
  assert.ok(idxDungeon > 0 && idxArena > idxDungeon && idxTraining > idxArena, 'Reihenfolge: Dungeon → Bossarena → Freies Training');
  assert.match(markup, /1 · Dungeon – Kapitel lernen/);
  assert.match(markup, /2 · Bossarena/);
  assert.match(markup, /3 · Freies Training/);
  assert.match(markup, /id="learning-dungeon-canvas"/);
  assert.match(markup, /data-training-mode-slot="adventure"/);
  assert.match(markup, /Klassisches Quiz/);
  assert.match(markup, /Adventure Mode/);
  assert.match(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), /\.\/game\/learning-world\.js/);
  assert.match(html, /<script src="game\/learning-world\.js"><\/script>/);
});

test('dungeons and stations build dynamically for non-Algebra courses with zero locks', () => {
  const { worldMap, learningWorld } = learningWorldApi();
  const courses = [{
    label: 'Analysis I',
    tree: [{
      path: '3',
      label: '3 Stetigkeit',
      chapters: ['3 Stetigkeit'],
      children: [
        { path: '3.1', label: '3.1 Grenzwerte', chapters: ['3.1 Grenzwerte'], children: [] },
        { path: '3.2', label: '3.2 Zwischenwertsatz', chapters: ['3.2 Zwischenwertsatz'], children: [] }
      ]
    }]
  }];
  const concepts = [
    { id: 'lim', title: 'Grenzwert', chapter: '3.1 Grenzwerte', definition: 'Epsilon-Delta-Definition' },
    { id: 'zws', title: 'Zwischenwertsatz', chapter: '3.2 Zwischenwertsatz', definition: 'Nimmt alle Zwischenwerte an.' }
  ];
  const questions = [
    { id: 'q1', concept: 'lim', chapter: '3.1 Grenzwerte' },
    { id: 'q2', concept: 'zws', chapter: '3.2 Zwischenwertsatz' }
  ];
  const worldCourses = worldMap.build(courses, questions, {}, 100, [], {});
  const model = learningWorld.buildModel({
    worldCourses,
    concepts,
    questions,
    reviews: {},
    stories: [],
    storyProgress: {},
    now: 100,
    bossesMeta: { frostwarden: { name: 'Frostwächter', title: 'Hüter' }, mothscribe: { name: 'Mottenarchivarin', title: 'Archiv' }, ironmonger: { name: 'Kupferkoloss', title: 'Maschine' } }
  });
  assert.equal(model.courses[0].label, 'Analysis I');
  const dungeon = model.courses[0].dungeons[0];
  assert.equal(dungeon.name, '3 Stetigkeit');
  assert.equal(dungeon.accessible, true);
  assert.ok(dungeon.environment.length > 0);
  assert.ok(dungeon.bossId);
  assert.equal(dungeon.stations.length, 2);
  assert.equal(dungeon.stations.every(s => s.accessible), true);
  assert.equal(dungeon.stations[0].conceptCount, 1);
  assert.equal(dungeon.stations[1].conceptCount, 1);
});

test('story progress and quiz learning progress remain strictly separated (reading stories never grants mastery)', () => {
  const { worldMap, learningWorld } = learningWorldApi();
  const courses = [{
    label: 'Algebra',
    tree: [{
      path: '2',
      label: '2 Gruppen',
      chapters: [],
      children: [{ path: '2.4', label: '2.4 Normalteiler', chapters: ['2.4 Normalteiler'], children: [] }]
    }]
  }];
  const questions = [{ id: 'q1', concept: 'normal', chapter: '2.4 Normalteiler' }];
  const stories = [{ id: 's1', version: '1.0.0', lecture: 'Algebra', chapter: '2.4 Normalteiler', title: 'Das Tor', scenes: [{ id: 'a' }, { id: 'b' }] }];
  const storyProgress = { s1: { status: 'complete', currentSceneId: 'b', visitedSceneIds: ['a', 'b'], completedAt: 90 } };
  const worldCourses = worldMap.build(courses, questions, {}, 100, stories, storyProgress);
  const model = learningWorld.buildModel({
    worldCourses,
    concepts: [],
    questions,
    reviews: {},
    stories,
    storyProgress,
    now: 100,
    bossesMeta: { frostwarden: { name: 'Frostwächter', title: 'Hüter' } }
  });
  const station = model.courses[0].dungeons[0].stations[0];
  assert.equal(station.storyProgress.completed, 1);
  assert.equal(station.storyProgress.ratio, 1);
  assert.equal(station.quizProgress.attempted, 0, 'gelesene Geschichten gelten nicht als bearbeitete Quizfragen');
  assert.equal(station.quizProgress.ratio, 0, 'Quiz-Lernfortschritt bleibt 0 % trotz abgeschlossener Geschichte');
  assert.equal(station.quizProgress.mastered, false, 'keine mathematische Beherrschung allein aus Geschichten');

  // Verify the rendered UI also displays separate Quiz and Story progress boxes
  const app = createApp();
  app.context.__story = storyExample;
  app.run("state.stories=AxiomStorySystem.importDocument(__story,state.stories).stories;AxiomStoryController.visit(state,'algebra-normalteiler-gate-example','gate');AxiomStoryController.complete(state,'algebra-normalteiler-gate-example');save(state,true)");
  app.click({ tab: 'learn' });
  const markup = app.markup();
  assert.match(markup, /data-progress-kind="quiz"[\s\S]*?0 \/ 16[\s\S]*?Noch nicht geübt/);
  assert.match(markup, /data-progress-kind="story"[\s\S]*?1 \/ 1 abgeschlossen/);
  assert.match(markup, /getrennt vom Lernstand/);
});

test('station provides explanations, lexicon, chapter quiz, due reviews, stories and dungeon boss access', () => {
  const app = createApp();
  app.click({ tab: 'learn' });
  const markup = app.markup();
  assert.match(markup, /Mathematische Erklärungen &amp; Lexikon \(10\)/);
  assert.ok(app.has({ concept: 'normal' }), 'direkter Zugriff auf mathematische Begriffserklärung');
  assert.ok(app.has({ action: 'station-quiz' }));
  assert.ok(app.has({ action: 'station-due' }));
  assert.ok(app.has({ action: 'map-lexicon' }));
  assert.ok(app.has({ action: 'map-story' }));
  assert.ok(app.has({ action: 'dungeon-boss' }));

  // Open chapter boss directly from Dungeon
  app.click({ action: 'dungeon-boss' });
  assert.equal(app.get('tab'), 'learn');
  assert.equal(app.get('learnView'), 'setup');
  assert.equal(app.get('battleDraft.boss'), 'frostwarden');
  assert.deepEqual(Array.from(app.get('battleDraft.chapters')), ['2.4 Normalteiler und Isomorphiesätze']);

  // Open station chapter quiz
  app.click({ action: 'learn-hub' });
  app.click({ action: 'station-quiz' });
  assert.equal(app.get('learnView'), 'quiz');
  assert.equal(app.get('selection.mode'), 'all');
  assert.deepEqual(Array.from(app.get('selection.chapters')), ['2.4 Normalteiler und Isomorphiesätze']);

  // Open station due reviews
  app.click({ action: 'learn-hub' });
  app.click({ action: 'station-due' });
  assert.equal(app.get('learnView'), 'quiz');
  assert.equal(app.get('selection.mode'), 'due');
  assert.deepEqual(Array.from(app.get('selection.chapters')), ['2.4 Normalteiler und Isomorphiesätze']);
});

test('Bossarena selects lecture, chapter, boss and difficulty, records completed battle results and stays backup-compatible', () => {
  const rpg = rpgStateApi();
  const base = rpg.empty(100);
  const b = { id: 'b-1', outcome: 'hero', heroHp: 85, heroMaxHp: 100, bossHp: 0, bossMaxHp: 150, config: { boss: 'mothscribe', difficulty: 'hard', course: 'Algebra', chapters: ['2.4 Normalteiler'] } };
  const once = rpg.recordBattleOutcome(base, b, 200);
  const twice = rpg.recordBattleOutcome(once, b, 300);
  assert.equal(twice.battleHistory.length, 1, 'Kampfergebnis wird pro Kampf-ID höchstens einmal gespeichert');
  assert.equal(twice.battleHistory[0].outcome, 'hero');
  assert.equal(twice.battleHistory[0].boss, 'mothscribe');
  // Legacy RPG object without battleHistory normalizes cleanly
  const legacy = { ...base };
  delete legacy.battleHistory;
  assert.deepEqual(Array.from(rpg.normalize(legacy, 400).battleHistory), []);

  // End-to-end Bossarena interaction in app
  const app = createApp();
  app.click({ tab: 'learn' });
  assert.match(app.markup(), /Noch keine abgeschlossenen Kampfergebnisse/);
  app.change({ arenaSelect: 'boss' }, 'mothscribe');
  app.change({ arenaSelect: 'difficulty' }, 'hard');
  app.change({ arenaSelect: 'chapter' }, '2.4 Normalteiler und Isomorphiesätze');
  assert.equal(app.get('battleDraft.boss'), 'mothscribe');
  assert.equal(app.get('battleDraft.difficulty'), 'hard');
  assert.deepEqual(Array.from(app.get('battleDraft.chapters')), ['2.4 Normalteiler und Isomorphiesätze']);

  // Start battle from Bossarena, finish it as victory, and verify result appears in Bossarena
  app.click({ action: 'battle-start' });
  assert.equal(app.get('learnView'), 'battle');
  app.run("state.battle.status='review';state.battle.outcome='hero';state.battle.bossHp=0;render()");
  app.click({ action: 'battle-next' });
  assert.equal(app.get('state.battle.status'), 'complete');
  assert.equal(app.get('state.rpg.battleHistory.length'), 1);
  app.click({ action: 'battle-leave' });
  assert.equal(app.get('learnView'), 'hub');
  const arenaMarkup = app.markup();
  assert.match(arenaMarkup, /Bisherige Kampfergebnisse/);
  assert.match(arenaMarkup, /1 Siege · 1 Kämpfe/);
  assert.match(arenaMarkup, /Sieg · Mottenarchivarin/);
});

test('Freies Training offers quick access to due reviews, weak questions and classic quiz without stories or boss fights', () => {
  const app = createApp();
  app.run("state.reviews.n01={tries:2,correct:0,streak:0,due:Date.now()-1000};save(state,true)");
  app.click({ tab: 'learn' });
  const markup = app.markup();
  assert.match(markup, /Falsch beantwortete \(1\)/);
  assert.ok(app.has({ action: 'quick-due' }));
  assert.ok(app.has({ action: 'quick-weak' }));
  assert.ok(app.has({ action: 'newquiz' }));

  app.click({ action: 'quick-due' });
  assert.equal(app.get('learnView'), 'quiz');
  assert.equal(app.get('selection.mode'), 'due');
  assert.equal(app.get('selection.chapters'), null);

  app.click({ action: 'learn-hub' });
  app.click({ action: 'quick-weak' });
  assert.equal(app.get('learnView'), 'quiz');
  assert.equal(app.get('selection.mode'), 'weak');
  app.click({ action: 'start' });
  assert.equal(app.get('session.ids.length'), 1);
  assert.equal(app.get('session.ids[0]'), 'n01');
});
