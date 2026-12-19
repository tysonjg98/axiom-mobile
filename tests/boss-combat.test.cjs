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

test('boss battle uses sticky arena, readable full-width options, instant advance without timer wait, fancy effects, and bundled end-of-battle explanations', () => {
  const { createApp } = require('./support/app-harness.cjs');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(sw, /\.\/game\/boss-ui\.js/);
  assert.match(html, /<script src="game\/boss-ui\.js"><\/script>/);
  assert.match(html, /\.battle-arena-card\.is-sticky\{[^}]*position:sticky/);
  assert.match(html, /\.battle-option\{[^}]*display:flex[^}]*width:100%[^}]*text-align:left/);
  assert.match(html, /function pauseBattle\(\)[^\n]*clearBattleTimers\(\);save\(\)/);

  // Start a battle with 3 single-choice questions
  const app = createApp();
  app.click({ tab: 'learn' });
  app.click({ action: 'world-map' });
  app.click({ action: 'battle-setup' });
  app.click({ action: 'battle-start' });
  app.run('state.battle.questions=state.battle.questions.filter(q=>q.correct.length===1).slice(0,3);state.battle.bossHp=120;state.battle.bossMaxHp=120;save();render()');
  app.click({ action: 'battle-round' });

  // Active battle has sticky arena, full-width A-D option cards, special bar and combo badge
  let markup = app.markup();
  assert.match(markup, /class="battle-arena-card is-sticky is-animated"/);
  assert.match(markup, /class="battle-options"/);
  assert.match(markup, /class="battle-option-letter"/);
  assert.match(markup, /class="battle-option-text"/);
  assert.match(markup, /class="battle-special-meter/);
  assert.match(markup, /class="battle-combo-badge/);
  assert.doesNotMatch(markup, /battle-explanation/, 'während des Kampfes keine Einzelerklärungen');

  // Answer Q1 correctly -> immediately advances to Q2 without waiting for timer or review pause
  const q1 = app.get('state.battle.questions[0]');
  app.click({ battleAnswer: String(q1.correct[0]) });
  assert.equal(app.get('state.battle.status'), 'active', 'Kampf geht nach Antwort sofort weiter ohne Timer-Warten');
  assert.equal(app.get('state.battle.questionIndex'), 1);
  assert.equal(app.get('state.battle.history.length'), 1);
  assert.equal(app.get('state.battle.combo'), 1);
  assert.equal(app.get('state.battle.special'), 25);
  markup = app.markup();
  assert.match(markup, /class="battle-dmg-float target-boss tone-hit"/, 'schwebende Schadenszahl bei Treffer');
  assert.match(markup, /class="battle-hit-flash is-hit"/, 'Treffer-Flash');
  assert.match(markup, /class="battle-stage-wrap is-shaking"/, 'kurzer Arena-Shake');
  assert.doesNotMatch(markup, /battle-explanation/, 'weiterhin keine Einzelerklärung mitten im Kampf');

  // Answer Q2 correctly -> Combo x2 badge highlighted, and charge Special to 100 % to verify pulse + armed CRIT
  const q2 = app.get('state.battle.questions[1]');
  app.run('state.battle.special=75;save();');
  app.click({ battleAnswer: String(q2.correct[0]) });
  assert.equal(app.get('state.battle.questionIndex'), 2);
  assert.equal(app.get('state.battle.combo'), 2);
  assert.equal(app.get('state.battle.special'), 100);
  markup = app.markup();
  assert.match(markup, /battle-combo-badge is-combo-warm/, 'Combo ×2 Badge hervorgehoben');
  assert.match(markup, /battle-special-meter is-charged/, 'Spezialleiste pulsiert bei 100 %');
  assert.match(markup, /battle-special-btn is-charged/, 'Spezial-Button leuchtet bei 100 %');

  // Arm Special and finish Q3 correctly -> CRIT, Combo x3, Boss reaction / end banner with XP and all 3 bundled explanations
  app.click({ action: 'battle-special' });
  assert.equal(app.get('state.battle.specialArmed'), true);
  const q3 = app.get('state.battle.questions[2]');
  app.click({ battleAnswer: String(q3.correct[0]) });
  assert.equal(app.get('state.battle.status'), 'complete', 'nach letzter Frage direkt zur Kampfauswertung');
  assert.equal(app.get('state.battle.history.length'), 3);
  assert.ok(app.get('state.battle.totalXp') >= 30, 'verdiente XP im Kampf aufsummiert');
  markup = app.markup();
  assert.doesNotMatch(markup, /battle-arena-card is-sticky/, 'auf der Endauswertung nicht mehr sticky');
  assert.match(markup, /battle-finish-banner won/, 'klarer Sieges-Banner');
  assert.match(markup, /battle-xp-pill/, 'XP-Anzeige im Banner');
  assert.match(markup, /Auswertung &amp; Erklärungen/, 'gebündelte Fragen-Auswertung am Kampfende');
  assert.match(markup, /data-summary-index="0"/);
  assert.match(markup, /data-summary-index="1"/);
  assert.match(markup, /data-summary-index="2"/);
  assert.match(markup, /Alle Antwortoptionen &amp; Erklärungen/);
});

