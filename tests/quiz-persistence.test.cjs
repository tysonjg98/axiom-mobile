const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const navScript = fs.readFileSync(path.join(__dirname, '..', 'game', 'navigation.js'), 'utf8');
const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const navigation = script.slice(script.indexOf('function navigate'), script.indexOf('function showConcept'));
const persist = script.slice(script.indexOf('function persistQuiz'), script.indexOf('function start'));
const startFunction = script.match(/function start\(\)\{[^\n]*\}/)[0];
const controlFunctions = script.slice(script.indexOf('function pauseQuiz'), script.indexOf('function quiz(){'));
const quizFunction = script.match(/function quiz\(\)\{[^\n]*\}/)[0];

test('tab navigation preserves the active quiz and restores its filters on return', () => {
  const context = { window: { scrollY: 0, scrollTo() {} }, audioManager: { playEffect() {}, stopPreview() {} } };
  vm.createContext(context);
  vm.runInContext(`${navScript}let tab='learn',learnView='quiz',settingsOpen=false,settingsView='home',dataView='home',settingsReturnScroll=0,notice='',showQuizConfig=false,selection={chapters:['wrong'],category:'all',mode:'all',count:3};const saved={ids:['q1','q2'],i:1,correct:1,incorrect:0,selected:[2],answered:false,order:[2,0,1],selection:{chapters:['2.4'],category:'Zusammenhang',mode:'due',count:10}};let session=JSON.parse(JSON.stringify(saved)),state={activeQuiz:JSON.parse(JSON.stringify(saved)),hero:{combo:3}};let saves=0,renders=0;const clone=x=>JSON.parse(JSON.stringify(x));function pauseBattle(){}function save(){saves++}function render(){renders++}${navigation}${persist};for(const t of ['hero','settings','home','library','learn'])navigate(t);session.selected=[1];persistQuiz();globalThis.result={tab,learnView,session,state,selection,saves,renders};`, context);
  assert.equal(context.result.session.i, 1);
  assert.deepEqual(Array.from(context.result.session.ids), ['q1', 'q2']);
  assert.deepEqual(Array.from(context.result.selection.chapters), ['2.4']);
  assert.equal(context.result.selection.category, 'Zusammenhang');
  assert.deepEqual(Array.from(context.result.state.activeQuiz.selected), [1]);
  assert.equal(context.result.saves, 2);
});

test('starting another quiz asks before discarding the saved session', () => {
  const context = {};
  vm.createContext(context);
  vm.runInContext(`let session={ids:['q1'],i:0,selection:{chapters:['2'],category:'Definition',mode:'all',count:5}},state={activeQuiz:session},selection={chapters:['3'],category:'all',mode:'all',count:10},notice='',tab='learn';let asks=0;function confirm(){asks++;return false}function clone(x){return JSON.parse(JSON.stringify(x))}function balancedQuizQuestions(){throw Error('must not build a replacement quiz')}${startFunction};start();globalThis.result={session,state,selection,asks};`, context);
  assert.equal(context.result.asks, 1);
  assert.deepEqual(Array.from(context.result.session.ids), ['q1']);
  assert.deepEqual(Array.from(context.result.selection.chapters), ['3']);
  assert.equal(context.result.state.activeQuiz.i, 0);
});

