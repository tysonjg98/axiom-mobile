const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const appScript = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const heroFunctions = appScript.slice(appScript.indexOf('const HERO_SKILLS='), appScript.indexOf('function navigate'));
const heroUiFunctions = appScript.slice(appScript.indexOf('function heroPixelCanvasMarkup'), appScript.indexOf('function normalizeSearch'));
const answerFunction = appScript.match(/function answer\(\)\{[^\n]*\}/)[0];

function api() {
  const context = { Math, Date, String, Number };
  vm.createContext(context);
  vm.runInContext(`function emptyHero(){return {xp:0,skills:{strength:0,intelligence:0,defense:0,dexterity:0,magic:0,endurance:0},totalCorrect:0,combo:0,bestCombo:0,settings:{animations:true,sounds:false}}}${heroFunctions};globalThis.heroApi={heroLevel,heroStage,heroSkillFor,heroReward,applyHeroAnswer,HERO_SKILLS,HERO_STAGE_LEVELS};`, context);
  return context.heroApi;
}

test('XP rewards distinguish new questions, due reviews, comebacks and immediate repeats', () => {
  const a = api(), now = 1000;
  assert.equal(a.heroReward(null, now), 10);
  assert.equal(a.heroReward({ tries: 1, streak: 2, due: now }, now), 15);
  assert.equal(a.heroReward({ tries: 1, streak: 0, due: now + 5000 }, now), 25);
  assert.equal(a.heroReward({ tries: 1, streak: 2, due: now + 5000 }, now), 0);
  assert.equal(a.heroReward({ tries: 1, streak: 0, due: now }, now), 25);
});

test('correct answers train mapped abilities; reviews also train endurance and mistakes do not subtract XP', () => {
  const a = api(), question = { category: 'Zusammenhang' }, now = 1000;
  const first = a.applyHeroAnswer({ xp: 0, skills: {}, settings: {} }, { category: 'Definition' }, null, true, now);
  assert.equal(first.xp, 10);
  assert.equal(first.hero.skills.strength, 10);
  assert.equal(first.hero.totalCorrect, 1);
  const due = a.applyHeroAnswer(first.hero, question, { tries: 1, streak: 2, due: now }, true, now);
  assert.equal(due.xp, 15);
  assert.equal(due.hero.skills.intelligence, 15);
  assert.equal(due.hero.skills.endurance, 15);
  const wrong = a.applyHeroAnswer(due.hero, question, { tries: 1, streak: 2, due: now }, false, now);
  assert.equal(wrong.xp, 0);
  assert.equal(wrong.hero.xp, due.hero.xp);
  assert.equal(wrong.hero.combo, 0);
});

test('XP advances visible character stages and a successful immediate repeat grants no extra XP', () => {
  const a = api();
  assert.equal(a.heroLevel(0), 1);
  assert.equal(a.heroLevel(400), 5);
  assert.equal(a.heroStage(4), 0);
  assert.equal(a.heroStage(5), 1);
  const first = a.applyHeroAnswer({ xp: 0, skills: {}, settings: {} }, { category: 'Gegenbeispiel' }, null, true, 1000);
  const immediate = a.applyHeroAnswer(first.hero, { category: 'Gegenbeispiel' }, { tries: 1, streak: 1, due: 86401000 }, true, 1001);
  assert.equal(first.xp, 10);
  assert.equal(immediate.xp, 0);
  assert.equal(immediate.hero.xp, first.hero.xp);
  assert.equal(a.heroSkillFor('Rechenaufgabe'), 'dexterity');
  assert.equal(a.heroSkillFor('Beweisidee'), 'magic');
  assert.equal(a.heroSkillFor('Zusammenhänge'), 'intelligence');
});

