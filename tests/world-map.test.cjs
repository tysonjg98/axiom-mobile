const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
function api() {
  const context = {};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'world-map.js'), 'utf8'), context);
  return context.AxiomWorldMap;
}
const courses = [{ label: 'Algebra', tree: [{ path: '2', label: '2 Gruppen', chapters: ['2 Gruppen'], children: [
  { path: '2.4', label: '2.4 Normalteiler', chapters: ['2.4 Normalteiler'], children: [] },
  { path: '2.5', label: '2.5 Quotienten', chapters: ['2.5 Quotienten'], children: [{ path: '2.5.1', label: '2.5.1 Isomorphiesatz', chapters: ['2.5.1 Isomorphiesatz'], children: [] }] }
] }] }];

test('World Map derives Algebra regions and places from imported chapter names', () => {
  const world = api(), questions = [
    { id: 'q1', concept: 'n', chapter: '2.4 Normalteiler' },
    { id: 'q2', concept: 'q', chapter: '2.5 Quotienten' },
    { id: 'q3', concept: 'i', chapter: '2.5.1 Isomorphiesatz' }
  ];
  const map = world.build(courses, questions, {}, 100);
  const region = map[0].regions[0];
  assert.equal(map[0].label, 'Algebra');
  assert.equal(region.label, 'Kristallgebirge');
  assert.equal(region.world, 'frostpeak');
  assert.deepEqual(Array.from(region.chapterNames), ['2 Gruppen', '2.4 Normalteiler', '2.5 Quotienten', '2.5.1 Isomorphiesatz']);
  assert.deepEqual(Array.from(region.locations, place => place.label), ['2.4 Normalteiler', '2.5 Quotienten', '2.5.1 Isomorphiesatz']);
  assert.equal(region.locations.every(place => place.accessible), true);
  assert.ok(region.locations.some(place => place.label === '2.5.1 Isomorphiesatz'));
});

test('learning progress lights map places and due questions remain visible', () => {
  const world = api(), result = world.build(courses, [
    { id: 'q1', concept: 'n', chapter: '2.4 Normalteiler' },
    { id: 'q2', concept: 'q', chapter: '2.5 Quotienten' }
  ], { q1: { tries: 2, correct: 2, streak: 2, due: 500 } }, 100);
  const region = result[0].regions[0], learned = region.locations.find(place => place.label === '2.4 Normalteiler'), fresh = region.locations.find(place => place.label === '2.5 Quotienten');
  assert.equal(learned.attemptedQuestions, 1);
  assert.equal(learned.progress, 1);
  assert.equal(learned.dueQuestions, 0);
  assert.equal(fresh.progress, 0);
  assert.equal(fresh.dueQuestions, 1);
  assert.equal(region.dueQuestions, 1);
});

test('non-Algebra courses retain imported region labels and every place remains available', () => {
  const world = api(), course = [{ label: 'Analysis I', tree: [{ path: '5', label: '5 Reihen', chapters: ['5 Reihen'], children: [{ path: '5.10', label: '5.10 Konvergenz', chapters: ['5.10 Konvergenz'], children: [] }] }] }];
  const region = world.build(course, [], {}, 0)[0].regions[0];
  assert.equal(region.label, '5 Reihen');
  assert.equal(region.chapterLabel, '5 Reihen');
  assert.equal(region.locations[0].label, '5.10 Konvergenz');
  assert.equal(region.locations[0].accessible, true);
});

test('imported stories attach to matching lecture and chapter places and expose saved progress', () => {
  const world = api(), story = { id: 'group-gate', version: '1.0.0', lecture: 'Algebra', chapter: '2.4 Normalteiler', title: 'Das Archivtor', scenes: [{ id: 'gate' }] };
  const map = world.build(courses, [], {}, 100, [story], { 'group-gate': { status: 'paused', currentSceneId: 'gate', visitedSceneIds: ['gate'] } });
  const place = map[0].regions[0].locations.find(item => item.label === '2.4 Normalteiler');
  assert.equal(place.storyCount, 1);
  assert.equal(place.stories[0].status, 'paused');
  assert.equal(place.stories[0].visitedCount, 1);
  assert.equal(map[0].regions[0].locations.find(item => item.label === '2.5 Quotienten').storyCount, 0);
});

