'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createApp, html, root } = require('./support/app-harness.cjs');

const storyExample = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'axiom-story-example.json'), 'utf8'));
const chapter1Stories = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'algebra-kapitel-1-storypaket.json'), 'utf8'));

function heroHomeApi() {
  const context = {};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'hero-home.js'), 'utf8'), context);
  return context.AxiomHeroHome;
}

function rendererApi() {
  const context = {};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'pixel-assets.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'pixel-renderer.js'), 'utf8'), context);
  return context.AxiomPixelGame;
}

test('character name sanitization, defaults, length cap and HTML safety', () => {
  const api = heroHomeApi();
  assert.equal(api.displayName(null), 'Mein Hero');
  assert.equal(api.displayName({ name: '' }), 'Mein Hero');
  assert.equal(api.displayName({ name: '   ' }), 'Mein Hero');
  assert.equal(api.hasCustomName({ name: '' }), false);
  assert.equal(api.sanitizeName('  Lyra\t\n  von   Gauss  '), 'Lyra von Gauss');
  assert.equal(api.sanitizeName('A'.repeat(40)).length, api.MAX_NAME_LENGTH);
  assert.equal(api.displayName({ name: 'Noether' }), 'Noether');
  assert.equal(api.hasCustomName({ name: 'Noether' }), true);
});

test('Hero start page renders prominent interactive hero stage, daily quests, shop access, trophy shelf and removes duplicate chapter list', () => {
  const app = createApp();
  assert.equal(app.get('tab'), 'hero');
  const markup = app.markup();
  assert.match(markup, /class="card hero-stage-card"/);
  assert.match(markup, /id="hero-pixel-canvas"/);
  assert.match(markup, /data-action="hero-tap"/, 'Hero-Szene ist antippbar');
  assert.match(markup, /LVL 1/);
  assert.match(markup, /Novize der Axiome/);
  assert.match(markup, /<h1>Mein Hero<\/h1>/);
  assert.match(markup, /data-action="hero-name-edit"/);
  assert.doesNotMatch(markup, /class="hero-look-bar"/, 'keine Waffen-/Look-Quick-Pills mehr auf dem ersten Fenster');
  assert.doesNotMatch(markup, /class="hero-gear-strip"/, 'Ausrüstungsauswahl erfolgt gebündelt im Inventar & Shop');
  assert.match(markup, /role="progressbar"/);
  assert.match(markup, /0 XP/);
  assert.match(markup, /100 XP bis Level 2/);
  assert.match(markup, /Lernziel:/);
  assert.match(markup, /Abenteuer fortsetzen/);
  assert.match(markup, /data-action="hero-continue"/);
  assert.match(markup, /data-action="learn-hub"/);
  assert.match(markup, /data-action="newquiz"/);
  assert.match(markup, /Tages-Quests/);
  assert.match(markup, /5 Fragen richtig beantworten/);
  assert.match(markup, /5er-Combo erreichen/);
  assert.match(markup, /1 Boss besiegen/);
  assert.match(markup, /Inventar &amp; Shop öffnen/);
  assert.match(markup, /data-action="hero-shop-open"/);
  assert.match(markup, /Trophäen-Regal öffnen/);
  assert.match(markup, /data-action="hero-trophies-open"/);
  assert.doesNotMatch(markup, /class="hero-trophy-grid"/, 'Trophäen-Regal öffnet erst per Klick auf den Button');
  assert.doesNotMatch(markup, /Fähigkeiten/, 'Fähigkeiten-Card wurde von Mein Hero entfernt');
  assert.doesNotMatch(markup, /hero-chapter-list/, 'doppelte Kapitel-Liste wurde von Mein Hero entfernt');
  assert.doesNotMatch(markup, /Deine Lernbereiche/, 'keine doppelte Lernbereiche-Liste mehr auf Mein Hero');
  app.click({ action: 'hero-trophies-open' });
  assert.match(app.markup(), /class="hero-trophy-grid"/);
  app.click({ action: 'hero-trophies-close' });
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(sw, /\.\/game\/hero-home\.js/);
  assert.match(sw, /\.\/game\/hero-rpg\.js/);
  assert.match(html, /<script src="game\/hero-home\.js"><\/script>/);
  assert.match(html, /<script src="game\/hero-rpg\.js"><\/script>/);
});

