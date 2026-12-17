/* Data-driven map regions and places, derived from imported chapter trees. */
globalThis.AxiomWorldMap = (() => {
  const ALGEBRA = {
    1: { title: 'Vergessene Ruinen', world: 'ruins' },
    2: { title: 'Kristallgebirge', world: 'frostpeak' },
    3: { title: 'Unterirdische Schmiede', world: 'emberfoundry' },
    4: { title: 'Astrale Inseln', world: 'moonarchive' }
  };
  const WORLDS = ['ruins', 'frostpeak', 'emberfoundry', 'moonarchive'];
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
  function renderPage(app) {
    let courses = build(app.courses, app.questions, app.reviews, app.now, app.stories, app.storyProgress);
    if (!courses.length) {
      app.view.innerHTML = app.title('Weltkarte', 'Noch keine Welt entdeckt', 'Importiere Lernpakete, damit Vorlesungen und Kapitel als Orte erscheinen.') + app.button('Zurück zu Mein Hero', 'map-home', 'btn secondary');
      return;
    }
    let course = courses.find(item => item.id === app.selection.course) || courses[0];
    if (!course.regions.length) {
      app.view.innerHTML = app.title('Weltkarte', course.label, 'Für diese Vorlesung wurden noch keine Kapitel importiert.') + app.button('Zurück zu Mein Hero', 'map-home', 'btn secondary');
      return;
    }
    let region = course.regions.find(item => item.id === app.selection.region) || course.regions[0];
    let location = region.locations.find(item => item.id === app.selection.location) || null;
    let nextSelection = { course: course.id, region: region.id, location: location?.id || '' };
    if (JSON.stringify(app.selection) !== JSON.stringify(nextSelection)) { app.state.rpg.map = nextSelection; app.save(); }
    let nodes = region.locations.map(place => ({ ...place, progress: Math.max(place.progress, place.storyProgress), complete: place.complete || (place.storyCount > 0 && place.completedStories === place.storyCount), active: place.id === location?.id }));
    let progressLabel = item => item.questionCount ? `${Math.round(item.progress * 100)} % gelernt` : item.storyCount ? `${Math.round(item.storyProgress * 100)} % gelesen` : 'Noch keine Fragen';
    app.view.innerHTML = app.title('Mein Hero', 'Weltkarte', 'Erkunde die Vorlesungen, Hauptkapitel und Unterkapitel deiner Lernpakete.') +
      `<section class="card world-map-controls"><label for="map-course">Vorlesung</label><select id="map-course">${courses.map(item => `<option value="${app.esc(item.id)}" ${item.id === course.id ? 'selected' : ''}>${app.esc(item.label)}</option>`).join('')}</select><p class="muted">Alle importierten Lernorte sind frei zugänglich. Dein Lernfortschritt verändert ihre Darstellung, aber sperrt keine Inhalte.</p></section>` +
      `<section class="card world-map-scene"><div class="world-map-heading"><div><span class="eyebrow">${app.esc(course.label)}</span><h2>${app.esc(region.label)}</h2><p class="muted">${app.esc(region.chapterLabel)} · ${region.questionCount} Fragen · ${region.dueQuestions} fällig</p></div><span class="world-map-progress">${progressLabel(region)}</span></div><canvas id="world-map-canvas" width="320" height="180" aria-label="Pixel-Art-Weltkarte der Region ${app.esc(region.label)} mit ${nodes.length} Orten"></canvas><div class="world-map-legend"><span><i class="waypoint-new"></i>Entdeckt</span><span><i class="waypoint-lit"></i>Gelernt</span><span><i class="waypoint-done"></i>Gefestigt</span></div></section>` +
      `<section class="card world-regions"><h2>Hauptkapitel</h2><div class="world-region-list">${course.regions.map(item => `<button class="world-region ${item.id === region.id ? 'selected' : ''}" data-map-region="${app.esc(item.id)}"><span class="world-region-dot ${item.progress ? 'visited' : ''} ${item.complete ? 'complete' : ''}"></span><span class="world-region-copy"><b>${app.esc(item.label)}</b><small>${app.esc(item.chapterLabel)} · ${item.questionCount} Fragen · ${progressLabel(item)}</small></span><span class="world-region-count">${item.locations.length}</span></button>`).join('')}</div></section>` +
      (location ? `<section class="card world-place-detail"><button class="smallbtn" data-action="map-back">← Zurück zu Orten</button><span class="eyebrow">${app.esc(region.label)} · Ort</span><h2>${app.esc(location.label)}</h2><p class="muted">${app.esc(location.chapterNames.join(' · '))}</p><div class="world-place-stats"><span><b>${location.questionCount}</b> verfügbare Fragen</span><span><b>${location.dueQuestions}</b> fällige Wiederholungen</span><span><b>${location.tries ? Math.round(location.accuracy * 100) : 0} %</b> Trefferquote</span></div><div class="track"><div style="width:${Math.round(location.progress * 100)}%"></div></div><p class="muted">${location.attemptedQuestions} von ${location.questionCount} Fragen bearbeitet · Fortschritt aus deinem gespeicherten Lernstand</p>${location.storyCount ? `<div class="story-map-progress"><div class="row"><b>Storyfortschritt</b><span>${location.storyScenesRead} / ${location.storySceneCount} Szenen</span></div><div class="track"><div style="width:${Math.round(location.storyProgress * 100)}%"></div></div></div>` : ''}<div class="world-place-actions">${app.button(location.stories.some(story => story.status === 'paused' || story.status === 'reading') ? 'Geschichte fortsetzen' : 'Geschichte' + (location.storyCount ? ` · ${location.storyCount}` : ''), 'map-story', 'btn')}${app.button('Lexikon', 'map-lexicon', 'btn secondary')}${app.button('Training', 'map-quiz', 'btn secondary')}${location.questionCount ? app.button('Bosskampf', 'map-boss', 'btn secondary') : ''}</div><p class="muted">${location.storyCount ? `${location.completedStories} von ${location.storyCount} Geschichten abgeschlossen · ${location.storyScenesRead} von ${location.storySceneCount} Szenen gelesen` : 'Noch keine Geschichte importiert'}</p></section>` : '') +
      `<section class="card world-places"><div class="row"><h2>Orte in dieser Region</h2><span class="muted">${nodes.length}</span></div><div class="world-place-list">${nodes.map(place => `<button class="world-place ${place.id === location?.id ? 'selected' : ''}" data-map-location="${app.esc(place.id)}"><span class="world-place-crystal ${place.complete ? 'complete' : place.progress ? 'visited' : ''} ${place.completedStories ? 'story-complete' : ''}"></span><span class="world-place-copy"><b>${app.esc(place.label)}</b><small>${app.esc(place.chapterNames.join(' · '))} · ${place.questionCount} Fragen · ${place.storyCount ? `${place.completedStories}/${place.storyCount} Storys · ${place.storyScenesRead}/${place.storySceneCount} Szenen` : 'keine Story'} · ${progressLabel(place)}</small></span><span class="world-place-progress">${place.completedStories ? `${place.completedStories}/${place.storyCount} Story` : progressLabel(place)}</span></button>`).join('') || '<p class="muted">Dieses Kapitel enthält keine Unterkapitel.</p>'}</div></section><div class="world-map-bottom">${app.button('Zurück zu Mein Hero', 'map-home', 'btn secondary')}</div>`;
    app.$('#map-course').onchange = event => {
      let selected = courses.find(item => item.id === event.target.value);
      if (selected) app.select({ course: selected.id, region: selected.regions[0]?.id || '', location: '' });
    };
    app.mount(app.$('#world-map-canvas'), { scene: 'map', world: region.world, mapNodes: nodes, animate: app.animations });
  }
  return { ALGEBRA, WORLDS, key, namesUnder, progressFor, build, renderPage };
})();
