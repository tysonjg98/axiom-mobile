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
  assert.equal(tierPngCount, 27, 'alle 27 Evolutionstufen-PNGs (lv1–lv10) sind im Manifest und in sw.js');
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
  const buildScript = fs.readFileSync(path.join(root, 'scripts', 'build_public_site.py'), 'utf8');
  assert.match(buildScript, /APP_DIRECTORIES = \("game", "examples", "schemas", "assets"\)/);
  assert.match(buildScript, /bosses-manifest\.json/);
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
  assert.equal(sprites.resolveAnimation('walk', { level: 7 }).src, './assets/sprites/hero/lv7/idle.png');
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
  assert.match(app.markup(), /class="quiz-hero-stage"/);
  assert.doesNotMatch(app.markup(), /quiz-hero-stage[^"]*is-sticky/, 'RPG-Fenster im Quiz scrollt normal mit und ist nicht sticky');
  assert.match(app.markup(), /data-quiz-anim="from-idle"/);
  assert.doesNotMatch(html, /\.quiz-hero-stage\.is-sticky\{[^}]*position:sticky/);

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
