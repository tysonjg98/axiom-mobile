/* Zentrale Lernwelt: Dungeons (Hauptkapitel), Stationen (Unterkapitel), Bossarena und Freies Training.
   Reine Datenprojektionen sind ohne DOM testbar; Story- und Quiz-Lernfortschritt bleiben strikt getrennt. */
globalThis.AxiomLearningWorld = (() => {
  const WORLD_ENVIRONMENTS = Object.freeze({
    ruins: 'Vergessene Ruinen',
    frostpeak: 'Kristallgebirge',
    emberfoundry: 'Unterirdische Schmiede',
    moonarchive: 'Astrale Inseln'
  });
  const WORLD_BOSSES = Object.freeze({
    frostpeak: 'frostwarden',
    moonarchive: 'mothscribe',
    emberfoundry: 'ironmonger',
    ruins: 'ironmonger'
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

  function renderDungeonSection(app, model) {
    const courses = model.courses;
    if (!courses.length) {
      return {
        html: `<section class="card lw-dungeon-section" aria-labelledby="lw-dungeon-heading">` +
          `<span class="eyebrow">1 · Dungeon – Kapitel lernen</span>` +
          `<h2 id="lw-dungeon-heading">Noch keine Kapitel geladen</h2>` +
          `<p class="muted">Importiere ein Lernpaket unter Einstellungen › Datenverwaltung, damit Vorlesungen, Dungeons und Stationen erscheinen.</p>` +
          `${app.button('Zur Datenverwaltung', 'settings-data', 'btn')}` +
        `</section>`,
        canvasOptions: null
      };
    }

    const selection = app.state.rpg.map || {};
    const course = courses.find(item => item.id === selection.course) || courses[0];
    const dungeon = course.dungeons.find(item => item.id === selection.region) || course.dungeons[0] || null;
    const station = dungeon ? (dungeon.stations.find(item => item.id === selection.location) || dungeon.stations[0] || null) : null;
    const nextSelection = { course: course.id, region: dungeon?.id || '', location: station?.id || '' };
    if (JSON.stringify(selection) !== JSON.stringify(nextSelection)) {
      app.state.rpg.map = nextSelection;
      app.save();
    }

    if (!dungeon) {
      return {
        html: `<section class="card lw-dungeon-section" aria-labelledby="lw-dungeon-heading">` +
          `<span class="eyebrow">1 · Dungeon – Kapitel lernen</span>` +
          `<h2 id="lw-dungeon-heading">${app.esc(course.label)}</h2>` +
          `<p class="muted">Für diese Vorlesung wurden noch keine Kapitel importiert.</p>` +
          `${app.button('Weltkarte öffnen', 'world-map', 'btn secondary')}` +
        `</section>`,
        canvasOptions: null
      };
    }

    // Waypoints on the Dungeon canvas reflect ONLY quiz learning progress, never story reading progress.
    const mapNodes = dungeon.stations.map(item => ({
      progress: item.quizProgress.ratio,
      complete: item.quizProgress.mastered,
      active: item.id === station?.id
    }));

    const storyBanner = model.stories.resume
      ? `<button class="btn lw-story-resume" data-story-open="${app.esc(model.stories.resume.id)}">Geschichte fortsetzen · ${app.esc(model.stories.resume.story.title)}</button>`
      : '';

    const storyOverviewNote = model.stories.count
      ? `${model.stories.count} ${model.stories.count === 1 ? 'Geschichte' : 'Geschichten'} importiert`
      : 'Noch keine Geschichte importiert';

    const quizPct = Math.round(dungeon.quizProgress.ratio * 100);
    const storyPct = Math.round(dungeon.storyProgress.ratio * 100);
    const dungeonSub = dungeon.name !== dungeon.chapterLabel
      ? (dungeon.name === dungeon.environment ? dungeon.chapterLabel : `${dungeon.chapterLabel} · ${dungeon.environment}`)
      : dungeon.environment;

    const dungeonTabs = course.dungeons.map(item => {
      const qPct = Math.round(item.quizProgress.ratio * 100);
      const storyTag = item.storyProgress.count ? ` · Story ${item.storyProgress.completed}/${item.storyProgress.count}` : '';
      return `<button class="lw-dungeon-tab ${item.id === dungeon.id ? 'selected' : ''}" data-map-region="${app.esc(item.id)}" aria-pressed="${item.id === dungeon.id}">` +
        `<span class="world-region-dot ${item.quizProgress.ratio > 0 ? 'visited' : ''} ${item.quizProgress.mastered ? 'complete' : ''}"></span>` +
        `<span class="lw-dungeon-tab-copy"><b>${app.esc(item.name)}</b><small>${app.esc(item.environment)} · Quiz ${qPct} %${storyTag}</small></span>` +
        `<span class="lw-dungeon-tab-count">${item.stations.length}</span>` +
      `</button>`;
    }).join('');

    const stationRows = dungeon.stations.map((item, idx) => {
      const qPct = Math.round(item.quizProgress.ratio * 100);
      const storyInfo = item.storyProgress.count
        ? `Story ${item.storyProgress.scenesRead}/${item.storyProgress.sceneCount} Szenen`
        : 'Keine Story';
      return `<button class="lw-station-row ${item.id === station?.id ? 'selected' : ''}" data-map-location="${app.esc(item.id)}" aria-pressed="${item.id === station?.id}">` +
        `<span class="lw-station-index" aria-hidden="true">${idx + 1}</span>` +
        `<span class="lw-station-copy"><b>${app.esc(item.label)}</b><small>Quiz: ${item.quizProgress.attempted}/${item.quizProgress.total} (${qPct} %) · ${item.quizProgress.due} fällig · ${storyInfo}</small></span>` +
        `<span class="world-place-crystal ${item.quizProgress.mastered ? 'complete' : item.quizProgress.ratio > 0 ? 'visited' : ''} ${item.storyProgress.completed > 0 ? 'story-complete' : ''}" aria-hidden="true"></span>` +
      `</button>`;
    }).join('');

    let stationDetailHtml = '';
    if (station) {
      const sq = station.quizProgress;
      const ss = station.storyProgress;
      const accuracyText = sq.tries ? `${Math.round(sq.accuracy * 100)} % Trefferquote` : 'Noch nicht geübt';
      const conceptListHtml = station.concepts.length
        ? `<details class="lw-explanations"><summary>Mathematische Erklärungen &amp; Lexikon (${station.conceptCount})</summary><div class="lw-concept-list">${station.concepts.map(c => `<button class="item lw-concept-item" data-concept="${app.esc(c.id)}"><b>${app.esc(c.title)}</b><small>${app.esc(c.definition.slice(0, 130))}${c.definition.length > 130 ? '…' : ''}</small></button>`).join('')}</div></details>`
        : '';

      const storyActionBtn = ss.count
        ? app.button(ss.hasInProgress ? 'Geschichte fortsetzen' : `Fantasy-Geschichte · ${ss.count}`, 'map-story', 'btn secondary')
        : app.button('Geschichte importieren', 'map-story', 'btn secondary');

      stationDetailHtml =
        `<div class="lw-station-detail" data-station-id="${app.esc(station.id)}">` +
          `<div class="row"><span class="eyebrow">Aktive Station</span><span class="chip">${sq.due} fällig</span></div>` +
          `<h3>${app.esc(station.label)}</h3>` +
          `<div class="lw-progress-split">` +
            `<div class="lw-progress-box" data-progress-kind="quiz">` +
              `<div class="row"><b>Quiz-Lernfortschritt</b><span>${sq.attempted} / ${sq.total}</span></div>` +
              `<div class="track"><div style="width:${Math.round(sq.ratio * 100)}%"></div></div>` +
              `<small>${app.esc(accuracyText)} · ${sq.due} bereit</small>` +
            `</div>` +
            `<div class="lw-progress-box" data-progress-kind="story">` +
              `<div class="row"><b>Story-Fortschritt</b><span>${ss.count ? `${ss.scenesRead} / ${ss.sceneCount} Szenen` : '–'}</span></div>` +
              `<div class="track lw-story-track"><div style="width:${Math.round(ss.ratio * 100)}%"></div></div>` +
              `<small>${ss.count ? `${ss.completed} / ${ss.count} abgeschlossen · getrennt vom Lernstand` : 'Noch keine Geschichte importiert'}</small>` +
            `</div>` +
          `</div>` +
          `<div class="lw-station-actions">` +
            `${sq.total ? app.button('Kapitelquiz starten', 'station-quiz', 'btn') : ''}` +
            `${sq.due > 0 ? app.button(`Fällige wiederholen (${sq.due})`, 'station-due', 'btn secondary') : ''}` +
            `${storyActionBtn}` +
            `${app.button(`Lexikon (${station.conceptCount})`, 'map-lexicon', 'btn secondary')}` +
          `</div>` +
          conceptListHtml +
        `</div>`;
    }

    const html =
      `<section class="card lw-dungeon-section" aria-labelledby="lw-dungeon-heading">` +
        `<div class="lw-dungeon-stage">` +
          `<div class="lw-dungeon-banner">` +
            `<div><span class="eyebrow lw-eyebrow-light">1 · Dungeon – Kapitel lernen</span><h2 id="lw-dungeon-heading">${app.esc(dungeon.name)}</h2><p class="lw-stage-sub">${app.esc(dungeonSub)} · ${app.esc(course.label)}</p></div>` +
            `<span class="world-map-progress">Quiz ${quizPct} %</span>` +
          `</div>` +
          `<canvas id="learning-dungeon-canvas" width="320" height="180" aria-label="Pixel-Art-Dungeon ${app.esc(dungeon.name)} in ${app.esc(dungeon.environment)} mit ${dungeon.stations.length} Stationen"></canvas>` +
          `<div class="lw-dungeon-metrics">` +
            `<span><b>Quiz-Fortschritt:</b> ${dungeon.quizProgress.attempted}/${dungeon.quizProgress.total} (${quizPct} %)</span>` +
            `<span><b>Geschichten:</b> ${dungeon.storyProgress.count ? `${storyOverviewNote} · ${dungeon.storyProgress.scenesRead}/${dungeon.storyProgress.sceneCount} Szenen (${storyPct} %)` : storyOverviewNote}</span>` +
          `</div>` +
        `</div>` +
        `<div class="lw-dungeon-body">` +
          `<div class="lw-course-row">` +
            `<label for="learning-course">Vorlesung</label>` +
            `<select id="learning-course" data-learning-select="course">${courses.map(item => `<option value="${app.esc(item.id)}" ${item.id === course.id ? 'selected' : ''}>${app.esc(item.label)}</option>`).join('')}</select>` +
          `</div>` +
          `<div class="lw-dungeon-boss-bar">` +
            `<div><span class="eyebrow">Kapitelboss</span><b>${app.esc(dungeon.boss.name)}</b><small>${app.esc(dungeon.boss.title)} · ${dungeon.quizProgress.total} Fragen</small></div>` +
            `<button class="smallbtn" data-action="dungeon-boss" ${dungeon.quizProgress.total ? '' : 'disabled'}>Kapitelboss</button>` +
          `</div>` +
          storyBanner +
          `<div class="lw-subhead"><h3>Dungeons (Hauptkapitel)</h3><span class="muted">${course.dungeons.length}</span></div>` +
          `<div class="lw-dungeon-list">${dungeonTabs}</div>` +
          `<div class="lw-subhead"><h3>Stationen (Unterkapitel)</h3><span class="muted">${dungeon.stations.length}</span></div>` +
          `<div class="lw-station-list">${stationRows}</div>` +
          stationDetailHtml +
          `<div class="lw-dungeon-footer">` +
            `${app.button('Weltkarte öffnen', 'world-map', 'btn secondary')}` +
            `${!model.stories.count ? app.button('Geschichten in Datenverwaltung importieren', 'settings-data', 'btn secondary') : ''}` +
          `</div>` +
          `<p class="muted lw-access-note">Alle Kapitel, Stationen, Quizze und Erklärungen sind jederzeit frei zugänglich. Story- und Quiz-Fortschritt werden getrennt gewertet.</p>` +
        `</div>` +
      `</section>`;

    return {
      html,
      canvasOptions: { scene: 'map', world: dungeon.world, mapNodes, level: app.level || 1, stage: app.stage || 0, animate: app.animations }
    };
  }

  function renderArenaSection(app, model) {
    const battleCourses = app.battleCourses || [];
    const draft = app.battleDraft;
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
      `<div class="row"><span class="eyebrow">2 · Bossarena</span><span class="chip">${availableCount} Fragen</span></div>` +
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

  function renderTrainingSection(app, model) {
    const { totalQuestions, dueAll, dueReviews, weakCount } = model.training;
    const activeQuiz = app.state.activeQuiz;
    const canRepeat = !activeQuiz && !!app.state.lastQuizSelection;
    const dueLabel = dueReviews > 0 ? `Fällige Wiederholungen (${dueReviews} fällig · ${dueAll} bereit)` : `Fällige & neue Fragen (${dueAll})`;

    return `<section class="card lw-training-section" aria-labelledby="lw-training-heading">` +
      `<div class="row"><span class="eyebrow">3 · Freies Training</span><span class="chip">${totalQuestions} Fragen</span></div>` +
      `<h2 id="lw-training-heading">Quiz &amp; gezieltes Üben</h2>` +
      `<p class="muted">Lerne direkt per Quiz – unabhängig von Bosskämpfen oder Geschichten.</p>` +
      (activeQuiz ? `<div class="lw-active-banner"><b>Ein Quiz ist gespeichert.</b>${app.button('Quiz fortsetzen', 'resume', 'btn')}</div>` : '') +
      `<div class="lw-training-shortcuts">` +
        `<button class="btn ${activeQuiz ? 'secondary' : ''}" data-action="quick-due" ${dueAll ? '' : 'disabled'}>${app.esc(dueLabel)}</button>` +
        `<button class="btn secondary" data-action="quick-weak" ${weakCount ? '' : 'disabled'}>Falsch beantwortete (${weakCount})</button>` +
      `</div>` +
      `<div class="lw-training-actions">` +
        `${app.button('Neues Quiz', 'newquiz', 'btn secondary')}` +
        (canRepeat ? app.button('Letzte Runde wiederholen', 'repeat', 'btn secondary') : '') +
      `</div>` +
      `<div class="lw-mode-prep" data-training-mode-slot="adventure">` +
        `<div class="row"><span class="eyebrow">Trainingsmodus</span><span class="chip">Klassisch aktiv</span></div>` +
        `<div class="lw-mode-list">${model.trainingModes.map(mode => `<div class="lw-mode-pill ${mode.available ? 'is-active' : 'is-planned'}" data-training-mode="${app.esc(mode.id)}"><b>${app.esc(mode.title)}</b><span>${app.esc(mode.status)}</span><small>${app.esc(mode.description)}</small></div>`).join('')}</div>` +
      `</div>` +
    `</section>`;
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

    const dungeon = renderDungeonSection(app, model);
    const arenaHtml = renderArenaSection(app, model);
    const trainingHtml = renderTrainingSection(app, model);

    app.view.innerHTML =
      app.title('Zentrale Lernwelt', 'Lernen', 'Kapitel-Dungeons, Bossarena und freies Quiz-Training an einem Ort.') +
      app.alertHtml() +
      dungeon.html +
      arenaHtml +
      trainingHtml;

    if (dungeon.canvasOptions) {
      app.mount(app.$('#learning-dungeon-canvas'), dungeon.canvasOptions);
    }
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
    renderPage
  };
})();
