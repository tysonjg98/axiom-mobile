/* Hero-Startseite: Charaktername, Abenteuernavigation aus echtem Lernstand und kompakte Fantasy-RPG-Darstellung.
   Reine Logikfunktionen sind unabhängig vom DOM testbar; optionale RPG-Module lassen sich später direkt einhängen. */
globalThis.AxiomHeroHome = (() => {
  const DEFAULT_NAME = 'Mein Hero';
  const MAX_NAME_LENGTH = 24;
  const RANKS = Object.freeze(['Novize der Axiome', 'Wanderer der Strukturen', 'Hüter der Beweise', 'Meister der Axiome']);
  const STAGE_TAGS = Object.freeze(['Novize', 'Wanderer', 'Hüter', 'Meister']);
  const WORLD_LABELS = Object.freeze({
    ruins: 'Vergessene Ruinen',
    frostpeak: 'Kristallgebirge',
    emberfoundry: 'Unterirdische Schmiede',
    moonarchive: 'Astrale Inseln',
    'verdant-vale': 'Smaragdtal',
    'ember-spire': 'Glutturm'
  });
  const OPTIONAL_MODULES = [
    { id: 'quests', icon: '✦', title: 'Quests', status: 'Vorbereitet', detail: 'Optionale Lernziele aus deinen Kapiteln folgen in einer späteren Phase.' },
    { id: 'skill-tree', icon: '◈', title: 'Skill Tree', status: 'Vorbereitet', detail: 'Kompetenzpfade auf Basis deiner Fähigkeiten folgen in einer späteren Phase.' },
    { id: 'equipment', icon: '⛨', title: 'Ausrüstung', status: 'Vorbereitet', detail: 'Kosmetische Ausrüstung für deinen Hero folgt in einer späteren Phase.' }
  ];

  const cleanText = value => typeof value === 'string' ? value : '';
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj || {}, key);

  function sanitizeName(value) {
    return cleanText(value)
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_NAME_LENGTH);
  }

  function hasCustomName(hero) {
    return sanitizeName(hero?.name).length > 0;
  }

  function displayName(hero) {
    return sanitizeName(hero?.name) || DEFAULT_NAME;
  }

  function rankForStage(stage) {
    const index = Math.max(0, Math.min(RANKS.length - 1, Number(stage) || 0));
    return RANKS[index];
  }

  function stageTag(stage) {
    const index = Math.max(0, Math.min(STAGE_TAGS.length - 1, Number(stage) || 0));
    return STAGE_TAGS[index];
  }

  function heroBackdropWorld(state, worldCourses = []) {
    const map = state?.rpg?.map || {};
    const course = (worldCourses || []).find(item => item.id === map.course) || worldCourses[0];
    const region = course?.regions?.find(item => item.id === map.region) || course?.regions?.[0];
    if (region?.world && own(WORLD_LABELS, region.world)) return region.world;
    return 'frostpeak';
  }

  function worldLabel(world) {
    return WORLD_LABELS[world] || WORLD_LABELS.frostpeak;
  }

  function registerModule(spec) {
    if (!spec || typeof spec.id !== 'string' || !spec.id.trim()) return false;
    const index = OPTIONAL_MODULES.findIndex(item => item.id === spec.id);
    const entry = {
      id: spec.id,
      icon: cleanText(spec.icon) || '◇',
      title: cleanText(spec.title) || spec.id,
      status: cleanText(spec.status) || 'Aktiv',
      detail: cleanText(spec.detail),
      action: cleanText(spec.action)
    };
    if (index >= 0) OPTIONAL_MODULES[index] = entry;
    else OPTIONAL_MODULES.push(entry);
    return true;
  }

  function modules() {
    return OPTIONAL_MODULES.map(item => ({ ...item }));
  }

  function findResumeStory(state) {
    const progress = state?.rpg?.storyProgress || {};
    const stories = state?.stories || {};
    const candidates = Object.entries(progress)
      .filter(([id, entry]) => own(stories, id) && entry && entry.status !== 'complete' && Array.isArray(entry.visitedSceneIds) && entry.visitedSceneIds.length > 0)
      .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));
    if (!candidates.length) return null;
    const [storyId, entry] = candidates[0];
    const story = stories[storyId];
    const sceneIndex = Math.max(0, story.scenes.findIndex(scene => scene.id === entry.currentSceneId));
    return { storyId, story, entry, sceneIndex };
  }

  function resolveAdventure(state, { questions = [], concepts = [], chapters = [], now = Date.now() } = {}) {
    const reviews = state?.reviews || {};
    const dueAll = questions.filter(q => !own(reviews, q.id) || reviews[q.id].due <= now);
    const dueReviews = questions.filter(q => own(reviews, q.id) && reviews[q.id].tries > 0 && reviews[q.id].due <= now);
    const reviewValues = Object.values(reviews);
    const tries = reviewValues.reduce((sum, item) => sum + (item.tries || 0), 0);
    const correct = reviewValues.reduce((sum, item) => sum + (item.correct || 0), 0);
    const accuracy = tries ? Math.round(correct / tries * 100) : null;

    const chapterStats = chapters.map(chapter => {
      const qs = questions.filter(q => q.chapter === chapter);
      const done = qs.filter(q => own(reviews, q.id)).length;
      const due = qs.filter(q => !own(reviews, q.id) || reviews[q.id].due <= now).length;
      const dueRepeat = qs.filter(q => own(reviews, q.id) && reviews[q.id].tries > 0 && reviews[q.id].due <= now).length;
      return { chapter, total: qs.length, done, due, dueRepeat };
    });

    const nextChapter = chapterStats.find(item => item.total > 0 && item.done < item.total)
      || chapterStats.find(item => item.due > 0)
      || chapterStats[0]
      || null;

    const activeQuiz = state?.activeQuiz && Array.isArray(state.activeQuiz.ids) && state.activeQuiz.ids.length > 0
      ? state.activeQuiz
      : null;
    const resumeStory = findResumeStory(state);
    const activeBattle = state?.battle && state.battle.status !== 'complete' ? state.battle : null;

    let adventure;
    if (activeQuiz) {
      const step = Math.min((activeQuiz.i || 0) + 1, activeQuiz.ids.length);
      const quizChapters = activeQuiz.selection?.chapters;
      const scope = Array.isArray(quizChapters) && quizChapters.length === 1 ? ` · ${quizChapters[0]}` : '';
      adventure = {
        kind: 'quiz-resume',
        action: 'resume',
        ctaLabel: 'Abenteuer fortsetzen',
        eyebrow: 'Aktuelles Lernziel · Pausiertes Quiz',
        title: 'Pausiertes Quiz fortsetzen',
        detail: `Frage ${step} von ${activeQuiz.ids.length}${scope}`,
        goalLabel: `Pausiertes Quiz (${step}/${activeQuiz.ids.length})`
      };
    } else if (resumeStory) {
      const { storyId, story, sceneIndex } = resumeStory;
      adventure = {
        kind: 'story-resume',
        action: 'hero-continue',
        storyId,
        ctaLabel: 'Abenteuer fortsetzen',
        eyebrow: 'Aktuelles Lernziel · Geschichte',
        title: story.title,
        detail: `Szene ${sceneIndex + 1} von ${story.scenes.length} · ${story.chapter}`,
        goalLabel: `${story.title} (${sceneIndex + 1}/${story.scenes.length})`
      };
    } else if (dueReviews.length > 0) {
      adventure = {
        kind: 'due-review',
        action: 'hero-continue',
        ctaLabel: 'Abenteuer fortsetzen',
        eyebrow: 'Aktuelles Lernziel · Wiederholung',
        title: dueReviews.length === 1 ? '1 fällige Wiederholung bearbeiten' : `${dueReviews.length} fällige Wiederholungen bearbeiten`,
        detail: 'Festige gelernte Fragen aus deinem aktuellen Lernstand.',
        goalLabel: dueReviews.length === 1 ? '1 fällige Wiederholung' : `${dueReviews.length} fällige Wiederholungen`
      };
    } else if (nextChapter && nextChapter.done < nextChapter.total) {
      adventure = {
        kind: 'next-chapter',
        action: 'hero-continue',
        chapter: nextChapter.chapter,
        ctaLabel: 'Abenteuer fortsetzen',
        eyebrow: 'Aktuelles Lernziel · Nächstes Kapitel',
        title: nextChapter.chapter,
        detail: `${nextChapter.done} / ${nextChapter.total} bearbeitet · ${nextChapter.due} bereit`,
        goalLabel: nextChapter.chapter
      };
    } else if (questions.length > 0) {
      adventure = {
        kind: 'practice',
        action: 'hero-continue',
        ctaLabel: 'Abenteuer fortsetzen',
        eyebrow: 'Aktuelles Lernziel · Freies Training',
        title: 'Wissen vertiefen',
        detail: 'Alle importierten Fragen sind bearbeitet. Starte eine freie Übungsrunde.',
        goalLabel: 'Alle Fragen gefestigt'
      };
    } else {
      adventure = {
        kind: 'empty',
        action: 'hero-import',
        ctaLabel: 'Lade hier die JSON-Datei hoch',
        eyebrow: 'Aktuelles Lernziel · Einstieg',
        title: 'Noch keine Fragen geladen',
        detail: 'Lade eine JSON-Lernpaketdatei hoch, um direkt mit Fragen, Kapiteln und Lexikon zu starten.',
        goalLabel: 'JSON-Lernpaket hochladen'
      };
    }

    return {
      adventure,
      activeQuiz,
      resumeStory,
      activeBattle,
      stats: {
        totalQuestions: questions.length,
        totalConcepts: concepts.length,
        dueAll: dueAll.length,
        dueReviews: dueReviews.length,
        tries,
        correct,
        accuracy
      },
      chapterStats
    };
  }

  const WEAPON_TYPE_LABELS = Object.freeze({ sword: 'Schwert', axe: 'Axt', bow: 'Bogen', boomerang: 'Bumerang', shield: 'Schild' });
  const SLOT_LABELS = Object.freeze({ weapon: 'Waffe', offhand: 'Schild', head: 'Kopf', body: 'Rüstung', cloak: 'Mantel', ring: 'Ring', amulet: 'Amulett', talisman: 'Talisman' });

  function itemVisualHtml(item, esc, size = 28) {
    if (item?.asset) {
      return `<img class="hero-item-img" src="${esc(item.asset)}" width="${size}" height="${size}" alt="" aria-hidden="true" decoding="async">`;
    }
    const icons = globalThis.AxiomPixelIcons;
    if (icons && item?.id && icons.hasIcon(item.id)) {
      return icons.svg(item.id, { size, className: 'hero-item-svg' });
    }
    return esc(item?.icon || '✦');
  }

  function renderTrophyModalHtml(item, { esc, animations = true, sparkleSeq = 1 } = {}) {
    if (!item) return '';
    const icons = globalThis.AxiomPixelIcons;
    const rpgApi = globalThis.AxiomHeroRpg;
    const meta = icons && typeof icons.trophyMeta === 'function'
      ? icons.trophyMeta(item.id)
      : { motif: 'Axiom-Trophäe', rarity: 'Sammelstück', accent: '#f6d372', flavor: '' };
    const dateStr = item.unlocked && item.unlockedAt
      ? (icons && typeof icons.formatUnlockDate === 'function' ? icons.formatUnlockDate(item.unlockedAt) : '')
      : '';
    const statusText = item.unlocked
      ? (dateStr ? `Freigeschaltet am ${dateStr}` : 'Freigeschaltet')
      : 'Noch gesperrt';
    const bigVisual = icons && icons.hasIcon(item.id)
      ? icons.svg(item.id, { size: 112, className: 'trophy-inspect-svg' })
      : (rpgApi?.trophyAsset?.(item.id)
        ? `<img class="trophy-inspect-img" src="${esc(rpgApi.trophyAsset(item.id))}" width="112" height="112" alt="" decoding="async">`
        : `<span class="trophy-inspect-fallback" aria-hidden="true">${esc(rpgApi?.trophyIcon?.(item.id) || '✦')}</span>`);
    const sparkles = item.unlocked && animations
      ? Array.from({ length: 12 }, (_, idx) => {
          const angle = Math.round(idx * 30);
          const dist = 54 + (idx % 3) * 14;
          const kind = idx % 3 === 0 ? 'star' : (idx % 3 === 1 ? 'dot' : 'confetti');
          return `<i class="trophy-sparkle is-${kind}" style="--ang:${angle}deg;--dist:${dist}px;--delay:${(idx % 4) * 45}ms" aria-hidden="true"></i>`;
        }).join('')
      : '';
    const stageInteractiveHint = item.unlocked
      ? (animations ? 'Ziehen zum Drehen · Antippen für Funkeln' : 'Antippen zum Betrachten')
      : 'Erfülle die Bedingung, um diese Trophäe freizuschalten.';
    return `<div class="trophy-modal-backdrop" data-trophy-backdrop>` +
      `<div class="trophy-modal ${item.unlocked ? 'is-unlocked' : 'is-locked'} ${animations ? 'is-animated' : ''}" role="dialog" aria-modal="true" aria-labelledby="trophy-modal-title" data-trophy-modal="${esc(item.id)}" style="--trophy-accent:${esc(meta.accent)}">` +
        `<div class="trophy-modal-head">` +
          `<span class="trophy-rarity-pill">${esc(meta.rarity)} · ${esc(meta.motif)}</span>` +
          `<button type="button" class="trophy-modal-close" data-action="trophy-close" aria-label="Trophäen-Ansicht schließen">×</button>` +
        `</div>` +
        `<div class="trophy-inspect-stage" data-trophy-stage="${esc(item.id)}" data-action="trophy-sparkle" tabindex="0" role="button" aria-label="${esc(item.title)} ${item.unlocked ? 'betrachten und funkeln lassen' : 'als gesperrte Silhouette betrachten'}">` +
          `<div class="trophy-stage-glow" aria-hidden="true"></div>` +
          `<div class="trophy-sparkle-layer" data-sparkle-seq="${sparkleSeq}" aria-hidden="true">${sparkles}</div>` +
          `<div class="trophy-3d-wrap">` +
            `<div class="trophy-3d-card" data-trophy-card>` +
              bigVisual +
              (item.unlocked ? `<span class="trophy-inspect-sweep" aria-hidden="true"></span>` : '') +
            `</div>` +
          `</div>` +
          `<div class="trophy-pedestal" aria-hidden="true"></div>` +
        `</div>` +
        `<p class="trophy-stage-hint">${esc(stageInteractiveHint)}</p>` +
        `<h2 id="trophy-modal-title" class="trophy-modal-title">${esc(item.title)}</h2>` +
        (meta.flavor ? `<p class="trophy-modal-flavor">${esc(meta.flavor)}</p>` : '') +
        `<div class="trophy-modal-meta">` +
          `<div class="trophy-meta-row"><span>Bedingung</span><b>${esc(item.goal)}</b></div>` +
          `<div class="trophy-meta-row"><span>Status</span><b class="${item.unlocked ? 'is-unlocked-text' : ''}">${esc(statusText)}</b></div>` +
        `</div>` +
        `<button type="button" class="btn secondary trophy-modal-done" data-action="trophy-close">Schließen</button>` +
      `</div>` +
    `</div>`;
  }

  function renderShopPage(app) {
    const rpg = app.state.rpg || {};
    const api = globalThis.AxiomHeroRpg;
    const gold = api ? api.getCoins(app.state) : Math.max(0, Number(rpg.economy?.coins ?? rpg.economy?.gold) || 0);
    const activeWeapon = api ? api.equippedWeapon(rpg) : null;
    const activeTitle = api ? api.equippedTitle(rpg) : null;
    const loadout = api && typeof api.equippedLoadout === 'function' ? api.equippedLoadout(rpg) : { weapon: activeWeapon };
    const ownedGear = api && typeof api.ownedEquipment === 'function' ? api.ownedEquipment(rpg) : [];

    const renderGroup = (category, heading, sub) => {
      const items = api ? api.itemsByCategory(category) : [];
      return `<section class="card hero-compact-card hero-shop-group" data-shop-category="${app.esc(category)}">` +
        `<div class="row"><h2>${app.esc(heading)}</h2><span class="muted">${items.length}</span></div>` +
        `<p class="muted hero-section-sub">${app.esc(sub)}</p>` +
        `<div class="hero-shop-list">${items.map(item => {
          const qty = api.inventoryQty(rpg, item.id);
          const owned = qty > 0;
          const canAfford = gold >= item.price;
          const slotKey = item.slot || '';
          const equippedItem = slotKey === 'title' ? activeTitle : (slotKey ? loadout[slotKey] : null);
          const isEquipped = !!(equippedItem && equippedItem.id === item.id);
          let actionHtml = '';
          if (item.consumable) {
            actionHtml = `<button class="smallbtn hero-shop-buy" data-shop-buy="${app.esc(item.id)}" ${canAfford ? '' : 'disabled'}>Kaufen · ${item.price} 🪙</button>`;
          } else if (owned) {
            const attr = item.category === 'weapon'
              ? `data-equip-weapon="${app.esc(item.id)}"`
              : item.category === 'title'
                ? `data-equip-title="${app.esc(item.id)}"`
                : `data-equip-slot="${app.esc(slotKey)}" data-equip-item="${app.esc(item.id)}"`;
            if (isEquipped) {
              actionHtml = item.category === 'weapon'
                ? `<span class="chip hero-equipped-chip">Aktiv</span>`
                : `<button class="smallbtn hero-unequip-btn" ${attr} aria-label="${app.esc(item.name)} ablegen">Aktiv ×</button>`;
            } else {
              actionHtml = `<button class="smallbtn" ${attr}>Ausrüsten</button>`;
            }
          } else {
            actionHtml = `<button class="smallbtn hero-shop-buy" data-shop-buy="${app.esc(item.id)}" ${canAfford ? '' : 'disabled'}>${item.price} 🪙</button>`;
          }
          const metaTag = item.weaponType && WEAPON_TYPE_LABELS[item.weaponType]
            ? ` · ${WEAPON_TYPE_LABELS[item.weaponType]}`
            : (slotKey && SLOT_LABELS[slotKey] && item.category !== 'weapon' && item.category !== 'offhand' ? ` · ${SLOT_LABELS[slotKey]}` : '');
          const badge = item.consumable && qty > 0 ? ` · Bestand ×${qty}` : metaTag;
          return `<div class="hero-shop-item ${owned && !item.consumable ? 'is-owned' : ''} ${isEquipped ? 'is-equipped' : ''}" data-shop-item="${app.esc(item.id)}">` +
            `<span class="hero-shop-icon ${item.asset ? 'has-asset' : ''}" style="${item.accent ? `border-color:${item.accent};color:${item.accent}` : ''}" aria-hidden="true">${itemVisualHtml(item, app.esc, 32)}</span>` +
            `<div class="hero-shop-copy"><b>${app.esc(item.name)}${badge}</b><small>${app.esc(item.description)}</small></div>` +
            `<div class="hero-shop-cta">${actionHtml}</div>` +
          `</div>`;
        }).join('')}</div>` +
      `</section>`;
    };

    const slotsHtml = (api?.EQUIPMENT_SLOTS || []).map(slot => {
      const equipped = loadout[slot.id] || null;
      return `<div class="hero-gear-slot ${equipped ? 'is-filled' : ''}" data-gear-slot="${app.esc(slot.id)}">` +
        `<span class="hero-gear-slot-icon" aria-hidden="true">${equipped ? itemVisualHtml(equipped, app.esc, 28) : app.esc(slot.icon)}</span>` +
        `<span class="hero-gear-slot-label">${app.esc(slot.label)}</span>` +
        `<small>${equipped ? app.esc(equipped.name) : 'Leer'}</small>` +
      `</div>`;
    }).join('');

    const inventorySectionHtml =
      `<section class="card hero-compact-card hero-inventory-card" aria-labelledby="hero-inventory-heading">` +
        `<div class="row"><h2 id="hero-inventory-heading">Ausrüstung &amp; Inventar</h2><span class="chip">${ownedGear.length} im Besitz</span></div>` +
        `<p class="muted hero-section-sub">Alle ausgerüsteten Gegenstände erscheinen direkt bei deinem Hero. Waffen &amp; Schilde schalten eigene Animationen im Quiz und Bosskampf frei.</p>` +
        `<div class="hero-gear-grid">${slotsHtml}</div>` +
      `</section>`;

    const coinBadgeHtml = api?.COIN_ASSET
      ? `<img class="hero-coin-img" src="${app.esc(api.COIN_ASSET)}" width="16" height="16" alt="" aria-hidden="true" decoding="async">`
      : '🪙 ';
    app.view.innerHTML =
      app.button('← Zurück zu Mein Hero', 'hero-shop-close', 'smallbtn') +
      `<div style="margin-top:20px" class="row"><div><div class="eyebrow">Mein Hero</div><h1>Abenteurer-Shop</h1></div><span class="chip hero-gold-chip" data-gold="${gold}">${coinBadgeHtml}${gold} Münzen</span></div>` +
      `<p class="muted">Verdiene Münzen durch Lernen, Combos, Tages-Quests und Bosskämpfe. Schalte Waffen, Schilde, Rüstung, Accessoires, Titel und Tränke frei – ganz ohne Echtgeld oder Inhaltssperren.</p>` +
      app.alertHtml() +
      inventorySectionHtml +
      renderGroup('weapon', 'Waffen', 'Schwerter, Äxte, Bögen und Bumerangs – jeder Waffentyp nutzt seine eigene Angriffsanimation.') +
      renderGroup('offhand', 'Schilde', 'Ausgerüstete Schilde aktivieren eine visuelle Schildblock-Animation bei Fehlern und Boss-Treffern.') +
      renderGroup('armor', 'Rüstung & Kleidung', 'Mäntel, Roben, Plattenrüstungen, Zauberhüte und Stirnreife für dein Inventar.') +
      renderGroup('accessory', 'Accessoires', 'Ringe, Amulette und Talismane für deine Ausrüstungsleiste.') +
      renderGroup('title', 'Titel', 'Persönliche Ehrentitel über deinem Charakternamen.') +
      renderGroup('potion', 'Bosskampf-Tränke', 'Praktische Verbrauchsgegenstände für schwere Bosskämpfe.');
  }

  function renderPage(app) {
    if (app.shopOpen && globalThis.AxiomHeroRpg) {
      renderShopPage(app);
      return;
    }

    const h = app.state.hero;
    const rpg = app.state.rpg || {};
    const rpgApi = globalThis.AxiomHeroRpg;
    const level = app.heroLevel(h.xp);
    const stage = app.heroStage(level);
    const name = displayName(h);
    const rawName = sanitizeName(h.name);
    const equippedWeapon = rpgApi ? rpgApi.equippedWeapon(rpg) : null;
    const equippedTitle = rpgApi ? rpgApi.equippedTitle(rpg) : null;
    const rank = equippedTitle ? equippedTitle.name : rankForStage(stage);
    const nextLevel = (level * 100) - h.xp;
    const progress = h.xp % 100;
    const nextStage = app.stageLevels[stage + 1];
    const world = heroBackdropWorld(app.state, app.worldCourses);
    const summary = resolveAdventure(app.state, {
      questions: app.questions,
      concepts: app.concepts,
      chapters: app.chapters,
      now: app.now
    });
    const { adventure, activeQuiz, activeBattle, stats } = summary;
    const skills = Object.entries(app.skills);
    const achievements = app.achievements || [];
    const unlockedCount = achievements.filter(item => item.unlocked).length;
    const editing = !!app.editingName;
    const dueLabel = stats.dueReviews > 0 ? `${stats.dueReviews} fällig` : `${stats.dueAll} bereit`;
    const dueSub = stats.dueReviews > 0 ? 'Wiederholungen' : 'Fragen bereit';
    const gold = rpgApi ? rpgApi.getCoins(app.state) : Math.max(0, Number(rpg.economy?.coins ?? rpg.economy?.gold) || 0);
    const daily = rpgApi ? rpgApi.resolveDailyQuests(app.state, app.now) : { quests: [], claimableCount: 0 };
    const weapons = rpgApi ? rpgApi.unlockedWeapons(rpg) : [];
    const titles = rpgApi ? rpgApi.unlockedTitles(rpg) : [];
    const interaction = app.interaction && (app.now - (app.interaction.at || 0) < 6000) ? app.interaction : null;

    const nameBlock = editing
      ? `<form class="hero-name-form" data-hero-name-form><label class="sr-only" for="hero-name-input">Charaktername</label><input id="hero-name-input" type="text" maxlength="${MAX_NAME_LENGTH}" value="${app.esc(rawName)}" placeholder="${app.esc(DEFAULT_NAME)}" autocomplete="nickname"><div class="hero-name-actions"><button type="submit" class="smallbtn hero-name-save">Speichern</button><button type="button" class="smallbtn hero-name-cancel" data-action="hero-name-cancel">Abbrechen</button></div></form>`
      : `<div class="hero-identity-row"><div><span class="hero-rank-badge">${app.esc(rank)}</span><h1>${app.esc(name)}</h1></div><button type="button" class="hero-rename-btn" data-action="hero-name-edit" aria-label="Charakternamen ändern" title="Charakternamen ändern">✎</button></div>`;

    const primaryCta = adventure.kind === 'quiz-resume'
      ? `<button class="btn hero-adventure-cta" data-action="resume">${app.esc(adventure.ctaLabel)}</button>`
      : `<button class="btn hero-adventure-cta" data-action="${app.esc(adventure.action)}">${app.esc(adventure.ctaLabel)}</button>`;

    const grimoireCount = Object.keys(rpg.grimoire?.entries || {}).length;
    const loadout = rpgApi && typeof rpgApi.equippedLoadout === 'function' ? rpgApi.equippedLoadout(rpg) : { weapon: equippedWeapon };
    const equippedExtraItems = (rpgApi?.EQUIPMENT_SLOTS || [])
      .map(slot => ({ slot, item: loadout[slot.id] }))
      .filter(entry => entry.item);
    const ownedGearCount = rpgApi && typeof rpgApi.ownedEquipment === 'function' ? rpgApi.ownedEquipment(rpg).length : weapons.length;

    const gearStripHtml = rpgApi && equippedExtraItems.length
      ? `<div class="hero-gear-strip" role="group" aria-label="Ausgerüstete Gegenstände">` +
          equippedExtraItems.map(({ slot, item }) =>
            `<button type="button" class="hero-gear-badge" data-action="hero-shop-open" title="${app.esc(slot.label + ': ' + item.name)}" aria-label="${app.esc(slot.label + ': ' + item.name + ' (Shop & Inventar öffnen)')}">` +
              `<span class="hero-gear-badge-img" aria-hidden="true">${itemVisualHtml(item, app.esc, 22)}</span>` +
              `<span class="hero-gear-badge-name">${app.esc(item.name)}</span>` +
            `</button>`
          ).join('') +
        `</div>`
      : '';

    const lookBarHtml = rpgApi
      ? `<div class="hero-look-bar" role="group" aria-label="Waffen- und Look-Schnellauswahl">` +
          weapons.map(item => {
            const active = equippedWeapon?.id === item.id;
            return `<button type="button" class="hero-look-pill ${active ? 'is-active' : ''}" data-equip-weapon="${app.esc(item.id)}" aria-pressed="${active}" style="${active && item.accent ? `border-color:${item.accent}` : ''}"><span class="hero-look-icon" aria-hidden="true">${itemVisualHtml(item, app.esc, 18)}</span>${app.esc(item.name)}</button>`;
          }).join('') +
          titles.map(item => {
            const active = equippedTitle?.id === item.id;
            return `<button type="button" class="hero-look-pill is-title ${active ? 'is-active' : ''}" data-equip-title="${app.esc(item.id)}" aria-pressed="${active}"><span aria-hidden="true">${app.esc(item.icon)}</span>${app.esc(item.name)}</button>`;
          }).join('') +
          `<button type="button" class="hero-look-pill is-shop" data-action="hero-shop-open">+ Shop &amp; Inventar</button>` +
          `<button type="button" class="hero-look-pill is-grimoire" data-action="grimoire-open">✦ Grimoire (${grimoireCount})</button>` +
        `</div>`
      : '';

    const coinImgHtml = rpgApi?.COIN_ASSET
      ? `<img class="hero-coin-img" src="${app.esc(rpgApi.COIN_ASSET)}" width="16" height="16" alt="" aria-hidden="true" decoding="async">`
      : '🪙 ';

    const questsHtml = rpgApi
      ? `<section class="card hero-compact-card hero-quests-card" aria-labelledby="hero-quests-heading">` +
          `<div class="row"><h2 id="hero-quests-heading">Tages-Quests</h2><span class="chip hero-gold-chip" data-gold="${gold}">${coinImgHtml}${gold} Münzen</span></div>` +
          `<div class="hero-quest-list">${daily.quests.map(q => {
            const rightAction = q.claimable
              ? `<button class="smallbtn hero-quest-claim" data-claim-quest="${app.esc(q.id)}">+${q.rewardGold} 🪙 einsammeln</button>`
              : q.claimed
                ? `<span class="chip hero-quest-done">✓ Eingesammelt</span>`
                : `<span class="hero-quest-reward">+${q.rewardGold} 🪙</span>`;
            return `<div class="hero-quest-row ${q.claimable ? 'is-claimable' : q.claimed ? 'is-claimed' : ''}" data-quest-id="${app.esc(q.id)}">` +
              `<div class="hero-quest-top"><span class="hero-quest-title"><span aria-hidden="true">${app.esc(q.icon)}</span> <b>${app.esc(q.title)}</b></span>${rightAction}</div>` +
              `<div class="hero-quest-bar"><div class="track" role="progressbar" aria-label="${app.esc(q.title)}" aria-valuemin="0" aria-valuemax="${q.target}" aria-valuenow="${q.current}"><div style="width:${q.progressPct}%"></div></div><small class="mono">${q.current} / ${q.target}</small></div>` +
            `</div>`;
          }).join('')}</div>` +
        `</section>`
      : '';

    const shopEntryHtml = rpgApi
      ? `<section class="card hero-compact-card hero-shop-entry" aria-labelledby="hero-shop-heading">` +
          `<div class="row"><h2 id="hero-shop-heading">Abenteurer-Shop &amp; Inventar</h2><span class="chip hero-gold-chip">${coinImgHtml}${gold} Münzen</span></div>` +
          `<p class="muted hero-section-sub">Waffen, Schilde, Rüstung, Accessoires, Titel und Bosskampf-Tränke für deine gesammelten Münzen.</p>` +
          `<button class="btn secondary" data-action="hero-shop-open">Shop &amp; Inventar öffnen (${ownedGearCount} ${ownedGearCount === 1 ? 'Gegenstand' : 'Gegenstände'})</button>` +
        `</section>`
      : '';

    const trophyShelfHtml =
      `<section class="card hero-compact-card hero-trophy-shelf ${h.settings.animations ? 'is-animated' : ''}" aria-labelledby="hero-trophies-heading">` +
        `<div class="row"><h2 id="hero-trophies-heading">Trophäen-Regal</h2><span class="chip">${unlockedCount} / ${achievements.length}</span></div>` +
        `<p class="muted hero-section-sub">Tippe auf eine Trophäe, um sie im 3D-Inspektionsmodus aus der Nähe zu betrachten.</p>` +
        `<div class="hero-trophy-grid">${achievements.map((item, idx) => {
          const icon = rpgApi ? rpgApi.trophyIcon(item.id) : (item.unlocked ? '✦' : '◇');
          const asset = rpgApi && typeof rpgApi.trophyAsset === 'function' ? rpgApi.trophyAsset(item.id) : '';
          const svgFallback = globalThis.AxiomPixelIcons?.hasIcon?.(item.id)
            ? globalThis.AxiomPixelIcons.svg(item.id, { size: 32, className: 'hero-trophy-svg' })
            : '';
          const visual = asset
            ? `<img class="hero-trophy-img" src="${app.esc(asset)}" width="32" height="32" alt="" decoding="async">`
            : (svgFallback || app.esc(icon));
          const inspectLabel = item.unlocked
            ? `${item.title} – Freigeschaltet, im 3D-Modus ansehen`
            : `${item.title} – Noch gesperrt (${item.goal}), Details ansehen`;
          return `<button type="button" class="hero-trophy-item ${item.unlocked ? 'unlocked' : ''}" data-trophy-id="${app.esc(item.id)}" data-trophy-inspect="${app.esc(item.id)}" style="--trophy-idx:${idx}" aria-label="${app.esc(inspectLabel)}">` +
            `<span class="hero-trophy-icon" aria-hidden="true">${visual}${item.unlocked ? '<span class="hero-trophy-shine"></span>' : ''}</span>` +
            `<b>${app.esc(item.title)}</b>` +
            `<small>${item.unlocked ? 'Freigeschaltet' : app.esc(item.goal)}</small>` +
          `</button>`;
        }).join('')}</div>` +
      `</section>`;

    const inspectedTrophy = app.inspectedTrophyId
      ? achievements.find(item => item.id === app.inspectedTrophyId) || null
      : null;
    const trophyModalHtml = inspectedTrophy
      ? renderTrophyModalHtml(inspectedTrophy, {
          esc: app.esc,
          animations: !!h.settings.animations,
          sparkleSeq: Number(app.trophySparkleSeq) || 1
        })
      : '';

    const speechBubbleHtml = interaction
      ? `<div class="hero-speech-bubble" role="status" data-interaction-seq="${interaction.seq}">${app.esc(interaction.text)}</div>`
      : `<span class="hero-tap-hint" aria-hidden="true">Antippen</span>`;

    app.view.innerHTML = app.alertHtml() +
      `<section class="card hero-stage-card">` +
        `<div class="hero-scene hero-stage-frame ${h.settings.animations ? 'is-animated' : ''}" data-stage="${stage}" data-world="${app.esc(world)}">` +
          `<button type="button" class="hero-stage-tap" data-action="hero-tap" aria-label="Mit ${app.esc(name)} interagieren">` +
            `<canvas id="hero-pixel-canvas" class="hero-pixel-canvas" width="320" height="180" aria-label="${app.esc(name)}, Level ${level}, Stufe ${stage + 1} in ${app.esc(worldLabel(world))}"></canvas>` +
            `<span class="hero-level-pill">LVL ${level}</span>` +
            `<span class="hero-biome-tag">${app.esc(worldLabel(world))}</span>` +
            `<span class="hero-stage-tag">STUFE ${stage + 1} · ${app.esc(stageTag(stage))}</span>` +
            speechBubbleHtml +
          `</button>` +
        `</div>` +
        `<div class="hero-stage-body">` +
          nameBlock +
          gearStripHtml +
          lookBarHtml +
          `<div class="hero-xp-block">` +
            `<div class="row hero-xp-meta"><b>${h.xp} XP</b><span>${nextLevel} XP bis Level ${level + 1}</span></div>` +
            `<div class="hero-xp-track" role="progressbar" aria-label="Fortschritt bis Level ${level + 1}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><span class="${h.settings.animations ? 'is-animated' : ''}" style="width:${progress}%"></span></div>` +
          `</div>` +
          `<div class="hero-glance">` +
            `<div class="hero-glance-item"><b>${app.esc(dueLabel)}</b><span>${app.esc(dueSub)}</span></div>` +
            `<div class="hero-glance-item"><b>${stats.accuracy !== null ? `${stats.accuracy} %` : '–'}</b><span>Trefferquote</span></div>` +
            `<div class="hero-glance-item"><b>${h.totalCorrect}</b><span>Richtig · Combo ${h.bestCombo}</span></div>` +
          `</div>` +
          `<p class="hero-goal-line"><span class="hero-goal-dot" aria-hidden="true"></span><b>Lernziel:</b> ${app.esc(adventure.goalLabel)}</p>` +
        `</div>` +
      `</section>` +
      `<section class="card hero-adventure-card">` +
        `<div class="row hero-adventure-head"><span class="eyebrow">${app.esc(adventure.eyebrow)}</span><span class="chip">${stats.dueAll} Fragen bereit</span></div>` +
        `<h2>${app.esc(adventure.title)}</h2>` +
        `<p class="muted">${app.esc(adventure.detail)}</p>` +
        primaryCta +
        `<div class="hero-quick-actions">` +
          `<button class="btn secondary" data-action="learn-hub">Lernbereich öffnen</button>` +
          `<button class="btn secondary" data-action="newquiz">Neues Quiz</button>` +
        `</div>` +
        (activeBattle ? `<button class="btn secondary hero-battle-pill" data-action="battle-open">Pausierten Bosskampf fortsetzen</button>` : '') +
        (activeQuiz ? `<div class="hero-terminate-inline"><button class="quiz-end-button" data-action="terminate">Quiz beenden</button></div>` : '') +
      `</section>` +
      questsHtml +
      shopEntryHtml +
      trophyShelfHtml +
      `<section class="card hero-compact-card">` +
        `<div class="row"><h2>Fähigkeiten</h2><span class="muted">${nextStage ? `Stufe ${stage + 2} ab Lvl ${nextStage}` : 'Höchste Stufe erreicht'}</span></div>` +
        `<div class="hero-skills">${skills.map(([id, label]) => `<div class="hero-skill"><div class="row"><span>${app.esc(label)}</span><b>${h.skills[id]} XP</b></div><div class="hero-skill-track"><span style="width:${Math.min(100, h.skills[id] % 100)}%"></span></div></div>`).join('')}</div>` +
      `</section>` +
      trophyModalHtml;

    const activeWeaponId = app.weaponId || equippedWeapon?.id || 'blade-standard';
    const activeWeaponType = app.weaponType || (rpgApi && typeof rpgApi.weaponTypeFor === 'function' ? rpgApi.weaponTypeFor(equippedWeapon || activeWeaponId) : 'sword');
    const activeShield = rpgApi && typeof rpgApi.equippedShield === 'function' ? rpgApi.equippedShield(rpg) : null;
    const activeShieldId = app.shieldId !== undefined ? app.shieldId : (activeShield?.id || '');
    const activeHasShield = app.hasShield !== undefined ? !!app.hasShield : !!activeShieldId;

    if (globalThis.AxiomHeroSprites?.preloadHomeIdle) {
      globalThis.AxiomHeroSprites.preloadHomeIdle(activeWeaponType);
    }
    if (globalThis.AxiomHeroSprites?.preloadWeaponVariant) {
      globalThis.AxiomHeroSprites.preloadWeaponVariant(activeWeaponType || activeWeaponId, level);
    }
    if (globalThis.AxiomHeroSprites?.preloadBackground) {
      globalThis.AxiomHeroSprites.preloadBackground(world);
    }
    if (globalThis.AxiomHeroSprites?.preloadItemIcons) {
      globalThis.AxiomHeroSprites.preloadItemIcons([activeWeaponId, activeShieldId].filter(Boolean));
    }
    app.mount(app.$('#hero-pixel-canvas'), {
      scene: 'hero',
      world,
      level,
      stage,
      weaponId: activeWeaponId,
      weaponType: activeWeaponType,
      shieldId: activeShieldId,
      hasShield: activeHasShield,
      sceneEffect: app.transition || 'idle',
      animate: h.settings.animations
    });
  }

  return {
    DEFAULT_NAME,
    MAX_NAME_LENGTH,
    RANKS,
    STAGE_TAGS,
    WORLD_LABELS,
    sanitizeName,
    hasCustomName,
    displayName,
    rankForStage,
    stageTag,
    heroBackdropWorld,
    worldLabel,
    registerModule,
    modules,
    findResumeStory,
    resolveAdventure,
    renderTrophyModalHtml,
    renderPage
  };
})();