test('dashboard offers resume and the service worker cache is versioned', () => {
  const learningWorld = fs.readFileSync(path.join(__dirname, '..', 'game', 'learning-world.js'), 'utf8');
  assert.match(learningWorld, /activeQuiz \?[\s\S]*?Quiz fortsetzen','resume'|Quiz fortsetzen', 'resume'/);
  assert.match(script, /case'resume':resumeQuiz\(\);break/);
  assert.match(script, /state\.activeQuiz=clone\(session\);save\(\)/);
  assert.match(script, /button\('Neues Quiz','newquiz'/);
  assert.match(script, /case'newquiz':openQuizConfig\(true\)/);
  assert.match(script, /Möchtest du das laufende Quiz wirklich beenden\?/);
  assert.match(script, /data-action="terminate">Quiz beenden/);
  assert.match(script, /button\('Wiederholen','repeat'/);
  assert.match(script, /quiz-termination/);
  const heroHome = fs.readFileSync(path.join(__dirname, '..', 'game', 'hero-home.js'), 'utf8');
  assert.match(heroHome, /data-action="resume"/);
  assert.match(heroHome, /activeQuiz\s*\?\s*`<div class="hero-terminate-inline"><button class="quiz-end-button" data-action="terminate">/);
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  assert.match(sw, /axiom-mobile-2026-12-18-v47/);
});

test('pause saves the round and keeps reviews and Hero XP intact', () => {
  const context = { window: { scrollTo() {} } };
  vm.createContext(context);
  vm.runInContext(`let session={ids:['q1','q2'],i:1,selected:[1],answered:false,selection:{chapters:['2.4'],category:'Definition',mode:'all',count:5}},selection=session.selection,state={activeQuiz:null,lastQuizSelection:null,hero:{combo:2,xp:75},reviews:{q1:{tries:1,correct:1}}},tab='learn',learnView='quiz',showQuizConfig=false,saved=0;const clone=x=>JSON.parse(JSON.stringify(x));function cleanQuizSelection(x){return clone(x)}function persistQuiz(){session.selection=clone(selection);session.combo=state.hero.combo;session.status='paused';state.activeQuiz=clone(session);save()}function save(){saved++}function render(){}${controlFunctions};pauseQuiz();globalThis.result={session,state,tab,learnView,saved};`, context);
  assert.equal(context.result.tab, 'learn');
  assert.equal(context.result.learnView, 'hub');
  assert.equal(context.result.session.status, 'paused');
  assert.equal(context.result.state.activeQuiz.i, 1);
  assert.deepEqual(Array.from(context.result.state.activeQuiz.selected), [1]);
  assert.equal(context.result.state.hero.xp, 75);
  assert.equal(context.result.state.reviews.q1.correct, 1);
});

test('resume restores the stored round without starting another question set', () => {
  const context = { window: { scrollTo() {} } };
  vm.createContext(context);
  vm.runInContext(`let session=null,selection={chapters:null,category:'all',mode:'all',count:10},state={activeQuiz:{ids:['q1','q2'],i:1,selected:[2],answered:true,order:[2,0,1],selection:{chapters:['2.4'],category:'Zusammenhang',mode:'due',count:5},status:'paused',questions:{q2:{question:'saved snapshot'}}},hero:{combo:4,xp:125},reviews:{q1:{tries:1,correct:1}}},tab='home',showQuizConfig=true,starts=0,saved=0;const clone=x=>JSON.parse(JSON.stringify(x));function persistQuiz(){state.activeQuiz=clone(session);saved++}function start(){starts++}function render(){}${controlFunctions};resumeQuiz();globalThis.result={session,state,selection,tab,showQuizConfig,starts,saved};`, context);
  assert.equal(context.result.tab, 'learn');
  assert.equal(context.result.showQuizConfig, false);
  assert.equal(context.result.session.i, 1);
  assert.deepEqual(Array.from(context.result.session.selected), [2]);
  assert.equal(context.result.session.answered, true);
  assert.equal(context.result.session.questions.q2.question, 'saved snapshot');
  assert.equal(context.result.session.status, 'active');
  assert.equal(context.result.starts, 0);
  assert.equal(context.result.saved, 1);
  assert.equal(context.result.state.hero.xp, 125);
  assert.equal(context.result.state.reviews.q1.correct, 1);
});

test('ending requires confirmation and returns to a fresh quiz configuration', () => {
  const context = { window: { scrollTo() {} } };
  vm.createContext(context);
  vm.runInContext(`let session={ids:['q1'],i:0,correct:1,incorrect:0,selection:{chapters:['2.4'],category:'Zusammenhang',mode:'due',count:5}},selection={chapters:['2.4'],category:'Zusammenhang',mode:'due',count:5},state={activeQuiz:{ids:['q1']},lastQuizSelection:null,hero:{xp:85},reviews:{q1:{tries:1,correct:1}}},tab='learn',showQuizConfig=false,asks=0,saved=0;const clone=x=>JSON.parse(JSON.stringify(x));function cleanQuizSelection(x){return clone(x)}function confirm(message){asks++;return asks===2}function save(){saved++}function render(){}${controlFunctions};endQuiz();let declined=state.activeQuiz!==null;endQuiz();globalThis.result={session,state,selection,tab,showQuizConfig,asks,saved,declined};`, context);
  assert.equal(context.result.declined, true);
  assert.equal(context.result.asks, 2);
  assert.equal(context.result.session, null);
  assert.equal(context.result.state.activeQuiz, null);
  assert.equal(context.result.state.lastQuizSelection.category, 'Zusammenhang');
  assert.equal(context.result.tab, 'learn');
  assert.equal(context.result.showQuizConfig, true);
  assert.equal(context.result.selection.chapters, null);
  assert.equal(context.result.selection.category, 'all');
  assert.equal(context.result.state.hero.xp, 85);
  assert.equal(context.result.state.reviews.q1.correct, 1);
});

test('repeat uses the saved settings while new quiz opens an uncommitted fresh configuration', () => {
  assert.match(script, /function openQuizConfig\(reset=true\)\{[\s\S]*?selection=\{chapters:null,category:'all',mode:'all',count:10\}/);
  const context = {};
  vm.createContext(context);
  vm.runInContext(`let state={lastQuizSelection:{chapters:['2.4'],category:'Rechenaufgabe',mode:'weak',count:20},activeQuiz:null},selection={chapters:null,category:'all',mode:'all',count:10},session=null,showQuizConfig=false,started=0;const clone=x=>JSON.parse(JSON.stringify(x));function cleanQuizSelection(x){return clone(x)}function start(){started++;globalThis.startedWith=clone(selection)}${controlFunctions};repeatQuiz();globalThis.result={selection,started,startedWith:globalThis.startedWith};`, context);
  assert.deepEqual(Array.from(context.result.selection.chapters), ['2.4']);
  assert.equal(context.result.selection.category, 'Rechenaufgabe');
  assert.equal(context.result.selection.mode, 'weak');
  assert.equal(context.result.selection.count, 20);
  assert.equal(context.result.started, 1);
});

test('completion offers repeat only after clearing the active session and remembers its filters', () => {
  const context = {};
  vm.createContext(context);
  vm.runInContext(`let session={ids:['q1'],i:1,correct:1,incorrect:0,resultShown:false,selection:{chapters:['2.4'],category:'Definition',mode:'all',count:5}},state={activeQuiz:{ids:['q1']},lastQuizSelection:null,questions:{},reviews:{}},view={innerHTML:''};function cleanQuizSelection(x){return JSON.parse(JSON.stringify(x))}function own(o,k){return Object.prototype.hasOwnProperty.call(o,k)}function save(){}function title(){return '<h1>done</h1>'}function button(t,a){return '<button data-action="'+a+'">'+t+'</button>'}function alertHtml(){return ''}${quizFunction};quiz();globalThis.result={session,state,markup:view.innerHTML};`, context);
  assert.equal(context.result.state.activeQuiz, null);
  assert.equal(context.result.session.status, 'completed');
  assert.equal(context.result.state.lastQuizSelection.category, 'Definition');
  assert.match(context.result.markup, /data-action="repeat"/);
  assert.match(context.result.markup, /data-action="newquiz"/);
});