test('tapping the Hero triggers speech bubble & pose, daily quests award coins, and Shop unlocks/equips weapon skins, titles & potions', () => {
  const app = createApp();
  // 1. Tap Hero -> speech bubble appears and cycles contextual RPG quotes
  app.click({ action: 'hero-tap' });
  let markup = app.markup();
  assert.match(markup, /class="hero-speech-bubble"/);
  assert.match(markup, /100 XP bis Level 2/);
  app.click({ action: 'hero-tap' });
  assert.match(app.markup(), /Bossarena/);

  // 2. Complete today's 5-correct & 5-combo & 1-boss quests from real history and claim rewards
  app.run(`
    const now = Date.now();
    for (let i = 0; i < 5; i++) state.rpg.answerHistory.push({ id: 'ev-' + i, questionId: 'n01', conceptId: 'normal', chapter: '2.4', category: 'Definition', source: 'quiz', correct: true, selected: [0], solution: [0], xp: 10, at: now });
    state.rpg.battleHistory.push({ id: 'win-today', boss: 'frostwarden', difficulty: 'normal', course: 'Algebra', chapters: null, outcome: 'hero', heroHp: 80, heroMaxHp: 100, bossHp: 0, bossMaxHp: 150, at: now });
    save(state, false);
    render();
  `);
  assert.ok(app.has({ claimQuest: 'daily-5-correct' }));
  assert.ok(app.has({ claimQuest: 'daily-combo-5' }));
  assert.ok(app.has({ claimQuest: 'daily-boss-win' }));

  app.click({ claimQuest: 'daily-5-correct' });
  app.click({ claimQuest: 'daily-combo-5' });
  app.click({ claimQuest: 'daily-boss-win' });
  assert.equal(app.get('state.rpg.economy.gold'), 105, '25 + 35 + 45 = 105 Münzen eingesammelt');
  assert.equal(app.has({ claimQuest: 'daily-5-correct' }), false, 'Quest kann nicht doppelt eingesammelt werden');
  assert.match(app.markup(), /✓ Eingesammelt/);

  // 3. Open Abenteurer-Shop, buy weapon skin, title & boss potion, return to Mein Hero & quick-switch look
  app.click({ action: 'hero-shop-open' });
  assert.equal(app.get('heroShopOpen'), true);
  assert.match(app.markup(), /<h1>Abenteurer-Shop<\/h1>/);
  assert.match(app.markup(), /data-shop-category="weapon"/);
  assert.match(app.markup(), /data-shop-category="offhand"/);
  assert.match(app.markup(), /data-shop-category="armor"/);
  assert.match(app.markup(), /data-shop-category="accessory"/);
  assert.match(app.markup(), /Bosskampf-Tränke/);

  app.click({ shopBuy: 'blade-crystal' }); // 40 gold -> 65 left
  app.click({ shopBuy: 'title-pioneer' }); // 30 gold -> 35 left
  app.click({ shopBuy: 'potion-heal' });   // 25 gold -> 10 left
  assert.equal(app.get('state.rpg.economy.gold'), 10);
  assert.equal(app.get('state.rpg.loadout.weapon'), 'blade-crystal');
  assert.equal(app.get('state.rpg.loadout.title'), 'title-pioneer');

  app.click({ action: 'hero-shop-close' });
  assert.equal(app.get('heroShopOpen'), false);
  markup = app.markup();
  assert.match(markup, /Beweis-Pionier/, 'ausgerüsteter Titel erscheint über dem Charakternamen');
  // Waffenwechsel erfolgt sauber im Inventar & Shop
  app.click({ action: 'hero-shop-open' });
  assert.ok(app.has({ equipWeapon: 'blade-standard' }), 'Startklinge im Inventar & Shop ausrüstbar');
  app.click({ equipWeapon: 'blade-standard' });
  assert.equal(app.get('state.rpg.loadout.weapon'), 'blade-standard');
});

