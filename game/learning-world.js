/* Zentrale Lernwelt: Dungeons (Hauptkapitel), Stationen (Unterkapitel), Bossarena und Freies Training.
   Reine Datenprojektionen sind ohne DOM testbar; Story- und Quiz-Lernfortschritt bleiben strikt getrennt. */
globalThis.AxiomLearningWorld = (() => {
  const WORLD_ENVIRONMENTS = Object.freeze({
    ruins: 'Vergessene Ruinen',
    frostpeak: 'Kristallgebirge',
    emberfoundry: 'Unterirdische Schmiede',
    moonarchive: 'Astrale Inseln',
    'verdant-vale': 'Smaragdtal',
    'ember-spire': 'Glutturm'
  });
  const WORLD_BOSSES = Object.freeze({
    frostpeak: 'frostwarden',
    moonarchive: 'mothscribe',
    emberfoundry: 'ironmonger',
    ruins: 'ironmonger',
    'verdant-vale': 'mothscribe',
    'ember-spire': 'ironmonger'
  });
  const OUTCOME_LABELS = Object.freeze({
    hero: 'Sieg',
    boss: 'Niederlage',
    draw: 'Unentschieden',
    retreat: 'Abgebrochen'
  });
  const TRAINING_MODES = Object.freeze([
    Object.freeze({
      id: 'classic',
      title: 'Klassisches Quiz',
      status: 'Aktiv',
      available: true,
      description: 'Aktiver Abruf mit vollständigen Antworterklärungen – ohne Story oder Bosskampf.'
    }),
    Object.freeze({
      id: 'adventure',
      title: 'Adventure Mode',
      status: 'Quiz-Animationen aktiv',
      available: true,
      description: 'Der animierte Hero begleitet jedes Quiz und reagiert auf richtige, falsche Antworten und das Endergebnis.'
    })
  ]);

  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj || {}, key);
  const text = value => typeof value === 'string' ? value : '';

  function bossForDungeon(world, index = 0, bossesMeta = {}) {
    const mapped = WORLD_BOSSES[world];
    if (mapped && own(bossesMeta, mapped)) return mapped;
    const ids = Object.keys(bossesMeta || {});
    if (!ids.length) return 'frostwarden';
    return ids[Math.abs(Number(index) || 0) % ids.length];
  }

  function environmentLabel(world) {
    return WORLD_ENVIRONMENTS[world] || WORLD_ENVIRONMENTS.frostpeak;
  }

  function quizStatsForChapters(chapterNames, questions, reviews, now) {
    const names = new Set(chapterNames || []);
    const selected = (questions || []).filter(q => names.has(q.chapter));
    let attempted = 0, due = 0, dueReviews = 0, weak = 0, tries = 0, correct = 0;
    for (const q of selected) {
      const review = reviews?.[q.id];
      if (review) {
        attempted++;
        tries += Number.isSafeInteger(review.tries) ? review.tries : 0;
        correct += Number.isSafeInteger(review.correct) ? review.correct : 0;
        if (review.streak === 0) weak++;
        if (review.tries > 0 && review.due <= now) dueReviews++;
      }
      if (!review || review.due <= now) due++;
    }
    const accuracy = tries ? correct / tries : 0;
    const ratio = selected.length ? attempted / selected.length : 0;
    const mastered = selected.length > 0 && attempted === selected.length && due === 0 && accuracy >= 0.7;
    return { total: selected.length, attempted, due, dueReviews, weak, tries, correct, accuracy, ratio, mastered };
  }

  function recentBattles(battleHistory = [], activeOrLastBattle = null) {
    const entries = Array.isArray(battleHistory) ? battleHistory.map(item => ({ ...item })) : [];
    if (activeOrLastBattle && activeOrLastBattle.status === 'complete' && activeOrLastBattle.outcome) {
      const id = activeOrLastBattle.id || 'last-battle';
      const alreadyRecorded = entries.some(item => item.id === id) || (
        !activeOrLastBattle.id && entries.some(item =>
          item.boss === activeOrLastBattle.config?.boss &&
          item.outcome === activeOrLastBattle.outcome &&
          item.heroHp === activeOrLastBattle.heroHp &&
          item.bossHp === activeOrLastBattle.bossHp
        )
      );
      if (!alreadyRecorded) {
        entries.push({
          id,
          boss: activeOrLastBattle.config?.boss || 'frostwarden',
          difficulty: activeOrLastBattle.config?.difficulty || 'normal',
          course: text(activeOrLastBattle.config?.course),
          chapters: Array.isArray(activeOrLastBattle.config?.chapters) ? [...activeOrLastBattle.config.chapters] : null,
          outcome: activeOrLastBattle.outcome,
          heroHp: Math.max(0, Math.round(Number(activeOrLastBattle.heroHp) || 0)),
          heroMaxHp: Math.max(1, Math.round(Number(activeOrLastBattle.heroMaxHp) || 100)),
          bossHp: Math.max(0, Math.round(Number(activeOrLastBattle.bossHp) || 0)),
          bossMaxHp: Math.max(1, Math.round(Number(activeOrLastBattle.bossMaxHp) || 150)),
          at: Number.isFinite(activeOrLastBattle.completedAt) ? activeOrLastBattle.completedAt : 0
        });
      }
    }
    const sorted = entries.sort((a, b) => (b.at || 0) - (a.at || 0));
    const summary = { total: sorted.length, wins: 0, losses: 0, draws: 0, retreats: 0 };
    for (const item of sorted) {
      if (item.outcome === 'hero') summary.wins++;
      else if (item.outcome === 'boss') summary.losses++;
      else if (item.outcome === 'draw') summary.draws++;
      else summary.retreats++;
    }
    return { entries: sorted, summary };
  }

  function buildModel({
    worldCourses = [],
    concepts = [],
    questions = [],
    reviews = {},
    stories = [],
    storyProgress = {},
    battleHistory = [],
    battle = null,
    now = Date.now(),
    bossesMeta = {}
  } = {}) {
    const conceptList = Array.isArray(concepts) ? concepts : [];
    const questionList = Array.isArray(questions) ? questions : [];
    const storyList = Array.isArray(stories) ? stories : [];

    const courses = (worldCourses || []).map(course => {
      const dungeons = (course.regions || []).map((region, index) => {
        const bossId = bossForDungeon(region.world, index, bossesMeta);
        const boss = bossesMeta[bossId] || { name: bossId, title: '' };
        const environment = environmentLabel(region.world);
        const stations = (region.locations || []).map(location => {
          const names = new Set(location.chapterNames || []);
          const matchingConcepts = conceptList.filter(c => names.has(c.chapter));
          const quizProgress = quizStatsForChapters(location.chapterNames, questionList, reviews, now);
          const stationStoryProgress = {
            count: location.storyCount || 0,
            completed: location.completedStories || 0,
            scenesRead: location.storyScenesRead || 0,
            sceneCount: location.storySceneCount || 0,
            ratio: location.storyProgress || 0,
            hasInProgress: (location.stories || []).some(s => s.status === 'paused' || s.status === 'reading'),
            stories: location.stories || []
          };
          return {
            id: location.id,
            label: location.label,
            path: location.path,
            chapterNames: location.chapterNames || [],
            accessible: true,
            concepts: matchingConcepts,
            conceptCount: matchingConcepts.length,
            quizProgress,
            storyProgress: stationStoryProgress
          };
        });

        const quizProgress = quizStatsForChapters(region.chapterNames, questionList, reviews, now);
        const uniqueStories = new Map();
        for (const station of stations) {
          for (const story of station.storyProgress.stories) uniqueStories.set(story.id, story);
        }
        const dungeonStories = [...uniqueStories.values()];
        const dungeonSceneCount = dungeonStories.reduce((sum, s) => sum + (s.sceneCount || 0), 0);
        const dungeonScenesRead = dungeonStories.reduce((sum, s) => sum + (s.visitedCount || 0), 0);
        const dungeonStoryProgress = {
          count: dungeonStories.length,
          completed: dungeonStories.filter(s => s.status === 'complete').length,
          scenesRead: dungeonScenesRead,
          sceneCount: dungeonSceneCount,
          ratio: dungeonSceneCount ? dungeonScenesRead / dungeonSceneCount : 0
        };

        return {
          id: region.id,
          path: region.path,
          name: region.label,
          chapterLabel: region.chapterLabel,
          world: region.world,
          environment,
          bossId,
          boss,
          chapterNames: region.chapterNames || [],
          accessible: true,
          quizProgress,
          storyProgress: dungeonStoryProgress,
          stations
        };
      });
      return { id: course.id, label: course.label, dungeons };
    });

    const dueAll = questionList.filter(q => !own(reviews, q.id) || reviews[q.id].due <= now).length;
    const dueReviews = questionList.filter(q => own(reviews, q.id) && reviews[q.id].tries > 0 && reviews[q.id].due <= now).length;
    const weakCount = questionList.filter(q => reviews?.[q.id]?.streak === 0).length;

    const storyById = new Map(storyList.map(story => [story.id, story]));
    const resumeEntry = Object.entries(storyProgress || {})
      .filter(([id, entry]) => storyById.has(id) && entry && entry.status !== 'complete' && Array.isArray(entry.visitedSceneIds) && entry.visitedSceneIds.length > 0)
      .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0))[0];
    const resumeStory = resumeEntry ? { id: resumeEntry[0], story: storyById.get(resumeEntry[0]), progress: resumeEntry[1] } : null;

    return {
      courses,
      battles: recentBattles(battleHistory, battle),
      training: { totalQuestions: questionList.length, dueAll, dueReviews, weakCount },
      stories: { count: storyList.length, resume: resumeStory },
      trainingModes: TRAINING_MODES
    };
  }

  function renderArenaSection(app, model) {
    const battleCourses = app.battleCourses || [];
    const draft = app.battleDraft;
    if (!draft) return '';
    if (!battleCourses.some(c => c.label === draft.course)) draft.course = battleCourses[0]?.label || '';
    const courseData = app.battleCourseData(draft.course);
    const chapterValue = draft.chapters === null ? '__all__' : (draft.chapters.length === 1 ? draft.chapters[0] : '__custom__');
    const availableCount = app.battleDraftQuestions().length;
    const activeBattle = app.state.battle && app.state.battle.status !== 'complete' ? app.state.battle : null;
    const { entries, summary } = model.battles;

    const historyHtml = entries.length
      ? `<div class="lw-battle-history">` +
          `<div class="row"><h3>Bisherige Kampfergebnisse</h3><span class="chip">${summary.wins} Siege · ${summary.total} Kämpfe</span></div>` +
          `<div class="lw-battle-results">${entries.slice(0, 3).map(entry => {
            const meta = app.bossesMeta[entry.boss] || { name: entry.boss };
            const diff = app.combatLevels[entry.difficulty]?.label || entry.difficulty;
            const outcome = OUTCOME_LABELS[entry.outcome] || entry.outcome;
            const chapterInfo = entry.chapters?.length ? entry.chapters.join(', ') : (entry.course || 'Alle Kapitel');
            return `<div class="lw-battle-result-item outcome-${app.esc(entry.outcome)}"><div><b>${app.esc(outcome)} · ${app.esc(meta.name)}</b><small>${app.esc(diff)} · ${app.esc(chapterInfo)}</small></div><span class="mono">${entry.heroHp} : ${entry.bossHp} LP</span></div>`;
          }).join('')}</div>` +
        `</div>`
      : `<p class="muted lw-arena-empty">Noch keine abgeschlossenen Kampfergebnisse gespeichert.</p>`;

    return `<section class="card lw-arena-section" aria-labelledby="lw-arena-heading">` +
      `<div class="row"><span class="eyebrow">Bossarena</span><span class="chip">${availableCount} Fragen</span></div>` +
      `<h2 id="lw-arena-heading">Bosskampf</h2>` +
      `<p class="muted">Wähle Vorlesung, Kapitel, Boss und Schwierigkeit. Nach jeder Runde erscheinen alle Antworterklärungen.</p>` +
      (activeBattle ? `<div class="lw-active-banner"><b>Ein Bosskampf ist pausiert.</b>${app.button('Bosskampf fortsetzen', 'battle-open', 'btn')}</div>` : '') +
      `<div class="lw-arena-grid">` +
        `<div><label for="arena-course">Vorlesung</label><select id="arena-course" data-arena-select="course">${battleCourses.map(c => `<option value="${app.esc(c.label)}" ${c.label === draft.course ? 'selected' : ''}>${app.esc(c.label)}</option>`).join('')}</select></div>` +
        `<div><label for="arena-chapter">Kapitel</label><select id="arena-chapter" data-arena-select="chapter"><option value="__all__" ${chapterValue === '__all__' ? 'selected' : ''}>Alle Kapitel (${courseData.questions.length})</option>${chapterValue === '__custom__' ? `<option value="__custom__" selected>Auswahl (${draft.chapters.length} Kapitel)</option>` : ''}${courseData.chapters.map(name => `<option value="${app.esc(name)}" ${chapterValue === name ? 'selected' : ''}>${app.esc(name)}</option>`).join('')}</select></div>` +
        `<div><label for="arena-boss">Boss</label><select id="arena-boss" data-arena-select="boss">${Object.entries(app.bossesMeta).map(([id, b]) => `<option value="${app.esc(id)}" ${id === draft.boss ? 'selected' : ''}>${app.esc(b.name)} · ${app.esc(b.title)}</option>`).join('')}</select></div>` +
        `<div><label for="arena-difficulty">Schwierigkeitsgrad</label><select id="arena-difficulty" data-arena-select="difficulty">${Object.entries(app.combatLevels).map(([id, d]) => `<option value="${app.esc(id)}" ${id === draft.difficulty ? 'selected' : ''}>${app.esc(d.label)} · ${Math.round(d.accuracy * 100)} % · ${d.bossHp} LP</option>`).join('')}</select></div>` +
      `</div>` +
      `<div class="lw-arena-actions">` +
        `<button class="btn" data-action="battle-start" ${availableCount ? '' : 'disabled'}>Kampf starten</button>` +
        `${app.button('Bosskampf konfigurieren', 'battle-setup', 'btn secondary')}` +
      `</div>` +
      historyHtml +
    `</section>`;
  }

  function renderQuickSection(app, model) {
    const { totalQuestions, dueAll, dueReviews, weakCount } = model.training;
    const activeQuiz = app.state.activeQuiz;
    const activeBattle = app.state.battle && app.state.battle.status !== 'complete' ? app.state.battle : null;
    const resumeStory = model.stories.resume;
    const canRepeat = !activeQuiz && !!app.state.lastQuizSelection;
    const dueLabel = dueReviews > 0
      ? `Fällige Wiederholungen starten (${dueReviews} fällig · ${dueAll} bereit)`
      : `Fällige Wiederholungen starten (${dueAll})`;

    const activeBanners = [
      activeQuiz
        ? `<div class="lw-active-banner"><b>Ein Quiz läuft bereits.</b>${app.button('Laufendes Quiz fortsetzen', 'resume', 'btn')}</div>`
        : '',
      activeBattle
        ? `<div class="lw-active-banner"><b>Ein Bosskampf ist pausiert.</b>${app.button('Bosskampf fortsetzen', 'battle-open', 'btn secondary')}</div>`
        : '',
      resumeStory
        ? `<div class="lw-active-banner"><b>Eine Geschichte ist pausiert.</b><button class="btn secondary" data-story-open="${app.esc(resumeStory.id)}">Geschichte fortsetzen · ${app.esc(resumeStory.story.title)}</button></div>`
        : ''
    ].filter(Boolean).join('');

    if (!totalQuestions) {
      return `<section class="card lw-quick-section" aria-labelledby="lw-quick-heading">` +
        `<div class="row"><span class="eyebrow">Schnellzugriff</span><span class="chip">0 Fragen</span></div>` +
        `<h2 id="lw-quick-heading">Noch keine Fragen geladen</h2>` +
        `<p class="muted">Importiere zuerst ein Lernpaket als JSON-Datei, um Wiederholungen oder ein freies Quiz zu starten.</p>` +
        activeBanners +
        `${app.button('Lernpaket in Datenverwaltung importieren', 'settings-data', 'btn')}` +
      `</section>`;
    }

    const extraActions = [
      weakCount > 0 ? `<button class="btn secondary" data-action="quick-weak">Falsch beantwortete (${weakCount})</button>` : '',
      canRepeat ? app.button('Letzte Runde wiederholen', 'repeat', 'btn secondary') : ''
    ].filter(Boolean).join('');

    return `<section class="card lw-quick-section" aria-labelledby="lw-quick-heading">` +
      `<div class="row"><span class="eyebrow">Schnellzugriff</span><span class="chip">${dueAll} bereit · ${totalQuestions} gesamt</span></div>` +
      `<h2 id="lw-quick-heading">Direkt loslernen</h2>` +
      `<p class="muted">Starte fällige Wiederholungen direkt oder stelle dir ein freies Quiz zusammen.</p>` +
      activeBanners +
      `<div class="lw-training-shortcuts">` +
        `<button class="btn ${activeQuiz ? 'secondary' : ''}" data-action="quick-due" ${dueAll ? '' : 'disabled'}>${app.esc(dueLabel)}</button>` +
        `${app.button('Freies Quiz', 'newquiz', 'btn secondary')}` +
      `</div>` +
      (extraActions ? `<div class="lw-training-actions">${extraActions}</div>` : '') +
    `</section>`;
  }

  function renderWorldMapEntry(app, model) {
    const courseCount = model.courses.length;
    const chapterCount = model.courses.reduce((sum, c) => sum + c.dungeons.reduce((dSum, d) => dSum + d.stations.length, 0), 0);
    const storyInfo = model.stories.count
      ? `${model.stories.count} ${model.stories.count === 1 ? 'Geschichte' : 'Geschichten'}`
      : 'Noch keine Geschichte importiert';
    const summaryParts = [];
    if (courseCount) summaryParts.push(`${courseCount} ${courseCount === 1 ? 'Vorlesung' : 'Vorlesungen'}`);
    if (chapterCount) summaryParts.push(`${chapterCount} Kapitel`);
    summaryParts.push(storyInfo);

    return `<section class="card world-map-entry lw-world-entry" aria-labelledby="lw-world-heading">` +
      `<div class="row"><span class="eyebrow">Weltkarte &amp; Spielmodi</span><span class="chip">${app.esc(summaryParts.join(' · '))}</span></div>` +
      `<h2 id="lw-world-heading">Kapitel, Storys &amp; Bosskämpfe</h2>` +
      `<p class="muted">Öffne die Weltkarte für Kurs- und Kapitelübersichten, Direktstart einzelner Kapitelquizze, Geschichten und die Bossarena.</p>` +
      `${app.button('Weltkarte öffnen', 'world-map', 'btn secondary')}` +
    `</section>`;
  }

  function renderLexiconEntry(app) {
    const count = Array.isArray(app.concepts) ? app.concepts.length : 0;
    const desc = count
      ? `${count} ${count === 1 ? 'Begriff' : 'Begriffe'} nach Vorlesung, Kapitel oder Suche nachschlagen.`
      : 'Nachschlagewerk für alle importierten mathematischen Begriffe.';
    return `<button class="item settings-category lw-lexicon-entry" data-action="lexicon-open">` +
      `<span class="settings-icon" aria-hidden="true">≡</span>` +
      `<span class="settings-copy"><b>Lexikon</b><small>${app.esc(desc)}</small></span>` +
      `<span class="settings-chevron" aria-hidden="true">›</span>` +
    `</button>`;
  }

  function renderPage(app) {
    const model = buildModel({
      worldCourses: app.worldCourses,
      concepts: app.concepts,
      questions: app.questions,
      reviews: app.reviews,
      stories: app.stories,
      storyProgress: app.state.rpg.storyProgress,
      battleHistory: app.state.rpg.battleHistory,
      battle: app.state.battle,
      now: app.now,
      bossesMeta: app.bossesMeta
    });

    app.view.innerHTML =
      app.title('Schnellstart', 'Lernen', 'Fällige Wiederholungen, freies Quiz, Lexikon und Zugang zur Weltkarte.') +
      app.alertHtml() +
      renderQuickSection(app, model) +
      renderLexiconEntry(app) +
      renderWorldMapEntry(app, model);
  }

  return {
    WORLD_ENVIRONMENTS,
    WORLD_BOSSES,
    OUTCOME_LABELS,
    TRAINING_MODES,
    bossForDungeon,
    environmentLabel,
    quizStatsForChapters,
    recentBattles,
    buildModel,
    renderArenaSection,
    renderPage
  };
})();
