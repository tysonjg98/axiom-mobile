const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function rules() {
  const context = {};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'combat-rules.js'), 'utf8'), context);
  return context.AxiomCombat;
}

test('boss levels match configured accuracy, thinking windows and health', () => {
  const { LEVELS, bossThinkMs } = rules();
  assert.deepEqual(Object.keys(LEVELS), ['beginner', 'normal', 'hard', 'legendary']);
  assert.deepEqual(Object.values(LEVELS).map(x => [x.accuracy, x.minMs, x.maxMs, x.bossHp]), [
    [0.4, 15000, 25000, 100], [0.6, 10000, 20000, 150], [0.8, 7000, 15000, 200], [0.95, 4000, 10000, 300]
  ]);
  assert.equal(bossThinkMs({ question: 'x' }, 'normal', () => 0), 10000);
  assert.ok(bossThinkMs({ question: 'x'.repeat(500), category: 'Beweis', correct: [0, 1] }, 'normal', () => 0) > 10000);
});

test('boss answers and character abilities affect outcomes without applying damage on wrong answers', () => {
  const combat = rules(), q = { options: ['yes', 'no'], correct: [0] };
  const right = combat.bossAnswer(q, 'hard', () => 0.1), wrong = combat.bossAnswer(q, 'hard', () => 0.99);
  assert.equal(right.correct, true);
  assert.equal(right.option, 0);
  assert.equal(wrong.correct, false);
  assert.equal(wrong.option, 1);
  const multi = combat.bossAnswer({ options: ['a', 'b', 'c'], correct: [0, 2] }, 'hard', () => 0.1);
  assert.equal(multi.correct, true);
  assert.deepEqual(Array.from(multi.option), [0, 2]);
  assert.ok(combat.heroDamage('Definition', { strength: 100 }, 2, 0.1) > combat.heroDamage('Definition', {}, 0, 1));
  assert.ok(combat.heroDamage('Beweisstrategie', { magic: 100 }, 0, 1, true) > combat.heroDamage('Beweisstrategie', {}, 0, 1));
  assert.ok(combat.incomingDamage('normal', 200) < combat.incomingDamage('normal', 0));
  assert.equal(combat.winner(90, 0), 'hero');
  assert.equal(combat.winner(0, 90), 'boss');
  assert.equal(combat.winner(0, 0), 'draw', 'simultaneous knockouts are resolved as a draw');
  assert.equal(combat.winner(70, 70, true), 'draw');
});

test('multi-answer battle questions require the full set and cannot be scored twice', () => {
  const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
  const start = script.indexOf('function submitBattleAnswer('), end = script.indexOf('\nfunction selectBattleOption', start);
  const context = {
    Date, battleDeadline: 0, audioManager: { playEffect() {} },
    state: { hero: { skills: {}, combo: 0, bestCombo: 0 }, battle: {
      status: 'active', heroHp: 100, bossHp: 100, combo: 0, special: 0, specialArmed: false,
      config: { difficulty: 'normal' }, questions: [{ id: 'multi', category: 'Definition', question: 'Choose both', options: ['a', 'b', 'c'], correct: [0, 2] }], questionIndex: 0,
      round: { heroAnswered: false, thinkMs: 12000, remainingMs: 6000, effects: [] }
    } },
    AxiomCombat: { heroDamage: () => 20 },
    recordBattleReview: () => ({ xp: 10 }),
    resolveBattleIfReady() {}
  };
  vm.createContext(context);
  vm.runInContext(script.slice(start, end) + ';globalThis.answer=submitBattleAnswer;', context);
  context.answer([0]);
  assert.equal(context.state.battle.round.heroCorrect, false, 'a partial selection is wrong');
  assert.equal(context.state.battle.bossHp, 100, 'an incomplete answer deals no attack damage');
  context.state.battle.round.heroAnswered = false;
  context.state.battle.round.heroSelection = [];
  context.answer([2, 0, 0]);
  assert.equal(context.state.battle.round.heroCorrect, true);
  assert.equal(context.state.battle.bossHp, 80);
  context.answer([0, 2]);
  assert.equal(context.state.battle.bossHp, 80, 'a second submission cannot grant another attack');
});