test('map view renders chapter routes and selected place actions from the generated model', () => {
  const world = api(), view = { innerHTML: '' }, canvas = {}, courseSelect = {};
  const coursesInput = [{ label: 'Algebra', tree: [{ path: '2', label: '2 Gruppen', chapters: [], children: [{ path: '2.4', label: '2.4 Normalteiler', chapters: ['2.4 Normalteiler'], children: [] }] }] }];
  const regions = world.build(coursesInput, [{ id: 'q1', concept: 'n', chapter: '2.4 Normalteiler' }], {}, 100);
  const state = { rpg: { map: { course: '', region: '', location: '' } } };
  let mounted = null, saves = 0;
  const app = {
    courses: coursesInput, questions: [{ id: 'q1', concept: 'n', chapter: '2.4 Normalteiler' }], reviews: {}, now: 100,
    stories: [{ id: 'story-a', version: '1.0.0', lecture: 'Algebra', chapter: '2.4 Normalteiler', title: 'Das Archivtor', scenes: [{ id: 'gate' }] }], storyProgress: { 'story-a': { status: 'paused', visitedSceneIds: ['gate'], currentSceneId: 'gate' } },
    state, selection: state.rpg.map, view, title: (_a, title) => `<h1>${title}</h1>`,
    button: (label, action) => `<button data-action="${action}">${label}</button>`,
    esc: value => String(value), $: selector => selector === '#map-course' ? courseSelect : canvas,
    mount: (_canvas, options) => { mounted = options; }, animations: false,
    select: changes => { state.rpg.map = { ...state.rpg.map, ...changes }; }, save: () => { saves++; }
  };
  world.renderPage(app);
  assert.match(view.innerHTML, /Kristallgebirge/);
  assert.match(view.innerHTML, /2\.4 Normalteiler/);
  assert.equal(mounted.scene, 'map');
  assert.equal(mounted.animate, false);
  assert.ok(saves, 'the first map selection is persisted');
  state.rpg.map = { course: regions[0].id, region: regions[0].regions[0].id, location: regions[0].regions[0].locations[0].id };
  app.selection = state.rpg.map;
  world.renderPage(app);
  assert.match(view.innerHTML, /Geschichte fortsetzen/);
  assert.match(view.innerHTML, /data-action="map-lexicon"[^>]*>Lexikon/);
  assert.match(view.innerHTML, /data-action="map-quiz"[^>]*>Kapitelquiz starten/);
  assert.match(view.innerHTML, /data-action="map-boss"[^>]*>Bosskampf/);
  assert.match(view.innerHTML, /aria-expanded="true"/);
});

test('map view exposes actions for the existing learning systems and local assets', () => {
  const learningWorld = fs.readFileSync(path.join(root, 'game', 'learning-world.js'), 'utf8');
  assert.match(learningWorld, /Weltkarte öffnen/);
  assert.match(html, /AxiomWorldMap\.renderPage/);
  assert.match(html, /openMapLocation\('quiz'/);
  assert.match(html, /openMapLocation\('lexicon'/);
  assert.match(html, /openMapLocation\('boss'/);
  assert.match(html, /openMapLocation\('story'/);
  assert.match(fs.readFileSync(path.join(root, 'game', 'world-map.js'), 'utf8'), /Alle importierten Lernorte sind frei zugänglich/);
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  for (const asset of ['./game/rpg-state.js', './game/world-map.js', './game/story-system.js', './game/story-ui.js', './game/story-controller.js']) assert.ok(sw.includes(asset));
});
