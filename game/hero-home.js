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
    moonarchive: 'Astrale Inseln'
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

  function renderPage(app) {
    const h = app.state.hero;
    const level = app.heroLevel(h.xp);
    const stage = app.heroStage(level);
    const name = displayName(h);
    const rawName = sanitizeName(h.name);
    const rank = rankForStage(stage);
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
    const { adventure, activeQuiz, activeBattle, stats, chapterStats } = summary;
    const skills = Object.entries(app.skills);
    const achievements = app.achievements || [];
    const unlockedCount = achievements.filter(item => item.unlocked).length;
    const optionalModules = modules();
    const editing = !!app.editingName;
    const dueLabel = stats.dueReviews > 0 ? `${stats.dueReviews} fällig` : `${stats.dueAll} bereit`;
    const dueSub = stats.dueReviews > 0 ? 'Wiederholungen' : 'Fragen bereit';

    const nameBlock = editing
      ? `<form class="hero-name-form" data-hero-name-form><label class="sr-only" for="hero-name-input">Charaktername</label><input id="hero-name-input" type="text" maxlength="${MAX_NAME_LENGTH}" value="${app.esc(rawName)}" placeholder="${app.esc(DEFAULT_NAME)}" autocomplete="nickname"><div class="hero-name-actions"><button type="submit" class="smallbtn hero-name-save">Speichern</button><button type="button" class="smallbtn hero-name-cancel" data-action="hero-name-cancel">Abbrechen</button></div></form>`
      : `<div class="hero-identity-row"><div><span class="hero-rank-badge">${app.esc(rank)}</span><h1>${app.esc(name)}</h1></div><button type="button" class="hero-rename-btn" data-action="hero-name-edit" aria-label="Charakternamen ändern" title="Charakternamen ändern">✎</button></div>`;

    const primaryCta = adventure.kind === 'quiz-resume'
      ? `<button class="btn hero-adventure-cta" data-action="resume">${app.esc(adventure.ctaLabel)}</button>`
      : `<button class="btn hero-adventure-cta" data-action="${app.esc(adventure.action)}">${app.esc(adventure.ctaLabel)}</button>`;

    const chaptersMarkup = chapterStats.length
      ? chapterStats.map(item => `<button class="item hero-chapter-item" data-chapter="${app.esc(item.chapter)}"><b>${app.esc(item.chapter)}</b><small>${item.done} / ${item.total} bearbeitet · ${item.due} bereit</small><div class="track" style="margin:6px 0 0"><div style="width:${item.total ? item.done / item.total * 100 : 0}%"></div></div></button>`).join('')
      : '<p class="muted">Noch keine Lernbereiche importiert.</p>';

    app.view.innerHTML = app.alertHtml() +
      `<section class="card hero-stage-card">` +
        `<div class="hero-scene hero-stage-frame ${h.settings.animations ? 'is-animated' : ''}" data-stage="${stage}" data-world="${app.esc(world)}">` +
          `<canvas id="hero-pixel-canvas" class="hero-pixel-canvas" width="320" height="180" aria-label="${app.esc(name)}, Level ${level}, Stufe ${stage + 1} in ${app.esc(worldLabel(world))}"></canvas>` +
          `<span class="hero-level-pill">LVL ${level}</span>` +
          `<span class="hero-biome-tag">${app.esc(worldLabel(world))}</span>` +
          `<span class="hero-stage-tag">STUFE ${stage + 1} · ${app.esc(stageTag(stage))}</span>` +
        `</div>` +
        `<div class="hero-stage-body">` +
          nameBlock +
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
      `<section class="card hero-compact-card">` +
        `<div class="row"><h2>Fähigkeiten</h2><span class="muted">${nextStage ? `Stufe ${stage + 2} ab Lvl ${nextStage}` : 'Höchste Stufe erreicht'}</span></div>` +
        `<div class="hero-skills">${skills.map(([id, label]) => `<div class="hero-skill"><div class="row"><span>${app.esc(label)}</span><b>${h.skills[id]} XP</b></div><div class="hero-skill-track"><span style="width:${Math.min(100, h.skills[id] % 100)}%"></span></div></div>`).join('')}</div>` +
      `</section>` +
      `<section class="card hero-compact-card">` +
        `<div class="row"><h2>Dein Training</h2><span class="muted">${stats.totalQuestions} Fragen · ${stats.totalConcepts} Begriffe</span></div>` +
        `<p class="muted hero-section-sub">Deine Lernbereiche – tippe auf ein Kapitel für ein gezieltes Training.</p>` +
        `<div class="hero-chapter-list">${chaptersMarkup}</div>` +
      `</section>` +
      `<section class="card hero-compact-card hero-rpg-slots">` +
        `<div class="row"><h2>Abenteurer-Gilde</h2><span class="muted">Ausbau</span></div>` +
        `<div class="hero-module-grid">${optionalModules.map(mod => `<details class="hero-module" data-rpg-slot="${app.esc(mod.id)}"><summary><span class="hero-module-icon" aria-hidden="true">${app.esc(mod.icon)}</span><b>${app.esc(mod.title)}</b><small>${app.esc(mod.status)}</small></summary><p class="muted">${app.esc(mod.detail)}</p></details>`).join('')}</div>` +
      `</section>` +
      `<details class="card hero-compact-card hero-achievements-panel">` +
        `<summary class="row"><h2>Errungenschaften</h2><span class="chip">${unlockedCount} / ${achievements.length}</span></summary>` +
        `<div class="hero-achievements">${achievements.map(item => `<div class="hero-achievement ${item.unlocked ? 'unlocked' : ''}"><span aria-hidden="true">${item.unlocked ? '✦' : '◇'}</span><div><b>${app.esc(item.title)}</b><small>${item.unlocked ? 'Freigeschaltet' : app.esc(item.goal)}</small></div></div>`).join('')}</div>` +
      `</details>`;

    app.mount(app.$('#hero-pixel-canvas'), {
      scene: 'hero',
      world,
      level,
      stage,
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
    renderPage
  };
})();
