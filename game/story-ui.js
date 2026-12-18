/* Pixel-art visual-novel presentation; all content is local JSON. */
globalThis.AxiomStoryUI = (() => {
  const text = value => typeof value === 'string' ? value : '';
  const escapeHtml = value => text(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));

  function typewriter(textValue, enabled) {
    const value = text(textValue), chars = Math.max(1, Math.min(800, value.length));
    return `<span class="${enabled ? 'story-typing' : ''}" style="--story-chars:${chars}">${escapeHtml(value)}</span>`;
  }

  function list(app) {
    const progress = app.state.rpg.storyProgress || {};
    app.view.innerHTML = app.title('Weltkarte · Geschichte', app.location?.label || 'Geschichten', app.location ? `${app.location.chapterNames.join(' · ')} · ${app.course.label}` : 'Importierte Geschichten') +
      (app.stories.length ? `<section class="card story-list">${app.stories.map(story => {
        const saved = AxiomStorySystem.normalizeProgress(progress[story.id], story), currentScene = Math.max(0, story.scenes.findIndex(scene => scene.id === saved.currentSceneId)), status = saved.completedAt ? 'Abgeschlossen' : saved.visitedSceneIds.length ? 'Pausiert · Szene ' + (currentScene + 1) : 'Neu';
        return `<button class="item story-list-item" data-story-open="${app.esc(story.id)}"><span class="row"><b>${app.esc(story.title)}</b><span class="chip">v${app.esc(story.version)}</span></span><small>${app.esc(story.description)}</small><small>${app.esc(story.lecture)} · ${app.esc(story.chapter)} · ${story.scenes.length} Szenen · ${status}</small></button>`;
      }).join('')}</section>${app.button('Zur Weltkarte', 'story-back', 'btn secondary')}` : `<section class="card"><p>Für diesen Lernort ist noch keine Geschichte importiert. Storydateien lassen sich unabhängig von Fragen importieren.</p>${app.button('Geschichte importieren', 'story-import')}${app.button('Zur Weltkarte', 'story-back', 'btn secondary')}</section>`);
  }

  function reader(app) {
    const story = app.story, progress = app.progress, index = app.sceneIndex, scene = story.scenes[index], completed = !!progress.completedAt, typeEnabled = app.typewriter && app.animations;
    const castIds = [...new Set([scene.characterId, ...(scene.dialogues || []).map(line => line.characterId)].filter(Boolean))].slice(0, 2);
    if (!castIds.length) castIds.push('hero');
    else if (castIds.length === 1 && castIds[0] !== 'hero') castIds.unshift('hero');
    const cast = castIds.map((characterId, i) => ({ characterId, side: i ? 'right' : 'left' }));
    const storyAnim = app.storyAnim || (completed ? { id: 'result-heroic-victory', startedAt: Date.now(), repeatCount: 1 } : { id: 'idle', startedAt: 0 });
    const narration = scene.narratorText ? `<div class="story-narration">${typewriter(scene.narratorText, typeEnabled)}</div>` : '';
    const heroLabel = text(app.heroName).trim();
    const speakerName = speaker => heroLabel && /^(dein hero|hero)$/i.test(text(speaker).trim()) ? heroLabel : speaker;
    const dialogue = (scene.dialogues || []).map(line => `<div class="story-dialogue"><b>${app.esc(speakerName(line.speaker))}</b><p>${typewriter(line.text, typeEnabled)}</p></div>`).join('');
    const math = scene.mathematicalExplanation ? `<section class="story-math"><span class="eyebrow">Mathematische Erkenntnis</span><p>${app.esc(scene.mathematicalExplanation)}</p></section>` : '';
    const formulas = (scene.formulas || []).map(formula => `<pre class="story-formula"><code>${app.esc(formula)}</code></pre>`).join('');
    const application = scene.application ? `<section class="story-application"><span class="eyebrow">Anwendung</span><p>${app.esc(scene.application)}</p></section>` : '';
    const source = scene.source ? `<small class="story-source">Quelle: ${app.esc(scene.source)}</small>` : '';
    const concepts = (scene.lexiconRefs || []).map(id => {
      const concept = app.state.concepts[id];
      return concept ? `<button class="smallbtn" data-story-concept="${app.esc(id)}">Lexikon: ${app.esc(concept.title)}</button>` : `<span class="chip">Lexikonverweis folgt: ${app.esc(id)}</span>`;
    }).join('');
    const grimoireEntries = globalThis.AxiomStorySystem?.extractSceneGrimoireEntries
      ? AxiomStorySystem.extractSceneGrimoireEntries(story, scene, app.state.concepts || {})
      : [];
    const discoveredMap = app.state.rpg?.grimoire?.entries || {};
    const allDiscovered = grimoireEntries.length > 0 && grimoireEntries.every(entry => !!discoveredMap[entry.id]);
    const grimoireOpen = !!app.grimoireOpen;
    const grimoirePanel = grimoireOpen && grimoireEntries.length
      ? `<section class="story-grimoire-panel" aria-label="Grimoire-Einträge dieser Szene">` +
          grimoireEntries.map(entry => {
            const linked = entry.conceptId ? app.state.concepts?.[entry.conceptId] : null;
            const statement = entry.statement || linked?.definition || '';
            const proofIdea = entry.proofIdea || linked?.intuition || '';
            const example = entry.example || linked?.example || '';
            const pitfall = entry.pitfall || linked?.pitfall || '';
            const sourceText = entry.source || linked?.source || '';
            return `<article class="story-grimoire-entry" data-grimoire-entry="${app.esc(entry.id)}">` +
              `<div class="row"><b>✦ ${app.esc(entry.title)}</b><span class="chip grimoire-discovered-chip">Im Abenteuer entdeckt</span></div>` +
              (entry.formula ? `<pre class="story-formula"><code>${app.esc(entry.formula)}</code></pre>` : '') +
              (statement ? `<div class="story-grimoire-block"><small>Definition / Satz</small><p>${app.esc(statement)}</p></div>` : '') +
              (proofIdea ? `<div class="story-grimoire-block"><small>Beweisidee / Intuition</small><p>${app.esc(proofIdea)}</p></div>` : '') +
              (example ? `<div class="story-grimoire-block"><small>Beispiel</small><p>${app.esc(example)}</p></div>` : '') +
              (pitfall ? `<div class="story-grimoire-block is-pitfall"><small>Typischer Denkfehler</small><p>${app.esc(pitfall)}</p></div>` : '') +
              (sourceText ? `<small class="story-source">Quelle: ${app.esc(sourceText)}</small>` : '') +
              `<div class="story-grimoire-links">` +
                (linked ? `<button class="smallbtn" data-story-concept="${app.esc(linked.id)}">Im Lexikon öffnen</button>` : '') +
                `<button class="smallbtn" data-action="grimoire-open">Gesamtes Grimoire</button>` +
              `</div>` +
            `</article>`;
          }).join('') +
        `</section>`
      : '';
    const grimoireBar = grimoireEntries.length
      ? `<div class="story-grimoire-bar ${allDiscovered ? 'is-discovered' : ''}">` +
          `<div class="story-grimoire-bar-copy">` +
            `<span class="eyebrow grimoire-eyebrow">Grimoire · Buch der mathematischen Magie</span>` +
            `<b>${allDiscovered ? 'Im Grimoire verzeichnet' : `${grimoireEntries.length} ${grimoireEntries.length === 1 ? 'Erkenntnis' : 'Erkenntnisse'} bereit`}</b>` +
          `</div>` +
          `<button class="smallbtn grimoire-toggle-btn" data-action="story-grimoire-toggle" aria-expanded="${grimoireOpen}">${grimoireOpen ? 'Grimoire schließen' : (allDiscovered ? 'Im Grimoire öffnen' : 'Ins Grimoire eintragen')}</button>` +
        `</div>${grimoirePanel}`
      : '';
    const quizRefs = (scene.quizRefs || []).map(id => {
      const question = app.state.questions[id];
      return question ? `<article class="story-question-ref"><b>Weiterlernen</b><p>${app.esc(question.question)}</p><small>${app.esc(question.chapter)} · ${app.esc(question.category)}</small><button class="smallbtn" data-story-train="${app.esc(id)}">Im Quiz trainieren</button></article>` : `<span class="chip">Quizfrage folgt: ${app.esc(id)}</span>`;
    }).join('');
    const questions = (scene.questions || []).map(question => {
      const answer = progress.answers[question.id], editing = app.editingQuestion === question.id, picked = app.selections[question.id] || [];
      let response = '';
      if (answer && !editing) response = `<div class="story-check-result ${answer.correct ? 'correct' : 'retry'}"><b>${answer.correct ? 'Richtig' : 'Noch nicht'}</b><p>${answer.correct ? app.esc(question.explanation) : `Lösung: ${question.correct.map(i => question.options[i]).map(app.esc).join(' · ')}. ${app.esc(question.explanation)}`}</p>${question.optionNotes?.length ? `<ul class="story-option-notes">${question.optionNotes.map((note, i) => `<li><b>${app.esc(question.options[i])}:</b> ${app.esc(note)}</li>`).join('')}</ul>` : ''}${answer.correct ? '' : `<button class="smallbtn" data-story-retry="${app.esc(question.id)}">Noch einmal versuchen</button>`}</div>`;
      let form = !answer || editing ? `<div class="story-choices">${question.options.map((option, i) => `<label class="story-choice"><input type="checkbox" data-story-choice="${app.esc(question.id)}" value="${i}" ${picked.includes(i) ? 'checked' : ''}><span>${app.esc(option)}</span></label>`).join('')}</div><button class="smallbtn" data-action="story-answer" data-story-question="${app.esc(question.id)}" ${picked.length ? '' : 'disabled'}>Antwort prüfen</button>` : '';
      return `<article class="story-checkpoint"><span class="eyebrow">Verständnisfrage</span><h3>${app.esc(question.prompt)}</h3>${form}${response}</article>`;
    }).join('');
    const visited = new Set(progress.visitedSceneIds || []);
    const scenePicker = visited.size > 1 ? `<details class="story-scene-picker"><summary>Besuchte Szenen öffnen (${visited.size})</summary>${story.scenes.map((item, i) => visited.has(item.id) ? `<button class="smallbtn" data-story-goto="${app.esc(item.id)}">Szene ${i + 1}</button>` : '').join('')}</details>` : '';
    const rewards = completed && story.rewards?.length ? `<section class="story-reward"><b>Geschichte abgeschlossen</b>${story.rewards.map(reward => `<p>${app.esc(reward.label)}</p>`).join('')}</section>` : completed ? `<section class="story-reward"><b>Geschichte abgeschlossen</b></section>` : '';
    const next = index < story.scenes.length - 1 ? `<button class="btn" data-action="story-next">Nächste Szene</button>` : completed ? `<button class="btn" data-action="story-restart">Geschichte erneut lesen</button>` : `<button class="btn" data-action="story-complete">Geschichte abschließen</button>`;
    app.view.innerHTML = app.title('Die Chroniken der Algebra', story.title, `${story.lecture} · ${story.chapter} · Version ${story.version}`) +
      `<section class="card story-reader"><p class="muted">${app.esc(story.description)}</p>${scene.title ? `<h2 class="story-scene-title">${app.esc(scene.title)}</h2>` : ''}<div class="story-canvas-frame" data-story-anim="${app.esc(storyAnim.id || 'idle')}"><canvas id="story-canvas" width="320" height="180" aria-label="Pixel-Art-Szene ${index + 1}: ${app.esc(scene.title || story.title)}"></canvas><span class="story-scene-label">Szene ${index + 1} / ${story.scenes.length}</span></div><div class="story-progress" role="progressbar" aria-label="Storyfortschritt" aria-valuemin="0" aria-valuemax="${story.scenes.length}" aria-valuenow="${progress.visitedSceneIds.length}"><span style="width:${Math.round(progress.visitedSceneIds.length / story.scenes.length * 100)}%"></span></div>${narration}${dialogue}${grimoireBar}${math}${formulas}${application}${source}${concepts ? `<div class="story-reference-list">${concepts}</div>` : ''}${quizRefs ? `<section class="story-quiz-refs"><h3>Fragen aus dem Lernpaket</h3>${quizRefs}</section>` : ''}${questions ? `<section class="story-checkpoints">${questions}</section>` : ''}${rewards}<div class="story-options"><label class="story-typewriter-toggle"><input type="checkbox" data-story-setting="typewriter" ${app.typewriter ? 'checked' : ''}><span>Schreibmaschineneffekt</span></label>${scenePicker}</div><div class="story-navigation">${index > 0 ? `<button class="btn secondary" data-action="story-prev">Vorherige Szene</button>` : '<span></span>'}${next}</div>${!completed ? app.button('Pausieren und zur Weltkarte', 'story-pause', 'smallbtn') : app.button('Zur Weltkarte', 'story-back', 'smallbtn')}</section>`;
    app.mount(app.$('#story-canvas'), { scene: 'story', world: app.world, backgroundId: scene.backgroundId, cast, level: app.level, stage: app.stage, storyAnim, animate: app.animations });
  }

  return { list, reader };
})();