test('pixel art assets are original local sprites and the canvas renderer stays pixel sharp', () => {
  const context = {};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'pixel-assets.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'pixel-renderer.js'), 'utf8'), context);
  const calls = [];
  const ctx = { clearRect(...x) { calls.push(['clear', ...x]); }, fillRect(...x) { calls.push(['fill', ...x]); }, save() {}, restore() {}, translate() {}, scale() {}, globalAlpha: 1, fillStyle: '' };
  const canvas = { width: 320, height: 180, style: {}, getContext: () => ctx, hasAttribute: () => true, setAttribute() {} };
  context.AxiomPixelGame.draw(canvas, { scene: 'arena', world: 'moonarchive', boss: 'mothscribe', stage: 2, animate: false }, 0);
  context.AxiomPixelGame.draw(canvas, { scene: 'map', world: 'ruins', animate: false, mapNodes: [{ progress: 0, complete: false }, { progress: 1, complete: true, active: true }] }, 100);
  context.AxiomPixelGame.draw(canvas, { scene: 'story', world: 'moonarchive', cast: [{ characterId: 'hero' }, { characterId: 'archivist', side: 'right' }], animate: false }, 200);
  assert.deepEqual([canvas.width, canvas.height], [320, 180], 'draw keeps the fixed logical game grid');
  assert.ok(calls.filter(x => x[0] === 'fill').length > 500, 'the layered environment and both sprites are rendered as many pixel blocks');
  assert.match(html, /game\/pixel-assets\.js/);
  assert.match(html, /game\/combat-rules\.js/);
  assert.match(html, /game\/pixel-renderer\.js/);
  assert.match(fs.readFileSync(path.join(root, 'game', 'pixel-assets.js'), 'utf8'), /archivist/);
  assert.match(fs.readFileSync(path.join(root, 'game', 'pixel-renderer.js'), 'utf8'), /canvas\.style\.imageRendering='pixelated'/);
});

