const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { createApp } = require('./support/app-harness.cjs');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const appScript = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const chapterFunctions = appScript.slice(appScript.indexOf('function chapterPath'), appScript.indexOf('function navigate'));

function api() {
  const context = { Date, Set, Map, String, Array, Math, RegExp, Object, encodeURIComponent, decodeURIComponent };
  vm.createContext(context);
  vm.runInContext(`${chapterFunctions};globalThis.chapterApi={chapterPath,buildChapterTree,chapterNamesUnder,courseLabel,quizChapterKey,parseQuizChapterKey,chapterKeysUnder,buildQuizCourseTree,resolveSelectedChapterKeys,questionsForChapterKeys,filterQuizQuestions,balancedQuizQuestions};`, context);
  return context.chapterApi;
}

const question = (id, chapter, category = 'Definition') => ({ id, chapter, category });

test('chapter hierarchy is inferred from imported numbering and supports plain chapter names', () => {
  const a = api();
  const tree = a.buildChapterTree(['2.1 Gruppen', '2.2 Untergruppen', '2.2.1 Beispiele', 'Einleitung']);
  assert.equal(tree.length, 2);
  const root = tree.find(x => x.path === '2');
  assert.equal(root.label, 'Kapitel 2');
  assert.equal(root.children.length, 2);
  assert.deepEqual(Array.from(a.chapterNamesUnder(root)).sort(), ['2.1 Gruppen', '2.2 Untergruppen', '2.2.1 Beispiele'].sort());
  assert.equal(tree.find(x => x.key === 'text:Einleitung').label, 'Einleitung');
});

test('category and review filters produce per-chapter availability counts', () => {
  const a = api();
  const questions = [question('a', '2.1', 'Definition'), question('b', '2.1', 'Zusammenhang'), question('c', '2.2', 'Definition')];
  const reviews = { a: { due: 50, streak: 1 }, b: { due: 5, streak: 0 } };
  assert.deepEqual(Array.from(a.filterQuizQuestions(questions, 'Definition', 'all', reviews, 10), q => q.id), ['a', 'c']);
  assert.deepEqual(Array.from(a.filterQuizQuestions(questions, 'all', 'due', reviews, 10), q => q.id), ['b', 'c']);
  assert.deepEqual(Array.from(a.filterQuizQuestions(questions, 'Zusammenhang', 'weak', reviews, 10), q => q.id), ['b']);
});

test('chapter spanning quiz selection deals questions out evenly across subchapters', () => {
  const a = api();
  const questions = [
    ...Array.from({ length: 5 }, (_, i) => question(`a${i}`, '2.1')),
    ...Array.from({ length: 4 }, (_, i) => question(`b${i}`, '2.2')),
    ...Array.from({ length: 3 }, (_, i) => question(`c${i}`, '2.3'))
  ];
  const chosen = a.balancedQuizQuestions(questions, 8, group => [...group]);
  const counts = Object.values(chosen.reduce((acc, q) => (acc[q.chapter] = (acc[q.chapter] || 0) + 1, acc), {}));
  assert.equal(chosen.length, 8);
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1);
  assert.deepEqual([...new Set(chosen.map(q => q.chapter))].sort(), ['2.1', '2.2', '2.3']);
});

