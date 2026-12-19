/* Hero-Sprite-Loader, Level-Stufen-Auflösung, Fallbacks und Quiz-Reaktionsauswahl.
   Liest assets/sprites/hero/spritesheet-manifest.json und assets/hero/animation-catalog.json rein lesend.
   Fällt bei fehlenden Stufen, noch ladenden Bildern oder Offline-Fehlern sauber zurück. */
globalThis.AxiomHeroSprites = (() => {
  const MANIFEST_URL = './assets/sprites/hero/spritesheet-manifest.json';
  const CATALOG_URL = './assets/hero/animation-catalog.json';
  const BOSSES_MANIFEST_URL = './assets/bosses/bosses-manifest.json';
  const WEAPON_EFFECTS_MANIFEST_URL = './assets/effects/weapons/weapon-effects-manifest.json';
  const HOME_IDLE_MANIFEST_URL = './assets/hero/home-idle/home-idle-manifest.json';
  const OBSTACLES_MANIFEST_URL = './assets/obstacles/obstacles-manifest.json';
  const ITEMS_MANIFEST_URL = './assets/items/items-manifest.json';
  const BACKGROUNDS_MANIFEST_URL = './assets/backgrounds/backgrounds-manifest.json';
  const SPRITES_BASE = './assets/sprites/hero/';
  const BOSS_ANIMATIONS = Object.freeze(['idle', 'attack', 'special', 'dodge', 'hit', 'defeat']);
  const HOME_IDLE_ANIMATIONS = Object.freeze(['home-walk', 'home-sit-jump', 'home-weapon-check', 'home-look-around', 'home-ready-pose']);
  const HERO_WEAPON_VARIANT_TYPES = Object.freeze(['axe', 'bow', 'boomerang']);
  const WEAPON_ANIMATIONS = Object.freeze({
    sword: 'attack-sword-thrust',
    axe: 'attack-axe-smash',
    bow: 'attack-bow-shot',
    boomerang: 'attack-boomerang-throw',
    shield: 'action-shield-block'
  });
  const PROJECTILE_IDS = Object.freeze(['projectile-arrow', 'projectile-boomerang-spin']);
  const OBSTACLE_IDS = Object.freeze(['rune-stone', 'crystal-barrier', 'magma-totem', 'arcane-gate']);
  const OBSTACLE_ANIMATIONS = Object.freeze(['idle', 'smash', 'bomb', 'hit_hero', 'cleared']);
  const WORLD_OBSTACLES = Object.freeze({
    frostpeak: 'rune-stone',
    ruins: 'crystal-barrier',
    emberfoundry: 'magma-totem',
    moonarchive: 'arcane-gate',
    'verdant-vale': 'crystal-barrier',
    'ember-spire': 'magma-totem'
  });
  const STATIC_BIOME_BACKGROUNDS = Object.freeze({
    'verdant-vale': Object.freeze({
      far: './assets/backgrounds/verdant-vale/far.png',
      mid: './assets/backgrounds/verdant-vale/mid.png',
      ground: './assets/backgrounds/verdant-vale/ground.png',
      speeds: Object.freeze({ far: 0.18, mid: 0.48, ground: 1 })
    }),
    'ember-spire': Object.freeze({
      far: './assets/backgrounds/ember-spire/far.png',
      mid: './assets/backgrounds/ember-spire/mid.png',
      ground: './assets/backgrounds/ember-spire/ground.png',
      speeds: Object.freeze({ far: 0.18, mid: 0.48, ground: 1 })
    })
  });
  const BACKGROUND_SEASONS = Object.freeze(['spring', 'summer', 'autumn', 'winter']);
  const BACKGROUND_TIMES = Object.freeze(['morning', 'noon', 'evening', 'night']);
  const BOSS_ALIASES = Object.freeze({ victory: 'special', miss: 'dodge' });
  const CORRECT_ANIMATIONS = Object.freeze([
    'correct-sword-slash',
    'correct-magic-cast',
    'correct-power-up',
    'correct-energy-burst',
    'correct-victory-jump'
  ]);
  const WRONG_ANIMATIONS = Object.freeze([
    'wrong-confused',
    'wrong-stumble',
    'wrong-failed-magic',
    'wrong-exhausted',
    'wrong-determination'
  ]);
  const RESULT_ANIMATIONS = Object.freeze({
    legendary: 'result-legendary-victory',
    heroic: 'result-heroic-victory',
    rise: 'result-rise-again'
  });
  const REACTION_REPEAT_COUNT = 3;
  const RESULT_REPEAT_COUNT = 5;
  const isReactionId = id => /^(correct-|wrong-)/.test(text(id));
  const isResultId = id => /^result-/.test(text(id));
  const ANIM_ALIASES = Object.freeze({
    'from-idle': 'fromIdle',
    levelup: 'victory',
    comeback: 'special',
    combo: 'attack',
    correct: 'attack',
    wrong: 'hit',
    training: 'idle'
  });
  const CATALOG_FALLBACK_CORE = Object.freeze({
    'correct-sword-slash': 'attack',
    'correct-magic-cast': 'special',
    'correct-power-up': 'special',
    'correct-energy-burst': 'special',
    'correct-victory-jump': 'victory',
    'wrong-confused': 'hit',
    'wrong-stumble': 'hit',
    'wrong-failed-magic': 'hit',
    'wrong-exhausted': 'hit',
    'wrong-determination': 'hit',
    'result-legendary-victory': 'victory',
    'result-heroic-victory': 'victory',
    'result-rise-again': 'idle',
    'from-idle': 'fromIdle'
  });

  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj || {}, key);
  const text = value => typeof value === 'string' ? value : '';

  let manifest = null;
  let catalog = null;
  let bossesManifest = null;
  let weaponEffectsManifest = null;
  let homeIdleManifest = null;
  let obstaclesManifest = null;
  let backgroundsManifest = null;
  let initPromise = null;
  const imageCache = new Map();
  const listeners = new Set();

  function notify() {
    for (const fn of listeners) {
      try { fn(); } catch { }
    }
  }

  function onUpdate(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function normalizePath(file, base = './') {
    const clean = text(file).replace(/^\.\//, '');
    if (!clean) return '';
    if (/^(?:\.?\/|https?:)/i.test(file)) return file;
    return base + clean;
  }

  function normalizeCatalogEntry(entry, catalogMeta) {
    if (!entry || !entry.id || !entry.file) return null;
    const cols = Math.max(1, Number(entry.cols) || Number(entry.frameCount) || 1);
    const rows = Math.max(1, Number(entry.rows) || 1);
    const frameCount = Math.max(1, Number(entry.frameCount) || cols * rows);
    const frameOrder = Array.isArray(entry.frameOrder) && entry.frameOrder.length
      ? entry.frameOrder.filter(i => Number.isInteger(i) && i >= 0 && i < frameCount)
      : Array.from({ length: frameCount }, (_, i) => i);
    const frameWidth = Math.max(1, Number(entry.frameWidth) || 64);
    const frameHeight = Math.max(1, Number(entry.frameHeight) || 64);
    const anchorX = Number.isFinite(entry.anchor?.x) ? entry.anchor.x : Math.round(frameWidth / 2);
    const anchorY = Number.isFinite(entry.anchor?.y) ? entry.anchor.y : frameHeight;
    const fps = Math.max(1, Number(entry.fps) || 8);
    return {
      id: entry.id,
      label: text(entry.label) || entry.id,
      category: text(entry.category) || 'base',
      tier: 'catalog',
      src: normalizePath(entry.file, './'),
      frameWidth,
      frameHeight,
      cols,
      rows,
      frameCount,
      frameOrder,
      fps,
      anchorX,
      anchorY,
      scale: 1,
      loop: entry.loop === true,
      repeatCount: entry.loop === true ? 1 : (isReactionId(entry.id) ? REACTION_REPEAT_COUNT : isResultId(entry.id) ? RESULT_REPEAT_COUNT : 1),
      returnTo: entry.returnTo || null,
      durationMs: Number.isFinite(entry.durationMs) ? entry.durationMs : Math.round((frameOrder.length / fps) * 1000),
      weaponType: text(entry.weaponType) || '',
      projectile: entry.projectile && typeof entry.projectile === 'object' ? { ...entry.projectile } : null,
      facing: catalogMeta?.facing || 'left',
      flipForRight: catalogMeta?.flipHorizontallyForRightFacing !== false
    };
  }

  function normalizeTierEntry(tierId, animId, entry, manifestMeta) {
    if (!entry || !entry.file) return null;
    const cols = Math.max(1, Number(entry.cols) || Number(entry.frames) || 1);
    const rows = Math.max(1, Number(entry.rows) || 1);
    const frameCount = Math.max(1, Number(entry.frames) || cols * rows);
    const frameWidth = Math.max(1, Number(entry.frameWidth) || 64);
    const frameHeight = Math.max(1, Number(entry.frameHeight) || 64);
    const anchorX = Number.isFinite(entry.anchorX) ? entry.anchorX : Math.round(frameWidth / 2);
    const anchorY = Number.isFinite(entry.footY) ? entry.footY : frameHeight;
    const fps = Math.max(1, Number(entry.fps) || 8);
    return {
      id: animId,
      label: animId,
      category: 'tier',
      tier: tierId,
      src: normalizePath(entry.file, SPRITES_BASE),
      frameWidth,
      frameHeight,
      cols,
      rows,
      frameCount,
      frameOrder: Array.from({ length: frameCount }, (_, i) => i),
      fps,
      anchorX,
      anchorY,
      scale: Number(manifestMeta?.canvasTarget?.recommendedScale) || 1,
      loop: entry.loop === true,
      repeatCount: 1,
      returnTo: animId === 'fromIdle' ? 'walk' : (entry.loop ? null : 'idle'),
      durationMs: Math.round((frameCount / fps) * 1000),
      facing: manifestMeta?.facing || 'left',
      flipForRight: manifestMeta?.flipHorizontallyForRightFacing !== false
    };
  }

  function normalizeBossEntry(bossId, animId, entry, manifestMeta) {
    if (!entry || !entry.file) return null;
    const cols = Math.max(1, Number(entry.cols) || Number(entry.frames) || 1);
    const rows = Math.max(1, Number(entry.rows) || 1);
    const frameCount = Math.max(1, Number(entry.frames) || cols * rows);
    const frameWidth = Math.max(1, Number(entry.frameWidth) || Number(manifestMeta?.frameWidth) || 128);
    const frameHeight = Math.max(1, Number(entry.frameHeight) || Number(manifestMeta?.frameHeight) || 112);
    const anchorX = Number.isFinite(entry.anchorX) ? entry.anchorX : (Number.isFinite(manifestMeta?.anchorX) ? manifestMeta.anchorX : Math.round(frameWidth / 2));
    const anchorY = Number.isFinite(entry.footY) ? entry.footY : (Number.isFinite(manifestMeta?.footY) ? manifestMeta.footY : frameHeight);
    const fps = Math.max(1, Number(entry.fps) || 6);
    const facing = manifestMeta?.facing || 'left';
    return {
      id: animId,
      bossId,
      label: `${bossId}:${animId}`,
      category: 'boss',
      tier: bossId,
      src: normalizePath(entry.file, './'),
      frameWidth,
      frameHeight,
      cols,
      rows,
      frameCount,
      frameOrder: Array.from({ length: frameCount }, (_, i) => i),
      fps,
      anchorX,
      anchorY,
      scale: Number(manifestMeta?.canvasTarget?.recommendedScale) || 1,
      loop: entry.loop === true,
      repeatCount: 1,
      returnTo: animId === 'defeat' ? null : (entry.loop ? null : 'idle'),
      durationMs: Math.round((frameCount / fps) * 1000),
      facing,
      flipForRight: facing === 'left'
    };
  }

  function resolveBossCandidates(bossId, animId, { activeBossesManifest = bossesManifest } = {}) {
    const boss = activeBossesManifest?.bosses?.[bossId];
    if (!boss || !boss.animations) return [];
    const candidates = [];
    const seenSrc = new Set();
    const push = spec => {
      if (!spec || !spec.src || seenSrc.has(spec.src)) return;
      seenSrc.add(spec.src);
      candidates.push(spec);
    };
    const rawId = text(animId) || 'idle';
    const mappedId = BOSS_ALIASES[rawId] || rawId;
    if (own(boss.animations, mappedId)) {
      push(normalizeBossEntry(bossId, mappedId, boss.animations[mappedId], activeBossesManifest));
    }
    if (mappedId !== 'idle' && own(boss.animations, 'idle')) {
      push(normalizeBossEntry(bossId, 'idle', boss.animations.idle, activeBossesManifest));
    }
    return candidates;
  }

  function resolveBossAnimation(bossId, animId = 'idle', options = {}) {
    const { requireLoaded = false, activeBossesManifest = bossesManifest, ImageCtor = globalThis.Image } = options;
    const candidates = resolveBossCandidates(bossId, animId, { activeBossesManifest });
    if (!candidates.length) return null;
    if (!requireLoaded) {
      for (const spec of candidates) {
        const rec = imageCache.get(spec.src);
        if (rec?.status === 'error') continue;
        return spec;
      }
      return null;
    }
    for (const spec of candidates) {
      const rec = getImageRecord(spec.src, ImageCtor);
      if (rec?.status === 'ready' && rec.image && rec.image.complete && rec.image.naturalWidth > 0) {
        return { ...spec, image: rec.image };
      }
    }
    return null;
  }

  function preloadBoss(bossId) {
    if (!bossId) return;
    for (const animId of BOSS_ANIMATIONS) {
      const spec = resolveBossAnimation(bossId, animId, { requireLoaded: false });
      if (spec) getImageRecord(spec.src);
    }
  }

  function normalizeWeaponEffectEntry(effectId, entry, manifestMeta) {
    if (!entry || !entry.file) return null;
    const cols = Math.max(1, Number(entry.cols) || Number(entry.frames) || 1);
    const rows = Math.max(1, Number(entry.rows) || 1);
    const frameCount = Math.max(1, Number(entry.frames) || cols * rows);
    const frameWidth = Math.max(1, Number(entry.frameWidth) || Number(manifestMeta?.frameWidth) || 96);
    const frameHeight = Math.max(1, Number(entry.frameHeight) || Number(manifestMeta?.frameHeight) || 72);
    const anchorX = Number.isFinite(entry.anchorX) ? entry.anchorX : (Number.isFinite(manifestMeta?.anchorX) ? manifestMeta.anchorX : Math.round(frameWidth / 2));
    const anchorY = Number.isFinite(entry.anchorY) ? entry.anchorY : (Number.isFinite(manifestMeta?.anchorY) ? manifestMeta.anchorY : Math.round(frameHeight / 2));
    const fps = Math.max(1, Number(entry.fps) || 11);
    return {
      id: effectId,
      name: text(entry.name) || effectId,
      weaponName: text(entry.weaponName) || '',
      accent: text(entry.accent) || '#f6d372',
      category: 'weapon-effect',
      src: normalizePath(entry.file, './'),
      frameWidth,
      frameHeight,
      cols,
      rows,
      frameCount,
      frameOrder: Array.from({ length: frameCount }, (_, i) => i),
      fps,
      anchorX,
      anchorY,
      scale: 1,
      loop: entry.loop === true,
      repeatCount: 1,
      returnTo: null,
      durationMs: Math.round((frameCount / fps) * 1000)
    };
  }

  function resolveWeaponEffectCandidates(weaponId, { activeWeaponEffectsManifest = weaponEffectsManifest } = {}) {
    const effects = activeWeaponEffectsManifest?.effects;
    if (!effects || typeof effects !== 'object') return [];
    const candidates = [];
    const seenSrc = new Set();
    const push = spec => {
      if (!spec || !spec.src || seenSrc.has(spec.src)) return;
      seenSrc.add(spec.src);
      candidates.push(spec);
    };
    const rawKey = text(weaponId);
    const mappedKey = rawKey && !own(effects, rawKey) && typeof globalThis.AxiomHeroRpg?.weaponVfxFor === 'function'
      ? text(globalThis.AxiomHeroRpg.weaponVfxFor(rawKey))
      : rawKey;
    const key = own(effects, rawKey) ? rawKey : mappedKey;
    const fallbackKey = text(activeWeaponEffectsManifest?.defaultEffect) || 'default';
    if (key && own(effects, key)) {
      push(normalizeWeaponEffectEntry(key, effects[key], activeWeaponEffectsManifest));
    }
    if (fallbackKey && own(effects, fallbackKey)) {
      push(normalizeWeaponEffectEntry(fallbackKey, effects[fallbackKey], activeWeaponEffectsManifest));
    }
    return candidates;
  }

  function resolveWeaponEffect(weaponId, options = {}) {
    const { requireLoaded = false, activeWeaponEffectsManifest = weaponEffectsManifest, ImageCtor = globalThis.Image } = options;
    const candidates = resolveWeaponEffectCandidates(weaponId, { activeWeaponEffectsManifest });
    if (!candidates.length) return null;
    if (!requireLoaded) {
      for (const spec of candidates) {
        const rec = imageCache.get(spec.src);
        if (rec?.status === 'error') continue;
        return spec;
      }
      return null;
    }
    for (const spec of candidates) {
      const rec = getImageRecord(spec.src, ImageCtor);
      if (rec?.status === 'ready' && rec.image && rec.image.complete && rec.image.naturalWidth > 0) {
        return { ...spec, image: rec.image };
      }
    }
    return null;
  }

  function preloadWeaponEffect(weaponId) {
    const spec = resolveWeaponEffect(weaponId, { requireLoaded: false });
    if (spec) getImageRecord(spec.src);
    const fallbackSpec = resolveWeaponEffect('default', { requireLoaded: false });
    if (fallbackSpec && fallbackSpec.src !== spec?.src) getImageRecord(fallbackSpec.src);
  }

  function preloadWeaponEffects() {
    const effects = weaponEffectsManifest?.effects;
    if (!effects || typeof effects !== 'object') return;
    for (const effectId of Object.keys(effects)) {
      const spec = resolveWeaponEffect(effectId, { requireLoaded: false });
      if (spec) getImageRecord(spec.src);
    }
  }

  function normalizeWeaponVariantType(weaponTypeOrId) {
    const raw = text(weaponTypeOrId).trim().toLowerCase();
    if (!raw || raw === 'sword' || raw === 'shield' || raw === 'staff') return '';
    if (HERO_WEAPON_VARIANT_TYPES.includes(raw)) return raw;
    if (/^axe-/.test(raw)) return 'axe';
    if (/^bow-/.test(raw)) return 'bow';
    if (/^boomerang-/.test(raw)) return 'boomerang';
    if (typeof globalThis.AxiomHeroRpg?.weaponTypeFor === 'function') {
      const resolved = text(globalThis.AxiomHeroRpg.weaponTypeFor(raw)).toLowerCase();
      if (HERO_WEAPON_VARIANT_TYPES.includes(resolved)) return resolved;
    }
    return '';
  }

  function normalizeHomeIdleEntry(animId, entry, manifestMeta, weaponVariant = '') {
    if (!entry || !entry.file) return null;
    const cols = Math.max(1, Number(entry.cols) || Number(entry.frames) || 1);
    const rows = Math.max(1, Number(entry.rows) || 1);
    const frameCount = Math.max(1, Number(entry.frames) || cols * rows);
    const frameWidth = Math.max(1, Number(entry.frameWidth) || Number(manifestMeta?.frameWidth) || 96);
    const frameHeight = Math.max(1, Number(entry.frameHeight) || Number(manifestMeta?.frameHeight) || 96);
    const anchorX = Number.isFinite(entry.anchorX) ? entry.anchorX : (Number.isFinite(manifestMeta?.anchorX) ? manifestMeta.anchorX : Math.round(frameWidth / 2));
    const anchorY = Number.isFinite(entry.footY) ? entry.footY : (Number.isFinite(manifestMeta?.footY) ? manifestMeta.footY : frameHeight);
    const fps = Math.max(1, Number(entry.fps) || 6);
    return {
      id: animId,
      label: text(entry.label) || animId,
      category: 'home-idle',
      tier: 'lv1',
      weaponVariant: text(weaponVariant),
      src: normalizePath(entry.file, './'),
      frameWidth,
      frameHeight,
      cols,
      rows,
      frameCount,
      frameOrder: Array.from({ length: frameCount }, (_, i) => i),
      fps,
      anchorX,
      anchorY,
      scale: 1,
      loop: entry.loop === true,
      repeatCount: 1,
      returnTo: entry.loop === true ? null : 'idle',
      durationMs: Number.isFinite(entry.durationMs) ? entry.durationMs : Math.round((frameCount / fps) * 1000),
      facing: manifestMeta?.facing || 'left',
      flipForRight: manifestMeta?.flipHorizontallyForRightFacing !== false
    };
  }

  function resolveHomeIdleAnimation(animId, options = {}) {
    const {
      weaponType = '',
      weaponId = '',
      requireLoaded = false,
      activeHomeIdleManifest = homeIdleManifest,
      ImageCtor = globalThis.Image
    } = options;
    const variant = normalizeWeaponVariantType(weaponType || weaponId);
    const candidates = [];
    const seen = new Set();
    const push = spec => {
      if (!spec || !spec.src || seen.has(spec.src)) return;
      seen.add(spec.src);
      candidates.push(spec);
    };
    const variantAnims = variant ? activeHomeIdleManifest?.weaponVariants?.[variant] : null;
    if (variantAnims && own(variantAnims, animId)) {
      push(normalizeHomeIdleEntry(animId, variantAnims[animId], activeHomeIdleManifest, variant));
    }
    const anims = activeHomeIdleManifest?.animations;
    if (anims && own(anims, animId)) {
      push(normalizeHomeIdleEntry(animId, anims[animId], activeHomeIdleManifest, ''));
    }
    if (!candidates.length) return null;
    if (!requireLoaded) {
      for (const spec of candidates) {
        const rec = imageCache.get(spec.src);
        if (rec?.status === 'error') continue;
        return spec;
      }
      return null;
    }
    for (const spec of candidates) {
      const rec = getImageRecord(spec.src, ImageCtor);
      if (rec?.status === 'ready' && rec.image && rec.image.complete && rec.image.naturalWidth > 0) {
        return { ...spec, image: rec.image };
      }
    }
    return null;
  }

  function preloadHomeIdle(weaponTypeOrId = '') {
    const variant = normalizeWeaponVariantType(weaponTypeOrId);
    for (const animId of HOME_IDLE_ANIMATIONS) {
      const spec = resolveHomeIdleAnimation(animId, { weaponType: variant, requireLoaded: false });
      if (spec) getImageRecord(spec.src);
      if (variant) {
        const baseSpec = resolveHomeIdleAnimation(animId, { requireLoaded: false });
        if (baseSpec && baseSpec.src !== spec?.src) getImageRecord(baseSpec.src);
      }
    }
    if (variant) {
      const idleSpec = resolveHomeIdleAnimation('idle', { weaponType: variant, requireLoaded: false });
      if (idleSpec) getImageRecord(idleSpec.src);
    }
  }

  function locomotionForCombo(combo = 0) {
    const c = Math.max(0, Math.floor(Number(combo) || 0));
    if (c >= 5) return 'sprint';
    if (c >= 3) return 'run';
    return 'walk';
  }

  function locomotionLabel(combo = 0) {
    const mode = locomotionForCombo(combo);
    if (mode === 'sprint') return 'Sprinten!';
    if (mode === 'run') return 'Rennen';
    return 'Unterwegs';
  }

  function preloadWeaponVariant(weaponTypeOrId = '', level = 1) {
    const variant = normalizeWeaponVariantType(weaponTypeOrId);
    if (!variant) return false;
    for (const animId of ['idle', 'walk', 'run', 'sprint']) {
      const spec = resolveAnimation(animId, { level, weaponType: variant, requireLoaded: false });
      if (spec) getImageRecord(spec.src);
    }
    preloadHomeIdle(variant);
    return true;
  }

  function weaponAnimIdFor(weaponTypeOrId) {
    const key = text(weaponTypeOrId);
    if (!key) return WEAPON_ANIMATIONS.sword;
    if (own(WEAPON_ANIMATIONS, key)) return WEAPON_ANIMATIONS[key];
    if (Object.values(WEAPON_ANIMATIONS).includes(key)) return key;
    if (typeof globalThis.AxiomHeroRpg?.weaponTypeFor === 'function') {
      const wt = globalThis.AxiomHeroRpg.weaponTypeFor(key);
      if (own(WEAPON_ANIMATIONS, wt)) return WEAPON_ANIMATIONS[wt];
    }
    return WEAPON_ANIMATIONS.sword;
  }

  function resolveWeaponAnimation(weaponTypeOrId, options = {}) {
    const {
      level = 1,
      requireLoaded = false,
      fallbackToHero = true,
      activeCatalog = catalog,
      activeManifest = manifest,
      ImageCtor = globalThis.Image
    } = options;
    const animId = weaponAnimIdFor(weaponTypeOrId);
    const catalogAnims = Array.isArray(activeCatalog?.animations) ? activeCatalog.animations : [];
    const entry = catalogAnims.find(item => item.id === animId && item.status !== 'pending');
    const spec = entry ? normalizeCatalogEntry(entry, activeCatalog) : null;
    if (spec) {
      if (!requireLoaded) {
        const rec = imageCache.get(spec.src);
        if (rec?.status !== 'error') return spec;
      } else {
        const rec = getImageRecord(spec.src, ImageCtor);
        if (rec?.status === 'ready' && rec.image && rec.image.complete && rec.image.naturalWidth > 0) {
          return { ...spec, image: rec.image };
        }
      }
    }
    if (!fallbackToHero) return null;
    const fallbackCore = animId === 'action-shield-block' ? 'hit' : 'attack';
    return resolveAnimation(fallbackCore, { level, requireLoaded, activeManifest, activeCatalog, ImageCtor });
  }

  function normalizeProjectileEntry(entry) {
    if (!entry || !entry.id || !entry.file) return null;
    const cols = Math.max(1, Number(entry.cols) || Number(entry.frameCount) || 1);
    const rows = Math.max(1, Number(entry.rows) || 1);
    const frameCount = Math.max(1, Number(entry.frameCount) || cols * rows);
    const frameWidth = Math.max(1, Number(entry.frameWidth) || 24);
    const frameHeight = Math.max(1, Number(entry.frameHeight) || 16);
    const fps = Math.max(1, Number(entry.fps) || 12);
    const facing = entry.facing || 'left';
    return {
      id: entry.id,
      category: 'projectile',
      src: normalizePath(entry.file, './'),
      frameWidth,
      frameHeight,
      cols,
      rows,
      frameCount,
      frameOrder: Array.from({ length: frameCount }, (_, i) => i),
      fps,
      anchorX: Math.round(frameWidth / 2),
      anchorY: Math.round(frameHeight / 2),
      scale: 1,
      loop: true,
      repeatCount: 1,
      returnTo: null,
      durationMs: Math.round((frameCount / fps) * 1000),
      facing,
      flipForRight: facing === 'left'
    };
  }

  function resolveProjectile(projectileId, options = {}) {
    const { requireLoaded = false, activeCatalog = catalog, ImageCtor = globalThis.Image } = options;
    const list = Array.isArray(activeCatalog?.projectiles) ? activeCatalog.projectiles : [];
    const entry = list.find(item => item.id === projectileId);
    const spec = entry ? normalizeProjectileEntry(entry) : null;
    if (!spec) return null;
    if (!requireLoaded) {
      const rec = imageCache.get(spec.src);
      return rec?.status === 'error' ? null : spec;
    }
    const rec = getImageRecord(spec.src, ImageCtor);
    if (rec?.status === 'ready' && rec.image && rec.image.complete && rec.image.naturalWidth > 0) {
      return { ...spec, image: rec.image };
    }
    return null;
  }

  function preloadWeapons() {
    for (const animId of Object.values(WEAPON_ANIMATIONS)) {
      const spec = resolveWeaponAnimation(animId, { requireLoaded: false, fallbackToHero: false });
      if (spec) getImageRecord(spec.src);
    }
    for (const projId of PROJECTILE_IDS) {
      const pSpec = resolveProjectile(projId, { requireLoaded: false });
      if (pSpec) getImageRecord(pSpec.src);
    }
  }

  function resolveItemIcon(itemIdOrPath, options = {}) {
    const { requireLoaded = false, ImageCtor = globalThis.Image } = options;
    const raw = text(itemIdOrPath);
    if (!raw) return null;
    const fromCatalog = typeof globalThis.AxiomHeroRpg?.itemById === 'function'
      ? globalThis.AxiomHeroRpg.itemById(raw)?.asset
      : '';
    const file = fromCatalog || (/\.png$/i.test(raw) ? raw : '');
    const src = normalizePath(file, './');
    if (!src) return null;
    const spec = { id: raw, category: 'item-icon', src, frameWidth: 32, frameHeight: 32, anchorX: 16, anchorY: 16 };
    if (!requireLoaded) {
      const rec = imageCache.get(src);
      return rec?.status === 'error' ? null : spec;
    }
    const rec = getImageRecord(src, ImageCtor);
    if (rec?.status === 'ready' && rec.image && rec.image.complete && rec.image.naturalWidth > 0) {
      return { ...spec, image: rec.image };
    }
    return null;
  }

  function preloadItemIcons(ids = []) {
    for (const id of Array.isArray(ids) ? ids : [ids]) {
      const spec = resolveItemIcon(id, { requireLoaded: false });
      if (spec) getImageRecord(spec.src);
    }
  }

  function obstacleForWorld(world = 'frostpeak', seed = 0) {
    if (world && own(WORLD_OBSTACLES, world)) return WORLD_OBSTACLES[world];
    const idx = Math.abs(Math.floor(Number(seed) || 0)) % OBSTACLE_IDS.length;
    return OBSTACLE_IDS[idx];
  }

  function normalizeObstacleEntry(obstacleId, animId, entry, manifestMeta) {
    if (!entry || !entry.file) return null;
    const cols = Math.max(1, Number(entry.cols) || Number(entry.frames) || 1);
    const rows = Math.max(1, Number(entry.rows) || 1);
    const frameCount = Math.max(1, Number(entry.frames) || cols * rows);
    const frameWidth = Math.max(1, Number(entry.frameWidth) || Number(manifestMeta?.frameWidth) || 48);
    const frameHeight = Math.max(1, Number(entry.frameHeight) || Number(manifestMeta?.frameHeight) || 48);
    const anchorX = Number.isFinite(entry.anchorX) ? entry.anchorX : (Number.isFinite(manifestMeta?.anchorX) ? manifestMeta.anchorX : Math.round(frameWidth / 2));
    const anchorY = Number.isFinite(entry.footY) ? entry.footY : (Number.isFinite(manifestMeta?.footY) ? manifestMeta.footY : frameHeight);
    const fps = Math.max(1, Number(entry.fps) || 8);
    const returnTo = animId === 'cleared' ? null : (animId === 'smash' || animId === 'bomb') ? 'cleared' : (entry.loop === true ? null : 'idle');
    return {
      id: animId,
      obstacleId,
      label: `${obstacleId}:${animId}`,
      category: 'obstacle',
      src: normalizePath(entry.file, './'),
      frameWidth,
      frameHeight,
      cols,
      rows,
      frameCount,
      frameOrder: Array.from({ length: frameCount }, (_, i) => i),
      fps,
      anchorX,
      anchorY,
      scale: 1,
      loop: entry.loop === true,
      repeatCount: 1,
      returnTo,
      durationMs: Math.round((frameCount / fps) * 1000)
    };
  }

  function resolveObstacleCandidates(obstacleId, animId = 'idle', { activeObstaclesManifest = obstaclesManifest } = {}) {
    const obstacles = activeObstaclesManifest?.obstacles;
    if (!obstacles || typeof obstacles !== 'object') return [];
    const targetId = own(obstacles, obstacleId) ? obstacleId : (own(obstacles, 'rune-stone') ? 'rune-stone' : Object.keys(obstacles)[0]);
    const obs = targetId ? obstacles[targetId] : null;
    if (!obs || !obs.animations) return [];
    const candidates = [];
    const seenSrc = new Set();
    const push = spec => {
      if (!spec || !spec.src || seenSrc.has(spec.src)) return;
      seenSrc.add(spec.src);
      candidates.push(spec);
    };
    const key = text(animId) || 'idle';
    if (own(obs.animations, key)) {
      push(normalizeObstacleEntry(targetId, key, obs.animations[key], activeObstaclesManifest));
    }
    if (key !== 'idle' && own(obs.animations, 'idle')) {
      push(normalizeObstacleEntry(targetId, 'idle', obs.animations.idle, activeObstaclesManifest));
    }
    return candidates;
  }

  function resolveObstacleAnimation(obstacleId, animId = 'idle', options = {}) {
    const { requireLoaded = false, activeObstaclesManifest = obstaclesManifest, ImageCtor = globalThis.Image } = options;
    const candidates = resolveObstacleCandidates(obstacleId, animId, { activeObstaclesManifest });
    if (!candidates.length) return null;
    if (!requireLoaded) {
      for (const spec of candidates) {
        const rec = imageCache.get(spec.src);
        if (rec?.status === 'error') continue;
        return spec;
      }
      return null;
    }
    for (const spec of candidates) {
      const rec = getImageRecord(spec.src, ImageCtor);
      if (rec?.status === 'ready' && rec.image && rec.image.complete && rec.image.naturalWidth > 0) {
        return { ...spec, image: rec.image };
      }
    }
    return null;
  }

  function preloadObstacles(obstacleId = '') {
    const ids = obstacleId ? [obstacleId] : OBSTACLE_IDS;
    for (const id of ids) {
      for (const animId of OBSTACLE_ANIMATIONS) {
        const spec = resolveObstacleAnimation(id, animId, { requireLoaded: false });
        if (spec) getImageRecord(spec.src);
      }
    }
  }

  function seasonForDate(date = new Date()) {
    const valid = date && typeof date.getMonth === 'function' && typeof date.getTime === 'function' && !Number.isNaN(date.getTime());
    const d = valid ? date : new Date();
    const month = d.getMonth() + 1;
    if (month >= 3 && month <= 5) return 'spring';
    if (month >= 6 && month <= 8) return 'summer';
    if (month >= 9 && month <= 11) return 'autumn';
    return 'winter';
  }

  function timeOfDayForDate(date = new Date()) {
    const valid = date && typeof date.getHours === 'function' && typeof date.getTime === 'function' && !Number.isNaN(date.getTime());
    const d = valid ? date : new Date();
    const hour = d.getHours();
    if (hour >= 5 && hour < 11) return 'morning';
    if (hour >= 11 && hour < 17) return 'noon';
    if (hour >= 17 && hour < 21) return 'evening';
    return 'night';
  }

  function resolveBackgroundLayers(world = 'frostpeak', options = {}) {
    const {
      season,
      timeOfDay,
      date = new Date(),
      requireLoaded = false,
      activeBackgroundsManifest = backgroundsManifest,
      ImageCtor = globalThis.Image
    } = options;
    const key = text(world) || 'frostpeak';
    const resolvedSeason = BACKGROUND_SEASONS.includes(season) ? season : seasonForDate(date);
    const resolvedTime = BACKGROUND_TIMES.includes(timeOfDay) ? timeOfDay : timeOfDayForDate(date);

    let spec = null;
    if (own(STATIC_BIOME_BACKGROUNDS, key)) {
      const s = STATIC_BIOME_BACKGROUNDS[key];
      spec = {
        world: key,
        season: resolvedSeason,
        timeOfDay: resolvedTime,
        far: s.far,
        mid: s.mid,
        ground: s.ground,
        speeds: { ...s.speeds }
      };
    } else if (activeBackgroundsManifest?.scenes && own(activeBackgroundsManifest.scenes, key)) {
      const entry = activeBackgroundsManifest.scenes[key]?.parallax?.[resolvedSeason]?.[resolvedTime];
      if (entry && entry.far && entry.mid && entry.ground) {
        const speeds = entry.parallax || activeBackgroundsManifest.parallaxSpeeds || { far: 0.15, mid: 0.45, ground: 1 };
        spec = {
          world: key,
          season: resolvedSeason,
          timeOfDay: resolvedTime,
          far: normalizePath(entry.far, './'),
          mid: normalizePath(entry.mid, './'),
          ground: normalizePath(entry.ground, './'),
          speeds: {
            far: Number(speeds.far) || 0.15,
            mid: Number(speeds.mid) || 0.45,
            ground: Number(speeds.ground) || 1
          }
        };
      }
    }
    if (!spec) return null;
    if (!requireLoaded) {
      if ([spec.far, spec.mid, spec.ground].some(src => imageCache.get(src)?.status === 'error')) return null;
      return spec;
    }
    const farRec = getImageRecord(spec.far, ImageCtor);
    const midRec = getImageRecord(spec.mid, ImageCtor);
    const groundRec = getImageRecord(spec.ground, ImageCtor);
    const ready = r => !!(r?.status === 'ready' && r.image && r.image.complete && r.image.naturalWidth > 0);
    if (ready(farRec) && ready(midRec) && ready(groundRec)) {
      return {
        ...spec,
        images: { far: farRec.image, mid: midRec.image, ground: groundRec.image }
      };
    }
    return null;
  }

  function preloadBackground(world = 'frostpeak', options = {}) {
    const spec = resolveBackgroundLayers(world, { ...options, requireLoaded: false });
    if (!spec) return false;
    getImageRecord(spec.far);
    getImageRecord(spec.mid);
    getImageRecord(spec.ground);
    return true;
  }

  function tierForLevel(level = 1, activeManifest = manifest) {
    const tiers = activeManifest?.tiers;
    if (!tiers || typeof tiers !== 'object') return 'lv1';
    const numericLevel = Math.max(1, Number(level) || 1);
    const sorted = Object.entries(tiers)
      .map(([id, data]) => ({ id, minLevel: Math.max(1, Number(data?.minLevel) || 1) }))
      .sort((a, b) => b.minLevel - a.minLevel);
    for (const item of sorted) {
      if (numericLevel >= item.minLevel) return item.id;
    }
    return sorted[sorted.length - 1]?.id || 'lv1';
  }

  function tierChain(startTier, activeManifest = manifest) {
    const tiers = activeManifest?.tiers;
    if (!tiers || typeof tiers !== 'object') return [];
    const chain = [];
    const seen = new Set();
    let cursor = own(tiers, startTier) ? startTier : null;
    while (cursor && !seen.has(cursor) && own(tiers, cursor)) {
      seen.add(cursor);
      chain.push(cursor);
      cursor = tiers[cursor]?.fallbackTier || null;
    }
    if (!seen.has('lv1') && own(tiers, 'lv1')) chain.push('lv1');
    return chain;
  }

  function getImageRecord(src, ImageCtor = globalThis.Image) {
    if (!src) return null;
    let record = imageCache.get(src);
    if (record) return record;
    if (typeof ImageCtor !== 'function') return null;
    record = { src, image: null, status: 'loading' };
    imageCache.set(src, record);
    try {
      const img = new ImageCtor();
      record.image = img;
      img.onload = () => {
        record.status = img.naturalWidth > 0 ? 'ready' : 'error';
        notify();
      };
      img.onerror = () => {
        record.status = 'error';
        notify();
      };
      img.src = src;
      if (img.complete && img.naturalWidth > 0) record.status = 'ready';
    } catch {
      record.status = 'error';
    }
    return record;
  }

  function resolveCandidates(animId, { level = 1, weaponType = '', weaponId = '', activeManifest = manifest, activeCatalog = catalog } = {}) {
    const candidates = [];
    const seenSrc = new Set();
    const push = spec => {
      if (!spec || !spec.src || seenSrc.has(spec.src)) return;
      seenSrc.add(spec.src);
      candidates.push(spec);
    };

    const rawId = text(animId) || 'idle';
    const catalogAnims = Array.isArray(activeCatalog?.animations) ? activeCatalog.animations : [];
    const catalogMatch = catalogAnims.find(item => item.id === rawId && item.status !== 'pending');

    const isCatalogSpecific = /^(correct-|wrong-|result-|from-idle$)/.test(rawId);
    const coreId = isCatalogSpecific ? (CATALOG_FALLBACK_CORE[rawId] || 'idle') : (ANIM_ALIASES[rawId] || rawId);
    const startTier = tierForLevel(level, activeManifest);
    const chain = tierChain(startTier, activeManifest);
    const isHigherTier = startTier !== 'lv1' && own(activeManifest?.tiers, startTier);
    const repeatOverride = isReactionId(rawId) ? REACTION_REPEAT_COUNT : isResultId(rawId) ? RESULT_REPEAT_COUNT : null;
    const withOverrides = spec => (spec && repeatOverride && !spec.loop ? { ...spec, repeatCount: repeatOverride } : spec);
    const variant = normalizeWeaponVariantType(weaponType || weaponId);
    const variantCoreId = coreId === 'fromIdle' ? 'walk' : coreId;
    const LOCOMOTION_CHAIN = { sprint: ['sprint', 'run', 'walk'], run: ['run', 'walk'], walk: ['walk'] };
    const pushWeaponVariants = tierList => {
      if (!variant || (variantCoreId !== 'idle' && !LOCOMOTION_CHAIN[variantCoreId])) return;
      const keys = variantCoreId === 'idle' ? ['idle'] : [...LOCOMOTION_CHAIN[variantCoreId], 'idle'];
      for (const k of keys) {
        for (const tierId of tierList) {
          const vAnims = activeManifest?.tiers?.[tierId]?.weaponVariants?.[variant];
          if (vAnims && own(vAnims, k)) {
            const spec = normalizeTierEntry(tierId, k, vAnims[k], activeManifest);
            if (spec) push(withOverrides({ ...spec, weaponVariant: variant }));
          }
        }
      }
    };
    const pushCoreLocomotionFallback = tierList => {
      if (coreId !== 'run' && coreId !== 'sprint') return;
      const fallbacks = coreId === 'sprint' ? ['run', 'walk'] : ['walk'];
      for (const fb of fallbacks) {
        for (const tierId of tierList) {
          const anims = activeManifest?.tiers?.[tierId]?.animations;
          if (anims && own(anims, fb)) {
            push(withOverrides(normalizeTierEntry(tierId, fb, anims[fb], activeManifest)));
          }
        }
      }
    };

    if (isHigherTier) {
      // Evolved tiers (lv3, lv5, lv7, lv10) keep their tier appearance in Quiz, Story & Arena
      // instead of downgrading to lv1 catalog sprites.
      const higherChain = chain.filter(tierId => tierId !== 'lv1');
      pushWeaponVariants(higherChain);
      for (const tierId of higherChain) {
        const anims = activeManifest?.tiers?.[tierId]?.animations;
        if (anims && own(anims, coreId)) {
          push(withOverrides(normalizeTierEntry(tierId, coreId, anims[coreId], activeManifest)));
        }
      }
      pushCoreLocomotionFallback(higherChain);
      if (coreId !== 'idle') {
        for (const tierId of higherChain) {
          const anims = activeManifest?.tiers?.[tierId]?.animations;
          if (anims && own(anims, 'idle')) {
            push(normalizeTierEntry(tierId, 'idle', anims.idle, activeManifest));
          }
        }
      }
      // Fallbacks if higher-tier PNGs fail to load offline
      pushWeaponVariants(['lv1']);
      if (isCatalogSpecific && catalogMatch) {
        push(normalizeCatalogEntry(catalogMatch, activeCatalog));
      }
      const lv1Anims = activeManifest?.tiers?.lv1?.animations;
      if (lv1Anims && own(lv1Anims, coreId)) {
        push(withOverrides(normalizeTierEntry('lv1', coreId, lv1Anims[coreId], activeManifest)));
      }
      if (!isCatalogSpecific && catalogMatch) {
        push(normalizeCatalogEntry(catalogMatch, activeCatalog));
      }
      if (coreId !== 'idle' && lv1Anims && own(lv1Anims, 'idle')) {
        push(normalizeTierEntry('lv1', 'idle', lv1Anims.idle, activeManifest));
      }
      return candidates;
    }

    // Level 1–2 (lv1): weapon variants override idle/walk/from-idle so non-sword weapons never show a sword.
    pushWeaponVariants(chain);

    // Catalog reactions, results and transitions match the lv1 hero sprite directly.
    if (isCatalogSpecific && catalogMatch) {
      push(normalizeCatalogEntry(catalogMatch, activeCatalog));
    }

    // Core tier animations walk from the hero's level tier down the fallbackTier chain.
    for (const tierId of chain) {
      const anims = activeManifest?.tiers?.[tierId]?.animations;
      if (anims && own(anims, coreId)) {
        push(withOverrides(normalizeTierEntry(tierId, coreId, anims[coreId], activeManifest)));
      }
    }
    pushCoreLocomotionFallback(chain);

    // Non-tier catalog fallback (e.g. idle/walk if manifest hasn't loaded yet).
    if (!isCatalogSpecific && catalogMatch) {
      push(normalizeCatalogEntry(catalogMatch, activeCatalog));
    }

    // Last-resort idle fallback down the tier chain before procedural renderer fallback.
    if (coreId !== 'idle') {
      for (const tierId of chain) {
        const anims = activeManifest?.tiers?.[tierId]?.animations;
        if (anims && own(anims, 'idle')) {
          push(normalizeTierEntry(tierId, 'idle', anims.idle, activeManifest));
        }
      }
    }

    return candidates;
  }

  function resolveAnimation(animId, options = {}) {
    const { level = 1, weaponType = '', weaponId = '', requireLoaded = false, activeManifest = manifest, activeCatalog = catalog, ImageCtor = globalThis.Image } = options;
    const candidates = resolveCandidates(animId, { level, weaponType, weaponId, activeManifest, activeCatalog });
    if (!candidates.length) return null;

    if (!requireLoaded) {
      for (const spec of candidates) {
        const rec = imageCache.get(spec.src);
        if (rec?.status === 'error') continue;
        return spec;
      }
      return null;
    }

    for (const spec of candidates) {
      const rec = getImageRecord(spec.src, ImageCtor);
      if (rec?.status === 'ready' && rec.image && rec.image.complete && rec.image.naturalWidth > 0) {
        return { ...spec, image: rec.image };
      }
    }
    return null;
  }

  function sampleFrame(spec, elapsedMs = 0, animate = true, options = {}) {
    if (!spec) return null;
    const order = spec.frameOrder?.length ? spec.frameOrder : [0];
    const fps = Math.max(1, Number(spec.fps) || 8);
    const repeats = spec.loop ? 1 : Math.max(1, Math.floor(Number(options?.repeatCount ?? spec.repeatCount) || 1));
    const totalSteps = order.length * repeats;
    const totalDurationMs = Math.round((totalSteps / fps) * 1000);
    if (!animate) {
      // Static calm pose for reduced motion (mid-pose for reactions/results, frame 0 for idle/walk).
      const staticStep = spec.loop ? 0 : Math.min(order.length - 1, Math.floor(order.length / 2));
      const frameIndex = order[staticStep] || 0;
      const col = frameIndex % spec.cols;
      const row = Math.floor(frameIndex / spec.cols);
      return {
        spec,
        step: staticStep,
        cycle: 0,
        repeats,
        totalDurationMs,
        frameIndex,
        sx: col * spec.frameWidth,
        sy: row * spec.frameHeight,
        sw: spec.frameWidth,
        sh: spec.frameHeight,
        finished: false,
        returnTo: null
      };
    }
    const safeElapsed = Math.max(0, Number(elapsedMs) || 0);
    const rawStep = Math.floor((safeElapsed / 1000) * fps);
    const finished = !spec.loop && rawStep >= totalSteps;
    const step = spec.loop ? rawStep % order.length : (finished ? order.length - 1 : rawStep % order.length);
    const cycle = spec.loop ? Math.floor(rawStep / order.length) : Math.min(repeats - 1, Math.floor(rawStep / order.length));
    const frameIndex = order[step] || 0;
    const col = frameIndex % spec.cols;
    const row = Math.floor(frameIndex / spec.cols);
    return {
      spec,
      step,
      cycle,
      repeats,
      totalDurationMs,
      frameIndex,
      sx: col * spec.frameWidth,
      sy: row * spec.frameHeight,
      sw: spec.frameWidth,
      sh: spec.frameHeight,
      finished,
      returnTo: finished ? (spec.returnTo === undefined ? 'idle' : spec.returnTo) : null
    };
  }

  function pickQuizReaction({ correct = false, kind = '', category = '', combo = 0, seed = 0 } = {}) {
    const cat = text(category).toLocaleLowerCase('de');
    const idx = Math.abs(Number(seed) || 0);
    if (correct) {
      if (kind === 'levelup') return 'correct-energy-burst';
      if (kind === 'comeback') return 'correct-power-up';
      if (combo >= 3) return idx % 2 === 0 ? 'correct-victory-jump' : 'correct-energy-burst';
      if (cat.includes('beweis') || cat.includes('zusammenh')) return idx % 2 === 0 ? 'correct-magic-cast' : 'correct-power-up';
      return CORRECT_ANIMATIONS[idx % CORRECT_ANIMATIONS.length];
    }
    if (cat.includes('beweis')) return idx % 2 === 0 ? 'wrong-failed-magic' : 'wrong-confused';
    return WRONG_ANIMATIONS[idx % WRONG_ANIMATIONS.length];
  }

  function pickQuizResult({ correct = 0, total = 0 } = {}) {
    const ratio = total > 0 ? correct / total : 0;
    if (ratio >= 0.9) return RESULT_ANIMATIONS.legendary;
    if (ratio >= 0.6) return RESULT_ANIMATIONS.heroic;
    return RESULT_ANIMATIONS.rise;
  }

  function reactionLabel(animId) {
    const entry = Array.isArray(catalog?.animations) ? catalog.animations.find(item => item.id === animId) : null;
    if (entry?.label) return entry.label;
    const fallbacks = {
      'from-idle': 'Aufbruch',
      walk: 'Unterwegs',
      run: 'Rennen',
      sprint: 'Sprinten!',
      idle: 'Bereit',
      'correct-sword-slash': 'Starker Treffer!',
      'correct-magic-cast': 'Magischer Beweis!',
      'correct-power-up': 'Energie gesammelt!',
      'correct-energy-burst': 'Energiewelle!',
      'correct-victory-jump': 'Freudensprung!',
      'wrong-confused': 'Kurz nachdenken',
      'wrong-stumble': 'Kurz gestolpert',
      'wrong-failed-magic': 'Zauber verpufft',
      'wrong-exhausted': 'Kurz durchatmen',
      'wrong-determination': 'Weiter geht’s!',
      'result-legendary-victory': 'Legendärer Sieg!',
      'result-heroic-victory': 'Heroischer Sieg!',
      'result-rise-again': 'Wieder aufstehen!'
    };
    return fallbacks[animId] || 'Bereit';
  }

  function preloadQuizAnimations(level = 1) {
    for (const animId of ['from-idle', ...CORRECT_ANIMATIONS, ...WRONG_ANIMATIONS, ...Object.values(RESULT_ANIMATIONS)]) {
      const spec = resolveAnimation(animId, { level, requireLoaded: false });
      if (spec) getImageRecord(spec.src);
    }
  }

  function preloadForLevel(level = 1, { includeQuiz = false, weaponType = '', weaponId = '' } = {}) {
    for (const animId of ['idle', 'walk', 'run', 'sprint', 'from-idle', 'attack', 'special', 'hit', 'victory']) {
      const spec = resolveAnimation(animId, { level, weaponType, weaponId, requireLoaded: false });
      if (spec) getImageRecord(spec.src);
    }
    if (weaponType || weaponId) preloadWeaponVariant(weaponType || weaponId, level);
    if (includeQuiz) preloadQuizAnimations(level);
  }

  function tierMeta(level = 1, activeManifest = manifest) {
    const id = tierForLevel(level, activeManifest);
    const entry = activeManifest?.tiers?.[id] || null;
    return entry ? { id, minLevel: entry.minLevel, title: text(entry.title), status: text(entry.status) } : { id, minLevel: 1, title: '', status: '' };
  }

  function loadData(nextManifest, nextCatalog, nextBossesManifest, nextWeaponEffectsManifest, nextHomeIdleManifest, nextObstaclesManifest, nextBackgroundsManifest) {
    if (nextManifest && typeof nextManifest === 'object') manifest = nextManifest;
    if (nextCatalog && typeof nextCatalog === 'object') catalog = nextCatalog;
    if (nextBossesManifest && typeof nextBossesManifest === 'object') bossesManifest = nextBossesManifest;
    if (nextWeaponEffectsManifest && typeof nextWeaponEffectsManifest === 'object') weaponEffectsManifest = nextWeaponEffectsManifest;
    if (nextHomeIdleManifest && typeof nextHomeIdleManifest === 'object') homeIdleManifest = nextHomeIdleManifest;
    if (nextObstaclesManifest && typeof nextObstaclesManifest === 'object') obstaclesManifest = nextObstaclesManifest;
    if (nextBackgroundsManifest && typeof nextBackgroundsManifest === 'object') backgroundsManifest = nextBackgroundsManifest;
    notify();
  }

  function loadObstaclesData(nextObstaclesManifest) {
    if (nextObstaclesManifest && typeof nextObstaclesManifest === 'object') {
      obstaclesManifest = nextObstaclesManifest;
      notify();
    }
  }

  function loadBackgroundsData(nextBackgroundsManifest) {
    if (nextBackgroundsManifest && typeof nextBackgroundsManifest === 'object') {
      backgroundsManifest = nextBackgroundsManifest;
      notify();
    }
  }

  function loadBossesData(nextBossesManifest) {
    if (nextBossesManifest && typeof nextBossesManifest === 'object') {
      bossesManifest = nextBossesManifest;
      notify();
    }
  }

  function loadWeaponEffectsData(nextWeaponEffectsManifest) {
    if (nextWeaponEffectsManifest && typeof nextWeaponEffectsManifest === 'object') {
      weaponEffectsManifest = nextWeaponEffectsManifest;
      notify();
    }
  }

  function loadHomeIdleData(nextHomeIdleManifest) {
    if (nextHomeIdleManifest && typeof nextHomeIdleManifest === 'object') {
      homeIdleManifest = nextHomeIdleManifest;
      notify();
    }
  }

  function init(fetchImpl = globalThis.fetch) {
    if (initPromise) return initPromise;
    if (typeof fetchImpl !== 'function') return Promise.resolve(false);
    const loadJson = url => fetchImpl(url).then(res => (res && res.ok ? res.json() : null)).catch(() => null);
    initPromise = Promise.all([loadJson(MANIFEST_URL), loadJson(CATALOG_URL), loadJson(BOSSES_MANIFEST_URL), loadJson(WEAPON_EFFECTS_MANIFEST_URL), loadJson(HOME_IDLE_MANIFEST_URL), loadJson(OBSTACLES_MANIFEST_URL), loadJson(BACKGROUNDS_MANIFEST_URL)]).then(([m, c, b, w, h, o, bg]) => {
      if (m) manifest = m;
      if (c) catalog = c;
      if (b) bossesManifest = b;
      if (w) weaponEffectsManifest = w;
      if (h) homeIdleManifest = h;
      if (o) obstaclesManifest = o;
      if (bg) backgroundsManifest = bg;
      if (manifest || catalog || bossesManifest || weaponEffectsManifest || homeIdleManifest || obstaclesManifest || backgroundsManifest) {
        preloadForLevel(1);
        if (catalog) preloadWeapons();
        if (weaponEffectsManifest) preloadWeaponEffects();
        if (homeIdleManifest) preloadHomeIdle();
        if (obstaclesManifest) preloadObstacles();
        if (backgroundsManifest) {
          for (const wKey of ['ruins', 'frostpeak', 'emberfoundry', 'moonarchive']) preloadBackground(wKey);
        }
        for (const wKey of Object.keys(STATIC_BIOME_BACKGROUNDS)) preloadBackground(wKey);
        notify();
        return true;
      }
      return false;
    });
    return initPromise;
  }

  function reset() {
    manifest = null;
    catalog = null;
    bossesManifest = null;
    weaponEffectsManifest = null;
    homeIdleManifest = null;
    obstaclesManifest = null;
    backgroundsManifest = null;
    initPromise = null;
    imageCache.clear();
  }

  return {
    MANIFEST_URL,
    CATALOG_URL,
    BOSSES_MANIFEST_URL,
    WEAPON_EFFECTS_MANIFEST_URL,
    HOME_IDLE_MANIFEST_URL,
    OBSTACLES_MANIFEST_URL,
    ITEMS_MANIFEST_URL,
    BACKGROUNDS_MANIFEST_URL,
    CORRECT_ANIMATIONS,
    WRONG_ANIMATIONS,
    RESULT_ANIMATIONS,
    BOSS_ANIMATIONS,
    HOME_IDLE_ANIMATIONS,
    HERO_WEAPON_VARIANT_TYPES,
    WEAPON_ANIMATIONS,
    PROJECTILE_IDS,
    OBSTACLE_IDS,
    OBSTACLE_ANIMATIONS,
    WORLD_OBSTACLES,
    STATIC_BIOME_BACKGROUNDS,
    BACKGROUND_SEASONS,
    BACKGROUND_TIMES,
    REACTION_REPEAT_COUNT,
    RESULT_REPEAT_COUNT,
    tierForLevel,
    tierChain,
    tierMeta,
    resolveCandidates,
    resolveAnimation,
    resolveBossCandidates,
    resolveBossAnimation,
    resolveWeaponEffectCandidates,
    resolveWeaponEffect,
    resolveHomeIdleAnimation,
    normalizeWeaponVariantType,
    locomotionForCombo,
    locomotionLabel,
    weaponAnimIdFor,
    resolveWeaponAnimation,
    resolveProjectile,
    resolveItemIcon,
    preloadItemIcons,
    obstacleForWorld,
    resolveObstacleCandidates,
    resolveObstacleAnimation,
    seasonForDate,
    timeOfDayForDate,
    resolveBackgroundLayers,
    preloadBackground,
    sampleFrame,
    pickQuizReaction,
    pickQuizResult,
    reactionLabel,
    preloadForLevel,
    preloadQuizAnimations,
    preloadBoss,
    preloadWeaponEffect,
    preloadWeaponEffects,
    preloadHomeIdle,
    preloadWeaponVariant,
    preloadWeapons,
    preloadObstacles,
    loadData,
    loadBossesData,
    loadWeaponEffectsData,
    loadHomeIdleData,
    loadObstaclesData,
    loadBackgroundsData,
    init,
    onUpdate,
    reset,
    state: () => ({ hasManifest: !!manifest, hasCatalog: !!catalog, hasBossesManifest: !!bossesManifest, hasWeaponEffectsManifest: !!weaponEffectsManifest, hasHomeIdleManifest: !!homeIdleManifest, hasObstaclesManifest: !!obstaclesManifest, hasBackgroundsManifest: !!backgroundsManifest, cachedImages: imageCache.size })
  };
})();
