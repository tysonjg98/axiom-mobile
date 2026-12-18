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

test('Lernen renders compact quick-access controls without duplicating the World Map or Bossarena', () => {
  const app = createApp();
  app.click({ tab: 'learn' });
  const markup = app.markup();
  assert.match(markup, /lw-quick-section/);
  assert.match(markup, /Fällige Wiederholungen starten/);
  assert.match(markup, /Freies Quiz/);
  assert.match(markup, /Weltkarte öffnen/);
  assert.ok(app.has({ action: 'quick-due' }));
  assert.ok(app.has({ action: 'newquiz' }));
  assert.ok(app.has({ action: 'world-map' }));
  assert.doesNotMatch(markup, /id="learning-dungeon-canvas"/, 'keine doppelte Dungeon-/Weltkarten-Ansicht im Lernen-Tab');
  assert.doesNotMatch(markup, /lw-arena-section/, 'Bossarena lebt in der Weltkarte, nicht doppelt im Lernen-Tab');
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

  // Verify the rendered World Map accordion also displays separate Quiz and Story progress boxes
  const app = createApp();
  app.context.__story = storyExample;
  app.run("state.stories=AxiomStorySystem.importDocument(__story,state.stories).stories;AxiomStoryController.visit(state,'algebra-normalteiler-gate-example','gate');AxiomStoryController.complete(state,'algebra-normalteiler-gate-example');save(state,true)");
  app.click({ tab: 'learn' });
  app.click({ action: 'world-map' });
  const place = app.buttons().find(button => button.dataset.mapLocation);
  app.click({ mapLocation: place.dataset.mapLocation });
  const markup = app.markup();
  assert.match(markup, /data-progress-kind="quiz"[\s\S]*?0 \/ 16[\s\S]*?Noch nicht geübt/);
  assert.match(markup, /data-progress-kind="story"[\s\S]*?1 von 1 Geschichten abgeschlossen/);
  assert.match(markup, /getrennt vom Lernstand/);
});

test('World Map chapters are collapsible accordions and Kapitelquiz starten launches the quiz directly without configurator', () => {
  const app = createApp();
  app.click({ tab: 'learn' });
  app.click({ action: 'world-map' });

  // Chapter accordion starts collapsed
  const place = app.buttons().find(button => button.dataset.mapLocation);
  assert.ok(place, 'Kapitel-Accordion-Button vorhanden');
  assert.equal(place.attrs['aria-expanded'], 'false', 'Kapitel startet eingeklappt');
  assert.equal(app.has({ action: 'map-quiz' }), false, 'eingeklapptes Kapitel verbirgt Aktionen');

  // Expand chapter accordion
  app.click({ mapLocation: place.dataset.mapLocation });
  const expanded = app.buttons().find(button => button.dataset.mapLocation === place.dataset.mapLocation);
  assert.equal(expanded.attrs['aria-expanded'], 'true', 'Kapitel lässt sich ausklappen');
  const markup = app.markup();
  assert.match(markup, /Mathematische Erklärungen &amp; Lexikon \(10\)/);
  assert.ok(app.has({ concept: 'normal' }), 'direkter Zugriff auf mathematische Begriffserklärung');
  assert.ok(app.has({ action: 'map-quiz' }));
  assert.ok(app.has({ action: 'station-due' }));
  assert.ok(app.has({ action: 'map-lexicon' }));
  assert.ok(app.has({ action: 'map-story' }));
  assert.ok(app.has({ action: 'map-boss' }));
  assert.ok(app.has({ action: 'dungeon-boss' }));

  // Collapse chapter accordion again
  app.click({ mapLocation: place.dataset.mapLocation });
  const collapsed = app.buttons().find(button => button.dataset.mapLocation === place.dataset.mapLocation);
  assert.equal(collapsed.attrs['aria-expanded'], 'false', 'Kapitel lässt sich wieder einklappen');
  assert.equal(app.has({ action: 'map-quiz' }), false);

  // Re-expand and verify dungeon boss access
  app.click({ mapLocation: place.dataset.mapLocation });
  app.click({ action: 'dungeon-boss' });
  assert.equal(app.get('tab'), 'learn');
  assert.equal(app.get('learnView'), 'setup');
  assert.equal(app.get('battleDraft.boss'), 'frostwarden');
  assert.deepEqual(Array.from(app.get('battleDraft.chapters')), ['2.4 Normalteiler und Isomorphiesätze']);

  // Direct start via "Kapitelquiz starten" -> starts quiz immediately, NO quiz configurator
  app.click({ action: 'learn-hub' });
  app.click({ action: 'world-map' });
  app.click({ action: 'map-quiz' });
  assert.equal(app.get('learnView'), 'quiz');
  assert.equal(app.get('showQuizConfig'), false, 'kein Umweg über den Quiz-Konfigurationsbildschirm');
  assert.ok(app.get('!!session'), 'Kapitelquiz wurde direkt gestartet');
  assert.equal(app.get('session.status'), 'active');
  assert.equal(app.get('selection.mode'), 'all');
  assert.match(app.markup(), /data-action="submit"/, 'erste Quizfrage wird direkt angezeigt');

  // End quiz cleanly and test direct start for chapter due reviews
  app.click({ action: 'pause' });
  app.run('state.activeQuiz=null;session=null;save();render();');
  app.click({ action: 'world-map' });
  app.click({ action: 'station-due' });
  assert.equal(app.get('learnView'), 'quiz');
  assert.equal(app.get('showQuizConfig'), false);
  assert.ok(app.get('!!session'));
  assert.equal(app.get('selection.mode'), 'due');
});