test('coins are awarded for quiz answers, combos and boss victories; shop blocks duplicates; potions work in boss fights; and trophies auto-unlock', () => {
  const app = createApp();
  // 1. Right quiz answer awards coins (synced in hero.coins & rpg.economy) and shows coin feedback
  app.click({ tab: 'learn' });
  app.click({ action: 'newquiz' });
  app.click({ action: 'start' });
  const q = app.get('quizQuestion(session.ids[0])');
  for (const idx of q.correct) app.click({ option: String(idx) });
  app.click({ action: 'submit' });
  assert.ok(app.get('state.hero.coins') >= 3, 'richtige Quizantwort vergibt Münzen');
  assert.equal(app.get('state.hero.coins'), app.get('state.rpg.economy.coins'));
  assert.equal(app.get('state.hero.coins'), app.get('state.rpg.economy.gold'));
  assert.match(app.markup(), /🪙/, 'Münz-Belohnung erscheint im Quiz-Feedback');

  // 2. Shop blocks duplicate non-consumable purchase and insufficient coins
  const rpgApi = app.get('AxiomHeroRpg');
  const poor = rpgApi.purchaseItem({ economy: { gold: 10, coins: 10 }, inventory: [] }, 'blade-crystal');
  assert.equal(poor.ok, false);
  const bought = rpgApi.purchaseItem({ economy: { gold: 100, coins: 100 }, inventory: [] }, 'blade-crystal');
  assert.equal(bought.ok, true);
  assert.equal(bought.coins, 60);
  const dup = rpgApi.purchaseItem(bought.rpg, 'blade-crystal');
  assert.equal(dup.ok, false, 'Schutz vor Doppelkauf bei Skins/Titeln');

  // 3. Bosskampf potions heal HP / boost special and decrement inventory, and Boss victory awards coins
  app.run("state.rpg.inventory=[{id:'potion-heal',qty:1,acquiredAt:100},{id:'potion-focus',qty:1,acquiredAt:100}];save(state,false)");
  app.click({ tab: 'learn' });
  app.click({ action: 'world-map' });
  app.click({ action: 'battle-setup' });
  app.click({ action: 'battle-start' });
  app.run('state.battle.questions=state.battle.questions.filter(x=>x.correct.length===1).slice(0,1);state.battle.heroHp=50;state.battle.bossHp=10;save();render()');
  app.click({ action: 'battle-round' });
  assert.ok(app.has({ usePotion: 'potion-heal' }));
  assert.ok(app.has({ usePotion: 'potion-focus' }));
  app.click({ usePotion: 'potion-heal' });
  assert.equal(app.get('state.battle.heroHp'), 85, 'Heiltrank stellt +35 LP wieder her');
  app.click({ usePotion: 'potion-focus' });
  assert.equal(app.get('state.battle.special'), 50, 'Fokustrank lädt +50 % Spezial auf');
  assert.equal(app.get('AxiomHeroRpg.inventoryQty(state.rpg,"potion-heal")'), 0);

  const coinsBeforeBossWin = app.get('state.hero.coins');
  const bq = app.get('state.battle.questions[0]');
  app.click({ battleAnswer: String(bq.correct[0]) });
  assert.equal(app.get('state.battle.status'), 'complete');
  assert.equal(app.get('state.battle.outcome'), 'hero');
  assert.ok(app.get('state.hero.coins') >= coinsBeforeBossWin + 35, 'Boss-Sieg vergibt Sieges-Münzen');
  assert.match(app.markup(), /🪙<\/b> Münzen/, 'Kampf-Banner zeigt verdiente Münzen');

  // 4. Trophy milestones auto-unlock via AxiomRpgState.synchronize
  app.run(`
    state.hero.totalCorrect = 100;
    state.hero.bestCombo = 10;
    state.rpg.dailyQuests = { date: '2026-12-18', claimed: ['daily-5-correct', 'daily-combo-5', 'daily-boss-win'], totalClaimed: 3 };
    state.rpg.battleHistory = [
      { id: 'b1', boss: 'frostwarden', difficulty: 'normal', outcome: 'hero', heroHp: 90, heroMaxHp: 100, bossHp: 0, bossMaxHp: 150, at: 1 },
      { id: 'b2', boss: 'mothscribe', difficulty: 'normal', outcome: 'hero', heroHp: 90, heroMaxHp: 100, bossHp: 0, bossMaxHp: 150, at: 2 },
      { id: 'b3', boss: 'ironmonger', difficulty: 'normal', outcome: 'hero', heroHp: 90, heroMaxHp: 100, bossHp: 0, bossMaxHp: 150, at: 3 }
    ];
    save(state, true);
  `);
  const unlockedIds = app.get("AxiomRpgState.achievements(state.rpg).filter(a=>a.unlocked).map(a=>a.id)");
  for (const id of ['first-boss-victory', 'all-bosses-defeated', 'combo-10', 'correct-50', 'correct-100', 'daily-quest-master']) {
    assert.ok(unlockedIds.includes(id), `Trophäe ${id} automatisch freigeschaltet`);
  }
});

test('character name can be edited on Mein Hero and in Settings, persists locally and survives backup/restore', () => {
  const app = createApp();
  app.click({ action: 'hero-name-edit' });
  assert.equal(app.get('editingHeroName'), true);
  assert.match(app.markup(), /id="hero-name-input"/);
  app.click({ action: 'hero-name-cancel' });
  assert.equal(app.get('editingHeroName'), false);

  app.click({ action: 'hero-name-edit' });
  assert.equal(app.submit('[data-hero-name-form]', '  Emmy <Noether>  '), true);
  assert.equal(app.get('state.hero.name'), 'Emmy <Noether>');
  assert.equal(app.get('state.rpg.character.name'), 'Emmy <Noether>');
  assert.match(app.markup(), /<h1>Emmy &lt;Noether&gt;<\/h1>/, 'HTML im Namen wird sicher escaped');

  const stored = JSON.parse(app.store['axiom-mobile-v1']);
  assert.equal(stored.hero.name, 'Emmy <Noether>');
  assert.equal(stored.rpg.character.name, 'Emmy <Noether>');

  // Rename via Settings › Charakter
  app.click({ tab: 'settings' });
  app.click({ settings: 'character' });
  assert.match(app.markup(), /id="settings-hero-name-input"/);
  assert.equal(app.submit('[data-hero-name-form]', 'Ada'), true);
  assert.equal(app.get('state.hero.name'), 'Ada');
  assert.match(app.markup(), /Charaktername „Ada“ gespeichert/);

  // Reopen app from saved localStorage (persistence across reload)
  const reloaded = createApp({ storage: { ...app.store }, settle: false });
  assert.equal(reloaded.get('state.hero.name'), 'Ada');
  assert.match(reloaded.markup(), /<h1>Ada<\/h1>/);

  // Legacy backup without hero.name stays fully compatible
  const legacyBackup = JSON.parse(app.store['axiom-mobile-v1']);
  delete legacyBackup.hero.name;
  delete legacyBackup.rpg.character.name;
  const restored = createApp({ storage: { 'axiom-mobile-v1': JSON.stringify(legacyBackup) }, settle: false });
  assert.equal(restored.get('state.hero.name'), '');
  assert.match(restored.markup(), /<h1>Mein Hero<\/h1>/);
});

