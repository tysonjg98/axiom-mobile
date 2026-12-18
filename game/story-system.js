/* Local story import, validation and persisted visual-novel progress. */
globalThis.AxiomStorySystem = (() => {
  const STORY_FORMAT = 'axiom-story-v1';
  const ID = /^(?!(?:__proto__|constructor|prototype)$)[A-Za-z0-9][A-Za-z0-9_.-]{0,100}$/;
  const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const text = value => typeof value === 'string' && value.trim().length > 0;
  const clone = value => JSON.parse(JSON.stringify(value));
  const stable = value => Array.isArray(value) ? value.map(stable) : isObject(value) ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])])) : value;
  const assert = (condition, message) => { if (!condition) throw new Error(message); };

  function validateQuestion(question, ids) {
    assert(isObject(question) && ID.test(question.id || '') && !ids.has(question.id), 'Ungültige oder doppelte Verständnisfragen-ID.');
    ids.add(question.id);
    assert(text(question.prompt) && Array.isArray(question.options) && question.options.length >= 2 && question.options.length <= 4 && question.options.every(text), `Ungültige Verständnisfrage: ${question.id}`);
    assert(new Set(question.options.map(option => option.trim().toLocaleLowerCase('de'))).size === question.options.length, `Doppelte Antwortoption in Verständnisfrage: ${question.id}`);
    assert(Array.isArray(question.correct) && question.correct.length >= 1 && question.correct.length < question.options.length && new Set(question.correct).size === question.correct.length && question.correct.every(index => Number.isInteger(index) && index >= 0 && index < question.options.length), `Ungültige Lösung für Verständnisfrage: ${question.id}`);
    assert(text(question.explanation), `Erklärung fehlt bei Verständnisfrage: ${question.id}`);
    if (question.optionNotes !== undefined) assert(Array.isArray(question.optionNotes) && question.optionNotes.length === question.options.length && question.optionNotes.every(text), `Antwortnotizen ungültig für Verständnisfrage: ${question.id}`);
  }

  function normalizeVersion(version) {
    if (VERSION.test(version || '')) return version;
    if (Number.isSafeInteger(version) && version >= 0) return `${version}.0.0`;
    return version;
  }

  function normalizeStory(story) {
    assert(isObject(story), 'Geschichte muss ein JSON-Objekt sein.');
    const legacy = story.subject !== undefined || typeof story.version !== 'string' || (story.rewards !== undefined && !Array.isArray(story.rewards)) || (story.scenes || []).some(scene => scene && (scene.background_id !== undefined || scene.narration !== undefined || scene.challenge !== undefined));
    if (!legacy) return clone(story);
    const normalized = {
      ...(story.format === STORY_FORMAT ? { format: STORY_FORMAT } : {}),
      id: story.id,
      version: normalizeVersion(story.version),
      lecture: story.lecture || story.subject,
      chapter: story.chapter,
      title: story.title,
      description: story.description || story.title,
      scenes: (story.scenes || []).map(scene => {
        const questions = (scene.questions || []).map((question, index) => normalizeQuestion(question, `${scene.id}-check-${index + 1}`));
        if (scene.challenge) questions.push(normalizeQuestion(scene.challenge, `${scene.id}-check`));
        const dialogues = (scene.dialogues || []).map(line => ({
          speaker: line.speaker,
          text: line.text,
          ...(line.characterId || line.character_id ? { characterId: line.characterId || line.character_id } : {})
        }));
        return {
          id: scene.id,
          ...(scene.title ? { title: scene.title } : {}),
          backgroundId: scene.backgroundId || scene.background_id || 'ruins',
          ...(scene.audio ? { audio: scene.audio } : {}),
          ...(scene.characterId || scene.character_id ? { characterId: scene.characterId || scene.character_id } : {}),
          ...(scene.narratorText !== undefined || scene.narration !== undefined ? { narratorText: scene.narratorText ?? scene.narration } : {}),
          ...(dialogues.length ? { dialogues } : {}),
          ...(scene.mathematicalExplanation !== undefined || scene.explanation !== undefined ? { mathematicalExplanation: scene.mathematicalExplanation ?? scene.explanation } : {}),
          ...(scene.formulas !== undefined ? { formulas: Array.isArray(scene.formulas) ? scene.formulas : [scene.formulas] } : {}),
          ...(scene.application !== undefined ? { application: scene.application } : {}),
          ...(scene.source !== undefined ? { source: scene.source } : {}),
          ...(scene.lexiconRefs || scene.lexicon_refs ? { lexiconRefs: scene.lexiconRefs || scene.lexicon_refs } : {}),
          ...(scene.quizRefs || scene.quiz_refs ? { quizRefs: scene.quizRefs || scene.quiz_refs } : {}),
          ...(scene.grimoireEntries || scene.grimoire_entries ? { grimoireEntries: scene.grimoireEntries || scene.grimoire_entries } : {}),
          ...(questions.length ? { questions } : {})
        };
      }),
      rewards: normalizeRewards(story)
    };
    return normalized;
  }

  function normalizeQuestion(question, fallbackId) {
    return {
      id: question.id || fallbackId,
      prompt: question.prompt || question.question,
      options: question.options,
      correct: question.correct,
      explanation: question.explanation,
      ...((question.optionNotes || question.option_notes) ? { optionNotes: question.optionNotes || question.option_notes } : {})
    };
  }

  function normalizeRewards(story) {
    if (Array.isArray(story.rewards)) return story.rewards;
    const reward = story.rewards;
    if (!isObject(reward) || !Number.isSafeInteger(reward.xp) || reward.xp < 1) return [];
    return [{ id: `${story.id}-completion-xp`, type: 'xp', amount: Math.min(1000, reward.xp), label: `${reward.title || story.title} · ${reward.xp} XP` }];
  }

  function validateStory(story, embedded = false) {
    assert(isObject(story) && (embedded ? story.format === undefined || story.format === STORY_FORMAT : story.format === STORY_FORMAT), `Geschichtenformat ungültig. Erwartet: ${STORY_FORMAT}.`);
    assert(ID.test(story.id || '') && VERSION.test(story.version || ''), 'Geschichte benötigt eine gültige ID und SemVer-Version.');
    assert(text(story.lecture) && text(story.chapter) && text(story.title) && text(story.description), `Geschichte ${story.id} benötigt Vorlesung, Kapitel, Titel und Beschreibung.`);
    assert(Array.isArray(story.scenes) && story.scenes.length > 0 && story.scenes.length <= 200, `Geschichte ${story.id} benötigt 1 bis 200 Szenen.`);
    let sceneIds = new Set(), questionIds = new Set();
    for (const scene of story.scenes) {
      assert(isObject(scene) && ID.test(scene.id || '') && !sceneIds.has(scene.id) && ID.test(scene.backgroundId || ''), `Ungültige Szenen- oder Hintergrund-ID in ${story.id}.`);
      sceneIds.add(scene.id);
      if (scene.characterId !== undefined) assert(ID.test(scene.characterId), `Ungültige Charakter-ID in Szene ${scene.id}.`);
      if (scene.audio !== undefined) {
        assert(isObject(scene.audio) && Object.keys(scene.audio).every(key => ['musicId', 'enterEffectId', 'dialogueEffectId'].includes(key)), `Ungültige Audioauswahl in Szene ${scene.id}.`);
        for (const [key, id] of Object.entries(scene.audio)) {
          assert(ID.test(id || ''), `Ungültige Audio-ID in Szene ${scene.id}.`);
          const catalog = globalThis.AxiomAudioManager;
          if (catalog) {
            const valid = key === 'musicId' ? catalog.isMusicId(id) : Object.prototype.hasOwnProperty.call(catalog.EFFECTS, id);
            assert(valid, `Unbekannte Audio-ID ${id} in Szene ${scene.id}.`);
          }
        }
      }
      for (const field of ['title', 'narratorText', 'mathematicalExplanation', 'application', 'source']) if (scene[field] !== undefined) assert(text(scene[field]), `Feld ${field} muss Text enthalten.`);
      if (scene.dialogues !== undefined) {
        assert(Array.isArray(scene.dialogues) && scene.dialogues.length <= 30, `Ungültige Dialogliste in Szene ${scene.id}.`);
        for (const line of scene.dialogues) {
          assert(isObject(line) && text(line.speaker) && text(line.text), `Dialog in Szene ${scene.id} benötigt Sprecher und Text.`);
          if (line.characterId !== undefined) assert(ID.test(line.characterId), `Ungültige Dialog-Charakter-ID in Szene ${scene.id}.`);
        }
      }
      for (const field of ['formulas', 'lexiconRefs', 'quizRefs']) if (scene[field] !== undefined) {
        assert(Array.isArray(scene[field]), `Feld ${field} muss eine Liste sein.`);
        if (field === 'formulas') assert(scene[field].every(text), `Formeln in Szene ${scene.id} müssen Text enthalten.`);
        else assert(scene[field].every(id => ID.test(id || '')), `Ungültiger Verweis in ${field} der Szene ${scene.id}.`);
      }
      if (scene.grimoireEntries !== undefined) {
        assert(Array.isArray(scene.grimoireEntries) && scene.grimoireEntries.length <= 10, `Ungültige Grimoire-Einträge in Szene ${scene.id}.`);
        const entryIds = new Set();
        for (const entry of scene.grimoireEntries) {
          assert(isObject(entry) && ID.test(entry.id || '') && !entryIds.has(entry.id) && text(entry.title), `Ungültiger Grimoire-Eintrag in Szene ${scene.id}.`);
          entryIds.add(entry.id);
          if (entry.conceptId !== undefined) assert(ID.test(entry.conceptId), `Ungültiger Begriffsverweis in Grimoire-Eintrag ${entry.id}.`);
          for (const field of ['formula', 'statement', 'proofIdea', 'example', 'pitfall', 'source']) {
            if (entry[field] !== undefined) assert(text(entry[field]), `Feld ${field} in Grimoire-Eintrag ${entry.id} muss Text enthalten.`);
          }
        }
      }
      if (scene.questions !== undefined) {
        assert(Array.isArray(scene.questions) && scene.questions.length <= 20, `Ungültige Verständnisfragen in Szene ${scene.id}.`);
        scene.questions.forEach(question => validateQuestion(question, questionIds));
      }
      assert((scene.narratorText && text(scene.narratorText)) || scene.dialogues?.length || text(scene.mathematicalExplanation) || scene.formulas?.length || scene.questions?.length, `Szene ${scene.id} enthält keinen darstellbaren Inhalt.`);
    }
    if (story.rewards !== undefined) {
      assert(Array.isArray(story.rewards) && story.rewards.length <= 10, `Ungültige Belohnungsliste in ${story.id}.`);
      let rewardIds = new Set();
      for (const reward of story.rewards) {
        assert(isObject(reward) && ID.test(reward.id || '') && !rewardIds.has(reward.id) && reward.type === 'xp' && Number.isSafeInteger(reward.amount) && reward.amount >= 1 && reward.amount <= 1000 && text(reward.label), `Ungültige Story-Belohnung in ${story.id}.`);
        rewardIds.add(reward.id);
      }
    }
    return story;
  }

  function compareVersions(a, b) {
    const left = a.split('.').map(Number), right = b.split('.').map(Number);
    for (let index = 0; index < 3; index++) if (left[index] !== right[index]) return left[index] - right[index];
    return 0;
  }

  function normalizeStories(raw) {
    assert(raw === undefined || isObject(raw), 'Geschichtenbibliothek ungültig.');
    const result = {};
    for (const [id, story] of Object.entries(raw || {})) {
      validateStory(story, true);
      assert(id === story.id, `Geschichten-ID stimmt nicht mit dem Schlüssel ${id} überein.`);
      result[id] = clone(story);
    }
    return result;
  }

  function importStories(current, incoming, embedded = true) {
    assert(Array.isArray(incoming) && incoming.length > 0 && incoming.length <= 200, 'Der Import enthält keine Geschichten oder überschreitet 200 Geschichten.');
    const stories = normalizeStories(current), seen = new Set();
    let added = 0, updated = 0, unchanged = 0;
    for (const rawStory of incoming) {
      const story = normalizeStory(rawStory);
      validateStory(story, embedded);
      assert(!seen.has(story.id), `Doppelte Geschichten-ID im Import: ${story.id}.`);
      seen.add(story.id);
      const canonical = { ...story }; delete canonical.format;
      const previous = stories[story.id];
      if (!previous) { stories[story.id] = clone(canonical); added++; continue; }
      const order = compareVersions(canonical.version, previous.version);
      if (order < 0) throw new Error(`Geschichte ${story.id} ist neuer installiert (v${previous.version}).`);
      if (JSON.stringify(stable(previous)) === JSON.stringify(stable(canonical))) { unchanged++; continue; }
      assert(order > 0, `Geänderte Geschichte ${story.id} benötigt eine höhere Versionsnummer als v${previous.version}.`);
      stories[story.id] = clone(canonical);
      updated++;
    }
    return { stories, added, updated, unchanged };
  }

  function importDocument(document, current) {
    assert(isObject(document), 'Story-Import muss ein JSON-Objekt sein.');
    if (document.format === STORY_FORMAT) return importStories(current, [document], false);
    if (document.format === 'axiom-pack-v1' && Array.isArray(document.stories)) return importStories(current, document.stories, true);
    throw new Error('Keine Geschichte gefunden. Erwartet: axiom-story-v1 oder ein axiom-pack-v1-Paket mit stories.');
  }

  function isStoryDocument(document) {
    const emptyOrMissingList = value => value === undefined || (Array.isArray(value) && value.length === 0);
    return isObject(document) && (document.format === STORY_FORMAT || (document.format === 'axiom-pack-v1' && Array.isArray(document.stories) && document.stories.length > 0 && emptyOrMissingList(document.concepts) && emptyOrMissingList(document.questions)));
  }

  function emptyProgress(story, now = Date.now()) {
    return { storyVersion: story.version, status: 'paused', currentSceneId: story.scenes[0].id, visitedSceneIds: [], answers: {}, completedAt: 0, rewardGrantedAt: 0, updatedAt: now };
  }

  function normalizeProgress(raw, story, now = Date.now()) {
    const base = emptyProgress(story, now);
    if (!isObject(raw)) return base;
    const sceneIds = new Set(story.scenes.map(scene => scene.id));
    const questionIds = new Set(story.scenes.flatMap(scene => (scene.questions || []).map(question => question.id)));
    const currentSceneId = sceneIds.has(raw.currentSceneId) ? raw.currentSceneId : story.scenes[0].id;
    const answers = {};
    if (isObject(raw.answers)) for (const [id, answer] of Object.entries(raw.answers)) {
      if (!questionIds.has(id) || !isObject(answer)) continue;
      const options = story.scenes.flatMap(scene => scene.questions || []).find(question => question.id === id).options;
      const selected = Array.isArray(answer.selected) ? [...new Set(answer.selected.filter(index => Number.isInteger(index) && index >= 0 && index < options.length))] : [];
      answers[id] = { selected, correct: answer.correct === true, attempts: Number.isSafeInteger(answer.attempts) && answer.attempts >= 0 ? answer.attempts : 0, updatedAt: Number.isFinite(answer.updatedAt) ? answer.updatedAt : now };
    }
    return {
      storyVersion: story.version,
      status: raw.completedAt ? 'complete' : ['reading', 'paused'].includes(raw.status) ? raw.status : 'paused',
      currentSceneId,
      visitedSceneIds: Array.isArray(raw.visitedSceneIds) ? [...new Set(raw.visitedSceneIds.filter(id => sceneIds.has(id)))] : [],
      answers,
      completedAt: Number.isFinite(raw.completedAt) ? raw.completedAt : 0,
      rewardGrantedAt: Number.isFinite(raw.rewardGrantedAt) ? raw.rewardGrantedAt : 0,
      updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : now
    };
  }

  function visit(raw, story, sceneId, now = Date.now()) {
    const progress = normalizeProgress(raw, story, now);
    assert(story.scenes.some(scene => scene.id === sceneId), `Szene ${sceneId} wurde nicht gefunden.`);
    progress.currentSceneId = sceneId;
    progress.visitedSceneIds = [...new Set([...progress.visitedSceneIds, sceneId])];
    if (!progress.completedAt) progress.status = 'reading';
    progress.updatedAt = now;
    return progress;
  }

  function pause(raw, story, now = Date.now()) {
    const progress = normalizeProgress(raw, story, now);
    if (!progress.completedAt) progress.status = 'paused';
    progress.updatedAt = now;
    return progress;
  }

  function answer(raw, story, questionId, selected, now = Date.now()) {
    const progress = normalizeProgress(raw, story, now);
    const question = story.scenes.flatMap(scene => scene.questions || []).find(item => item.id === questionId);
    assert(question, `Verständnisfrage ${questionId} wurde nicht gefunden.`);
    const previous = progress.answers[questionId];
    if (previous?.correct) return progress;
    const picked = [...new Set((Array.isArray(selected) ? selected : []).filter(index => Number.isInteger(index) && index >= 0 && index < question.options.length))].sort((a, b) => a - b);
    const solution = [...question.correct].sort((a, b) => a - b);
    progress.answers[questionId] = { selected: picked, correct: JSON.stringify(picked) === JSON.stringify(solution), attempts: (previous?.attempts || 0) + 1, updatedAt: now };
    progress.updatedAt = now;
    return progress;
  }

  function complete(raw, story, now = Date.now()) {
    const progress = normalizeProgress(raw, story, now);
    if (progress.completedAt) return { progress, earnedXp: 0, rewards: [] };
    progress.status = 'complete';
    progress.completedAt = now;
    progress.updatedAt = now;
    progress.visitedSceneIds = [...new Set([...progress.visitedSceneIds, ...story.scenes.map(scene => scene.id)])];
    const rewards = progress.rewardGrantedAt ? [] : story.rewards || [];
    progress.rewardGrantedAt = now;
    return { progress, earnedXp: rewards.filter(reward => reward.type === 'xp').reduce((sum, reward) => sum + reward.amount, 0), rewards };
  }

  function storiesForLocation(stories, lecture, chapterNames) {
    const names = new Set(chapterNames || []);
    return Object.values(stories || {}).filter(story => story.lecture === lecture && names.has(story.chapter)).sort((a, b) => a.title.localeCompare(b.title, 'de'));
  }

  function extractSceneGrimoireEntries(story, scene, concepts = {}) {
    if (!isObject(story) || !isObject(scene)) return [];
    const results = [];
    const coveredConcepts = new Set();
    const baseMeta = {
      storyId: story.id || '',
      storyTitle: story.title || '',
      sceneId: scene.id || '',
      lecture: story.lecture || '',
      chapter: story.chapter || ''
    };
    for (const entry of Array.isArray(scene.grimoireEntries) ? scene.grimoireEntries : []) {
      if (!isObject(entry) || !ID.test(entry.id || '') || !text(entry.title)) continue;
      const conceptId = ID.test(entry.conceptId || '') ? entry.conceptId : '';
      const linked = conceptId && isObject(concepts) ? concepts[conceptId] : null;
      if (conceptId) coveredConcepts.add(conceptId);
      results.push({
        ...baseMeta,
        id: entry.id,
        kind: 'grimoire',
        title: entry.title.trim(),
        conceptId,
        formula: text(entry.formula) ? entry.formula.trim() : ((scene.formulas || []).join('\n') || ''),
        statement: text(entry.statement) ? entry.statement.trim() : (linked?.definition || (text(scene.mathematicalExplanation) ? scene.mathematicalExplanation.trim() : '')),
        proofIdea: text(entry.proofIdea) ? entry.proofIdea.trim() : (linked?.intuition || ''),
        example: text(entry.example) ? entry.example.trim() : (linked?.example || (text(scene.application) ? scene.application.trim() : '')),
        pitfall: text(entry.pitfall) ? entry.pitfall.trim() : (linked?.pitfall || ''),
        source: text(entry.source) ? entry.source.trim() : (linked?.source || (text(scene.source) ? scene.source.trim() : ''))
      });
    }
    for (const refId of Array.isArray(scene.lexiconRefs) ? scene.lexiconRefs : []) {
      if (!ID.test(refId || '') || coveredConcepts.has(refId)) continue;
      const linked = isObject(concepts) ? concepts[refId] : null;
      results.push({
        ...baseMeta,
        id: `concept:${refId}`,
        kind: 'concept',
        title: linked?.title || refId,
        conceptId: refId,
        formula: (scene.formulas || []).join('\n') || '',
        statement: linked?.definition || (text(scene.mathematicalExplanation) ? scene.mathematicalExplanation.trim() : ''),
        proofIdea: linked?.intuition || '',
        example: linked?.example || (text(scene.application) ? scene.application.trim() : ''),
        pitfall: linked?.pitfall || '',
        source: linked?.source || (text(scene.source) ? scene.source.trim() : '')
      });
    }
    if (!results.length && (text(scene.mathematicalExplanation) || (Array.isArray(scene.formulas) && scene.formulas.length))) {
      results.push({
        ...baseMeta,
        id: `scene:${story.id}:${scene.id}`,
        kind: 'scene',
        title: text(scene.title) ? scene.title.trim() : (story.title || scene.id),
        conceptId: '',
        formula: (scene.formulas || []).join('\n') || '',
        statement: text(scene.mathematicalExplanation) ? scene.mathematicalExplanation.trim() : '',
        proofIdea: '',
        example: text(scene.application) ? scene.application.trim() : '',
        pitfall: '',
        source: text(scene.source) ? scene.source.trim() : ''
      });
    }
    return results;
  }

  return { STORY_FORMAT, validateStory, normalizeStory, normalizeStories, importStories, importDocument, isStoryDocument, emptyProgress, normalizeProgress, visit, pause, answer, complete, storiesForLocation, extractSceneGrimoireEntries };
})();
