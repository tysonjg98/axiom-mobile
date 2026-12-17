const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
function model() {
  const context = {};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'rpg-state.js'), 'utf8'), context);
  return context.AxiomRpgState;
}

test('RPG model migrates legacy saves without changing established learning fields', () => {
  const rpg = model(), legacy = rpg.normalize(null, 1000);
  assert.equal(legacy.version, 1);
  assert.equal(legacy.saves.activeId, 'local');
  assert.deepEqual(Object.keys(legacy.learning.termProgress), []);
  assert.deepEqual(Object.keys(legacy.learning.chapterProgress), []);
  assert.deepEqual(Array.from(legacy.answerHistory), []);
  const old = rpg.normalize({ map: { course: 'course-algebra' }, unlocks: { locations: ['place-2-4'] }, achievements: { first: { unlockedAt: 123 } } }, 1000);
  assert.equal(old.map.course, 'course-algebra');
  assert.deepEqual(Array.from(old.unlocks.locations), ['place-2-4']);
  assert.equal(old.achievements.first.unlockedAt, 123);
});

test('term and chapter progress is projected from the existing question review records', () => {
  const rpg = model(), now = 100;
  const learning = rpg.learningProgress([
    { id: 'q1', concept: 'term-a', chapter: '2.4 Normalteiler' },
    { id: 'q2', concept: 'term-a', chapter: '2.4 Normalteiler' },
    { id: 'q3', concept: 'term-b', chapter: '2.5 Quotienten' }
  ], [{ id: 'term-a', title: 'Normalteiler', chapter: '2.4 Normalteiler' }, { id: 'term-b', title: 'Quotient', chapter: '2.5 Quotienten' }], {
    q1: { tries: 3, correct: 2, streak: 1, due: 500 }
  }, [{ conceptId: 'term-a', chapter: '2.4 Normalteiler', at: 50 }], now);
  assert.equal(learning.termProgress['term-a'].questionCount, 2);
  assert.equal(learning.termProgress['term-a'].attemptedQuestions, 1);
  assert.equal(learning.termProgress['term-a'].dueQuestions, 1);
  assert.equal(learning.termProgress['term-a'].accuracy, 2 / 3);
  assert.equal(learning.termProgress['term-a'].lastAnsweredAt, 50);
  assert.equal(learning.chapterProgress['2.5 Quotienten'].dueQuestions, 1);
});

test('answer history stores correct and wrong choices with a bounded retention limit', () => {
  const rpg = model();
  let state = rpg.empty(1);
  state = rpg.recordAnswer(state, { id: 'q1', concept: 'term', chapter: '1.1 Basics', category: 'Definition', correct: [1] }, { source: 'quiz', correct: false, selected: [0], xp: 0 }, 10);
  assert.equal(state.answerHistory[0].correct, false);
  assert.deepEqual(Array.from(state.answerHistory[0].selected), [0]);
  assert.deepEqual(Array.from(state.answerHistory[0].solution), [1]);
  assert.equal(state.answerHistory[0].chapter, '1.1 Basics');
  assert.equal(state.answerHistory[0].source, 'quiz');
  assert.equal(state.historySequence, 1);
  for (let i = 0; i < rpg.HISTORY_LIMIT + 10; i++) state = rpg.recordAnswer(state, { id: `q${i}`, correct: [0] }, { correct: true }, 20 + i);
  assert.equal(state.answerHistory.length, rpg.HISTORY_LIMIT);
  assert.equal(state.historySequence, rpg.HISTORY_LIMIT + 10 + 1);
});

test('synchronization projects Hero, discovers every map location and records achievements and assets', () => {
  const rpg = model(), base = rpg.empty(1), world = { courses: [{ id: 'course-algebra', regions: [{ id: 'region-two', locations: [{ id: 'place-2-4' }] }] }] };
  const first = rpg.synchronize(base, {
    hero: { xp: 450, skills: { strength: 50, endurance: 100 }, totalCorrect: 12, combo: 1, bestCombo: 3 },
    heroStage: level => level >= 5 ? 1 : 0,
    world, assets: { bossesMeta: { frost: {}, moth: {} }, worlds: { ruins: {}, frostpeak: {} } },
    questions: [{ id: 'q', concept: 'term', chapter: '2.4 Normalteiler' }], concepts: [{ id: 'term', title: 'Term', chapter: '2.4 Normalteiler' }],
    reviews: { q: { tries: 1, correct: 1, streak: 1, due: 500 } }
  }, 50, true);
  assert.equal(first.character.level, 5);
  assert.equal(first.character.stage, 1);
  assert.equal(first.learning.chapterProgress['2.4 Normalteiler'].correct, 1);
  assert.ok(first.unlocks.locations.includes('place-2-4'), 'map access is recorded as discovered and never used to gate content');
  assert.ok(first.achievements['first-answer']);
  assert.ok(first.achievements['level-five']);
  assert.ok(first.achievements['endurance-100']);
  assert.deepEqual(Array.from(first.assets.bosses).sort(), ['frost', 'moth']);
  const unlockedAt = first.achievements['first-answer'].unlockedAt;
  const second = rpg.synchronize(first, { hero: { xp: 460 }, heroStage: () => 1, assets: {} }, 70, false);
  assert.equal(second.achievements['first-answer'].unlockedAt, unlockedAt);
  assert.equal(second.saves.slots.local.updatedAt, 70);
});
