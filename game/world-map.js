/* Data-driven map regions and places, derived from imported chapter trees. */
globalThis.AxiomWorldMap = (() => {
  const ALGEBRA = {
    1: { title: 'Vergessene Ruinen', world: 'ruins' },
    2: { title: 'Kristallgebirge', world: 'frostpeak' },
    3: { title: 'Unterirdische Schmiede', world: 'emberfoundry' },
    4: { title: 'Astrale Inseln', world: 'moonarchive' },
    5: { title: 'Smaragdtal', world: 'verdant-vale' },
    6: { title: 'Glutturm', world: 'ember-spire' }
  };
  const WORLDS = ['ruins', 'frostpeak', 'emberfoundry', 'moonarchive', 'verdant-vale', 'ember-spire'];
  const text = value => typeof value === 'string' ? value : '';
  const slug = value => text(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('de').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'chapter';
  function key(value) {
    let source = text(value), hash = 2166136261;
    for (let i = 0; i < source.length; i++) { hash ^= source.charCodeAt(i); hash = Math.imul(hash, 16777619); }
    return `${slug(source)}-${(hash >>> 0).toString(36)}`;
  }
  function namesUnder(node) {
    let names = [...(Array.isArray(node.chapters) ? node.chapters : [])];
    for (const child of node.children || []) names.push(...namesUnder(child));
    return [...new Set(names)];
  }
  function flattenPlaces(node, output = []) {
    for (const child of node.children || []) {
      output.push(child);
      flattenPlaces(child, output);
    }
    return output;
  }
  function progressFor(names, questions, reviews, now) {
    let selected = questions.filter(question => names.includes(question.chapter)), tries = 0, correct = 0, attemptedQuestions = 0, dueQuestions = 0;
    for (const question of selected) {
      let review = reviews[question.id];
      if (review) { attemptedQuestions++; tries += Number.isSafeInteger(review.tries) ? review.tries : 0; correct += Number.isSafeInteger(review.correct) ? review.correct : 0; }
      if (!review || review.due <= now) dueQuestions++;
    }
    let accuracy = tries ? correct / tries : 0, progress = selected.length ? attemptedQuestions / selected.length : 0;
    return { questionCount: selected.length, attemptedQuestions, dueQuestions, tries, correct, accuracy, progress, complete: selected.length > 0 && attemptedQuestions === selected.length && dueQuestions === 0 && accuracy >= .7 };
  }
  function build(courses, questions, reviews, now = Date.now(), stories = [], storyProgress = {}) {
    return (courses || []).map(course => {
      const isAlgebra = /algebra/i.test(course.label || ''), courseKey = `course-${key(course.label)}`;
      let regions = (course.tree || []).map((node, index) => {
        let numeric = Number(String(node.path || node.key || '').split('.')[0]), mapped = isAlgebra ? ALGEBRA[numeric] : null;
        let env = mapped || { title: text(node.label), world: WORLDS[Math.max(0, (numeric - 1) % WORLDS.length)] };
        let chapterNames = namesUnder(node), locations = (node.children?.length ? flattenPlaces(node) : [node]).map(place => {
          let chapters = namesUnder(place); if (!chapters.length && place.chapters?.length) chapters = [...place.chapters];
          let assignedStories = (stories || []).filter(story => story.lecture === course.label && chapters.includes(story.chapter)).sort((a, b) => a.title.localeCompare(b.title, 'de')).map(story => ({ id: story.id, title: story.title, version: story.version, status: storyProgress[story.id]?.status || 'new', currentSceneId: storyProgress[story.id]?.currentSceneId || story.scenes[0]?.id || '', visitedCount: storyProgress[story.id]?.visitedSceneIds?.length || 0, sceneCount: story.scenes.length }));
          let storySceneCount = assignedStories.reduce((sum, story) => sum + story.sceneCount, 0), storyScenesRead = assignedStories.reduce((sum, story) => sum + story.visitedCount, 0), storyReadRatio = storySceneCount ? storyScenesRead / storySceneCount : 0;
          return { id: `place-${key(`${course.label}|${place.path || place.key || place.label}|${chapters.join('|')}`)}`, label: text(place.label), path: text(place.path), chapterNames: chapters, accessible: true, stories: assignedStories, storyCount: assignedStories.length, completedStories: assignedStories.filter(story => story.status === 'complete').length, storyScenesRead, storySceneCount, storyProgress: storyReadRatio, ...progressFor(chapters, questions, reviews, now) };
        });
        let aggregate = progressFor(chapterNames, questions, reviews, now);
        return { id: `region-${key(`${course.label}|${node.path || node.key || node.label}`)}`, path: text(node.path), label: env.title || text(node.label), chapterLabel: text(node.label), world: env.world, chapterNames, accessible: true, index, locations, ...aggregate };
      });
      return { id: courseKey, label: text(course.label), regions };
    });
  }
  function renderPlaceAccordion(app, place, region, isOpen, concepts) {
    const progressLabel = place.questionCount ? `${Math.round(place.progress * 100)} % gelernt` : 'Noch keine Fragen';
    const panelId = `world-place-panel-${place.id}`;
    const matchingConcepts = Array.isArray(concepts)
      ? concepts.filter(c => place.chapterNames.includes(c.chapter))
      : [];
    const accuracyText = place.tries ? `${Math.round(place.accuracy * 100)} % Trefferquote` : 'Noch nicht geübt';
    const storyLabel = place.stories.some(story => story.status === 'paused' || story.status === 'reading')
      ? 'Geschichte fortsetzen'
      : 'Geschichte' + (place.storyCount ? ` · ${place.storyCount}` : '');
    const conceptListHtml = matchingConcepts.length
      ? `<details class="lw-explanations"><summary>Mathematische Erklärungen &amp; Lexikon (${matchingConcepts.length})</summary><div class="lw-concept-list">${matchingConcepts.map(c => `<button class="item lw-concept-item" data-concept="${app.esc(c.id)}"><b>${app.esc(c.title)}</b><small>${app.esc(c.definition.slice(0, 130))}${c.definition.length > 130 ? '…' : ''}</small></button>`).join('')}</div></details>`
      : '';

    const panelHtml = isOpen
      ? `<div class="world-place-panel" id="${app.esc(panelId)}" data-station-id="${app.esc(place.id)}">` +
          `<p class="muted world-place-chapters">${app.esc(place.chapterNames.join(' · '))}</p>` +
          `<div class="world-place-stats">` +
            `<span><b>${place.questionCount}</b> verfügbare Fragen</span>` +
            `<span><b>${place.dueQuestions}</b> fällige Wiederholungen</span>` +
            `<span><b>${place.tries ? Math.round(place.accuracy * 100) : 0} %</b> Trefferquote</span>` +
          `</div>` +
          `<div class="lw-progress-split">` +
            `<div class="lw-progress-box" data-progress-kind="quiz">` +
              `<div class="row"><b>Quiz-Lernfortschritt</b><span>${place.attemptedQuestions} / ${place.questionCount}</span></div>` +
              `<div class="track"><div style="width:${Math.round(place.progress * 100)}%"></div></div>` +
              `<small>${app.esc(accuracyText)} · Fortschritt aus deinem gespeicherten Lernstand</small>` +
            `</div>` +
            `<div class="lw-progress-box" data-progress-kind="story">` +
              `<div class="row"><b>Story-Fortschritt</b><span>${place.storyCount ? `${place.storyScenesRead} / ${place.storySceneCount} Szenen` : '–'}</span></div>` +
              `<div class="track lw-story-track"><div style="width:${Math.round(place.storyProgress * 100)}%"></div></div>` +
              `<small>${place.storyCount ? `${place.completedStories} von ${place.storyCount} Geschichten abgeschlossen · getrennt vom Lernstand` : 'Noch keine Geschichte importiert'}</small>` +
            `</div>` +
          `</div>` +
          `<div class="world-place-actions">` +
            (place.questionCount ? `<button class="btn" data-action="map-quiz" data-location-id="${app.esc(place.id)}">Kapitelquiz starten</button>` : '') +
            (place.dueQuestions > 0 ? `<button class="btn secondary" data-action="station-due" data-location-id="${app.esc(place.id)}">Fällige wiederholen (${place.dueQuestions})</button>` : '') +
            `<button class="btn secondary" data-action="map-story" data-location-id="${app.esc(place.id)}">${app.esc(storyLabel)}</button>` +
            `<button class="btn secondary" data-action="map-lexicon" data-location-id="${app.esc(place.id)}">${matchingConcepts.length ? `Lexikon (${matchingConcepts.length})` : 'Lexikon'}</button>` +
            (place.questionCount ? `<button class="btn secondary" data-action="map-boss" data-location-id="${app.esc(place.id)}">Bosskampf</button>` : '') +
          `</div>` +
          conceptListHtml +
        `</div>`
      : '';

    return `<div class="world-place-accordion ${isOpen ? 'is-open' : ''}" data-map-location-item="${app.esc(place.id)}">` +
      `<button type="button" class="world-place world-place-toggle ${isOpen ? 'selected' : ''}" data-map-location="${app.esc(place.id)}" aria-expanded="${isOpen}" aria-controls="${app.esc(panelId)}">` +
        `<span class="world-place-crystal ${place.complete ? 'complete' : place.progress ? 'visited' : ''} ${place.completedStories ? 'story-complete' : ''}" aria-hidden="true"></span>` +
        `<span class="world-place-copy"><b>${app.esc(place.label)}</b><small>${place.questionCount} Fragen · ${place.dueQuestions} fällig · ${place.storyCount ? `${place.completedStories}/${place.storyCount} Storys · ` : ''}${progressLabel}</small></span>` +
        `<span class="world-place-chevron" aria-hidden="true">${isOpen ? '⌃' : '⌄'}</span>` +
      `</button>` +
      panelHtml +
    `</div>`;
  }

  function renderPage(app) {
    let courses = build(app.courses, app.questions, app.reviews, app.now, app.stories, app.storyProgress);
    const alertHtml = typeof app.alertHtml === 'function' ? app.alertHtml() : '';
    if (!courses.length) {
      app.view.innerHTML = app.button('← Lernen', 'map-home', 'smallbtn') +
        `<div style="margin-top:20px">${app.title('Weltkarte', 'Noch keine Welt entdeckt', 'Importiere Lernpakete, damit Vorlesungen und Kapitel als Orte erscheinen.')}</div>` +
        alertHtml +
        `<section class="card"><p class="muted">Über Einstellungen › Datenverwaltung kannst du Lernpakete und Geschichten als JSON importieren.</p>${app.button('Zur Datenverwaltung', 'settings-data', 'btn')}</section>` +
        `<div class="world-map-bottom">${app.button('Zurück zu Lernen', 'map-home', 'btn secondary')}</div>`;
      return;
    }
    let course = courses.find(item => item.id === app.selection.course) || courses[0];
    if (!course.regions.length) {
      app.view.innerHTML = app.button('← Lernen', 'map-home', 'smallbtn') +
        `<div style="margin-top:20px">${app.title('Weltkarte', course.label, 'Für diese Vorlesung wurden noch keine Kapitel importiert.')}</div>` +
        alertHtml +
        `<div class="world-map-bottom">${app.button('Zurück zu Lernen', 'map-home', 'btn secondary')}</div>`;
      return;
    }
    let region = course.regions.find(item => item.id === app.selection.region) || course.regions[0];
    let location = region.locations.find(item => item.id === app.selection.location) || null;
    let nextSelection = { course: course.id, region: region.id, location: location?.id || '' };
    if (JSON.stringify(app.selection) !== JSON.stringify(nextSelection)) { app.state.rpg.map = nextSelection; app.save(); }
    let nodes = region.locations.map(place => ({ ...place, active: place.id === location?.id }));
    let progressLabel = item => item.questionCount ? `${Math.round(item.progress * 100)} % gelernt` : 'Noch keine Fragen';

    const lw = globalThis.AxiomLearningWorld;
    const lwModel = lw
      ? lw.buildModel({
          worldCourses: courses,
          concepts: app.concepts || [],
          questions: app.questions || [],
          reviews: app.reviews || {},
          stories: app.stories || [],
          storyProgress: app.storyProgress || {},
          battleHistory: app.state?.rpg?.battleHistory || [],
          battle: app.state?.battle || null,
          now: app.now,
          bossesMeta: app.bossesMeta || {}
        })
      : null;

    const storyBanner = lwModel?.stories?.resume
      ? `<button class="btn lw-story-resume" data-story-open="${app.esc(lwModel.stories.resume.id)}">Geschichte fortsetzen · ${app.esc(lwModel.stories.resume.story.title)}</button>`
      : '';

    const bossId = lw && app.bossesMeta ? lw.bossForDungeon(region.world, region.index, app.bossesMeta) : '';
    const bossMeta = bossId && app.bossesMeta?.[bossId] ? app.bossesMeta[bossId] : null;
    const regionBossBar = bossMeta
      ? `<div class="lw-dungeon-boss-bar"><div><span class="eyebrow">Kapitelboss</span><b>${app.esc(bossMeta.name)}</b><small>${app.esc(bossMeta.title)} · ${region.questionCount} Fragen</small></div><button class="smallbtn" data-action="dungeon-boss" ${region.questionCount ? '' : 'disabled'}>Kapitelboss</button></div>`
      : '';

    const arenaHtml = lw && lwModel && app.battleDraft && app.battleCourseData && app.battleDraftQuestions && app.bossesMeta && app.combatLevels
      ? lw.renderArenaSection(app, lwModel)
      : '';

    const modesHtml = lw && lwModel
      ? `<section class="card world-modes-card" aria-labelledby="world-modes-heading">` +
          `<div class="row"><span class="eyebrow">Geschichten &amp; Trainingsmodi</span><span class="chip">${lwModel.stories.count ? `${lwModel.stories.count} ${lwModel.stories.count === 1 ? 'Geschichte' : 'Geschichten'}` : 'Noch keine Story'}</span></div>` +
          `<h2 id="world-modes-heading">Weitere Spielmodi</h2>` +
          `<div class="lw-mode-list">${lwModel.trainingModes.map(mode => `<div class="lw-mode-pill ${mode.available ? 'is-active' : 'is-planned'}" data-training-mode="${app.esc(mode.id)}"><b>${app.esc(mode.title)}</b><span>${app.esc(mode.status)}</span><small>${app.esc(mode.description)}</small></div>`).join('')}</div>` +
          `<div class="lw-dungeon-footer">` +
            `${app.button('Freies Quiz konfigurieren', 'newquiz', 'btn secondary')}` +
            `${!lwModel.stories.count ? app.button('Geschichten in Datenverwaltung importieren', 'settings-data', 'btn secondary') : ''}` +
          `</div>` +
        `</section>`
      : '';

    app.view.innerHTML = app.button('← Lernen', 'map-home', 'smallbtn') +
      `<div style="margin-top:20px">${app.title('Lernen', 'Weltkarte', 'Erkunde Vorlesungen, einklappbare Kapitel, Geschichten und die Bossarena.')}</div>` +
      alertHtml +
      `<section class="card world-map-controls"><label for="map-course">Vorlesung</label><select id="map-course">${courses.map(item => `<option value="${app.esc(item.id)}" ${item.id === course.id ? 'selected' : ''}>${app.esc(item.label)}</option>`).join('')}</select><p class="muted">Alle importierten Lernorte sind frei zugänglich. Dein Lernfortschritt verändert ihre Darstellung, aber sperrt keine Inhalte.</p></section>` +
      `<section class="card world-map-scene"><div class="world-map-heading"><div><span class="eyebrow">${app.esc(course.label)}</span><h2>${app.esc(region.label)}</h2><p class="muted">${app.esc(region.chapterLabel)} · ${region.questionCount} Fragen · ${region.dueQuestions} fällig</p></div><span class="world-map-progress">${progressLabel(region)}</span></div><canvas id="world-map-canvas" width="320" height="180" aria-label="Pixel-Art-Weltkarte der Region ${app.esc(region.label)} mit ${nodes.length} Orten"></canvas><div class="world-map-legend"><span><i class="waypoint-new"></i>Entdeckt</span><span><i class="waypoint-lit"></i>Gelernt</span><span><i class="waypoint-done"></i>Gefestigt</span></div></section>` +
      `<section class="card world-regions"><h2>Hauptkapitel</h2><div class="world-region-list">${course.regions.map(item => `<button class="world-region ${item.id === region.id ? 'selected' : ''}" data-map-region="${app.esc(item.id)}"><span class="world-region-dot ${item.progress ? 'visited' : ''} ${item.complete ? 'complete' : ''}"></span><span class="world-region-copy"><b>${app.esc(item.label)}</b><small>${app.esc(item.chapterLabel)} · ${item.questionCount} Fragen · ${progressLabel(item)}</small></span><span class="world-region-count">${item.locations.length}</span></button>`).join('')}</div>${regionBossBar}${storyBanner}</section>` +
      `<section class="card world-places"><div class="row"><h2>Kapitel in dieser Region</h2><span class="muted">${nodes.length}</span></div><p class="muted world-places-hint">Tippe ein Kapitel an, um Fortschritt, Direktstart-Quiz, Geschichte, Lexikon und Bosskampf ein- oder auszuklappen.</p><div class="world-place-list world-place-accordion-list">${nodes.map(place => renderPlaceAccordion(app, place, region, place.id === location?.id, app.concepts)).join('') || '<p class="muted">Dieses Kapitel enthält keine Unterkapitel.</p>'}</div></section>` +
      arenaHtml +
      modesHtml +
      `<div class="world-map-bottom">${app.button('Zurück zu Lernen', 'map-home', 'btn secondary')}</div>`;
    app.$('#map-course').onchange = event => {
      let selected = courses.find(item => item.id === event.target.value);
      if (selected) app.select({ course: selected.id, region: selected.regions[0]?.id || '', location: '' });
    };
    app.mount(app.$('#world-map-canvas'), { scene: 'map', world: region.world, mapNodes: nodes, level: app.level || 1, stage: app.stage || 0, animate: app.animations });
  }
  return { ALGEBRA, WORLDS, key, namesUnder, progressFor, build, renderPage };
})();