test('answer handling still records the original review and awards XP exactly once', () => {
  const context = { Math, Date, String, Number, AxiomRpgState: { recordAnswer(rpg, q, result) { return { ...(rpg || {}), answerHistory: [...(rpg?.answerHistory || []), { questionId: q.id, correct: result.correct }] }; } } };
  vm.createContext(context);
  vm.runInContext(`function emptyHero(){return {xp:0,skills:{strength:0,intelligence:0,defense:0,dexterity:0,magic:0,endurance:0},totalCorrect:0,combo:0,bestCombo:0,settings:{animations:true,sounds:false}}};let heroTransition=null,state={hero:emptyHero(),questions:{q:{id:'q',concept:'c',category:'Definition',correct:[0],options:['A','B']}},reviews:{},activeQuiz:null},session={ids:['q'],i:0,selected:[0],answered:false,correct:0,incorrect:0,order:[0,1],questions:{q:state.questions.q},concepts:{},reviewSnapshots:{},selection:{chapters:null,category:'all',mode:'all',count:5}};let saved=0,rendered=0;const clone=x=>JSON.parse(JSON.stringify(x));function quizQuestion(id){return session.questions[id]}function save(){saved++}function quiz(){rendered++}function playHeroSound(){}${heroFunctions}${answerFunction};answer();answer();globalThis.result={state,session,saved,rendered};`, context);
  assert.equal(context.result.state.hero.xp, 10);
  assert.equal(context.result.state.reviews.q.correct, 1);
  assert.equal(context.result.session.heroEvent.xp, 10);
  assert.equal(context.result.state.activeQuiz.answered, true);
  assert.equal(context.result.state.activeQuiz.correct, 1);
  assert.equal(context.result.state.rpg.answerHistory.length, 1);
  assert.equal(context.result.saved, 1, 'a restored, already-answered question cannot be scored twice');
  assert.equal(context.result.rendered, 1);
});

test('navigation, opt-out controls, offline visuals and backup integration are present', () => {
  assert.match(html, /data-tab="hero"><span>✦<\/span>Mein Hero/);
  assert.match(html, /data-hero-setting="animations"/);
  assert.match(html, /data-audio-setting="sounds"/);
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /hero-pixel-canvas/);
  assert.match(html, /AxiomPixelGame\.mount/);
  assert.match(html, /Bosskampf konfigurieren/);
  assert.match(html, /battle-arena-canvas/);
  assert.match(html, /clean\.hero=validHero\(b\.hero\)/);
  assert.match(html, /VERSION 2\.8\.0/);
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  assert.match(sw, /axiom-mobile-2026-12-17-v19/);
});

test('Hero page renders the pixel character, XP progress, skills and the boss arena entry', () => {
  const context = { Math, Date, String, Number, AxiomPixelAssets: { bossesMeta: {} }, AxiomRpgState: { achievements: () => [] }, AxiomPixelGame: { mount() { return { destroy() {} }; } } };
  vm.createContext(context);
  vm.runInContext(`let heroTransition=null,heroView='home',tab='hero',notice='',state={hero:{xp:0,skills:{strength:0,intelligence:0,defense:0,dexterity:0,magic:0,endurance:0},totalCorrect:0,combo:0,bestCombo:0,settings:{animations:true,sounds:false}},battle:null},view={innerHTML:''},pixelSceneHandle=null;function title(label,headline,sub){return '<h1>'+headline+'</h1>'}function button(text,action){return '<button data-action="'+action+'">'+text+'</button>'}function alertHtml(){return ''}function $(selector){return {}}function mountPixelCanvas(){}${heroFunctions}${heroUiFunctions};heroPage();globalThis.markup=view.innerHTML;`, context);
  assert.match(context.markup, /id="hero-pixel-canvas"/);
  assert.match(context.markup, /role="progressbar"/);
  assert.match(context.markup, /Fähigkeiten/);
  assert.match(context.markup, /Bosskampf/);
  assert.match(context.markup, /data-action="battle-setup"/);
  assert.doesNotMatch(context.markup, /data-audio-setting=/, 'audio controls are centralized in Settings');
  assert.doesNotMatch(context.markup, /audio-test/);
});
