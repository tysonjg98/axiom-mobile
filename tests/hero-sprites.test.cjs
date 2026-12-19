'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createApp, html, root } = require('./support/app-harness.cjs');

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'sprites', 'hero', 'spritesheet-manifest.json'), 'utf8'));
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'hero', 'animation-catalog.json'), 'utf8'));
const bossesManifest = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'bosses', 'bosses-manifest.json'), 'utf8'));
const weaponEffectsManifest = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'effects', 'weapons', 'weapon-effects-manifest.json'), 'utf8'));
const homeIdleManifest = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'hero', 'home-idle', 'home-idle-manifest.json'), 'utf8'));
const obstaclesManifest = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'obstacles', 'obstacles-manifest.json'), 'utf8'));
const backgroundsManifest = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'backgrounds', 'backgrounds-manifest.json'), 'utf8'));

function spriteEnv() {
  const context = {};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'pixel-assets.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'hero-sprites.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'pixel-renderer.js'), 'utf8'), context);
  return { context, sprites: context.AxiomHeroSprites, renderer: context.AxiomPixelGame };
}

test('manifest and catalog reference existing PNG files and every sw.js asset exists on disk', () => {
  const swText = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const assetsList = JSON.parse(swText.match(/const ASSETS=(\[[\s\S]*?\]);/)[1]);
  assert.ok(assetsList.includes('./game/hero-sprites.js'));
  assert.ok(assetsList.includes('./assets/hero/animation-catalog.json'));
  assert.ok(assetsList.includes('./assets/sprites/hero/spritesheet-manifest.json'));
  assert.match(swText, /cache:'reload'/, 'Service Worker umgeht beim Precache den HTTP-Browser-Cache');

  assert.equal(manifest.complete, true, 'spritesheet-manifest.json ist vollständig');
  assert.equal(catalog.generationStatus?.complete, true, 'animation-catalog.json ist vollständig');
  for (const rel of assetsList) {
    const full = path.join(root, rel.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(full), `Service-Worker-Asset fehlt auf der Festplatte: ${rel}`);
  }
  // Ensure all core hero catalog entries (base, correct, wrong, results) and all manifest tier entries exist on disk and are precached in sw.js
  const coreCatalogEntries = catalog.animations.filter(entry => ['base', 'correct', 'wrong', 'results'].includes(entry.category));
  assert.equal(coreCatalogEntries.length, 16, 'alle 16 Basis-/Quiz-/Ergebnis-Animationen sind im Katalog enthalten');
  for (const entry of coreCatalogEntries) {
    const rel = './' + entry.file.replace(/^\.\//, '');
    assert.ok(fs.existsSync(path.join(root, entry.file)), `Katalog-PNG fehlt: ${entry.file}`);
    assert.ok(assetsList.includes(rel), `Katalog-PNG fehlt in sw.js: ${rel}`);
  }
  let tierPngCount = 0;
  for (const [tierId, tier] of Object.entries(manifest.tiers)) {
    for (const [animId, entry] of Object.entries(tier.animations || {})) {
      tierPngCount++;
      const rel = `./assets/sprites/hero/${entry.file}`;
      assert.ok(fs.existsSync(path.join(root, 'assets', 'sprites', 'hero', entry.file)), `${tierId}/${animId} PNG fehlt`);
      assert.ok(assetsList.includes(rel), `${tierId}/${animId} PNG fehlt in sw.js: ${rel}`);
    }
  }
  assert.equal(tierPngCount, 41, 'alle 41 Evolutionstufen-PNGs (lv1–lv10 inkl. walk, run & sprint) sind im Manifest und in sw.js');
  assert.ok(assetsList.includes('./assets/bosses/bosses-manifest.json'), 'bosses-manifest.json in sw.js');
  let bossPngCount = 0;
  for (const [bossId, boss] of Object.entries(bossesManifest.bosses)) {
    for (const [animId, entry] of Object.entries(boss.animations || {})) {
      bossPngCount++;
      const rel = './' + entry.file.replace(/^\.\//, '');
      assert.ok(fs.existsSync(path.join(root, entry.file)), `Boss-PNG fehlt: ${bossId}/${animId}`);
      assert.ok(assetsList.includes(rel), `Boss-PNG fehlt in sw.js: ${rel}`);
    }
  }
  assert.equal(bossPngCount, 18, 'alle 18 Boss-PNGs (3 Bosse × 6 Animationen) sind vorhanden und in sw.js');
  assert.ok(assetsList.includes('./assets/effects/weapons/weapon-effects-manifest.json'), 'weapon-effects-manifest.json in sw.js');
  let weaponEffectCount = 0;
  for (const [effectId, entry] of Object.entries(weaponEffectsManifest.effects || {})) {
    weaponEffectCount++;
    const rel = './' + entry.file.replace(/^\.\//, '');
    assert.ok(fs.existsSync(path.join(root, entry.file)), `Waffen-Effekt-PNG fehlt: ${effectId}`);
    assert.ok(assetsList.includes(rel), `Waffen-Effekt-PNG fehlt in sw.js: ${rel}`);
  }
  assert.equal(weaponEffectCount, 5, 'alle 5 Waffen-Spezialangriff-PNGs (4 Waffen + Fallback) sind vorhanden und in sw.js');
  assert.ok(assetsList.includes('./assets/hero/home-idle/home-idle-manifest.json'), 'home-idle-manifest.json in sw.js');
  let homeIdleCount = 0;
  for (const [animId, entry] of Object.entries(homeIdleManifest.animations || {})) {
    homeIdleCount++;
    const rel = './' + entry.file.replace(/^\.\//, '');
    assert.ok(fs.existsSync(path.join(root, entry.file)), `Home-Idle-PNG fehlt: ${animId}`);
    assert.ok(assetsList.includes(rel), `Home-Idle-PNG fehlt in sw.js: ${rel}`);
  }
  assert.equal(homeIdleCount, 5, 'alle 5 Hero-Home-Idle-PNGs sind vorhanden und in sw.js');
  const buildScript = fs.readFileSync(path.join(root, 'scripts', 'build_public_site.py'), 'utf8');
  assert.match(buildScript, /APP_DIRECTORIES = \("game", "examples", "schemas", "assets"\)/);
  assert.match(buildScript, /bosses-manifest\.json/);
  assert.match(buildScript, /weapon-effects-manifest\.json/);
  assert.match(buildScript, /home-idle-manifest\.json/);
  assert.match(html, /<script src="game\/hero-sprites\.js"><\/script>/);
});

test('level tiers and fallback chains resolve lv1..lv10 cleanly without errors', () => {
  const { sprites } = spriteEnv();
  sprites.loadData(manifest, catalog);
  assert.equal(sprites.tierForLevel(1), 'lv1');
  assert.equal(sprites.tierForLevel(2), 'lv1');
  assert.equal(sprites.tierForLevel(3), 'lv3');
  assert.equal(sprites.tierForLevel(5), 'lv5');
  assert.equal(sprites.tierForLevel(7), 'lv7');
  assert.equal(sprites.tierForLevel(10), 'lv10');
  assert.equal(sprites.tierForLevel(25), 'lv10');

  // All 5 tiers (lv1, lv3, lv5, lv7, lv10) resolve idle, attack, special, hit and victory directly.
  // Level 1 uses lv1 walk/from-idle & catalog animations; evolved tiers (lv3–lv10) stay in their own tier instead of downgrading to lv1.
  for (const [lvl, expectedTier] of [[1, 'lv1'], [3, 'lv3'], [5, 'lv5'], [7, 'lv7'], [10, 'lv10'], [20, 'lv10']]) {
    for (const animId of ['idle', 'attack', 'special', 'hit', 'victory']) {
      const spec = sprites.resolveAnimation(animId, { level: lvl });
      assert.equal(spec.tier, expectedTier, `Level ${lvl} ${animId} nutzt ${expectedTier}`);
    }
    assert.equal(sprites.resolveAnimation('walk', { level: lvl }).tier, expectedTier);
    if (expectedTier === 'lv1') {
      assert.equal(sprites.resolveAnimation('from-idle', { level: lvl }).src, './assets/hero/walk/from-idle.png');
    } else {
      assert.equal(sprites.resolveAnimation('from-idle', { level: lvl }).tier, expectedTier);
    }
  }
  assert.equal(sprites.tierMeta(10).title, 'Axiom-Souveränin');

  // Level 1 catalog reactions and results resolve to assets/hero/*
  const slashLv1 = sprites.resolveAnimation('correct-sword-slash', { level: 1 });
  assert.equal(slashLv1.src, './assets/hero/correct/correct-sword-slash.png');
  assert.equal(slashLv1.anchorX, 52);
  assert.equal(slashLv1.anchorY, 76);

  const rise = sprites.resolveAnimation('result-rise-again', { level: 1 });
  assert.equal(rise.src, './assets/hero/results/result-rise-again.png');
  assert.equal(rise.returnTo, 'idle');

  // Level 7 Hero keeps lv7 tier sprites throughout Quiz (start, correct, wrong, results) with repeatCounts intact
  assert.equal(sprites.resolveAnimation('from-idle', { level: 7 }).src, './assets/sprites/hero/lv7/idle.png');
  assert.equal(sprites.resolveAnimation('walk', { level: 7 }).src, './assets/sprites/hero/lv7/walk.png');
  const slashLv7 = sprites.resolveAnimation('correct-sword-slash', { level: 7 });
  assert.equal(slashLv7.tier, 'lv7');
  assert.equal(slashLv7.src, './assets/sprites/hero/lv7/attack.png');
  assert.equal(slashLv7.repeatCount, 3);
  const magicLv7 = sprites.resolveAnimation('correct-magic-cast', { level: 7 });
  assert.equal(magicLv7.src, './assets/sprites/hero/lv7/special.png');
  assert.equal(magicLv7.repeatCount, 3);
  for (const wrongId of sprites.WRONG_ANIMATIONS) {
    const wSpec = sprites.resolveAnimation(wrongId, { level: 7 });
    assert.equal(wSpec.tier, 'lv7', `Level 7 ${wrongId} bleibt auf lv7`);
    assert.equal(wSpec.src, './assets/sprites/hero/lv7/hit.png');
    assert.equal(wSpec.repeatCount, 3);
  }
  const winLv7 = sprites.resolveAnimation('result-legendary-victory', { level: 7 });
  assert.equal(winLv7.tier, 'lv7');
  assert.equal(winLv7.src, './assets/sprites/hero/lv7/victory.png');
  assert.equal(winLv7.repeatCount, 5);
  assert.equal(sprites.resolveAnimation('result-rise-again', { level: 7 }).src, './assets/sprites/hero/lv7/idle.png');

  // Failed image automatically falls back to lower tier, and then to null (procedural fallback)
  class FailingTopTierImage {
    set src(value) {
      this._src = value;
      if (value.includes('/lv10/')) {
        this.complete = true;
        this.naturalWidth = 0;
        this.onerror?.();
      } else {
        this.complete = true;
        this.naturalWidth = 384;
        this.onload?.();
      }
    }
    get src() { return this._src; }
  }
  const recovered = sprites.resolveAnimation('idle', { level: 10, requireLoaded: true, ImageCtor: FailingTopTierImage });
  assert.equal(recovered.tier, 'lv7', 'defektes lv10-Bild fällt sauber auf lv7 zurück');
});

test('multi-row walk grid, custom frameOrder, one-shot transitions and reduced motion work accurately', () => {
  const { sprites } = spriteEnv();
  sprites.loadData(manifest, catalog);
  const walk = sprites.resolveAnimation('walk', { level: 1 });
  assert.equal(walk.cols, 4);
  assert.equal(walk.rows, 6);
  const frame0 = sprites.sampleFrame(walk, 0, true);
  const frame5 = sprites.sampleFrame(walk, 320, true); // ~5 frames at 16 fps -> row 1, col 1
  assert.equal(frame0.sx, 0);
  assert.equal(frame0.sy, 0);
  assert.equal(frame5.frameIndex, 5);
  assert.equal(frame5.sx, 45);
  assert.equal(frame5.sy, 58);

  const fromIdle = sprites.resolveAnimation('from-idle', { level: 1 });
  const doneFromIdle = sprites.sampleFrame(fromIdle, 250, true);
  assert.equal(doneFromIdle.finished, true);
  assert.equal(doneFromIdle.returnTo, 'walk');

  const powerUp = sprites.resolveAnimation('correct-power-up', { level: 1 });
  assert.equal(powerUp.repeatCount, 3, 'Reaktionsanimationen laufen standardmäßig 3× durch');
  const staticPose = sprites.sampleFrame(powerUp, 500, false);
  assert.equal(staticPose.finished, false, 'reduzierte Bewegung zeigt eine ruhige statische Pose');
  assert.equal(sprites.sampleFrame(powerUp, 500, true).finished, false, 'Durchlauf 1 läuft noch');
  const cycle2 = sprites.sampleFrame(powerUp, 1500, true);
  assert.equal(cycle2.finished, false, 'Durchlauf 2 läuft noch');
  assert.equal(cycle2.cycle, 1);
  const cycle3 = sprites.sampleFrame(powerUp, 2500, true);
  assert.equal(cycle3.finished, false, 'Durchlauf 3 läuft noch');
  assert.equal(cycle3.cycle, 2);
  const finishedPowerUp = sprites.sampleFrame(powerUp, 3100, true);
  assert.equal(finishedPowerUp.finished, true, 'erst nach 3 vollständigen Durchläufen beendet');
  assert.equal(finishedPowerUp.returnTo, 'idle');

  const wrongStumble = sprites.resolveAnimation('wrong-stumble', { level: 1 });
  assert.equal(wrongStumble.repeatCount, 3, 'auch falsche Reaktionen laufen 3× durch');
  assert.equal(sprites.sampleFrame(wrongStumble, wrongStumble.durationMs * 2, true).finished, false);
  assert.equal(sprites.sampleFrame(wrongStumble, wrongStumble.durationMs * 3 + 50, true).finished, true);

  for (const resultId of Object.values(sprites.RESULT_ANIMATIONS)) {
    const resSpec = sprites.resolveAnimation(resultId, { level: 1 });
    assert.equal(resSpec.repeatCount, 5, `${resultId} läuft standardmäßig 5× durch`);
    assert.equal(sprites.sampleFrame(resSpec, resSpec.durationMs * 4, true).finished, false, `${resultId} läuft im 5. Durchlauf noch`);
    const resDone = sprites.sampleFrame(resSpec, resSpec.durationMs * 5 + 100, true);
    assert.equal(resDone.finished, true, `${resultId} endet nach 5 vollständigen Durchläufen`);
    assert.equal(resDone.returnTo, 'idle');
    assert.equal(sprites.sampleFrame(resSpec, resSpec.durationMs * 2, false).finished, false, `${resultId} bleibt bei reduzierter Bewegung statisch`);
  }
});

test('quiz reaction and result selectors cover correct, wrong and score bands deterministically', () => {
  const { sprites } = spriteEnv();
  const seenCorrect = new Set();
  for (let i = 0; i < 10; i++) seenCorrect.add(sprites.pickQuizReaction({ correct: true, category: 'Definition', combo: 1, seed: i }));
  assert.equal(seenCorrect.size, sprites.CORRECT_ANIMATIONS.length);
  assert.equal(sprites.pickQuizReaction({ correct: true, kind: 'levelup' }), 'correct-energy-burst');
  assert.equal(sprites.pickQuizReaction({ correct: true, kind: 'comeback' }), 'correct-power-up');

  const seenWrong = new Set();
  for (let i = 0; i < 10; i++) seenWrong.add(sprites.pickQuizReaction({ correct: false, category: 'Definition', seed: i }));
  assert.equal(seenWrong.size, sprites.WRONG_ANIMATIONS.length);
  assert.equal(sprites.pickQuizReaction({ correct: false, category: 'Beweisidee', seed: 0 }), 'wrong-failed-magic');

  assert.equal(sprites.pickQuizResult({ correct: 10, total: 10 }), 'result-legendary-victory');
  assert.equal(sprites.pickQuizResult({ correct: 7, total: 10 }), 'result-heroic-victory');
  assert.equal(sprites.pickQuizResult({ correct: 3, total: 10 }), 'result-rise-again');
});

test('pixel renderer draws loaded hero sprites with pixel-sharp anchor flipping and falls back offline', () => {
  const { context, sprites, renderer } = spriteEnv();
  sprites.loadData(manifest, catalog);
  const calls = [];
  const ctx = {
    clearRect() {},
    fillRect(...a) { calls.push(['fill', ...a]); },
    drawImage(...a) { calls.push(['image', ...a]); },
    save() {}, restore() {},
    translate(...a) { calls.push(['translate', ...a]); },
    scale(...a) { calls.push(['scale', ...a]); },
    globalAlpha: 1, fillStyle: '', imageSmoothingEnabled: true
  };
  const canvas = { width: 320, height: 180, style: {}, getContext: () => ctx, hasAttribute: () => true, setAttribute() {} };

  // Without Image constructor -> clean procedural fallback, no crash
  renderer.draw(canvas, { scene: 'quiz', world: 'frostpeak', level: 5, stage: 1, quizAnim: { id: 'from-idle', startedAt: 0 }, animate: false }, 0);
  assert.equal(calls.filter(c => c[0] === 'image').length, 0);
  assert.ok(calls.filter(c => c[0] === 'fill').length > 200);

  // With loaded images -> crisp flipped sprite sheet rendering on hero, quiz and arena scenes
  class ReadyImage {
    set src(value) { this._src = value; this.complete = true; this.naturalWidth = 512; this.onload?.(); }
    get src() { return this._src; }
  }
  context.Image = ReadyImage;
  try {
    sprites.preloadQuizAnimations();
    assert.ok(sprites.state().cachedImages >= 13, 'preloadQuizAnimations lädt alle 13 Quiz-Reaktionen und Ergebnisse vor');
    for (const sceneOpts of [
      { scene: 'hero', world: 'ruins', level: 7, stage: 2, sceneEffect: 'idle', animate: true },
      { scene: 'quiz', world: 'frostpeak', level: 3, stage: 0, quizAnim: { id: 'correct-magic-cast', startedAt: Date.now() }, animate: true },
      { scene: 'arena', world: 'moonarchive', boss: 'mothscribe', level: 10, stage: 2, action: { side: 'hero', kind: 'special', at: Date.now() }, animate: true },
      { scene: 'arena', world: 'moonarchive', boss: 'mothscribe', level: 10, stage: 2, action: { side: 'boss', kind: 'attack', at: Date.now() }, animate: true },
      { scene: 'arena', world: 'moonarchive', boss: 'mothscribe', level: 10, stage: 2, outcome: 'hero', animate: true },
      { scene: 'story', world: 'ruins', backgroundId: 'ruins-gate', cast: [{ characterId: 'hero', side: 'left' }, { characterId: 'archivist', side: 'right' }], level: 7, stage: 2, storyAnim: { id: 'walk', startedAt: Date.now(), walkDurationMs: 1200 }, animate: true },
      { scene: 'story', world: 'ruins', backgroundId: 'ruins-gate', cast: [{ characterId: 'hero', side: 'left' }], level: 7, stage: 2, storyAnim: { id: 'correct-magic-cast', startedAt: Date.now(), repeatCount: 3 }, animate: true },
      { scene: 'story', world: 'ruins', backgroundId: 'ruins-gate', cast: [{ characterId: 'hero', side: 'left' }], level: 7, stage: 2, storyAnim: { id: 'result-heroic-victory', startedAt: Date.now(), repeatCount: 1 }, animate: true },
      { scene: 'map', world: 'emberfoundry', level: 5, stage: 1, mapNodes: [{ progress: 0.5, complete: false, active: true }], animate: true }
    ]) {
      calls.length = 0;
      renderer.draw(canvas, sceneOpts, 100);
      assert.equal(calls.filter(c => c[0] === 'image').length, 1, `scene ${sceneOpts.scene} draws sprite sheet`);
      assert.ok(calls.some(c => c[0] === 'scale' && c[1] === -1 && c[2] === 1), 'left-facing PNG is horizontally flipped to face right');
      assert.equal(ctx.imageSmoothingEnabled, false);
    }
    // Level 7 Quiz renders lv7 tier sprites across start, correct, wrong and result states
    const quizDrawn = [];
    const quizCtx = {
      clearRect() {}, fillRect() {},
      drawImage(img) { quizDrawn.push(img.src); },
      save() {}, restore() {}, translate() {}, scale() {},
      globalAlpha: 1, fillStyle: '', imageSmoothingEnabled: true
    };
    const quizCanvas = { width: 320, height: 180, style: {}, getContext: () => quizCtx, hasAttribute: () => true, setAttribute() {} };
    sprites.preloadQuizAnimations(7);
    for (const [animId, expectedPart] of [
      ['from-idle', '/lv7/idle.png'],
      ['correct-sword-slash', '/lv7/attack.png'],
      ['wrong-confused', '/lv7/hit.png'],
      ['result-heroic-victory', '/lv7/victory.png']
    ]) {
      quizDrawn.length = 0;
      renderer.draw(quizCanvas, { scene: 'quiz', world: 'frostpeak', level: 7, stage: 1, quizAnim: { id: animId, startedAt: Date.now() }, animate: true }, 100);
      assert.equal(quizDrawn.length, 1);
      assert.ok(quizDrawn[0].includes(expectedPart), `Level-7-Quiz (${animId}) zeichnet ${expectedPart}, nicht ${quizDrawn[0]}`);
    }
  } finally {
    delete context.Image;
  }
});

test('running quiz displays Hero scene, reacts to right and wrong answers, and shows result animation', () => {
  const app = createApp();
  app.click({ tab: 'learn' });
  app.click({ action: 'newquiz' });
  app.run('selection.count=2;availability()');
  app.click({ action: 'start' });
  assert.match(app.markup(), /id="quiz-hero-canvas"/);
  assert.match(app.markup(), /class="quiz-hero-stage is-sticky"/, 'RPG-Fenster im Quiz bleibt beim Runterscrollen oben sichtbar');
  assert.match(app.markup(), /data-quiz-anim="from-idle"/);
  assert.match(html, /\.quiz-hero-stage\.is-sticky\{[^}]*position:sticky/);

  // Answer question 1 correctly
  const q1 = app.get('quizQuestion(session.ids[0])');
  for (const idx of q1.correct) app.click({ option: String(idx) });
  app.click({ action: 'submit' });
  const anim1 = app.get('session.quizAnim.id');
  assert.match(anim1, /^correct-/, 'richtige Antwort löst correct-Animation aus');
  assert.equal(app.get('session.quizAnim.repeatCount'), 3, 'richtige Reaktion läuft 3× durch');
  assert.match(app.markup(), new RegExp(`data-quiz-anim="${anim1}"`));

  // Advance to question 2 -> resets to walk/from-idle
  app.click({ action: 'next' });
  assert.equal(app.get('session.quizAnim.id'), 'from-idle');

  // Answer question 2 wrongly
  const q2 = app.get('quizQuestion(session.ids[1])');
  const wrongIdx = q2.options.findIndex((_, i) => !q2.correct.includes(i));
  app.click({ option: String(wrongIdx) });
  app.click({ action: 'submit' });
  const anim2 = app.get('session.quizAnim.id');
  assert.match(anim2, /^wrong-/, 'falsche Antwort löst wrong-Animation aus');
  assert.equal(app.get('session.quizAnim.repeatCount'), 3, 'falsche Reaktion läuft 3× durch');
  assert.match(app.markup(), new RegExp(`data-quiz-anim="${anim2}"`));

  // Finish quiz -> result animation (1/2 = 50% -> result-rise-again, non-sticky result frame)
  app.click({ action: 'next' });
  assert.match(app.markup(), /id="quiz-hero-canvas"/);
  assert.match(app.markup(), /class="quiz-hero-stage is-result"/);
  assert.match(app.markup(), /data-quiz-anim="result-rise-again"/);
});

test('story reader animates Hero on scene transitions (walk), comprehension answers (3x correct/wrong) and completion (victory)', () => {
  const storyExample = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'axiom-story-example.json'), 'utf8'));
  const app = createApp();
  app.context.__story = storyExample;
  app.run('state.stories=AxiomStorySystem.importDocument(__story,state.stories).stories;save(state,true)');
  const storyId = storyExample.id;
  app.run(`openStory(${JSON.stringify(storyId)})`);
  assert.equal(app.get('storyAnim.id'), 'walk', 'Szenenstart spielt kurzen Walk-In');
  assert.match(app.markup(), /data-story-anim="walk"/);
  assert.match(html, /\.story-canvas-frame\{[^}]*position:sticky/, 'Story-Canvas ist beim Scrollen oben fixiert');

  // Move to a scene with a comprehension question
  const qSceneIdx = storyExample.scenes.findIndex(s => Array.isArray(s.questions) && s.questions.length > 0);
  assert.ok(qSceneIdx >= 0, 'Beispielgeschichte enthält mindestens eine Verständnisfrage');
  for (let i = 0; i < qSceneIdx; i++) app.click({ action: 'story-next' });
  assert.equal(app.get('storyAnim.id'), 'walk', 'Szenenwechsel spielt kurzen Walk-In');

  // Answer story comprehension question wrongly -> wrong-* (3x loop)
  const q = storyExample.scenes[qSceneIdx].questions[0];
  const wrongOpt = q.options.findIndex((_, idx) => !q.correct.includes(idx));
  app.run(`storySelections[${JSON.stringify(q.id)}]=[${wrongOpt}];answerStoryQuestion(${JSON.stringify(q.id)})`);
  const wrongAnim = app.get('storyAnim.id');
  assert.match(wrongAnim, /^wrong-/, 'falsche Story-Antwort löst wrong-Animation aus');
  assert.equal(app.get('storyAnim.repeatCount'), 3);
  assert.match(app.markup(), new RegExp(`data-story-anim="${wrongAnim}"`));

  // Retry & answer correctly -> correct-* (3x loop)
  app.run(`storySelections[${JSON.stringify(q.id)}]=${JSON.stringify(q.correct)};answerStoryQuestion(${JSON.stringify(q.id)})`);
  const rightAnim = app.get('storyAnim.id');
  assert.match(rightAnim, /^correct-/, 'richtige Story-Antwort löst correct-Animation aus');
  assert.equal(app.get('storyAnim.repeatCount'), 3);
  assert.match(app.markup(), new RegExp(`data-story-anim="${rightAnim}"`));

  // Advance to last scene and complete story -> result-heroic-victory
  for (let i = qSceneIdx; i < storyExample.scenes.length - 1; i++) app.click({ action: 'story-next' });
  app.click({ action: 'story-complete' });
  assert.equal(app.get('storyAnim.id'), 'result-heroic-victory');
  assert.match(app.markup(), /data-story-anim="result-heroic-victory"/);
});

test('boss sprite loader, combat choreography, defeat hold and procedural fallback work for all 3 bosses', () => {
  const { context, sprites, renderer } = spriteEnv();
  sprites.loadData(manifest, catalog, bossesManifest);

  for (const bossId of ['frostwarden', 'mothscribe', 'ironmonger']) {
    for (const animId of sprites.BOSS_ANIMATIONS) {
      const spec = sprites.resolveBossAnimation(bossId, animId);
      assert.ok(spec, `${bossId}/${animId} auflösbar`);
      assert.equal(spec.src, `./assets/bosses/${bossId}/${animId}.png`);
      assert.equal(spec.frameWidth, 128);
      assert.equal(spec.frameHeight, 112);
      assert.equal(spec.anchorX, 72);
      assert.equal(spec.anchorY, 104);
    }
    const defeatSpec = sprites.resolveBossAnimation(bossId, 'defeat');
    assert.equal(defeatSpec.returnTo, null, 'defeat hält die Endpose statt zurück in idle zu springen');
    const defeatDone = sprites.sampleFrame(defeatSpec, 2000, true);
    assert.equal(defeatDone.finished, true);
    assert.equal(defeatDone.step, defeatSpec.frameCount - 1);
    assert.equal(defeatDone.returnTo, null);
  }

  // Failed boss attack PNG cleanly falls back to boss idle PNG
  class FailingBossAttackImage {
    set src(value) {
      this._src = value;
      if (value.endsWith('/attack.png')) {
        this.complete = true;
        this.naturalWidth = 0;
        this.onerror?.();
      } else {
        this.complete = true;
        this.naturalWidth = 512;
        this.onload?.();
      }
    }
    get src() { return this._src; }
  }
  const bossFallback = sprites.resolveBossAnimation('frostwarden', 'attack', { requireLoaded: true, ImageCtor: FailingBossAttackImage });
  assert.equal(bossFallback.id, 'idle', 'defekte Boss-Angriffsgrafik fällt auf Boss-Idle zurück');

  // Arena renders BOTH Hero (flipped right) and Boss (facing left) with combat choreography & offline fallback
  const drawnImages = [];
  const ctx = {
    clearRect() {},
    fillRect() {},
    drawImage(img) { drawnImages.push(img.src); },
    save() {}, restore() {}, translate() {}, scale() {},
    globalAlpha: 1, fillStyle: '', imageSmoothingEnabled: true
  };
  const canvas = { width: 320, height: 180, style: {}, getContext: () => ctx, hasAttribute: () => true, setAttribute() {} };

  // Offline / no Image constructor on a fresh environment -> procedural fallback without crash
  const offlineEnv = spriteEnv();
  offlineEnv.sprites.loadData(manifest, catalog, bossesManifest);
  offlineEnv.renderer.draw(canvas, { scene: 'arena', world: 'frostpeak', boss: 'frostwarden', level: 5, stage: 1, action: { side: 'boss', kind: 'special', at: Date.now() }, animate: false }, 0);
  assert.equal(drawnImages.length, 0);

  class ReadyBossAndHeroImage {
    set src(value) { this._src = value; this.complete = true; this.naturalWidth = 512; this.onload?.(); }
    get src() { return this._src; }
  }
  const fresh = spriteEnv();
  fresh.sprites.loadData(manifest, catalog, bossesManifest);
  fresh.context.Image = ReadyBossAndHeroImage;
  try {
    fresh.sprites.preloadBoss('ironmonger');
    // 1. Hero attacks (strike phase @ +500ms) -> Hero plays attack, Boss reacts with hit
    drawnImages.length = 0;
    fresh.renderer.draw(canvas, { scene: 'arena', world: 'emberfoundry', boss: 'ironmonger', level: 10, stage: 2, action: { side: 'hero', kind: 'attack', at: Date.now() - 500 }, animate: true }, 50);
    assert.equal(drawnImages.length, 2);
    assert.ok(drawnImages.some(s => s.includes('/lv10/attack.png')));
    assert.ok(drawnImages.some(s => s.includes('/ironmonger/hit.png')));

    // 2. Boss special attacks (strike phase @ +500ms) -> Boss plays special, Hero reacts with hit
    drawnImages.length = 0;
    fresh.renderer.draw(canvas, { scene: 'arena', world: 'emberfoundry', boss: 'ironmonger', level: 10, stage: 2, action: { side: 'boss', kind: 'special', at: Date.now() - 500 }, animate: true }, 50);
    assert.equal(drawnImages.length, 2);
    assert.ok(drawnImages.some(s => s.includes('/lv10/hit.png')));
    assert.ok(drawnImages.some(s => s.includes('/ironmonger/special.png')));

    // 3. Hero wrong answer (hero hit, strike phase @ +500ms) -> Boss strikes with attack, Hero plays hit
    drawnImages.length = 0;
    fresh.renderer.draw(canvas, { scene: 'arena', world: 'emberfoundry', boss: 'ironmonger', level: 10, stage: 2, action: { side: 'hero', kind: 'hit', at: Date.now() - 500 }, animate: true }, 50);
    assert.equal(drawnImages.length, 2);
    assert.ok(drawnImages.some(s => s.includes('/lv10/hit.png')));
    assert.ok(drawnImages.some(s => s.includes('/ironmonger/attack.png')));

    // 4. Hero wins -> Hero plays victory, Boss plays defeat
    drawnImages.length = 0;
    fresh.renderer.draw(canvas, { scene: 'arena', world: 'emberfoundry', boss: 'ironmonger', level: 10, stage: 2, outcome: 'hero', animate: true }, 50);
    assert.equal(drawnImages.length, 2);
    assert.ok(drawnImages.some(s => s.includes('/lv10/victory.png')));
    assert.ok(drawnImages.some(s => s.includes('/ironmonger/defeat.png')));

    // 5. Reduced motion -> static poses rendered cleanly without crash
    drawnImages.length = 0;
    fresh.renderer.draw(canvas, { scene: 'arena', world: 'emberfoundry', boss: 'ironmonger', level: 10, stage: 2, outcome: 'hero', animate: false }, 0);
    assert.equal(drawnImages.length, 2);
  } finally {
    delete fresh.context.Image;
  }
});

test('weapon-specific special attack VFX resolve for every shop weapon, render in arena strike phase, and fall back safely', () => {
  const rpgCtx = {};
  vm.createContext(rpgCtx);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'hero-rpg.js'), 'utf8'), rpgCtx);
  const weapons = rpgCtx.AxiomHeroRpg.itemsByCategory('weapon');
  for (const legacyId of ['blade-standard', 'blade-crystal', 'blade-ember', 'blade-astral']) {
    assert.ok(weapons.some(w => w.id === legacyId), `bestehende Klinge ${legacyId} bleibt im Katalog`);
  }

  const { context, sprites, renderer } = spriteEnv();
  sprites.loadData(manifest, catalog, bossesManifest, weaponEffectsManifest);
  assert.equal(sprites.state().hasWeaponEffectsManifest, true);

  for (const id of ['blade-standard', 'blade-crystal', 'blade-ember', 'blade-astral']) {
    const spec = sprites.resolveWeaponEffect(id);
    assert.ok(spec, `Effekt für ${id} auflösbar`);
    assert.equal(spec.id, id);
    assert.equal(spec.src, `./assets/effects/weapons/${id}.png`);
    assert.equal(spec.frameWidth, 96);
    assert.equal(spec.frameHeight, 72);
    assert.equal(spec.frameCount, 6);
  }

  // Unknown weapon cleanly falls back to default effect sprite
  const unknownSpec = sprites.resolveWeaponEffect('blade-future-unlisted');
  assert.equal(unknownSpec.id, 'default');
  assert.equal(unknownSpec.src, './assets/effects/weapons/default.png');

  // Failed weapon PNG falls back to default PNG
  class FailingEmberImage {
    set src(value) {
      this._src = value;
      if (value.endsWith('/blade-ember.png')) {
        this.complete = true; this.naturalWidth = 0; this.onerror?.();
      } else {
        this.complete = true; this.naturalWidth = 576; this.onload?.();
      }
    }
    get src() { return this._src; }
  }
  const recovered = sprites.resolveWeaponEffect('blade-ember', { requireLoaded: true, ImageCtor: FailingEmberImage });
  assert.equal(recovered.id, 'default', 'defektes Waffen-VFX fällt auf default.png zurück');

  // Arena renders equipped weapon special VFX on hero special strike & falls back cleanly offline
  const drawnImages = [];
  const ctx = {
    clearRect() {}, fillRect() {},
    drawImage(img) { drawnImages.push(img.src); },
    save() {}, restore() {}, translate() {}, scale() {},
    globalAlpha: 1, fillStyle: '', imageSmoothingEnabled: true
  };
  const canvas = { width: 320, height: 180, style: {}, getContext: () => ctx, hasAttribute: () => true, setAttribute() {} };

  // Offline / no Image constructor -> procedural fallback without crash
  const offlineEnv = spriteEnv();
  offlineEnv.sprites.loadData(manifest, catalog, bossesManifest, weaponEffectsManifest);
  offlineEnv.renderer.draw(canvas, { scene: 'arena', world: 'frostpeak', boss: 'frostwarden', level: 5, stage: 1, weaponId: 'blade-crystal', action: { side: 'hero', kind: 'special', weaponId: 'blade-crystal', at: Date.now() - 500 }, animate: true }, 50);
  assert.equal(drawnImages.length, 0);

  class ReadyAllImages {
    set src(value) { this._src = value; this.complete = true; this.naturalWidth = 576; this.onload?.(); }
    get src() { return this._src; }
  }
  const fresh = spriteEnv();
  fresh.sprites.loadData(manifest, catalog, bossesManifest, weaponEffectsManifest);
  fresh.context.Image = ReadyAllImages;
  try {
    for (const [weaponId, expectedFile] of [
      ['blade-standard', '/assets/effects/weapons/blade-standard.png'],
      ['blade-crystal', '/assets/effects/weapons/blade-crystal.png'],
      ['blade-ember', '/assets/effects/weapons/blade-ember.png'],
      ['blade-astral', '/assets/effects/weapons/blade-astral.png'],
      ['blade-unknown', '/assets/effects/weapons/default.png']
    ]) {
      drawnImages.length = 0;
      fresh.renderer.draw(canvas, {
        scene: 'arena', world: 'emberfoundry', boss: 'ironmonger', level: 10, stage: 2,
        weaponId,
        action: { side: 'hero', kind: 'special', weaponId, at: Date.now() - 500 },
        animate: true
      }, 50);
      assert.equal(drawnImages.length, 3, `Hero + Boss + Waffen-Spezial-VFX für ${weaponId}`);
      assert.ok(drawnImages.some(s => s.endsWith(expectedFile)), `erwartetes Effekt-Asset ${expectedFile} gezeichnet`);
    }
  } finally {
    delete fresh.context.Image;
  }

  // Live app integration: equipping blade-crystal and firing Special records weaponId on the battle action
  const app = createApp();
  app.run("state.rpg.inventory=[{id:'blade-crystal',qty:1}];state.rpg.loadout={weapon:'blade-crystal',title:''};save();");
  app.click({ tab: 'learn' });
  app.click({ action: 'world-map' });
  app.click({ action: 'battle-setup' });
  app.click({ action: 'battle-start' });
  app.run('state.battle.questions=state.battle.questions.filter(q=>q.correct.length===1).slice(0,2);state.battle.bossHp=200;state.battle.bossMaxHp=200;state.battle.special=100;save();render()');
  app.click({ action: 'battle-round' });
  app.click({ action: 'battle-special' });
  const q = app.get('state.battle.questions[0]');
  app.click({ battleAnswer: String(q.correct[0]) });
  assert.equal(app.get('state.battle.lastAction.kind'), 'special');
  assert.equal(app.get('state.battle.lastAction.weaponId'), 'blade-crystal');
});