test('Bossarena inside World Map selects lecture, chapter, boss and difficulty, records completed battle results and stays backup-compatible', () => {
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

  // End-to-end Bossarena interaction inside World Map
  const app = createApp();
  app.click({ tab: 'learn' });
  app.click({ action: 'world-map' });
  assert.match(app.markup(), /Noch keine abgeschlossenen Kampfergebnisse/);
  app.change({ arenaSelect: 'boss' }, 'mothscribe');
  app.change({ arenaSelect: 'difficulty' }, 'hard');
  app.change({ arenaSelect: 'chapter' }, '2.4 Normalteiler und Isomorphiesätze');
  assert.equal(app.get('battleDraft.boss'), 'mothscribe');
  assert.equal(app.get('battleDraft.difficulty'), 'hard');
  assert.deepEqual(Array.from(app.get('battleDraft.chapters')), ['2.4 Normalteiler und Isomorphiesätze']);

  // Start battle from Bossarena, finish it as victory, and verify result appears in World Map Bossarena
  app.click({ action: 'battle-start' });
  assert.equal(app.get('learnView'), 'battle');
  app.run("state.battle.status='review';state.battle.outcome='hero';state.battle.bossHp=0;render()");
  app.click({ action: 'battle-next' });
  assert.equal(app.get('state.battle.status'), 'complete');
  assert.equal(app.get('state.rpg.battleHistory.length'), 1);
  app.click({ action: 'battle-leave' });
  assert.equal(app.get('learnView'), 'hub');
  app.click({ action: 'world-map' });
  const arenaMarkup = app.markup();
  assert.match(arenaMarkup, /Bisherige Kampfergebnisse/);
  assert.match(arenaMarkup, /1 Siege · 1 Kämpfe/);
  assert.match(arenaMarkup, /Sieg · Mottenarchivarin/);
});

test('Lernen quick-actions launch due reviews and weak questions directly and offer Freies Quiz configurator', () => {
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
  assert.equal(app.get('showQuizConfig'), false, 'Fällige Wiederholungen starten direkt');
  assert.ok(app.get('!!session'));
  assert.equal(app.get('selection.mode'), 'due');
  assert.equal(app.get('selection.chapters'), null);

  app.click({ action: 'pause' });
  app.run('state.activeQuiz=null;session=null;save();render();');
  app.click({ action: 'quick-weak' });
  assert.equal(app.get('learnView'), 'quiz');
  assert.equal(app.get('showQuizConfig'), false);
  assert.equal(app.get('selection.mode'), 'weak');
  assert.equal(app.get('session.ids.length'), 1);
  assert.equal(app.get('session.ids[0]'), 'n01');
});