test('AxiomBossUI produces boss reaction quotes (<50% HP, boss special, hero special, combo), combo badges and special meter states', () => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'boss-ui.js'), 'utf8'), ctx);
  const ui = ctx.AxiomBossUI;

  const low = ui.pickBossReaction({ bossId: 'frostwarden', bossHp: 40, bossMaxHp: 100, lowHpAnnounced: false });
  assert.equal(low.trigger, 'lowHp');
  assert.equal(low.lowHpAnnounced, true);
  assert.ok(low.text.length > 5);

  const bossSp = ui.pickBossReaction({ bossId: 'mothscribe', bossHp: 40, bossMaxHp: 100, lowHpAnnounced: true, isBossSpecial: true });
  assert.equal(bossSp.trigger, 'bossSpecial');

  const combo3 = ui.pickBossReaction({ bossId: 'ironmonger', bossHp: 80, bossMaxHp: 100, combo: 3 });
  assert.equal(combo3.trigger, 'combo');

  assert.equal(ui.comboBadgeInfo(1).level, 'none');
  assert.equal(ui.comboBadgeInfo(2).level, 'warm');
  assert.equal(ui.comboBadgeInfo(3).level, 'hot');
  assert.equal(ui.specialMeterInfo(100, false).charged, true);
  assert.match(ui.damagePopup({ side: 'hero', kind: 'special', damage: 42 }).text, /KRIT! −42 LP/);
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
  assert.equal(bRetreat.bossFaceRight, true);
  assert.ok(bRetreat.bossX < ARENA_TIMING.bossHomeX && bRetreat.bossX > ARENA_TIMING.bossStrikeX);

  // 4. Reduced motion -> immediate state transition at home positions without walking across arena
  const reduced = resolveArenaChoreography({ action: heroAction, elapsedMs: 190, animate: false, time: 190 });
  assert.equal(reduced.phase, 'reduced');
  assert.equal(reduced.heroX, ARENA_TIMING.heroHomeX);
  assert.equal(reduced.bossX, ARENA_TIMING.bossHomeX);
  assert.equal(reduced.heroAnim, 'attack');
  assert.equal(reduced.bossAnim, 'hit');

  // 5. Hero special differs distinctly from normal attack (charge aura, slash beam, screen flash & stronger fallback visuals)
  const spAction = { side: 'hero', kind: 'special', at: 1000 };
  const spCharge = resolveArenaChoreography({ action: spAction, elapsedMs: 100, animate: true, time: 100 });
  assert.equal(spCharge.phase, 'approach');
  assert.equal(spCharge.specialCharge, true);
  assert.equal(spCharge.heroAnim, 'special');
  assert.ok(spCharge.screenFlash > 0);
  assert.equal(hApproach.specialCharge, false, 'normaler Angriff hat keine Spezial-Auflade-Aura');

  const spStrike = resolveArenaChoreography({ action: spAction, elapsedMs: 460, animate: true, time: 460 });
  assert.equal(spStrike.phase, 'strike');
  assert.equal(spStrike.specialBurst, true);
  assert.ok(spStrike.screenFlash > 0, 'Spezial-Einschlag löst kurzen Arena-Flash aus');
  assert.ok(spStrike.slashBeam, 'Spezial-Einschlag zeichnet Energie-Slash-Beam');
  assert.equal(hStrike.specialBurst, false);
  assert.equal(hStrike.slashBeam, null);

  // Offline / no weapon VFX asset -> special draws noticeably richer pixel effects than a normal attack
  const countFills = action => {
    let fills = 0;
    const ctx = { clearRect() {}, fillRect() { fills++; }, drawImage() {}, save() {}, restore() {}, translate() {}, scale() {}, globalAlpha: 1, fillStyle: '', imageSmoothingEnabled: true };
    const canvas = { width: 320, height: 180, style: {}, getContext: () => ctx, hasAttribute: () => true, setAttribute() {} };
    context.AxiomPixelGame.draw(canvas, { scene: 'arena', world: 'frostpeak', boss: 'frostwarden', level: 5, stage: 1, action, now: 1460, animate: true }, 460);
    return fills;
  };
  assert.ok(countFills(spAction) > countFills(heroAction) + 25, 'Spezialangriff zeichnet deutlich mehr Pixel-Slash-/Schockwellen-Effekte auch ohne geladenes Waffen-VFX');
});