test('Hero home-idle sprite sheets, randomized choreography, smooth return to base idle and animations:false guard work cleanly', () => {
  const { context, sprites, renderer } = spriteEnv();
  sprites.loadData(manifest, catalog, bossesManifest, weaponEffectsManifest, homeIdleManifest);
  assert.equal(sprites.state().hasHomeIdleManifest, true);

  for (const animId of sprites.HOME_IDLE_ANIMATIONS) {
    const spec = sprites.resolveHomeIdleAnimation(animId);
    assert.ok(spec, `Home-Idle-Animation ${animId} auflösbar`);
    assert.equal(spec.src, `./assets/hero/home-idle/${animId}.png`);
    assert.equal(spec.frameWidth, 96);
    assert.equal(spec.frameHeight, 96);
    assert.equal(spec.anchorX, 48);
    assert.equal(spec.anchorY, 84);
  }

  // Random picker never immediately repeats the last behavior
  for (const prev of renderer.HERO_HOME_BEHAVIORS) {
    for (let r = 0; r < 1; r += 0.17) {
      const next = renderer.pickNextHeroHomeBehavior(prev, () => r);
      assert.ok(renderer.HERO_HOME_BEHAVIORS.includes(next));
      assert.notEqual(next, prev, `keine direkte Wiederholung nach ${prev}`);
    }
  }

  // Walk-left moves smoothly left, pauses, walks back right, then settles cleanly at center
  const wOut = renderer.resolveHeroHomeChoreography({ behavior: 'walk-left', elapsedMs: 450, animate: true, sceneEffect: 'idle', time: 450 });
  assert.equal(wOut.homeAnimId, 'home-walk');
  assert.ok(wOut.offsetX < 0, 'walk-left bewegt Hero nach links');
  assert.equal(wOut.faceRight, false);
  assert.equal(wOut.finished, false);
  const wBack = renderer.resolveHeroHomeChoreography({ behavior: 'walk-left', elapsedMs: 1850, animate: true, sceneEffect: 'idle', time: 1850 });
  assert.equal(wBack.homeAnimId, 'home-walk');
  assert.equal(wBack.faceRight, true, 'auf dem Rückweg blickt Hero nach rechts');
  const wDone = renderer.resolveHeroHomeChoreography({ behavior: 'walk-left', elapsedMs: 3000, animate: true, sceneEffect: 'idle', time: 3000 });
  assert.equal(wDone.kind, 'idle');
  assert.equal(wDone.offsetX, 0);
  assert.equal(wDone.finished, true);

  // All 4 remaining behaviors resolve their dedicated home-idle sprite and return cleanly to idle
  for (const [behavior, expectedHomeAnim] of [
    ['sit-jump', 'home-sit-jump'],
    ['weapon-check', 'home-weapon-check'],
    ['look-around', 'home-look-around'],
    ['ready-pose', 'home-ready-pose']
  ]) {
    const mid = renderer.resolveHeroHomeChoreography({ behavior, elapsedMs: 450, animate: true, sceneEffect: 'idle', time: 450 });
    assert.equal(mid.homeAnimId, expectedHomeAnim);
    assert.equal(mid.finished, false);
    const done = renderer.resolveHeroHomeChoreography({ behavior, elapsedMs: 4000, animate: true, sceneEffect: 'idle', time: 4000 });
    assert.equal(done.kind, 'idle');
    assert.equal(done.finished, true);
  }

  // animations: false strictly keeps the Hero still in calm base idle
  const disabled = renderer.resolveHeroHomeChoreography({ behavior: 'walk-right', elapsedMs: 450, animate: false, sceneEffect: 'idle', time: 450 });
  assert.equal(disabled.kind, 'idle');
  assert.equal(disabled.homeAnimId, null);
  assert.equal(disabled.offsetX, 0);
  assert.equal(disabled.finished, true);

  // Canvas draws the dedicated home-idle sprite for lv1 when active, and falls back to base idle when animate:false
  const drawnImages = [];
  const ctx = {
    clearRect() {}, fillRect() {},
    drawImage(img) { drawnImages.push(img.src); },
    save() {}, restore() {}, translate() {}, scale() {},
    globalAlpha: 1, fillStyle: '', imageSmoothingEnabled: true
  };
  const canvas = { width: 320, height: 180, style: {}, getContext: () => ctx, hasAttribute: () => true, setAttribute() {} };

  class ReadyHomeImage {
    set src(value) { this._src = value; this.complete = true; this.naturalWidth = 768; this.onload?.(); }
    get src() { return this._src; }
  }
  context.Image = ReadyHomeImage;
  try {
    sprites.preloadHomeIdle();
    for (const [behavior, expectedFile] of [
      ['walk-right', '/assets/hero/home-idle/home-walk.png'],
      ['sit-jump', '/assets/hero/home-idle/home-sit-jump.png'],
      ['weapon-check', '/assets/hero/home-idle/home-weapon-check.png'],
      ['look-around', '/assets/hero/home-idle/home-look-around.png'],
      ['ready-pose', '/assets/hero/home-idle/home-ready-pose.png']
    ]) {
      drawnImages.length = 0;
      renderer.draw(canvas, {
        scene: 'hero', world: 'frostpeak', level: 1, stage: 0, sceneEffect: 'idle',
        animate: true, now: 500, homeBehavior: { kind: behavior, startedAt: 100 }
      }, 500);
      assert.equal(drawnImages.length, 1);
      assert.ok(drawnImages[0].endsWith(expectedFile), `Home-Idle ${behavior} zeichnet ${expectedFile}`);
    }

    // animate: false draws base idle instead of home-idle animation
    drawnImages.length = 0;
    renderer.draw(canvas, {
      scene: 'hero', world: 'frostpeak', level: 1, stage: 0, sceneEffect: 'idle',
      animate: false, now: 500, homeBehavior: { kind: 'sit-jump', startedAt: 100 }
    }, 500);
    assert.equal(drawnImages.length, 1);
    assert.ok(drawnImages[0].endsWith('/lv1/idle.png'), 'bei animate:false bleibt Basis-Idle aktiv');

    // Evolved tiers (e.g. Level 7) play real tier animations (walk, special, attack, victory) instead of freezing in idle
    sprites.preloadForLevel(7);
    for (const [behavior, elapsed, expectedFile] of [
      ['walk-left', 400, '/lv7/walk.png'],
      ['walk-right', 400, '/lv7/walk.png'],
      ['sit-jump', 350, '/lv7/special.png'],
      ['weapon-check', 350, '/lv7/attack.png'],
      ['look-around', 200, '/lv7/walk.png'],
      ['ready-pose', 350, '/lv7/victory.png']
    ]) {
      drawnImages.length = 0;
      renderer.draw(canvas, {
        scene: 'hero', world: 'frostpeak', level: 7, stage: 1, sceneEffect: 'idle',
        animate: true, now: 100 + elapsed, homeBehavior: { kind: behavior, startedAt: 100 }
      }, 100 + elapsed);
      assert.equal(drawnImages.length, 1);
      assert.ok(drawnImages[0].endsWith(expectedFile), `Level-7 Home-Idle ${behavior} zeichnet ${expectedFile}, nicht ${drawnImages[0]}`);
    }

    // Mounted Hero scene recovers from a tap/transition sceneEffect back to idle and triggers home-idle behaviors
    const rafQueue = [];
    let rafId = 1;
    context.requestAnimationFrame = fn => { rafQueue.push(fn); return rafId++; };
    context.cancelAnimationFrame = () => {};
    const stepRaf = ts => { const fn = rafQueue.shift(); if (fn) fn(ts); };
    const handle = renderer.mount(canvas, { scene: 'hero', world: 'frostpeak', level: 7, stage: 1, sceneEffect: 'combo', animate: true });
    drawnImages.length = 0;
    stepRaf(100); // starts combo effect at effectElapsed = 0 -> attack
    assert.ok(drawnImages[drawnImages.length - 1].endsWith('/lv7/attack.png'), 'Tap-Pose spielt ab Frame 0');
    stepRaf(1600); // >= effectDurationMs (1400ms) -> resets sceneEffect to idle and schedules next pause
    drawnImages.length = 0;
    stepRaf(6000); // well past maxPauseMs -> starts a randomized home-idle behavior on Level 7
    assert.ok(
      ['/lv7/walk.png', '/lv7/special.png', '/lv7/attack.png', '/lv7/victory.png'].some(suffix => drawnImages[drawnImages.length - 1].endsWith(suffix)),
      `nach Tap-Pose läuft Level-7 Home-Idle automatisch an (gezeichnet: ${drawnImages[drawnImages.length - 1]})`
    );
    handle.destroy();
  } finally {
    delete context.Image;
    delete context.requestAnimationFrame;
    delete context.cancelAnimationFrame;
  }
});

