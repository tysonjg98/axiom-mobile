const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const appScript = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const hierarchyFunctions = appScript.slice(appScript.indexOf('function chapterPath'), appScript.indexOf('function filterQuizQuestions'));
const searchFunctions = appScript.slice(appScript.indexOf('function normalizeSearch'), appScript.indexOf('function renderConcept'));
const renderFunctions = appScript.slice(appScript.indexOf('function renderLexiconTerm'), appScript.indexOf('function updateLexiconSearch'));

function api() {
  const context = { Intl, Map, Set, String, Array, Object };
  vm.createContext(context);
  vm.runInContext(`let lexiconOpen=new Set();const esc=x=>String(x).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));${hierarchyFunctions}${searchFunctions}${renderFunctions};globalThis.lexiconApi={chapterPath,buildChapterTree,chapterNamesUnder,courseLabel,buildLexiconCourses,chapterLabelsFor,findConcepts,renderLexiconCourse};`, context);
  return context.lexiconApi;
}

const concept = (id, title, chapter) => ({ id, title, chapter, source: `Definition ${id}`, definition: `Meaning of ${title}` });

test('lexicon builds reusable lecture groups from package titles and preserves concept ownership', () => {
  const a = api();
  const concepts = [concept('g', 'Gruppe', '2 – Gruppen'), concept('n', 'Normalteiler', '2.10 Normalteiler'), concept('q', 'Quotient', '2.9 Quotienten')];
  const packs = {
    groups: { id: 'groups', title: 'Algebra · 2.10 Normalteiler', source: 'Vorlesung Algebra' },
    quotients: { id: 'quotients', title: 'Algebra · 2.9 Quotienten', source: 'Vorlesung Algebra' }
  };
  const contents = { groups: { concepts: ['g', 'n'], questions: [] }, quotients: { concepts: ['q'], questions: [] } };
  const courses = a.buildLexiconCourses(concepts, packs, contents, []);
  assert.equal(courses.length, 1);
  assert.equal(courses[0].label, 'Algebra');
  assert.equal(courses[0].concepts.length, 3);
  const main = courses[0].tree.find(node => node.path === '2');
  assert.equal(main.label, '2 – Gruppen');
  assert.deepEqual(Array.from(main.children, node => node.label), ['2.9 Quotienten', '2.10 Normalteiler']);
  assert.deepEqual(Array.from(a.chapterLabelsFor(courses[0].tree[0], '2.10 Normalteiler')), ['2 – Gruppen', '2.10 Normalteiler']);
});

test('untracked older concepts remain discoverable and are attached by matching chapter when unambiguous', () => {
  const a = api();
  const concepts = [concept('known', 'Known', '2.4 Normalteiler'), concept('legacy', 'Legacy', '2.4 Normalteiler')];
  const courses = a.buildLexiconCourses(concepts, { p: { id: 'p', title: 'Algebra · 2.4 Normalteiler', source: 'Skript' } }, { p: { concepts: ['known'], questions: [] } }, []);
  assert.equal(courses[0].label, 'Algebra');
  assert.deepEqual(Array.from(courses[0].concepts, c => c.id).sort(), ['known', 'legacy']);
});

test('packages without a course prefix group under their shared source metadata', () => {
  const a = api();
  const courses = a.buildLexiconCourses([concept('a', 'Definition', '1.1 Grundlagen'), concept('b', 'Lemma', '1.2 Sätze')], {
    p1: { id: 'p1', title: '1.1 Grundlagen', source: 'Analysis I' },
    p2: { id: 'p2', title: '1.2 Sätze', source: 'Analysis I' }
  }, { p1: { concepts: ['a'], questions: [] }, p2: { concepts: ['b'], questions: [] } }, []);
  assert.equal(courses.length, 1);
  assert.equal(courses[0].label, 'Analysis I');
  assert.equal(courses[0].concepts.length, 2);
});

test('global search returns concepts from collapsed and different chapters', () => {
  const a = api();
  const concepts = [concept('one', 'Kernel', '2.4 Normalteiler'), concept('two', 'Kernelabbildung', '5.10 Homomorphismen'), concept('three', 'Quotient', '2.9 Quotienten')];
  assert.deepEqual(Array.from(a.findConcepts(concepts, 'kernel'), c => c.id), ['one', 'two']);
});

test('lexicon keeps open navigation state separately and updates the service worker cache', () => {
  assert.match(html, /axiom\.lexicon\.open\.v1/);
  assert.match(html, /<details class="lexicon-level lexicon-course"/);
  assert.match(html, /min-height:50px/);
  const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(serviceWorker, /axiom-mobile-2026-12-19-v60/);
});

test('new lexicon sessions render only closed lecture rows until a user opens them', () => {
  const a = api();
  const course = a.buildLexiconCourses([concept('a', 'Normalteiler', '2.4 Normalteiler')], { p: { id: 'p', title: 'Algebra · 2.4 Normalteiler' } }, { p: { concepts: ['a'], questions: [] } }, [])[0];
  const markup = a.renderLexiconCourse(course);
  assert.match(markup, /<details class="lexicon-level lexicon-course"/);
  assert.doesNotMatch(markup, /<details class="lexicon-level[^>]* open>/);
  assert.match(markup, /<summary><span>Algebra<\/span><small>1<\/small><\/summary>/);
});