test('character name appears in boss fights and in story dialogue lines for the hero', () => {
  const app = createApp();
  app.click({ action: 'hero-name-edit' });
  app.submit('[data-hero-name-form]', 'Klara');

  // Boss fight shows custom Hero name in HP bar, arena aria-label and completion summary
  app.click({ tab: 'learn' });
  app.click({ action: 'world-map' });
  app.click({ action: 'battle-setup' });
  app.click({ action: 'battle-start' });
  const battleMarkup = app.markup();
  assert.match(battleMarkup, /<b>Klara<\/b>/);
  assert.match(battleMarkup, /aria-label="Klara links gegen Frostwächter rechts/);
  assert.match(battleMarkup, /aria-label="Lebenspunkte Klara"/);

  // Complete battle as defeat to check outcome message uses custom name
  app.run("state.battle.status='complete';state.battle.outcome='boss';state.battle.heroHp=0;render()");
  assert.match(app.markup(), /Klara wurde besiegt\./);
  assert.match(app.markup(), /Klara 0 LP · Frostwächter/);

  // Story reader replaces generic "Dein Hero" speaker with custom name, keeping NPC names untouched
  app.context.__ch1 = chapter1Stories;
  app.run('state.stories=AxiomStorySystem.importDocument(__ch1,state.stories).stories;save(state,true)');
  const firstStoryId = Object.keys(app.get('state.stories'))[0];
  app.run(`openStory(${JSON.stringify(firstStoryId)})`);
  const storyMarkup = app.markup();
  assert.match(storyMarkup, /<b>Eldrin<\/b>/, 'NPC-Name bleibt unverändert');
  assert.match(storyMarkup, /<b>Klara<\/b>/, 'generischer Hero-Sprecher nutzt den gewählten Charakternamen');
});

test('Abenteuer fortsetzen chooses paused quiz first without restarting it', () => {
  const app = createApp();
  app.click({ tab: 'learn' });
  app.click({ action: 'newquiz' });
  app.click({ action: 'start' });
  const option = app.buttons().find(button => button.dataset.option !== undefined);
  app.click({ option: option.dataset.option });
  const expectedIds = app.get('JSON.stringify(session.ids)');
  const expectedSelected = app.get('JSON.stringify(session.selected)');

  app.click({ action: 'pause' });
  app.click({ tab: 'hero' });
  assert.match(app.markup(), /Pausiertes Quiz fortsetzen/);
  assert.match(app.markup(), /data-action="resume">Abenteuer fortsetzen/);

  app.click({ action: 'resume' });
  assert.equal(app.get('tab'), 'learn');
  assert.equal(app.get('learnView'), 'quiz');
  assert.equal(app.get('JSON.stringify(session.ids)'), expectedIds, 'pausiertes Quiz wird nicht neu gestartet');
  assert.equal(app.get('JSON.stringify(session.selected)'), expectedSelected);
  assert.equal(app.get('session.status'), 'active');
});

test('Abenteuer fortsetzen resumes an in-progress story, due repetitions, or the next chapter', () => {
  // 1. In-progress story
  const storyApp = createApp();
  storyApp.context.__story = storyExample;
  storyApp.run('state.stories=AxiomStorySystem.importDocument(__story,state.stories).stories;save(state,true)');
  const storyId = Object.keys(storyApp.get('state.stories'))[0];
  storyApp.run(`openStory(${JSON.stringify(storyId)});pauseStory();navigate('hero')`);
  assert.match(storyApp.markup(), /Beispiel: Das Tor des Archivs/);
  assert.match(storyApp.markup(), /Aktuelles Lernziel · Geschichte/);
  storyApp.click({ action: 'hero-continue' });
  assert.equal(storyApp.get('tab'), 'learn');
  assert.equal(storyApp.get('learnView'), 'story');
  assert.equal(storyApp.get('activeStoryId'), storyId);

  // 2. Due repetitions (tried questions with due <= now)
  const dueApp = createApp();
  dueApp.run("state.reviews.n01={tries:2,correct:1,streak:0,due:Date.now()-1000};state.reviews.n02={tries:1,correct:0,streak:0,due:Date.now()-1000};save(state,true);render()");
  assert.match(dueApp.markup(), /2 fällige Wiederholungen bearbeiten/);
  assert.match(dueApp.markup(), /2 fällig/);
  dueApp.click({ action: 'hero-continue' });
  assert.equal(dueApp.get('tab'), 'learn');
  assert.equal(dueApp.get('learnView'), 'quiz');
  assert.equal(dueApp.get('selection.mode'), 'due');

  // 3. Next uncompleted chapter (fresh state, no due repetitions yet)
  const chapterApp = createApp();
  assert.match(chapterApp.markup(), /Aktuelles Lernziel · Nächstes Kapitel/);
  assert.match(chapterApp.markup(), /2\.4 Normalteiler und Isomorphiesätze/);
  chapterApp.click({ action: 'hero-continue' });
  assert.equal(chapterApp.get('tab'), 'learn');
  assert.equal(chapterApp.get('learnView'), 'quiz');
  assert.deepEqual(Array.from(chapterApp.get('selection.chapters')), ['2.4 Normalteiler und Isomorphiesätze']);
  assert.equal(chapterApp.get('selection.mode'), 'due');

  // 4. All questions mastered -> free practice
  const api = heroHomeApi();
  const future = Date.now() + 86400000;
  const mastered = api.resolveAdventure(
    { reviews: { q1: { tries: 2, correct: 2, streak: 2, due: future } }, rpg: { storyProgress: {} }, stories: {} },
    { questions: [{ id: 'q1', chapter: 'Kapitel 1' }], concepts: [{ id: 'c1' }], chapters: ['Kapitel 1'] }
  );
  assert.equal(mastered.adventure.kind, 'practice');
  assert.equal(mastered.stats.accuracy, 100);
  assert.equal(mastered.stats.dueReviews, 0);

  // 5. Empty state -> direct JSON upload prompt
  const empty = api.resolveAdventure({ reviews: {}, rpg: {}, stories: {} }, { questions: [], concepts: [], chapters: [] });
  assert.equal(empty.adventure.kind, 'empty');
  assert.equal(empty.adventure.action, 'hero-import');
  assert.equal(empty.adventure.ctaLabel, 'Lade hier die JSON-Datei hoch');
});

test('pixel renderer supports future external sprite sheets and falls back cleanly to built-in hero art', () => {
  const renderer = rendererApi();
  const calls = [];
  const ctx = {
    clearRect() {},
    fillRect(...args) { calls.push(['fill', ...args]); },
    drawImage(...args) { calls.push(['image', ...args]); },
    save() {}, restore() {}, translate() {}, scale() {},
    globalAlpha: 1, fillStyle: '', imageSmoothingEnabled: true
  };
  const canvas = { width: 320, height: 180, style: {}, getContext: () => ctx, hasAttribute: () => true, setAttribute() {} };

  // Built-in fallback when no sheet is registered
  renderer.draw(canvas, { scene: 'hero', world: 'frostpeak', stage: 0, sceneEffect: 'idle', animate: false }, 0);
  assert.equal(calls.filter(c => c[0] === 'image').length, 0);
  assert.ok(calls.filter(c => c[0] === 'fill').length > 250);

  // Register an external sprite sheet and verify crisp frame calculation & drawImage call
  const mockImg = { complete: true, naturalWidth: 256, naturalHeight: 64 };
  assert.equal(renderer.registerSpriteSheet('hero-stage-0', {
    image: mockImg,
    frameWidth: 64,
    frameHeight: 64,
    scale: 1,
    animations: { idle: { row: 0, frames: 4, fps: 4 } }
  }), true);

  const frame0 = renderer.resolveSpriteFrame('hero', 'idle', 0, { stage: 0, animate: true });
  const frame2 = renderer.resolveSpriteFrame('hero', 'idle', 500, { stage: 0, animate: true });
  assert.equal(frame0.sx, 0);
  assert.equal(frame2.sx, 128);

  calls.length = 0;
  renderer.draw(canvas, { scene: 'hero', world: 'ruins', stage: 0, sceneEffect: 'idle', animate: true }, 500);
  const imageCalls = calls.filter(c => c[0] === 'image');
  assert.equal(imageCalls.length, 1);
  assert.equal(imageCalls[0][2], 128, 'renders the animated frame from the sprite sheet');
  assert.equal(ctx.imageSmoothingEnabled, false, 'keeps pixel art crisp');
});

test('optional RPG module registry allows future phases to plug into Quests, Skill Tree and Equipment', () => {
  const api = heroHomeApi();
  assert.deepEqual(Array.from(api.modules(), m => m.id), ['quests', 'skill-tree', 'equipment']);
  assert.equal(api.registerModule({ id: 'quests', icon: '✦', title: 'Quests', status: '1 aktiv', detail: 'Bearbeite 3 fällige Fragen.' }), true);
  assert.equal(api.modules().find(m => m.id === 'quests').status, '1 aktiv');
});

test('trophy shelf renders pixel-art PNG icons, darkens locked trophies via CSS silhouette filter, and precaches all trophy assets in sw.js', () => {
  const trophiesManifest = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'trophies', 'trophies-manifest.json'), 'utf8'));
  const swText = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const assetsList = JSON.parse(swText.match(/const ASSETS=(\[[\s\S]*?\]);/)[1]);
  assert.ok(assetsList.includes('./assets/trophies/trophies-manifest.json'), 'trophies-manifest.json in sw.js');
  assert.ok(assetsList.includes('./assets/trophies/coin.png'), 'coin.png in sw.js');
  assert.ok(fs.existsSync(path.join(root, trophiesManifest.coin)), 'coin.png existiert auf der Festplatte');

  const app = createApp();
  assert.match(app.markup(), /<img class="hero-coin-img" src="\.\/assets\/trophies\/coin\.png"/, 'Pixel-Münz-Icon in den Münz-Chips eingebunden');
  app.click({ action: 'hero-trophies-open' });
  const achievements = app.get('AxiomRpgState.achievements(state.rpg)');
  assert.equal(achievements.length, 11);

  const markupLocked = app.markup();
  assert.match(html, /\.hero-trophy-item:not\(\.unlocked\)\s+\.hero-trophy-img\{filter:brightness\(0\)\s+opacity\(0\.25\)\}/, 'unverdiente Trophäen werden per CSS-Filter als Silhouette abgedunkelt');
  assert.match(html, /\.hero-trophy-img\{[^}]*image-rendering:pixelated/, 'Trophäen-Icons bleiben pixel-scharf');

  for (const item of achievements) {
    const entry = trophiesManifest.trophies[item.id];
    assert.ok(entry, `Manifest-Eintrag für Trophäe ${item.id}`);
    const rel = './' + entry.file.replace(/^\.\//, '');
    assert.ok(fs.existsSync(path.join(root, entry.file)), `Trophäen-PNG fehlt: ${entry.file}`);
    assert.ok(assetsList.includes(rel), `Trophäen-PNG fehlt in sw.js: ${rel}`);
    assert.match(markupLocked, new RegExp(`data-trophy-id="${item.id}"[\\s\\S]*?<img class="hero-trophy-img" src="\\./assets/trophies/${item.id}\\.png"`));
  }

  // Unlock a trophy -> tile receives .unlocked class so full pixel-art color is shown
  app.run('state.hero.totalCorrect=1;save(state,true);render()');
  assert.match(app.markup(), /class="hero-trophy-item unlocked" data-trophy-id="first-answer"/);
  const buildScript = fs.readFileSync(path.join(root, 'scripts', 'build_public_site.py'), 'utf8');
  assert.match(buildScript, /trophies-manifest\.json/);
  assert.match(buildScript, /items-manifest\.json/);
  assert.match(buildScript, /obstacles-manifest\.json/);
});