test('weapon animations, projectiles, fallbacks and quiz obstacles integrate cleanly in Quiz and Boss Arena', () => {
  const swText = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const assetsList = JSON.parse(swText.match(/const ASSETS=(\[[\s\S]*?\]);/)[1]);
  assert.ok(assetsList.includes('./assets/obstacles/obstacles-manifest.json'));

  const { context, sprites, renderer } = spriteEnv();
  sprites.loadData(manifest, catalog, bossesManifest, weaponEffectsManifest, homeIdleManifest, obstaclesManifest);
  assert.equal(sprites.state().hasObstaclesManifest, true);

  // 1. All 5 weapon animations + 2 projectiles resolve and are cached in sw.js
  for (const [weaponType, expectedId] of [
    ['sword', 'attack-sword-thrust'],
    ['axe', 'attack-axe-smash'],
    ['bow', 'attack-bow-shot'],
    ['boomerang', 'attack-boomerang-throw'],
    ['shield', 'action-shield-block']
  ]) {
    const spec = sprites.resolveWeaponAnimation(weaponType);
    assert.ok(spec, `Waffen-Animation für ${weaponType} auflösbar`);
    assert.equal(spec.id, expectedId);
    assert.ok(assetsList.includes(spec.src), `Waffen-PNG in sw.js: ${spec.src}`);
    assert.ok(fs.existsSync(path.join(root, spec.src.replace(/^\.\//, ''))), `Waffen-PNG existiert: ${spec.src}`);
  }
  for (const projId of ['projectile-arrow', 'projectile-boomerang-spin']) {
    const pSpec = sprites.resolveProjectile(projId);
    assert.ok(pSpec, `Projektil ${projId} auflösbar`);
    assert.ok(assetsList.includes(pSpec.src), `Projektil-PNG in sw.js: ${pSpec.src}`);
    assert.ok(fs.existsSync(path.join(root, pSpec.src.replace(/^\.\//, ''))), `Projektil-PNG existiert: ${pSpec.src}`);
  }

  // Weapon PNG failure falls back cleanly to existing Hero tier animation (attack / hit)
  class FailingWeaponImage {
    set src(value) {
      this._src = value;
      if (value.includes('/hero/weapons/')) {
        this.complete = true; this.naturalWidth = 0; this.onerror?.();
      } else {
        this.complete = true; this.naturalWidth = 512; this.onload?.();
      }
    }
    get src() { return this._src; }
  }
  const axeFallback = sprites.resolveWeaponAnimation('axe', { level: 7, requireLoaded: true, ImageCtor: FailingWeaponImage });
  assert.equal(axeFallback.tier, 'lv7');
  assert.equal(axeFallback.id, 'attack', 'defekte Waffen-Animation fällt sauber auf Hero-Attack zurück');
  const shieldFallback = sprites.resolveWeaponAnimation('shield', { level: 7, requireLoaded: true, ImageCtor: FailingWeaponImage });
  assert.equal(shieldFallback.tier, 'lv7');
  assert.equal(shieldFallback.id, 'hit', 'defekte Schild-Animation fällt sauber auf Hero-Hit zurück');

  // 2. All 4 obstacles x 5 states resolve, map to worlds and are cached in sw.js
  assert.equal(sprites.obstacleForWorld('frostpeak'), 'rune-stone');
  assert.equal(sprites.obstacleForWorld('ruins'), 'crystal-barrier');
  assert.equal(sprites.obstacleForWorld('emberfoundry'), 'magma-totem');
  assert.equal(sprites.obstacleForWorld('moonarchive'), 'arcane-gate');
  for (const obsId of sprites.OBSTACLE_IDS) {
    for (const animId of sprites.OBSTACLE_ANIMATIONS) {
      const spec = sprites.resolveObstacleAnimation(obsId, animId);
      assert.ok(spec, `Hindernis ${obsId}/${animId} auflösbar`);
      assert.ok(assetsList.includes(spec.src), `Hindernis-PNG in sw.js: ${spec.src}`);
      assert.ok(fs.existsSync(path.join(root, spec.src.replace(/^\.\//, ''))), `Hindernis-PNG existiert: ${spec.src}`);
    }
    assert.equal(sprites.resolveObstacleAnimation(obsId, 'smash').returnTo, 'cleared');
    assert.equal(sprites.resolveObstacleAnimation(obsId, 'bomb').returnTo, 'cleared');
    assert.equal(sprites.resolveObstacleAnimation(obsId, 'cleared').returnTo, null);
  }

  // 3. Quiz adventure choreography: open approach -> correct melee/ranged -> wrong lunge with/without shield -> reduced motion
  const openStart = renderer.resolveQuizAdventureChoreography({ animId: 'from-idle', elapsedMs: 0, obstacleId: 'rune-stone', weaponType: 'axe', animate: true, time: 0 });
  const openMid = renderer.resolveQuizAdventureChoreography({ animId: 'from-idle', elapsedMs: 1800, obstacleId: 'rune-stone', weaponType: 'axe', animate: true, time: 1800 });
  const openEnd = renderer.resolveQuizAdventureChoreography({ animId: 'from-idle', elapsedMs: 3600, obstacleId: 'rune-stone', weaponType: 'axe', animate: true, time: 3600 });
  assert.equal(openStart.obstacleVisible, true);
  assert.equal(openStart.obstacleAnim, 'idle');
  assert.ok(openStart.obstacleX > openMid.obstacleX && openMid.obstacleX > openEnd.obstacleX, 'Hindernis bewegt sich während from-idle kontinuierlich auf den Helden zu');
  assert.equal(openMid.heroAnim, 'walk', 'Hero geht nach from-idle flüssig in den walk-Loop über');
  assert.ok(openEnd.obstacleElapsed > openMid.obstacleElapsed, 'Hindernis-Frames laufen kontinuierlich weiter');

  const axeStrike = renderer.resolveQuizAdventureChoreography({ animId: 'correct-sword-slash', elapsedMs: 500, obstacleId: 'rune-stone', weaponType: 'axe', animate: true, time: 500 });
  assert.equal(axeStrike.mode, 'strike');
  assert.equal(axeStrike.useWeaponAnim, true);
  assert.equal(axeStrike.weaponAnimType, 'axe');
  assert.equal(axeStrike.obstacleAnim, 'smash');
  const axeContinue = renderer.resolveQuizAdventureChoreography({ animId: 'correct-sword-slash', elapsedMs: 4200, obstacleId: 'rune-stone', weaponType: 'axe', animate: true, time: 4200 });
  assert.equal(axeContinue.mode, 'continue');
  assert.equal(axeContinue.heroAnim, 'walk', 'nach Siegesfeier läuft der Hero flüssig weiter');
  assert.equal(axeContinue.walking, true);
  assert.ok(axeContinue.obstacleX < axeStrike.obstacleX, 'geklärtes Hindernis scrollt aus dem Weg');

  const bowShot = renderer.resolveQuizAdventureChoreography({ animId: 'correct-sword-slash', elapsedMs: 420, obstacleId: 'crystal-barrier', weaponType: 'bow', animate: true, time: 420 });
  assert.equal(bowShot.mode, 'ranged-attack');
  assert.equal(bowShot.weaponAnimType, 'bow');
  assert.equal(bowShot.projectile?.id, 'projectile-arrow');
  const bowContinue = renderer.resolveQuizAdventureChoreography({ animId: 'correct-sword-slash', elapsedMs: 4200, obstacleId: 'crystal-barrier', weaponType: 'bow', animate: true, time: 4200 });
  assert.equal(bowContinue.mode, 'continue');
  assert.equal(bowContinue.heroAnim, 'walk');

  const boomerangOut = renderer.resolveQuizAdventureChoreography({ animId: 'correct-sword-slash', elapsedMs: 400, obstacleId: 'magma-totem', weaponType: 'boomerang', animate: true, time: 400 });
  assert.equal(boomerangOut.projectile?.id, 'projectile-boomerang-spin');
  assert.equal(boomerangOut.projectile?.faceRight, true);
  const boomerangBack = renderer.resolveQuizAdventureChoreography({ animId: 'correct-sword-slash', elapsedMs: 820, obstacleId: 'magma-totem', weaponType: 'boomerang', animate: true, time: 820 });
  assert.equal(boomerangBack.projectile?.id, 'projectile-boomerang-spin');
  assert.equal(boomerangBack.projectile?.faceRight, false, 'Bumerang fliegt sichtbar zurück');
  assert.equal(boomerangBack.obstacleAnim, 'smash');

  const wrongStart = renderer.resolveQuizAdventureChoreography({ animId: 'wrong-stumble', elapsedMs: 40, obstacleId: 'arcane-gate', hasShield: true, animate: true, time: 40 });
  const wrongWithShield = renderer.resolveQuizAdventureChoreography({ animId: 'wrong-stumble', elapsedMs: 360, obstacleId: 'arcane-gate', hasShield: true, animate: true, time: 360 });
  const wrongAfterRebound = renderer.resolveQuizAdventureChoreography({ animId: 'wrong-stumble', elapsedMs: 1400, obstacleId: 'arcane-gate', hasShield: true, animate: true, time: 1400 });
  assert.ok(wrongWithShield.obstacleX < wrongStart.obstacleX, 'Hindernis rückt bei falscher Antwort sichtbar zum Helden vor');
  assert.ok(wrongWithShield.obstacleX <= renderer.QUIZ_ADVENTURE_TIMING.obstacleImpactX + 3, 'Hindernis erreicht Trefferposition am Helden');
  assert.equal(wrongWithShield.obstacleAnim, 'hit_hero');
  assert.equal(wrongWithShield.useWeaponAnim, true);
  assert.equal(wrongWithShield.weaponAnimType, 'shield');
  assert.ok(wrongAfterRebound.obstacleX > wrongWithShield.obstacleX, 'Hindernis prallt nach Treffer sauber zurück');
  assert.equal(wrongAfterRebound.obstacleAnim, 'idle', 'Hindernis läuft nach Treffer wieder im idle-Loop weiter');
  assert.equal(wrongAfterRebound.heroAnim, 'wrong-stumble', 'Hero geht nach Schildblock flüssig weiter');

  const wrongNoShield = renderer.resolveQuizAdventureChoreography({ animId: 'wrong-stumble', elapsedMs: 360, obstacleId: 'arcane-gate', hasShield: false, animate: true, time: 360 });
  assert.equal(wrongNoShield.obstacleAnim, 'hit_hero');
  assert.equal(wrongNoShield.useWeaponAnim, false);
  assert.equal(wrongNoShield.heroAnim, 'wrong-stumble');

  const reducedCorrect = renderer.resolveQuizAdventureChoreography({ animId: 'correct-sword-slash', obstacleId: 'rune-stone', weaponType: 'bow', animate: false });
  assert.equal(reducedCorrect.obstacleAnim, 'cleared');
  assert.equal(reducedCorrect.projectile, null);

  // Live mount() clock check: Date.now()-based quizAnim.startedAt must advance across rAF frames (never frozen at elapsed=0)
  const mountEnv = spriteEnv();
  mountEnv.sprites.loadData(manifest, catalog, bossesManifest, weaponEffectsManifest, homeIdleManifest, obstaclesManifest);
  const frameCalls = [];
  const mCtx = {
    clearRect() {}, fillRect() {},
    drawImage(img, sx, sy, sw, sh, dx) { frameCalls.push({ src: img.src, sx, dx }); },
    save() {}, restore() {}, translate() {}, scale() {},
    globalAlpha: 1, fillStyle: '', imageSmoothingEnabled: true
  };
  const mCanvas = { width: 320, height: 180, style: {}, getContext: () => mCtx, hasAttribute: () => true, setAttribute() {} };
  const mRaf = [];
  let mRafId = 1;
  mountEnv.context.requestAnimationFrame = fn => { mRaf.push(fn); return mRafId++; };
  mountEnv.context.cancelAnimationFrame = () => {};
  mountEnv.context.Image = class ReadyMountImg {
    set src(value) { this._src = value; this.complete = true; this.naturalWidth = 512; this.onload?.(); }
    get src() { return this._src; }
  };
  try {
    const startTs = Date.now() - 1600; // simulate 1.6s into open question
    const h = mountEnv.renderer.mount(mCanvas, {
      scene: 'quiz', world: 'frostpeak', level: 7, stage: 1,
      obstacleId: 'rune-stone', weaponType: 'axe', hasShield: false,
      quizAnim: { id: 'from-idle', startedAt: startTs }, animate: true
    });
    frameCalls.length = 0;
    const fn = mRaf.shift();
    if (fn) fn(120); // small performance.now() timestamp must NOT zero out Date.now() - startedAt
    assert.ok(frameCalls.some(c => c.src.endsWith('/lv7/axe-walk.png')), 'Live-mount() nutzt Date.now() für quizAnim.startedAt statt performance.now() und animiert lv7/axe-walk.png');
    const obsCall = frameCalls.find(c => c.src.endsWith('/assets/obstacles/rune-stone/idle.png'));
    assert.ok(obsCall && obsCall.dx < 250, `Hindernis ist bei 1,6s bereits sichtbar herangekommen (dx=${obsCall?.dx})`);
    h.destroy();
  } finally {
    delete mountEnv.context.Image;
    delete mountEnv.context.requestAnimationFrame;
    delete mountEnv.context.cancelAnimationFrame;
  }

  // 4. Boss Arena ranged bow attack & shield block choreography
  const arenaBow = renderer.resolveArenaChoreography({ action: { side: 'hero', kind: 'attack', weaponType: 'bow', at: 1000 }, elapsedMs: 420, animate: true, time: 420 });
  assert.equal(arenaBow.useWeaponAnim, true);
  assert.equal(arenaBow.weaponAnimType, 'bow');
  assert.equal(arenaBow.projectile?.id, 'projectile-arrow');

  const arenaShield = renderer.resolveArenaChoreography({ action: { side: 'boss', kind: 'attack', at: 1000 }, hasShield: true, elapsedMs: 550, animate: true, time: 550 });
  assert.equal(arenaShield.useWeaponAnim, true);
  assert.equal(arenaShield.weaponAnimType, 'shield');

  // 5. Canvas rendering draws obstacle + weapon + projectile PNGs on a fresh sprite env
  const fresh = spriteEnv();
  fresh.sprites.loadData(manifest, catalog, bossesManifest, weaponEffectsManifest, homeIdleManifest, obstaclesManifest);
  const drawn = [];
  const ctx = {
    clearRect() {}, fillRect() {},
    drawImage(img) { drawn.push(img.src); },
    save() {}, restore() {}, translate() {}, scale() {},
    globalAlpha: 1, fillStyle: '', imageSmoothingEnabled: true
  };
  const canvas = { width: 320, height: 180, style: {}, getContext: () => ctx, hasAttribute: () => true, setAttribute() {} };
  class ReadyWeaponObstacleImage {
    set src(value) { this._src = value; this.complete = true; this.naturalWidth = 512; this.onload?.(); }
    get src() { return this._src; }
  }
  fresh.context.Image = ReadyWeaponObstacleImage;
  try {
    drawn.length = 0;
    fresh.renderer.draw(canvas, {
      scene: 'quiz', world: 'frostpeak', level: 5, stage: 1,
      obstacleId: 'rune-stone', weaponType: 'bow', hasShield: false,
      quizAnim: { id: 'correct-sword-slash', startedAt: 100 }, now: 520, animate: true
    }, 520);
    assert.ok(drawn.some(s => s.endsWith('/assets/obstacles/rune-stone/idle.png')), 'Hindernis wird im Quiz gerendert');
    assert.ok(drawn.some(s => s.endsWith('/assets/hero/weapons/attack-bow-shot.png')), 'Bogen-Animation wird gerendert');
    assert.ok(drawn.some(s => s.endsWith('/assets/hero/weapons/projectile-arrow.png')), 'Pfeil-Projektil wird gerendert');

    drawn.length = 0;
    fresh.renderer.draw(canvas, {
      scene: 'quiz', world: 'moonarchive', level: 5, stage: 1,
      obstacleId: 'arcane-gate', weaponType: 'sword', hasShield: true,
      quizAnim: { id: 'wrong-confused', startedAt: 100 }, now: 400, animate: true
    }, 400);
    assert.ok(drawn.some(s => s.endsWith('/assets/obstacles/arcane-gate/hit_hero.png')), 'Hindernis spielt hit_hero bei Fehler');
    assert.ok(drawn.some(s => s.endsWith('/assets/hero/weapons/action-shield-block.png')), 'Schildblock wird bei ausgerüstetem Schild gerendert');
  } finally {
    delete fresh.context.Image;
  }

  // 6. Live app quiz stage exposes active obstacle data attribute
  const app = createApp();
  app.click({ tab: 'learn' });
  app.click({ action: 'newquiz' });
  app.click({ action: 'start' });
  assert.match(app.markup(), /data-quiz-obstacle="(rune-stone|crystal-barrier|magma-totem|arcane-gate)"/);
});

test('Mein Hero renders equipped weapon (sword, bow, axe, boomerang, staff) and shield in hand synchronously with idle breathing & walking', () => {
  const { context, sprites, renderer } = spriteEnv();
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'hero-rpg.js'), 'utf8'), context);
  sprites.loadData(manifest, catalog, bossesManifest, weaponEffectsManifest, homeIdleManifest, obstaclesManifest);

  // 1. Default starter blade keeps built-in sprite clean; special swords, bow, axe, boomerang & staff render in hand
  const stdPose = renderer.resolveHeroEquippedWeaponPose({ weaponId: 'blade-standard', weaponType: 'sword', drawCx: 160, foot: 144, time: 200, animate: true });
  assert.equal(stdPose.showWeapon, false, 'Standard-Startklinge wird nicht doppelt überlagert');

  for (const [weaponId, weaponType] of [
    ['sword-axiom', 'sword'],
    ['bow-hunter', 'bow'],
    ['axe-battle', 'axe'],
    ['boomerang-silver', 'boomerang'],
    ['staff-arcane', 'staff']
  ]) {
    const p0 = renderer.resolveHeroEquippedWeaponPose({ weaponId, weaponType, drawCx: 160, foot: 144, faceRight: true, time: 0, animate: true });
    const pPeak = renderer.resolveHeroEquippedWeaponPose({ weaponId, weaponType, drawCx: 160, foot: 144, faceRight: true, time: 225, animate: true });
    const pDip = renderer.resolveHeroEquippedWeaponPose({ weaponId, weaponType, drawCx: 160, foot: 144, faceRight: true, time: 675, animate: true });
    const pStill = renderer.resolveHeroEquippedWeaponPose({ weaponId, weaponType, drawCx: 160, foot: 144, faceRight: true, time: 225, animate: false });
    const pLeft = renderer.resolveHeroEquippedWeaponPose({ weaponId, weaponType, drawCx: 160, foot: 144, faceRight: false, time: 0, animate: true });

    assert.equal(p0.showWeapon, true, `${weaponId} (${weaponType}) wird in der Hand angezeigt`);
    assert.ok(p0.x > 160, 'bei Blick nach rechts sitzt die Waffe in der vorderen rechten Hand');
    assert.ok(pLeft.x < 160, 'bei Blick nach links spiegelt die Waffe sauber mit');
    assert.notEqual(pPeak.y, pDip.y, `${weaponType} bewegt sich synchron mit der Idle-Atmung`);
    assert.equal(pStill.bobY, 0, 'bei animate:false bleibt die Waffe ruhig ohne Bobbing');
  }

  // 2. Canvas draws actual pixel-art item PNGs for bow, axe, special sword & shield, and procedural pixel art for staff
  const drawnImages = [];
  let fillCount = 0;
  const ctx = {
    clearRect() {},
    fillRect() { fillCount++; },
    drawImage(img, sx, sy, sw, sh, dx, dy) { drawnImages.push({ src: img.src, dx, dy }); },
    save() {}, restore() {}, translate() {}, scale() {},
    globalAlpha: 1, fillStyle: '', imageSmoothingEnabled: true
  };
  const canvas = { width: 320, height: 180, style: {}, getContext: () => ctx, hasAttribute: () => true, setAttribute() {} };
  context.Image = class ReadyHeroGearImage {
    set src(value) { this._src = value; this.complete = true; this.naturalWidth = 512; this.onload?.(); }
    get src() { return this._src; }
  };
  try {
    // Native weapon-specific hero sprites (bow, axe, boomerang) replace the sword cleanly without double floating weapon overlay;
    // special swords (sword-axiom) & shields continue rendering their crisp item overlay cleanly.
    for (const [weaponId, weaponType, expectedNative] of [
      ['bow-hunter', 'bow', '/assets/sprites/hero/lv7/bow-idle.png'],
      ['axe-battle', 'axe', '/assets/sprites/hero/lv7/axe-idle.png'],
      ['boomerang-silver', 'boomerang', '/assets/sprites/hero/lv7/boomerang-idle.png']
    ]) {
      drawnImages.length = 0;
      renderer.draw(canvas, {
        scene: 'hero', world: 'frostpeak', level: 7, stage: 1,
        weaponId, weaponType, shieldId: 'shield-crystal', hasShield: true,
        sceneEffect: 'idle', animate: true
      }, 225);
      assert.ok(drawnImages.some(d => d.src.endsWith(expectedNative)), `${weaponId} nutzt direktes waffenspezifisches Hero-Sprite ${expectedNative}`);
      assert.ok(!drawnImages.some(d => d.src.endsWith('/assets/sprites/hero/lv7/idle.png')), `${weaponId} zeigt kein doppeltes Schwert-Sprite mehr`);
      assert.ok(!drawnImages.some(d => d.src.includes(`/assets/items/weapons/${weaponId}.png`)), `${weaponId} klebt kein doppeltes 32x32-Waffen-Overlay über das native Hero-Sprite`);
      assert.ok(drawnImages.some(d => d.src.endsWith('/assets/items/weapons/shield-crystal.png')), 'ausgerüsteter Schild wird weiterhin gezeichnet');
    }

    drawnImages.length = 0;
    renderer.draw(canvas, {
      scene: 'hero', world: 'frostpeak', level: 7, stage: 1,
      weaponId: 'sword-axiom', weaponType: 'sword', shieldId: 'shield-crystal', hasShield: true,
      sceneEffect: 'idle', animate: true
    }, 225);
    assert.ok(drawnImages.some(d => d.src.endsWith('/assets/items/weapons/sword-axiom.png')), 'sword-axiom zeichnet echtes Item-Icon');
    assert.ok(drawnImages.some(d => d.src.endsWith('/assets/items/weapons/shield-crystal.png')), 'ausgerüsteter Schild wird ebenfalls gezeichnet');

    // Staff draws clean procedural pixel staff without crashing even without a dedicated staff PNG
    drawnImages.length = 0;
    fillCount = 0;
    renderer.draw(canvas, { scene: 'hero', world: 'moonarchive', level: 7, stage: 1, weaponId: 'staff-arcane', weaponType: 'staff', sceneEffect: 'idle', animate: true }, 225);
    const staffFills = fillCount;
    fillCount = 0;
    renderer.draw(canvas, { scene: 'hero', world: 'moonarchive', level: 7, stage: 1, weaponId: 'blade-standard', weaponType: 'sword', sceneEffect: 'idle', animate: true }, 225);
    assert.ok(staffFills > fillCount, 'Stab (staff) rendert eigenes Pixel-Art-Waffen-Overlay');
  } finally {
    delete context.Image;
  }

  // 3. Live heroPage() passes equipped weaponId, weaponType, shieldId & hasShield through AxiomHeroHome.renderPage to mount()
  const app = createApp();
  app.run(`
    state.rpg.inventory = [{ id: 'bow-hunter', qty: 1 }, { id: 'shield-iron', qty: 1 }];
    state.rpg.loadout = { weapon: 'bow-hunter', offhand: 'shield-iron', head: '', body: '', cloak: '', ring: '', amulet: '', talisman: '', title: '' };
    globalThis.__lastHeroPageArgs = null;
    globalThis.__lastHeroMount = null;
    const origRender = AxiomHeroHome.renderPage;
    AxiomHeroHome.renderPage = args => {
      globalThis.__lastHeroPageArgs = { weaponId: args.weaponId, weaponType: args.weaponType, shieldId: args.shieldId, hasShield: args.hasShield };
      return origRender({
        ...args,
        $: sel => (sel === '#hero-pixel-canvas' ? { width: 320, height: 180 } : args.$(sel)),
        mount: (cv, opts) => { globalThis.__lastHeroMount = opts; }
      });
    };
    save(state, false);
    render();
  `);
  const pageArgs = app.get('globalThis.__lastHeroPageArgs');
  const mounted = app.get('globalThis.__lastHeroMount');
  assert.equal(pageArgs.weaponId, 'bow-hunter');
  assert.equal(pageArgs.weaponType, 'bow');
  assert.equal(pageArgs.shieldId, 'shield-iron');
  assert.equal(pageArgs.hasShield, true);
  assert.equal(mounted.scene, 'hero');
  assert.equal(mounted.weaponId, 'bow-hunter');
  assert.equal(mounted.weaponType, 'bow');
  assert.equal(mounted.shieldId, 'shield-iron');
  assert.equal(mounted.hasShield, true);
});

test('parallax backgrounds, seasons/times and new biomes (verdant-vale, ember-spire) work across Quiz, Mein Hero and World Map', () => {
  const swText = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const assetsList = JSON.parse(swText.match(/const ASSETS=(\[[\s\S]*?\]);/)[1]);
  assert.ok(assetsList.includes('./assets/backgrounds/backgrounds-manifest.json'), 'backgrounds-manifest.json ist in sw.js gecacht');
  const buildScript = fs.readFileSync(path.join(root, 'scripts', 'build_public_site.py'), 'utf8');
  assert.match(buildScript, /"backgrounds-manifest\.json"/, 'backgrounds-manifest.json ist in build_public_site.py freigegeben');

  const { context, sprites, renderer } = spriteEnv();
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'world-map.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'hero-home.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'learning-world.js'), 'utf8'), context);
  sprites.loadData(manifest, catalog, bossesManifest, weaponEffectsManifest, homeIdleManifest, obstaclesManifest, backgroundsManifest);
  assert.equal(sprites.state().hasBackgroundsManifest, true);

  // 1. All 6 worlds registered in AxiomPixelAssets.worlds with palettes & labels
  const expectedWorlds = ['ruins', 'frostpeak', 'moonarchive', 'emberfoundry', 'verdant-vale', 'ember-spire'];
  for (const w of expectedWorlds) {
    const def = context.AxiomPixelAssets.worlds[w];
    assert.ok(def, `Biom ${w} ist in AxiomPixelAssets.worlds registriert`);
    assert.ok(def.sky && def.ground && def.accent && def.label, `Biom ${w} besitzt vollständige Palette und Label`);
    assert.ok(context.AxiomHeroHome.WORLD_LABELS[w], `Biom ${w} besitzt Hero-Home-Label`);
    assert.ok(context.AxiomLearningWorld.WORLD_ENVIRONMENTS[w], `Biom ${w} besitzt Learning-World-Umgebung`);
  }
  assert.equal(context.AxiomHeroHome.WORLD_LABELS['verdant-vale'], 'Smaragdtal');
  assert.equal(context.AxiomHeroHome.WORLD_LABELS['ember-spire'], 'Glutturm');

  // 2. Season & time-of-day mapping covers all 4 seasons x 4 times
  assert.equal(sprites.seasonForDate(new Date(2026, 3, 15)), 'spring');
  assert.equal(sprites.seasonForDate(new Date(2026, 6, 15)), 'summer');
  assert.equal(sprites.seasonForDate(new Date(2026, 9, 15)), 'autumn');
  assert.equal(sprites.seasonForDate(new Date(2026, 0, 15)), 'winter');
  assert.equal(sprites.timeOfDayForDate(new Date(2026, 3, 15, 8, 0)), 'morning');
  assert.equal(sprites.timeOfDayForDate(new Date(2026, 3, 15, 13, 0)), 'noon');
  assert.equal(sprites.timeOfDayForDate(new Date(2026, 3, 15, 18, 30)), 'evening');
  assert.equal(sprites.timeOfDayForDate(new Date(2026, 3, 15, 23, 0)), 'night');

  // 3. Every seasonal world (4x4x4 = 64 scenes x 3 layers) and both static biomes resolve to existing & SW-cached PNGs
  for (const w of ['ruins', 'frostpeak', 'emberfoundry', 'moonarchive']) {
    for (const season of ['spring', 'summer', 'autumn', 'winter']) {
      for (const timeOfDay of ['morning', 'noon', 'evening', 'night']) {
        const layers = sprites.resolveBackgroundLayers(w, { season, timeOfDay });
        assert.ok(layers, `Parallax-Layer für ${w}/${season}/${timeOfDay} auflösbar`);
        for (const k of ['far', 'mid', 'ground']) {
          assert.ok(assetsList.includes(layers[k]), `Layer in sw.js gecacht: ${layers[k]}`);
          assert.ok(fs.existsSync(path.join(root, layers[k].replace(/^\.\//, ''))), `Layer existiert: ${layers[k]}`);
        }
      }
    }
  }
  for (const w of ['verdant-vale', 'ember-spire']) {
    const layers = sprites.resolveBackgroundLayers(w);
    assert.ok(layers, `Statische Parallax-Layer für ${w} auflösbar`);
    for (const k of ['far', 'mid', 'ground']) {
      assert.ok(assetsList.includes(layers[k]), `Statischer Layer in sw.js gecacht: ${layers[k]}`);
      assert.ok(fs.existsSync(path.join(root, layers[k].replace(/^\.\//, ''))), `Statischer Layer existiert: ${layers[k]}`);
    }
  }

  // 4. World Map preserves chapters 1-4 and assigns verdant-vale & ember-spire to chapters 5-6
  const sampleQs = [1, 2, 3, 4, 5, 6].map(n => ({ id: `q-${n}`, concept: `c-${n}`, chapter: `${n}.1 Abschnitt ${n}`, source: 'Algebra' }));
  const sampleCourses = [{
    label: 'Algebra',
    tree: [1, 2, 3, 4, 5, 6].map(n => ({
      key: `${n}`, path: `${n}`, label: `Kapitel ${n}`,
      children: [{ key: `${n}.1`, path: `${n}.1`, label: `${n}.1 Abschnitt ${n}`, chapters: [`${n}.1 Abschnitt ${n}`], children: [] }]
    }))
  }];
  const worldCourses = context.AxiomWorldMap.build(sampleCourses, sampleQs, {}, Date.now());
  const regionWorlds = worldCourses[0].regions.map(r => r.world);
  assert.deepEqual(regionWorlds, ['ruins', 'frostpeak', 'emberfoundry', 'moonarchive', 'verdant-vale', 'ember-spire']);
  assert.equal(
    context.AxiomHeroHome.heroBackdropWorld({ rpg: { map: { course: worldCourses[0].id, region: worldCourses[0].regions[4].id } } }, worldCourses),
    'verdant-vale'
  );
  assert.equal(
    context.AxiomHeroHome.heroBackdropWorld({ rpg: { map: { course: worldCourses[0].id, region: worldCourses[0].regions[5].id } } }, worldCourses),
    'ember-spire'
  );

  // 5. Canvas rendering draws 3 seamless parallax layers in Quiz, Mein Hero and World Map, scrolling when walking and static when animate:false
  const drawn = [];
  const ctx = {
    clearRect() {}, fillRect() {},
    drawImage(img, a1, a2, a3, a4, a5) {
      drawn.push({ src: img.src, dx: a5 !== undefined ? a5 : a1 });
    },
    save() {}, restore() {}, translate() {}, scale() {},
    globalAlpha: 1, fillStyle: '', imageSmoothingEnabled: true
  };
  const canvas = { width: 320, height: 180, style: {}, getContext: () => ctx, hasAttribute: () => true, setAttribute() {} };
  context.Image = class ReadyParallaxImage {
    set src(value) { this._src = value; this.complete = true; this.naturalWidth = 320; this.onload?.(); }
    get src() { return this._src; }
  };
  try {
    // Quiz scene with verdant-vale walking -> scrolls far, mid, ground seamlessly
    drawn.length = 0;
    renderer.draw(canvas, {
      scene: 'quiz', world: 'verdant-vale', level: 5, stage: 1,
      quizAnim: { id: 'from-idle', startedAt: 100 }, now: 1800, animate: true
    }, 1800);
    const groundT1 = drawn.filter(d => d.src.endsWith('/assets/backgrounds/verdant-vale/ground.png'));
    assert.ok(drawn.some(d => d.src.endsWith('/assets/backgrounds/verdant-vale/far.png')), 'Quiz zeichnet verdant-vale far-Layer');
    assert.ok(drawn.some(d => d.src.endsWith('/assets/backgrounds/verdant-vale/mid.png')), 'Quiz zeichnet verdant-vale mid-Layer');
    assert.ok(groundT1.length >= 2, 'Quiz zeichnet nahtlosen zweigeteilten ground-Layer');

    drawn.length = 0;
    renderer.draw(canvas, {
      scene: 'quiz', world: 'verdant-vale', level: 5, stage: 1,
      quizAnim: { id: 'from-idle', startedAt: 100 }, now: 2600, animate: true
    }, 2600);
    const groundT2 = drawn.filter(d => d.src.endsWith('/assets/backgrounds/verdant-vale/ground.png'));
    assert.notEqual(groundT1[0].dx, groundT2[0].dx, 'ground-Layer scrollt beim Laufen im Quiz sichtbar weiter');

    // Reduced motion keeps offset at 0
    drawn.length = 0;
    renderer.draw(canvas, {
      scene: 'quiz', world: 'ember-spire', level: 5, stage: 1,
      quizAnim: { id: 'from-idle', startedAt: 100 }, now: 2600, animate: false
    }, 2600);
    const staticGround = drawn.filter(d => d.src.endsWith('/assets/backgrounds/ember-spire/ground.png'));
    assert.ok(staticGround.length >= 1 && staticGround[0].dx === 0, 'animate:false hält Parallax-Layer ruhig auf Offset 0');

    // Mein Hero & World Map draw parallax layers for both seasonal and new biomes
    drawn.length = 0;
    renderer.draw(canvas, { scene: 'hero', world: 'ember-spire', level: 7, stage: 1, animate: true }, 400);
    assert.ok(drawn.some(d => d.src.endsWith('/assets/backgrounds/ember-spire/far.png')), 'Mein Hero zeichnet ember-spire Parallax-Hintergrund');
    assert.ok(drawn.some(d => d.src.endsWith('/assets/backgrounds/ember-spire/ground.png')), 'Mein Hero zeichnet ember-spire Boden-Layer');

    drawn.length = 0;
    renderer.draw(canvas, { scene: 'map', world: 'verdant-vale', level: 7, stage: 1, locations: worldCourses[0].regions[4].locations, animate: true }, 400);
    assert.ok(drawn.some(d => d.src.endsWith('/assets/backgrounds/verdant-vale/far.png')), 'Weltkarte zeichnet verdant-vale Parallax-Hintergrund');
  } finally {
    delete context.Image;
  }
});

test('weapon-specific Hero assets (axe, bow, boomerang) replace the sword cleanly across idle, walk, home-idle and tiers lv1..lv10', () => {
  const swText = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const assetsList = JSON.parse(swText.match(/const ASSETS=(\[[\s\S]*?\]);/)[1]);
  const { context, sprites, renderer } = spriteEnv();
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'hero-rpg.js'), 'utf8'), context);
  sprites.loadData(manifest, catalog, bossesManifest, weaponEffectsManifest, homeIdleManifest, obstaclesManifest, backgroundsManifest);

  // 1. All 42 new weapon-specific hero PNGs exist on disk and are precached in sw.js
  for (const wType of ['axe', 'bow', 'boomerang']) {
    for (const anim of ['idle', 'walk', 'weapon-check', 'look-around', 'sit-jump', 'ready-pose']) {
      const rel = `./assets/hero/weapons/${wType}/${anim}.png`;
      assert.ok(fs.existsSync(path.join(root, rel.slice(2))), `Datei existiert: ${rel}`);
      assert.ok(assetsList.includes(rel), `In sw.js gecacht: ${rel}`);
    }
    for (const tier of ['lv3', 'lv5', 'lv7', 'lv10']) {
      for (const anim of ['idle', 'walk']) {
        const rel = `./assets/sprites/hero/${tier}/${wType}-${anim}.png`;
        assert.ok(fs.existsSync(path.join(root, rel.slice(2))), `Tier-Datei existiert: ${rel}`);
        assert.ok(assetsList.includes(rel), `Tier-Datei in sw.js gecacht: ${rel}`);
      }
    }
  }

  // 2. Sword keeps existing assets untouched; axe, bow & boomerang resolve dedicated weapon variants
  assert.equal(sprites.resolveAnimation('idle', { level: 1, weaponType: 'sword' }).src, './assets/sprites/hero/lv1/idle.png');
  assert.equal(sprites.resolveHomeIdleAnimation('home-weapon-check', { weaponType: 'sword' }).src, './assets/hero/home-idle/home-weapon-check.png');

  for (const [wType, weaponId] of [['axe', 'axe-battle'], ['bow', 'bow-hunter'], ['boomerang', 'boomerang-silver']]) {
    const lv1Idle = sprites.resolveAnimation('idle', { level: 1, weaponId });
    const lv1Walk = sprites.resolveAnimation('walk', { level: 1, weaponType: wType });
    const lv5Idle = sprites.resolveAnimation('idle', { level: 5, weaponType: wType });
    const lv10Walk = sprites.resolveAnimation('walk', { level: 10, weaponType: wType });
    assert.equal(lv1Idle.src, `./assets/hero/weapons/${wType}/idle.png`);
    assert.equal(lv1Idle.weaponVariant, wType);
    assert.equal(lv1Walk.src, `./assets/hero/weapons/${wType}/walk.png`);
    assert.equal(lv5Idle.src, `./assets/sprites/hero/lv5/${wType}-idle.png`);
    assert.equal(lv10Walk.src, `./assets/sprites/hero/lv10/${wType}-walk.png`);

    for (const [homeId, fileKey] of [
      ['home-walk', 'walk'],
      ['home-weapon-check', 'weapon-check'],
      ['home-look-around', 'look-around'],
      ['home-sit-jump', 'sit-jump'],
      ['home-ready-pose', 'ready-pose']
    ]) {
      const homeSpec = sprites.resolveHomeIdleAnimation(homeId, { weaponType: wType });
      assert.equal(homeSpec.src, `./assets/hero/weapons/${wType}/${fileKey}.png`, `${wType} ${homeId} nutzt eigenes Sheet`);
      assert.equal(homeSpec.weaponVariant, wType);
    }
  }

  // 3. Mein Hero draws weapon-specific weapon-check, walk, sit-jump & look-around sheets without sword flash
  const drawn = [];
  const ctx = {
    clearRect() {}, fillRect() {},
    drawImage(img) { drawn.push(img.src); },
    save() {}, restore() {}, translate() {}, scale() {},
    globalAlpha: 1, fillStyle: '', imageSmoothingEnabled: true
  };
  const canvas = { width: 320, height: 180, style: {}, getContext: () => ctx, hasAttribute: () => true, setAttribute() {} };
  context.Image = class ReadyWeaponHeroImage {
    set src(value) { this._src = value; this.complete = true; this.naturalWidth = 576; this.onload?.(); }
    get src() { return this._src; }
  };
  try {
    for (const wType of ['axe', 'bow', 'boomerang']) {
      for (const [behavior, expected] of [
        ['weapon-check', `/assets/hero/weapons/${wType}/weapon-check.png`],
        ['walk-right', `/assets/hero/weapons/${wType}/walk.png`],
        ['look-around', `/assets/hero/weapons/${wType}/look-around.png`],
        ['sit-jump', `/assets/hero/weapons/${wType}/sit-jump.png`],
        ['ready-pose', `/assets/hero/weapons/${wType}/ready-pose.png`]
      ]) {
        drawn.length = 0;
        renderer.draw(canvas, {
          scene: 'hero', world: 'ruins', level: 1, stage: 0,
          weaponType: wType, sceneEffect: 'idle', animate: true,
          homeBehavior: { kind: behavior, startedAt: 100 }, homeNow: 450
        }, 450);
        assert.ok(drawn.some(s => s.endsWith(expected)), `Mein Hero (${wType}, ${behavior}) zeichnet ${expected}`);
        assert.ok(!drawn.some(s => s.includes('/assets/hero/home-idle/home-')), `Mein Hero (${wType}, ${behavior}) fällt nicht auf Schwert-Home-Idle zurück`);
      }

      // Higher tier (lv5) weapon-check keeps evolved bow/axe/boomerang sprite instead of flashing sword attack sheet
      drawn.length = 0;
      renderer.draw(canvas, {
        scene: 'hero', world: 'frostpeak', level: 5, stage: 1,
        weaponType: wType, sceneEffect: 'idle', animate: true,
        homeBehavior: { kind: 'weapon-check', startedAt: 100 }, homeNow: 450
      }, 450);
      assert.ok(drawn.some(s => s.endsWith(`/assets/sprites/hero/lv5/${wType}-idle.png`)), `lv5 ${wType} bleibt schwertfrei bei weapon-check`);
      assert.ok(!drawn.some(s => s.endsWith('/assets/sprites/hero/lv5/attack.png')), `lv5 ${wType} blitzt kein Schwert-Attack-Sheet auf`);
    }

    // Reduced motion (animations:false) stays calmly on weapon-specific idle
    drawn.length = 0;
    renderer.draw(canvas, {
      scene: 'hero', world: 'frostpeak', level: 1, stage: 0,
      weaponType: 'bow', sceneEffect: 'idle', animate: false,
      homeBehavior: { kind: 'weapon-check', startedAt: 100 }, homeNow: 450
    }, 450);
    assert.ok(drawn.some(s => s.endsWith('/assets/hero/weapons/bow/idle.png')), 'animate:false bleibt ruhig auf bow/idle.png');
  } finally {
    delete context.Image;
  }
});

test('Quiz combo-driven locomotion (walk 0-2, run 3-4, sprint 5+) covers all Hero levels (lv1..lv10), weapons, parallax speed & sw.js', () => {
  const swText = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const assetsList = JSON.parse(swText.match(/const ASSETS=(\[[\s\S]*?\]);/)[1]);
  const { context, sprites, renderer } = spriteEnv();
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'hero-rpg.js'), 'utf8'), context);
  sprites.loadData(manifest, catalog, bossesManifest, weaponEffectsManifest, homeIdleManifest, obstaclesManifest, backgroundsManifest);

  // 1. Threshold mapping: 0-2 -> walk, 3-4 -> run, 5+ -> sprint
  for (const [combo, expected] of [[0, 'walk'], [1, 'walk'], [2, 'walk'], [3, 'run'], [4, 'run'], [5, 'sprint'], [9, 'sprint']]) {
    assert.equal(sprites.locomotionForCombo(combo), expected, `AxiomHeroSprites.locomotionForCombo(${combo}) === ${expected}`);
    assert.equal(renderer.locomotionForCombo(combo), expected, `AxiomPixelGame.locomotionForCombo(${combo}) === ${expected}`);
  }

  // 2. All 40 new run/sprint sheets exist on disk and are precached in sw.js for all 5 levels & weapon types
  for (const [tier, lvl] of [['lv1', 1], ['lv3', 3], ['lv5', 5], ['lv7', 7], ['lv10', 10]]) {
    for (const mode of ['run', 'sprint']) {
      const rel = `./assets/sprites/hero/${tier}/${mode}.png`;
      assert.ok(fs.existsSync(path.join(root, rel.slice(2))), `Datei existiert: ${rel}`);
      assert.ok(assetsList.includes(rel), `In sw.js gecacht: ${rel}`);
      const spec = sprites.resolveAnimation(mode, { level: lvl });
      assert.equal(spec.src, rel, `Level ${lvl} (${tier}) löst ${mode} auf ${rel} auf`);
      assert.equal(spec.frameCount, 24);
      assert.equal(spec.fps, mode === 'sprint' ? 24 : 20);

      for (const wType of ['axe', 'bow', 'boomerang']) {
        const wRel = tier === 'lv1'
          ? `./assets/hero/weapons/${wType}/${mode}.png`
          : `./assets/sprites/hero/${tier}/${wType}-${mode}.png`;
        assert.ok(fs.existsSync(path.join(root, wRel.slice(2))), `Waffen-Locomotion existiert: ${wRel}`);
        assert.ok(assetsList.includes(wRel), `Waffen-Locomotion in sw.js gecacht: ${wRel}`);
        const wSpec = sprites.resolveAnimation(mode, { level: lvl, weaponType: wType });
        assert.equal(wSpec.src, wRel, `Level ${lvl} ${wType} löst ${mode} schwertfrei auf ${wRel} auf`);
        assert.equal(wSpec.weaponVariant, wType);
      }
    }
  }

  // 3. Quiz choreography scales heroAnim & parallax scrollMultiplier with combo
  const cWalk = renderer.resolveQuizAdventureChoreography({ animId: 'from-idle', elapsedMs: 600, combo: 2, animate: true, time: 600 });
  const cRun = renderer.resolveQuizAdventureChoreography({ animId: 'from-idle', elapsedMs: 600, combo: 3, animate: true, time: 600 });
  const cSprint = renderer.resolveQuizAdventureChoreography({ animId: 'from-idle', elapsedMs: 600, combo: 5, animate: true, time: 600 });
  assert.equal(cWalk.heroAnim, 'walk');
  assert.equal(cWalk.scrollMultiplier, 1);
  assert.equal(cRun.heroAnim, 'run');
  assert.equal(cRun.scrollMultiplier, 1.35);
  assert.equal(cSprint.heroAnim, 'sprint');
  assert.equal(cSprint.scrollMultiplier, 1.75);

  // 4. Canvas draws level-matched run/sprint sheets in Quiz for both default & non-sword weapons
  const drawn = [];
  const ctx = {
    clearRect() {}, fillRect() {},
    drawImage(img) { drawn.push(img.src); },
    save() {}, restore() {}, translate() {}, scale() {},
    globalAlpha: 1, fillStyle: '', imageSmoothingEnabled: true
  };
  const canvas = { width: 320, height: 180, style: {}, getContext: () => ctx, hasAttribute: () => true, setAttribute() {} };
  context.Image = class ReadyLocoImage {
    set src(value) { this._src = value; this.complete = true; this.naturalWidth = 384; this.onload?.(); }
    get src() { return this._src; }
  };
  try {
    drawn.length = 0;
    renderer.draw(canvas, {
      scene: 'quiz', world: 'frostpeak', level: 10, stage: 2,
      weaponType: 'sword', combo: 3, quizAnim: { id: 'from-idle', startedAt: 100 }, now: 900, animate: true
    }, 900);
    assert.ok(drawn.some(s => s.endsWith('/assets/sprites/hero/lv10/run.png')), 'Combo 3 zeichnet lv10/run.png im Quiz');

    drawn.length = 0;
    renderer.draw(canvas, {
      scene: 'quiz', world: 'moonarchive', level: 5, stage: 1,
      weaponType: 'bow', combo: 5, quizAnim: { id: 'from-idle', startedAt: 100 }, now: 900, animate: true
    }, 900);
    assert.ok(drawn.some(s => s.endsWith('/assets/sprites/hero/lv5/bow-sprint.png')), 'Combo 5 mit Bogen zeichnet lv5/bow-sprint.png im Quiz');
  } finally {
    delete context.Image;
  }

  // 5. Live app quiz stage exposes data-quiz-speed & combo-speed pill cleanly
  const app = createApp();
  app.click({ tab: 'learn' });
  app.click({ action: 'newquiz' });
  app.click({ action: 'start' });
  assert.match(app.markup(), /data-quiz-speed="walk"/);
  app.run('state.hero.combo=3;render()');
  assert.match(app.markup(), /data-quiz-speed="run"/);
  assert.match(app.markup(), /Rennen · 3×/);
  app.run('state.hero.combo=5;render()');
  assert.match(app.markup(), /data-quiz-speed="sprint"/);
  assert.match(app.markup(), /Sprinten! · 5×/);
});