test('activating Spezialangriff at 100% triggers distinct SPEZIAL banner, crit flash, special shake and SPEZIAL! KRIT! damage popup', () => {
  const { createApp } = require('./support/app-harness.cjs');
  const app = createApp();
  app.click({ tab: 'learn' });
  app.click({ action: 'world-map' });
  app.click({ action: 'battle-setup' });
  app.click({ action: 'battle-start' });
  app.run('state.battle.questions=state.battle.questions.filter(q=>q.correct.length===1).slice(0,3);state.battle.bossHp=260;state.battle.bossMaxHp=260;state.battle.special=100;save();render()');
  app.click({ action: 'battle-round' });

  // Normal hit first (without arming special)
  app.run('state.battle.special=50;save();render()');
  const q1 = app.get('state.battle.questions[0]');
  app.click({ battleAnswer: String(q1.correct[0]) });
  const normalMarkup = app.markup();
  assert.doesNotMatch(normalMarkup, /data-special-banner/, 'normaler Treffer zeigt kein Spezial-Banner');
  assert.doesNotMatch(normalMarkup, /is-special-shaking/);
  assert.match(normalMarkup, /tone-hit/);

  // Now charge to 100%, arm Spezialangriff, answer Q2 correctly -> strong special UI feedback
  app.run('state.battle.special=100;save();render()');
  app.click({ action: 'battle-special' });
  assert.equal(app.get('state.battle.specialArmed'), true);
  const q2 = app.get('state.battle.questions[1]');
  app.click({ battleAnswer: String(q2.correct[0]) });
  const specialMarkup = app.markup();
  assert.equal(app.get('state.battle.special'), 0, 'Spezialleiste nach Einsatz geleert');
  assert.equal(app.get('state.battle.lastAction.kind'), 'special');
  assert.match(specialMarkup, /data-special-banner=/, 'Spezial-Banner wird über der Arena angezeigt');
  assert.match(specialMarkup, /⚡ SPEZIALANGRIFF!/);
  assert.match(specialMarkup, /is-special-shaking is-special-glow/, 'stärkerer Screen-Shake & goldener Arena-Rahmen aktiv');
  assert.match(specialMarkup, /battle-hit-flash is-crit/, 'intensiver goldener Hit-Flash aktiv');
  assert.match(specialMarkup, /⚡ SPEZIAL! KRIT! −\d+ LP/, 'hervorgehobenes Spezial-Schadens-Popup sichtbar');
});