test('all 25 pixel-art items from items-manifest.json are integrated into Shop, Inventory slots, Hero gear strip and sw.js with legacy backup compatibility', () => {
  const itemsManifest = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'items', 'items-manifest.json'), 'utf8'));
  const swText = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const assetsList = JSON.parse(swText.match(/const ASSETS=(\[[\s\S]*?\]);/)[1]);
  assert.equal(itemsManifest.items.length, 25);
  assert.ok(assetsList.includes('./assets/items/items-manifest.json'), 'items-manifest.json in sw.js');

  const app = createApp();
  const rpgApi = app.get('AxiomHeroRpg');

  for (const entry of itemsManifest.items) {
    const item = rpgApi.itemById(entry.id);
    assert.ok(item, `Shop-Katalog enthält ${entry.id}`);
    assert.equal(item.slot, entry.slot, `Slot für ${entry.id} stimmt mit items-manifest.json überein`);
    assert.equal(item.asset, './' + entry.file, `Asset-Pfad für ${entry.id} stimmt überein`);
    assert.ok(item.price > 0, `Ausbalancierter Münzpreis für ${entry.id}`);
    assert.ok(fs.existsSync(path.join(root, entry.file)), `Item-PNG existiert: ${entry.file}`);
    assert.ok(assetsList.includes('./' + entry.file), `Item-PNG in sw.js gecacht: ${entry.file}`);
  }

  // Buy bow, shield, armor & accessory -> auto-equips slots, displays pixel icons in Shop & Hero gear strip, and supports unequip
  app.run('AxiomHeroRpg.awardCoins(state, 500); save(state, false); render();');
  app.click({ action: 'hero-shop-open' });
  app.click({ shopBuy: 'bow-hunter' });
  app.click({ shopBuy: 'shield-iron' });
  app.click({ shopBuy: 'hat-wizard' });
  app.click({ shopBuy: 'ring-arcane' });

  assert.equal(app.get('state.rpg.loadout.weapon'), 'bow-hunter');
  assert.equal(app.get('state.rpg.loadout.offhand'), 'shield-iron');
  assert.equal(app.get('state.rpg.loadout.head'), 'hat-wizard');
  assert.equal(app.get('state.rpg.loadout.ring'), 'ring-arcane');

  const shopMarkup = app.markup();
  assert.match(shopMarkup, /Ausrüstung &amp; Inventar/);
  assert.match(shopMarkup, /src="\.\/assets\/items\/weapons\/bow-hunter\.png"/);
  assert.match(shopMarkup, /src="\.\/assets\/items\/weapons\/shield-iron\.png"/);
  assert.match(shopMarkup, /src="\.\/assets\/items\/armor\/hat-wizard\.png"/);
  assert.match(shopMarkup, /src="\.\/assets\/items\/accessories\/ring-arcane\.png"/);

  // Unequip optional slot (ring-arcane) via toggle button
  app.click({ equipSlot: 'ring', equipItem: 'ring-arcane' });
  assert.equal(app.get('state.rpg.loadout.ring'), '');
  // Re-equip ring-arcane
  app.click({ equipSlot: 'ring', equipItem: 'ring-arcane' });
  assert.equal(app.get('state.rpg.loadout.ring'), 'ring-arcane');

  // Return to Mein Hero -> streamlined start screen shows single Inventar & Shop button (no gear strip clutter)
  app.click({ action: 'hero-shop-close' });
  const heroMarkup = app.markup();
  assert.doesNotMatch(heroMarkup, /class="hero-gear-strip"/);
  assert.match(heroMarkup, /data-action="hero-shop-open"/);

  // Legacy backup with only { weapon, title } still restores cleanly with empty defaults for new slots
  const backup = JSON.parse(app.store['axiom-mobile-v1']);
  backup.rpg.loadout = { weapon: 'blade-standard', title: '' };
  const restored = createApp({ storage: { 'axiom-mobile-v1': JSON.stringify(backup) }, settle: false });
  assert.equal(restored.get('state.rpg.loadout.weapon'), 'blade-standard');
  assert.equal(restored.get('state.rpg.loadout.offhand'), '');
  assert.equal(restored.get('state.rpg.loadout.head'), '');
});