test('multiple lectures with overlapping chapter numbers (1.1, 1.2) stay isolated in course tree, keys and quiz UI', () => {
  const a = api();
  const packs = {
    'alg-1': { id: 'alg-1', title: 'Algebra · 1.1 Gruppen & 1.2 Grundlagen', source: 'Algebra (Bachelor)' },
    'num-1': { id: 'num-1', title: 'Numerische Mathematik · 1.1 Gleitkommaarithmetik', source: 'Numerische Mathematik (Bachelor)' }
  };
  const packContents = {
    'alg-1': { concepts: [], questions: ['alg-q1', 'alg-q2'] },
    'num-1': { concepts: [], questions: ['num-q1', 'num-q2'] }
  };
  const questions = [
    question('alg-q1', '1.1 Gruppen', 'Definition'),
    question('alg-q2', '1.2 Grundlagen', 'Beweisidee'),
    question('num-q1', '1.1 Gleitkommaarithmetik', 'Definition'),
    question('num-q2', '1.2 Grundlagen', 'Rechenaufgabe')
  ];

  const model = a.buildQuizCourseTree(questions, packs, packContents, []);
  assert.equal(model.courses.length, 2, 'zwei getrennte Vorlesungs-Wurzelknoten');
  const algCourse = model.courses.find(c => c.label === 'Algebra');
  const numCourse = model.courses.find(c => c.label === 'Numerische Mathematik');
  assert.ok(algCourse && numCourse);

  const algCh1 = algCourse.children.find(n => n.path === '1');
  const numCh1 = numCourse.children.find(n => n.path === '1');
  assert.notEqual(algCh1.key, numCh1.key, 'Kapitel-1-Knoten beider Vorlesungen haben eindeutige Schlüssel');
  assert.deepEqual(Array.from(algCh1.children, n => n.label), ['1.1 Gruppen', '1.2 Grundlagen']);
  assert.deepEqual(Array.from(numCh1.children, n => n.label), ['1.1 Gleitkommaarithmetik', '1.2 Grundlagen']);

  // Selecting only Algebra's 1.2 Grundlagen must NOT include Numerische Mathematik's 1.2 Grundlagen
  const alg12Keys = a.chapterKeysUnder(algCh1.children.find(n => n.label === '1.2 Grundlagen'));
  const filteredAlg12 = a.questionsForChapterKeys(questions, alg12Keys, model.questionCourses);
  assert.deepEqual(Array.from(filteredAlg12, q => q.id), ['alg-q2']);

  // Selecting only Numerische Mathematik must return only Numerik questions
  const numKeys = a.chapterKeysUnder(numCourse);
  const filteredNum = a.questionsForChapterKeys(questions, numKeys, model.questionCourses);
  assert.deepEqual(Array.from(filteredNum, q => q.id).sort(), ['num-q1', 'num-q2']);

  // Legacy plain chapter names in saved lastQuizSelection stay compatible
  const legacyResolved = a.resolveSelectedChapterKeys(['1.1 Gruppen'], model.allKeys);
  assert.deepEqual(Array.from(a.questionsForChapterKeys(questions, legacyResolved, model.questionCourses), q => q.id), ['alg-q1']);

  // End-to-end UI rendering inside learn() with two imported lectures
  const app = createApp();
  const makePack = (id, title, source, cId, qId1, ch1, qId2, ch2) => ({
    format: 'axiom-pack-v1', id, version: '1.0.0', title, source,
    concepts: [{ id: cId, title: cId, chapter: ch1, source, definition: 'd', intuition: 'i', example: 'e', pitfall: 'p', related: [] }],
    questions: [
      { id: qId1, concept: cId, chapter: ch1, category: 'Definition', source, question: qId1 + '?', options: ['A', 'B'], correct: [0], option_notes: ['ok', 'no'], explanation: 'exp' },
      { id: qId2, concept: cId, chapter: ch2, category: 'Beweisidee', source, question: qId2 + '?', options: ['A', 'B'], correct: [0], option_notes: ['ok', 'no'], explanation: 'exp' }
    ]
  });
  app.context.__p1 = makePack('alg-ch1', 'Algebra · 1.1 Gruppen', 'Algebra (Bachelor)', 'c-alg', 'qa1', '1.1 Gruppen', 'qa2', '1.2 Untergruppen');
  app.context.__p2 = makePack('num-ch1', 'Numerische Mathematik · 1.1 Gleitkommaarithmetik', 'Numerische Mathematik (Bachelor)', 'c-num', 'qn1', '1.1 Gleitkommaarithmetik', 'qn2', '1.2 Kondition');
  app.run('save(importPack(__p1,state,"append").next,true);save(importPack(__p2,state,"append").next,true);');
  app.click({ tab: 'learn' });
  app.click({ action: 'newquiz' });
  const markup = app.markup();
  assert.match(markup, /Vorlesung auswählen: Algebra/);
  assert.match(markup, /Vorlesung auswählen: Numerische Mathematik/);
  assert.match(markup, /1\.1 Gruppen/);
  assert.match(markup, /1\.1 Gleitkommaarithmetik/);
  assert.match(markup, /1\.2 Untergruppen/);
  assert.match(markup, /1\.2 Kondition/);

  // Every chapter-children toggle ID in the rendered tree must be unique
  const toggleIds = [...markup.matchAll(/data-toggle-chapter="([^"]+)"/g)].map(m => m[1]);
  assert.ok(toggleIds.length >= 4);
  assert.equal(new Set(toggleIds).size, toggleIds.length, 'alle Ausklapp-IDs sind vorlesungsübergreifend eindeutig');

  // Selecting only Numerische Mathematik yields exactly its 2 questions
  app.run('let m=quizCourseModel();selection.chapters=chapterKeysUnder(m.courses.find(c=>c.label==="Numerische Mathematik"));');
  assert.deepEqual(Array.from(app.get('pool().map(q=>q.id)').sort()), ['qn1', 'qn2']);
});

test('service worker cache is versioned for the chapter selector release', () => {
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  assert.match(sw, /axiom-mobile-2026-12-19-v56/);
});
