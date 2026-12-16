const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const navigation = script.slice(script.indexOf('function navigate'), script.indexOf('function showConcept'));
const persist = script.slice(script.indexOf('function persistQuiz'), script.indexOf('function start'));
const startFunction = script.match(/function start\(\)\{[^\n]*\}/)[0];

test('tab navigation preserves the active quiz and restores its filters on return', () => {
  const context = { window: { scrollTo() {} } };
  vm.createContext(context);
  vm.runInContext(`let tab='learn',notice='',selection={chapters:['wrong'],category:'all',mode:'all',count:3};const saved={ids:['q1','q2'],i:1,correct:1,incorrect:0,selected:[2],answered:false,order:[2,0,1],selection:{chapters:['2.4'],category:'Zusammenhang',mode:'due',count:10}};let session=JSON.parse(JSON.stringify(saved)),state={activeQuiz:JSON.parse(JSON.stringify(saved)),hero:{combo:3}};let saves=0,renders=0;const clone=x=>JSON.parse(JSON.stringify(x));function save(){saves++}function render(){renders++}${navigation}${persist};for(const t of ['concepts','hero','home','library','learn'])navigate(t);session.selected=[1];persistQuiz();globalThis.result={tab,session,state,selection,saves,renders};`, context);
  assert.equal(context.result.session.i, 1);
  assert.deepEqual(Array.from(context.result.session.ids), ['q1', 'q2']);
  assert.deepEqual(Array.from(context.result.selection.chapters), ['2.4']);
  assert.equal(context.result.selection.category, 'Zusammenhang');
  assert.deepEqual(Array.from(context.result.state.activeQuiz.selected), [1]);
  assert.equal(context.result.saves, 1);
});

test('starting another quiz asks before discarding the saved session', () => {
  const context = {};
  vm.createContext(context);
  vm.runInContext(`let session={ids:['q1'],i:0,selection:{chapters:['2'],category:'Definition',mode:'all',count:5}},state={activeQuiz:session},selection={chapters:['3'],category:'all',mode:'all',count:10},notice='',tab='learn';let asks=0;function confirm(){asks++;return false}function clone(x){return JSON.parse(JSON.stringify(x))}function balancedQuizQuestions(){throw Error('must not build a replacement quiz')}${startFunction};start();globalThis.result={session,state,selection,asks};`, context);
  assert.equal(context.result.asks, 1);
  assert.deepEqual(Array.from(context.result.session.ids), ['q1']);
  assert.deepEqual(Array.from(context.result.selection.chapters), ['2']);
  assert.equal(context.result.state.activeQuiz.i, 0);
});

test('dashboard offers resume and the service worker cache is versioned', () => {
  assert.match(script, /state\.activeQuiz\?button\('Quiz fortsetzen','resume'/);
  assert.match(script, /case'resume':if\(state\.activeQuiz\)\{session=clone\(state\.activeQuiz\)/);
  assert.match(script, /state\.activeQuiz=clone\(session\);save\(\)/);
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  assert.match(sw, /axiom-mobile-2026-12-16-v8/);
});