test('AxiomPixelIcons provides crisp SVGs, 3D trophy inspection modal works for locked/unlocked trophies, and all weapons map to distinct special FX', () => {
  const swText = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(swText, /\.\/game\/pixel-icons\.js/, 'pixel-icons.js in sw.js precached');

  const app = createApp();
  const icons = app.get('AxiomPixelIcons');
  const achievements = app.get('AxiomRpgState.achievements(state.rpg)');
  assert.ok(icons, 'AxiomPixelIcons geladen');

  for (const id of [...achievements.map(a => a.id), 'coin', 'potion-heal', 'potion-focus']) {
    assert.equal(icons.hasIcon(id), true, `Pixel-SVG für ${id} vorhanden`);
    const markup = icons.svg(id, { size: 32 });
    assert.match(markup, /shape-rendering="crispEdges"/);
    assert.match(markup, /<rect /);
  }
  assert.equal(icons.formatUnlockDate(Date.UTC(2026, 11, 19, 12, 0, 0)), '19. Dez. 2026');

  // 1. Clicking a locked trophy opens compact inspection modal with goal and no sparkles
  app.click({ action: 'hero-trophies-open' });
  app.click({ trophyInspect: 'correct-100' });
  let markup = app.markup();
  assert.match(markup, /data-trophy-modal="correct-100"/);
  assert.match(markup, /trophy-modal is-locked/);
  assert.match(markup, /100 Fragen richtig beantworten/);
  assert.match(markup, /Noch gesperrt/);
  assert.doesNotMatch(markup, /class="trophy-sparkle /);

  // Close inspection modal cleanly
  app.click({ action: 'trophy-close' });
  assert.doesNotMatch(app.markup(), /data-trophy-modal=/);

  // 2. Unlock trophy and inspect -> shows 3D rotating card, crisp 112px SVG, light-sweep, sparkles & unlock date
  app.run('state.hero.totalCorrect=100;save(state,true);render()');
  app.click({ trophyInspect: 'correct-100' });
  markup = app.markup();
  assert.match(markup, /data-trophy-modal="correct-100"/);
  assert.match(markup, /trophy-modal is-unlocked is-animated/);
  assert.match(markup, /class="trophy-3d-card"/);
  assert.match(markup, /class="trophy-inspect-svg"/);
  assert.match(markup, /class="trophy-inspect-sweep"/);
  assert.match(markup, /class="trophy-sparkle /);
  assert.match(markup, /Freigeschaltet am /);

  // Respects animations: false cleanly
  app.run('state.hero.settings.animations=false;render()');
  const reducedMarkup = app.markup();
  assert.match(reducedMarkup, /data-trophy-modal="correct-100"/);
  assert.doesNotMatch(reducedMarkup, /trophy-modal is-unlocked is-animated/);
  assert.doesNotMatch(reducedMarkup, /class="trophy-sparkle /);

  // 3. Weapon-specific procedural special attack styles & canvas hit-flash / damage numbers
  const renderer = app.get('AxiomPixelGame');
  assert.equal(renderer.resolveWeaponSpecialStyle('blade-standard', 'sword').kind, 'rune-wave');
  assert.equal(renderer.resolveWeaponSpecialStyle('blade-crystal', 'sword').kind, 'frost-lance');
  assert.equal(renderer.resolveWeaponSpecialStyle('axe-battle', 'axe').kind, 'ember-cleave');
  assert.equal(renderer.resolveWeaponSpecialStyle('sword-axiom', 'sword').kind, 'astral-beam');
  assert.equal(renderer.resolveWeaponSpecialStyle('bow-star', 'bow').kind, 'arrow-volley');
  assert.equal(renderer.resolveWeaponSpecialStyle('boomerang-silver', 'boomerang').kind, 'whirl-vortex');

  const drawnTexts = [];
  const fakeCanvas = {
    width: 320, height: 180, style: {},
    setAttribute() {}, hasAttribute() { return false; },
    getContext() {
      const ctx = {
        imageSmoothingEnabled: true, globalAlpha: 1, fillStyle: '', font: '', textAlign: '',
        clearRect() {}, fillRect() {}, drawImage() {}, save() {}, restore() {}, translate() {}, scale() {},
        fillText(txt, x, y) { drawnTexts.push({ txt, x, y, color: ctx.fillStyle }); }
      };
      return ctx;
    }
  };
  for (const [weaponId, weaponType] of [['blade-crystal', 'sword'], ['axe-battle', 'axe'], ['bow-star', 'bow'], ['boomerang-silver', 'boomerang'], ['sword-axiom', 'sword']]) {
    renderer.draw(fakeCanvas, {
      scene: 'arena', world: 'frostpeak', boss: 'frostwarden', level: 5, stage: 1,
      weaponId, weaponType, animate: true, now: 1450,
      action: { side: 'hero', kind: 'special', at: 1000, damage: 42, weaponId, weaponType }
    }, 450);
  }
  const specialHit = drawnTexts.find(t => t.txt === '-42!' && t.color === '#fff099');
  assert.ok(specialHit, 'Canvas zeichnet goldene Spezial-Schadenszahl -42!');
  assert.ok(specialHit.x >= 26 && specialHit.x <= 294 && specialHit.y >= 18 && specialHit.y <= 170, 'Schadenszahl bleibt sicher im 320×180-Canvas');

  // Boss hitting hero renders distinct coral-red damage number
  drawnTexts.length = 0;
  renderer.draw(fakeCanvas, {
    scene: 'arena', world: 'frostpeak', boss: 'frostwarden', level: 5, stage: 1,
    animate: true, now: 1550,
    action: { side: 'boss', kind: 'attack', at: 1000, damage: 18 }
  }, 550);
  const heroHit = drawnTexts.find(t => t.txt === '-18' && t.color === '#ff9e9e');
  assert.ok(heroHit, 'Boss-Treffer auf dem Hero zeigt deutlich korallrote Schadenszahl -18');

  // 4. iOS Safari CSS, focus restoration, and trophy-inspect audio mute guard
  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(indexHtml, /-webkit-transform:rotateX\(var\(--rx,0deg\)\) rotateY\(var\(--ry,0deg\)\)/, 'iOS Safari -webkit-transform auf 3D-Trophäenkarte');
  assert.match(indexHtml, /-webkit-backface-visibility:hidden/, 'iOS Safari backface-visibility Schutz');
  assert.match(indexHtml, /\.trophy-modal-close\{width:44px;height:44px;/, '44×44 px Touch-Ziel für Schließen-Button');
  assert.match(indexHtml, /overflow-y:auto;-webkit-overflow-scrolling:touch;padding:max\(16px,env\(safe-area-inset-top\)\)/, 'Safe-Area-Padding & Scrollschutz auf Backdrop');
  assert.match(indexHtml, /\.trophy-modal\.is-unlocked\{border-color:#d8b352;.*color-mix\(/, 'Fallback vor color-mix() für älteres iOS Safari');

  // Audio guard: trophy-inspect stays silent when sounds disabled or volume 0, plays when enabled
  const audioMgr = app.get('audioManager');
  audioMgr.configure({ sounds: false, effectsVolume: 0.5 });
  assert.equal(audioMgr.playEffect('trophy-inspect'), false, 'trophy-inspect bleibt bei sounds:false stumm');
  audioMgr.configure({ sounds: true, effectsVolume: 0 });
  assert.equal(audioMgr.playEffect('trophy-inspect'), false, 'trophy-inspect bleibt bei effectsVolume:0 stumm');
  audioMgr.configure({ sounds: true, effectsVolume: 0.6 });
  assert.equal(audioMgr.playEffect('trophy-inspect'), true, 'trophy-inspect spielt bei aktivierten Soundeffekten ab');

  // Focus moves to close button on open and restores to triggering trophy button on close
  app.run(`
    state.hero.settings.animations = true;
    globalThis.__focusLog = [];
    const origQuery = document.querySelector.bind(document);
    document.querySelector = sel => {
      if (sel === '.trophy-modal-close') return { focus() { globalThis.__focusLog.push('close'); } };
      if (sel === '[data-trophy-inspect="correct-100"]') return { focus() { globalThis.__focusLog.push('trigger:correct-100'); } };
      return origQuery(sel);
    };
  `);
  app.click({ action: 'trophy-close' });
  app.run('globalThis.__focusLog.length = 0;');
  app.click({ trophyInspect: 'correct-100' });
  assert.deepEqual(Array.from(app.get('globalThis.__focusLog')), ['close'], 'Öffnen fokussiert den Schließen-Button');
  app.click({ action: 'trophy-close' });
  assert.deepEqual(Array.from(app.get('globalThis.__focusLog')), ['close', 'trigger:correct-100'], 'Schließen stellt Fokus auf den Trophäen-Button zurück');
});