test('boss rounds keep full answer explanations and stop for deliberate review', () => {
  assert.match(html, /function finishBattleRound\(\)\{[^\n]*b\.status='review'/);
  assert.match(html, /function battleAnswerNotes\(q\)[^\n]*Antwortoptionen/);
  assert.match(html, /Erklärung gelesen · /);
  assert.match(html, /case'battle-next':if\(state\.battle\?\.outcome\)/);
  assert.match(html, /function pauseBattle\(\)[^\n]*clearBattleTimers\(\);save\(\)/);
});

test('arena melee choreography runs approach, strike, retreat and settled phases cleanly and respects reduced motion', () => {
  const context = {};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'pixel-assets.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'pixel-renderer.js'), 'utf8'), context);
  const { resolveArenaChoreography, ARENA_TIMING } = context.AxiomPixelGame;

  // 1. Hero attacks Boss: approach (walk) -> strike (attack + boss hit) -> retreat (walk back) -> settled (idle)
  const heroAction = { side: 'hero', kind: 'attack', at: 1000 };
  const hApproach = resolveArenaChoreography({ action: heroAction, elapsedMs: 190, animate: true, time: 190 });
  assert.equal(hApproach.phase, 'approach');
  assert.equal(hApproach.heroAnim, 'walk');
  assert.equal(hApproach.heroFaceRight, true);
  assert.ok(hApproach.heroX > ARENA_TIMING.heroHomeX && hApproach.heroX < ARENA_TIMING.heroStrikeX);
  assert.equal(hApproach.bossAnim, 'idle');

  const hStrike = resolveArenaChoreography({ action: heroAction, elapsedMs: 550, animate: true, time: 550 });
  assert.equal(hStrike.phase, 'strike');
  assert.equal(hStrike.heroX, ARENA_TIMING.heroStrikeX);
  assert.equal(hStrike.heroAnim, 'attack');
  assert.equal(hStrike.bossAnim, 'hit');
  assert.ok(hStrike.impact && hStrike.impact.target === 'boss');

  const hRetreat = resolveArenaChoreography({ action: heroAction, elapsedMs: 1110, animate: true, time: 1110 });
  assert.equal(hRetreat.phase, 'retreat');
  assert.equal(hRetreat.heroAnim, 'walk');
  assert.equal(hRetreat.heroFaceRight, false);
  assert.ok(hRetreat.heroX > ARENA_TIMING.heroHomeX && hRetreat.heroX < ARENA_TIMING.heroStrikeX);

  const hSettled = resolveArenaChoreography({ action: heroAction, elapsedMs: 1400, animate: true, time: 1400 });
  assert.equal(hSettled.phase, 'settled');
  assert.equal(hSettled.heroX, ARENA_TIMING.heroHomeX);
  assert.equal(hSettled.bossX, ARENA_TIMING.bossHomeX);
  assert.equal(hSettled.heroAnim, 'idle');
  assert.equal(hSettled.bossAnim, 'idle');

  // 2. Finishing Hero special -> boss enters defeat at strike and hero celebrates in settled
  const koStrike = resolveArenaChoreography({ action: { side: 'hero', kind: 'special', at: 1000 }, outcome: 'hero', elapsedMs: 550, animate: true, time: 550 });
  assert.equal(koStrike.phase, 'strike');
  assert.equal(koStrike.heroAnim, 'special');
  assert.equal(koStrike.bossAnim, 'defeat');
  const koSettled = resolveArenaChoreography({ action: { side: 'hero', kind: 'special', at: 1000 }, outcome: 'hero', elapsedMs: 1500, animate: true, time: 1500 });
  assert.equal(koSettled.phase, 'settled');
  assert.equal(koSettled.heroAnim, 'victory');
  assert.equal(koSettled.bossAnim, 'defeat');

  // 3. Boss special attacks Hero: approach -> strike (special + hero hit) -> retreat -> settled
  const bossAction = { side: 'boss', kind: 'special', at: 2000 };
  const bApproach = resolveArenaChoreography({ action: bossAction, elapsedMs: 190, animate: true, time: 190 });
  assert.equal(bApproach.phase, 'approach');
  assert.ok(bApproach.bossX < ARENA_TIMING.bossHomeX && bApproach.bossX > ARENA_TIMING.bossStrikeX);
  const bStrike = resolveArenaChoreography({ action: bossAction, elapsedMs: 600, animate: true, time: 600 });
  assert.equal(bStrike.phase, 'strike');
  assert.equal(bStrike.bossX, ARENA_TIMING.bossStrikeX);
  assert.equal(bStrike.bossAnim, 'special');
  assert.equal(bStrike.heroAnim, 'hit');
  assert.ok(bStrike.impact && bStrike.impact.target === 'hero');
  const bRetreat = resolveArenaChoreography({ action: bossAction, elapsedMs: 1100, animate: true, time: 1100 });
  assert.equal(bRetreat.phase, 'retreat');
  assert.ok(bRetreat.bossX < ARENA_TIMING.bossHomeX && bRetreat.bossX > ARENA_TIMING.bossStrikeX);

  // 4. Reduced motion -> immediate state transition at home positions without walking across arena
  const reduced = resolveArenaChoreography({ action: heroAction, elapsedMs: 190, animate: false, time: 190 });
  assert.equal(reduced.phase, 'reduced');
  assert.equal(reduced.heroX, ARENA_TIMING.heroHomeX);
  assert.equal(reduced.bossX, ARENA_TIMING.bossHomeX);
  assert.equal(reduced.heroAnim, 'attack');
  assert.equal(reduced.bossAnim, 'hit');
});
