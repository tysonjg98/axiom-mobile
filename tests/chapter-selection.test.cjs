const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const appScript = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const chapterFunctions = appScript.slice(appScript.indexOf('function chapterPath'), appScript.indexOf('function navigate'));

function api() {
  const context = { Date, Set, Map, String, Array, Math };
  vm.createContext(context);
  vm.runInContext(`${chapterFunctions};globalThis.chapterApi={chapterPath,buildChapterTree,chapterNamesUnder,filterQuizQuestions,balancedQuizQuestions};`, context);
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

test('service worker cache is versioned for the chapter selector release', () => {
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  assert.match(sw, /axiom-mobile-2026-12-17-v11/);
});
