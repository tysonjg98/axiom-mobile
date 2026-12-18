/* Versioned RPG model and adapters over Axiom's established local learning state. */
globalThis.AxiomRpgState = (() => {
  const VERSION = 1, HISTORY_LIMIT = 500, BATTLE_HISTORY_LIMIT = 50;
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const text = value => typeof value === 'string' ? value : '';
  const cleanId = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,120}$/.test(value) && !['__proto__', 'constructor', 'prototype'].includes(value) ? value : '';
  const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const clone = value => JSON.parse(JSON.stringify(value));

  function empty(now = Date.now()) {
    return {
      version: VERSION,
      map: { course: '', region: '', location: '' },
      learning: { termProgress: {}, chapterProgress: {} },
      answerHistory: [],
      historySequence: 0,
      battleHistory: [],
      storyProgress: {},
      storySettings: { typewriter: false },
      grimoire: { entries: {} },
      economy: { gold: 0, coins: 0 },
      inventory: [],
      loadout: { weapon: 'blade-standard', offhand: '', head: '', body: '', cloak: '', ring: '', amulet: '', talisman: '', title: '' },
      dailyQuests: { date: '', claimed: [], totalClaimed: 0 },
      unlocks: { courses: [], regions: [], locations: [] },
      achievements: {},
      saves: { activeId: 'local', slots: { local: { id: 'local', name: 'Lokaler Spielstand', createdAt: now, updatedAt: now } } },
      assets: { characters: [], bosses: [], worlds: [], animations: [] },
      character: { id: 'hero', name: '', xp: 0, level: 1, stage: 0, skills: {}, totalCorrect: 0, combo: 0, bestCombo: 0 }
    };
  }

  function normalize(raw, now = Date.now()) {
    let base = empty(now);
    if (!isObject(raw)) return base;
    let history = Array.isArray(raw.answerHistory) ? raw.answerHistory.filter(isObject).slice(-HISTORY_LIMIT).map((event, index) => ({
      id: cleanId(event.id) || `legacy-${index}`,
      questionId: cleanId(event.questionId), conceptId: cleanId(event.conceptId),
      chapter: text(event.chapter), category: text(event.category), source: event.source === 'boss' ? 'boss' : 'quiz',
      correct: event.correct === true, selected: Array.isArray(event.selected) ? event.selected.filter(Number.isInteger).slice(0, 4) : [],
      solution: Array.isArray(event.solution) ? event.solution.filter(Number.isInteger).slice(0, 4) : [],
      xp: count(event.xp), at: Number.isFinite(event.at) ? event.at : now
    })) : [];
    let slots = isObject(raw.saves?.slots) ? raw.saves.slots : {};
    let normalizedSlots = {};
    for (const [key, slot] of Object.entries(slots)) {
      let id = cleanId(key);
      if (!id || !isObject(slot)) continue;
      normalizedSlots[id] = { id, name: text(slot.name) || 'Spielstand', createdAt: Number.isFinite(slot.createdAt) ? slot.createdAt : now, updatedAt: Number.isFinite(slot.updatedAt) ? slot.updatedAt : now };
    }
    if (!normalizedSlots.local) normalizedSlots.local = { ...base.saves.slots.local };
    let char = isObject(raw.character) ? raw.character : {};
    let lists = isObject(raw.unlocks) ? raw.unlocks : {};
    let achievements = {};
    if (isObject(raw.achievements)) for (const [id, value] of Object.entries(raw.achievements)) if (cleanId(id) && Number.isFinite(value?.unlockedAt)) achievements[id] = { unlockedAt: value.unlockedAt };
    let learning = isObject(raw.learning) ? raw.learning : {};
    let storyProgress = {};
    if (isObject(raw.storyProgress)) for (const [storyId, entry] of Object.entries(raw.storyProgress)) {
      if (!cleanId(storyId) || !isObject(entry)) continue;
      let answers = {};
      if (isObject(entry.answers)) for (const [questionId, answer] of Object.entries(entry.answers)) {
        if (!cleanId(questionId) || !isObject(answer)) continue;
        answers[questionId] = { selected: Array.isArray(answer.selected) ? answer.selected.filter(Number.isInteger).slice(0, 4) : [], correct: answer.correct === true, attempts: count(answer.attempts), updatedAt: Number.isFinite(answer.updatedAt) ? answer.updatedAt : now };
      }
      storyProgress[storyId] = {
        storyVersion: text(entry.storyVersion), status: ['reading', 'paused', 'complete'].includes(entry.status) ? entry.status : 'paused',
        currentSceneId: cleanId(entry.currentSceneId), visitedSceneIds: Array.isArray(entry.visitedSceneIds) ? [...new Set(entry.visitedSceneIds.map(cleanId).filter(Boolean))] : [],
        answers, completedAt: Number.isFinite(entry.completedAt) ? entry.completedAt : 0,
        rewardGrantedAt: Number.isFinite(entry.rewardGrantedAt) ? entry.rewardGrantedAt : 0,
        updatedAt: Number.isFinite(entry.updatedAt) ? entry.updatedAt : now
      };
    }
    let storySettings = isObject(raw.storySettings) ? raw.storySettings : {};
    let grimoireEntries = {};
    if (isObject(raw.grimoire?.entries)) {
      for (const [key, entry] of Object.entries(raw.grimoire.entries)) {
        let id = cleanId(key);
        if (!id || !isObject(entry)) continue;
        grimoireEntries[id] = {
          id,
          kind: ['grimoire', 'concept', 'scene'].includes(entry.kind) ? entry.kind : 'concept',
          title: text(entry.title).slice(0, 140) || id,
          conceptId: cleanId(entry.conceptId),
          storyId: cleanId(entry.storyId),
          storyTitle: text(entry.storyTitle).slice(0, 140),
          sceneId: cleanId(entry.sceneId),
          lecture: text(entry.lecture).slice(0, 120),
          chapter: text(entry.chapter).slice(0, 140),
          formula: text(entry.formula).slice(0, 500),
          statement: text(entry.statement).slice(0, 1000),
          proofIdea: text(entry.proofIdea).slice(0, 1000),
          example: text(entry.example).slice(0, 1000),
          pitfall: text(entry.pitfall).slice(0, 1000),
          source: text(entry.source).slice(0, 240),
          discoveredAt: Number.isFinite(entry.discoveredAt) ? entry.discoveredAt : now
        };
      }
    }
    let rawCoins = isObject(raw.economy) ? Math.max(count(raw.economy.coins), count(raw.economy.gold)) : 0;
    let economy = { gold: rawCoins, coins: rawCoins };
    let inventory = Array.isArray(raw.inventory) ? raw.inventory.filter(isObject).slice(0, 200).map(item => {
      let id = cleanId(item.id);
      return id ? { id, qty: Math.max(1, count(item.qty) || 1), acquiredAt: Number.isFinite(item.acquiredAt) ? item.acquiredAt : now } : null;
    }).filter(Boolean) : [];
    let rawLoadout = isObject(raw.loadout) ? raw.loadout : {};
    let loadout = {
      weapon: cleanId(rawLoadout.weapon) || 'blade-standard',
      offhand: cleanId(rawLoadout.offhand) || '',
      head: cleanId(rawLoadout.head) || '',
      body: cleanId(rawLoadout.body) || '',
      cloak: cleanId(rawLoadout.cloak) || '',
      ring: cleanId(rawLoadout.ring) || '',
      amulet: cleanId(rawLoadout.amulet) || '',
      talisman: cleanId(rawLoadout.talisman) || '',
      title: cleanId(rawLoadout.title) || ''
    };
    let rawDaily = isObject(raw.dailyQuests) ? raw.dailyQuests : {};
    let dailyDate = typeof rawDaily.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDaily.date) ? rawDaily.date : '';
    let dailyClaimed = Array.isArray(rawDaily.claimed) ? [...new Set(rawDaily.claimed.map(cleanId).filter(Boolean))].slice(0, 20) : [];
    let dailyQuests = { date: dailyDate, claimed: dailyClaimed, totalClaimed: Math.max(count(rawDaily.totalClaimed), dailyClaimed.length) };
    let battleHistory = Array.isArray(raw.battleHistory) ? raw.battleHistory.filter(isObject).slice(-BATTLE_HISTORY_LIMIT).map((entry, index) => ({
      id: cleanId(entry.id) || `battle-${index}`,
      boss: cleanId(entry.boss) || 'frostwarden',
      difficulty: cleanId(entry.difficulty) || 'normal',
      course: text(entry.course),
      chapters: Array.isArray(entry.chapters) ? entry.chapters.filter(item => typeof item === 'string').slice(0, 50) : null,
      outcome: ['hero', 'boss', 'draw', 'retreat'].includes(entry.outcome) ? entry.outcome : 'retreat',
      heroHp: count(entry.heroHp),
      heroMaxHp: Math.max(1, count(entry.heroMaxHp) || 100),
      bossHp: count(entry.bossHp),
      bossMaxHp: Math.max(1, count(entry.bossMaxHp) || 150),
      at: Number.isFinite(entry.at) ? entry.at : now
    })) : [];
    return {
      ...base, version: VERSION,
      map: { course: text(raw.map?.course), region: text(raw.map?.region), location: text(raw.map?.location) },
      learning: {
        termProgress: isObject(learning.termProgress) ? clone(learning.termProgress) : {},
        chapterProgress: isObject(learning.chapterProgress) ? clone(learning.chapterProgress) : {}
      },
      answerHistory: history,
      historySequence: Math.max(count(raw.historySequence), history.length),
      battleHistory,
      storyProgress,
      storySettings: { typewriter: storySettings.typewriter === true },
      grimoire: { entries: grimoireEntries },
      economy,
      inventory,
      loadout,
      dailyQuests,
      unlocks: Object.fromEntries(['courses', 'regions', 'locations'].map(key => [key, Array.isArray(lists[key]) ? [...new Set(lists[key].map(cleanId).filter(Boolean))] : []])),
      achievements,
      saves: { activeId: cleanId(raw.saves?.activeId) && normalizedSlots[raw.saves.activeId] ? raw.saves.activeId : 'local', slots: normalizedSlots },
      assets: isObject(raw.assets) ? { characters: Array.isArray(raw.assets.characters) ? raw.assets.characters.map(cleanId).filter(Boolean) : [], bosses: Array.isArray(raw.assets.bosses) ? raw.assets.bosses.map(cleanId).filter(Boolean) : [], worlds: Array.isArray(raw.assets.worlds) ? raw.assets.worlds.map(cleanId).filter(Boolean) : [], animations: Array.isArray(raw.assets.animations) ? raw.assets.animations.map(cleanId).filter(Boolean) : [] } : base.assets,
      character: { id: cleanId(char.id) || 'hero', name: text(char.name).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24), xp: count(char.xp), level: Math.max(1, count(char.level) || 1), stage: count(char.stage), skills: isObject(char.skills) ? Object.fromEntries(Object.entries(char.skills).map(([id, value]) => [cleanId(id), count(value)]).filter(([id]) => id)) : {}, totalCorrect: count(char.totalCorrect), combo: count(char.combo), bestCombo: count(char.bestCombo) }
    };
  }

  function recordAnswer(rpg, question, result = {}, now = Date.now()) {
    let model = normalize(rpg, now), history = model.answerHistory;
    let selected = Array.isArray(result.selected) ? result.selected.filter(Number.isInteger).slice(0, 4) : [];
    let sequence = model.historySequence + 1;
    let event = {
      id: `event-${sequence}-${now}-${cleanId(question?.id) || 'question'}`,
      questionId: cleanId(question?.id), conceptId: cleanId(question?.concept), chapter: text(question?.chapter),
      category: text(question?.category), source: result.source === 'boss' ? 'boss' : 'quiz',
      correct: result.correct === true, selected,
      solution: Array.isArray(question?.correct) ? question.correct.filter(Number.isInteger).slice(0, 4) : [],
      xp: count(result.xp), at: now
    };
    model.answerHistory = [...history, event].slice(-HISTORY_LIMIT);
    model.historySequence = sequence;
    return model;
  }

  function recordBattleOutcome(rpg, battle, now = Date.now()) {
    let model = normalize(rpg, now);
    if (!isObject(battle) || !['hero', 'boss', 'draw', 'retreat'].includes(battle.outcome)) return model;
    let id = cleanId(battle.id) || `battle-${now}-${model.battleHistory.length + 1}`;
    if (model.battleHistory.some(item => item.id === id)) return model;
    let entry = {
      id,
      boss: cleanId(battle.config?.boss) || 'frostwarden',
      difficulty: cleanId(battle.config?.difficulty) || 'normal',
      course: text(battle.config?.course),
      chapters: Array.isArray(battle.config?.chapters) ? battle.config.chapters.filter(item => typeof item === 'string').slice(0, 50) : null,
      outcome: battle.outcome,
      heroHp: Math.max(0, Math.round(Number(battle.heroHp) || 0)),
      heroMaxHp: Math.max(1, Math.round(Number(battle.heroMaxHp) || 100)),
      bossHp: Math.max(0, Math.round(Number(battle.bossHp) || 0)),
      bossMaxHp: Math.max(1, Math.round(Number(battle.bossMaxHp) || 150)),
      at: now
    };
    model.battleHistory = [...model.battleHistory, entry].slice(-BATTLE_HISTORY_LIMIT);
    return model;
  }

  function learningProgress(questions, concepts, reviews, history, now) {
    let terms = Object.fromEntries(concepts.map(concept => [concept.id, { id: concept.id, title: concept.title, chapter: concept.chapter, questionCount: 0, attemptedQuestions: 0, dueQuestions: 0, tries: 0, correct: 0, accuracy: 0, lastAnsweredAt: 0 }]));
    let chapters = {};
    for (const question of questions) {
      let chapter = text(question.chapter);
      if (!chapters[chapter]) chapters[chapter] = { chapter, questionCount: 0, attemptedQuestions: 0, dueQuestions: 0, tries: 0, correct: 0, accuracy: 0, lastAnsweredAt: 0 };
      let groups = [chapters[chapter], terms[question.concept]].filter(Boolean), review = reviews[question.id];
      for (const group of groups) {
        group.questionCount++;
        if (review) { group.attemptedQuestions++; group.tries += count(review.tries); group.correct += count(review.correct); }
        if (!review || review.due <= now) group.dueQuestions++;
      }
    }
    for (const event of history) {
      let term = terms[event.conceptId], chapter = chapters[event.chapter];
      if (term) term.lastAnsweredAt = Math.max(term.lastAnsweredAt, event.at);
      if (chapter) chapter.lastAnsweredAt = Math.max(chapter.lastAnsweredAt, event.at);
    }
    for (const group of [...Object.values(terms), ...Object.values(chapters)]) group.accuracy = group.tries ? group.correct / group.tries : 0;
    return { termProgress: terms, chapterProgress: chapters };
  }

  function synchronize(raw, data = {}, now = Date.now(), refreshLearning = false) {
    let model = normalize(raw, now), hero = isObject(data.hero) ? data.hero : {}, skills = isObject(hero.skills) ? hero.skills : {};
    model.character = { id: 'hero', name: text(hero.name).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24), xp: count(hero.xp), level: Math.floor(count(hero.xp) / 100) + 1, stage: typeof data.heroStage === 'function' ? data.heroStage(Math.floor(count(hero.xp) / 100) + 1) : 0, skills: Object.fromEntries(Object.entries(skills).map(([id, value]) => [id, count(value)])), totalCorrect: count(hero.totalCorrect), combo: count(hero.combo), bestCombo: count(hero.bestCombo) };
    if (refreshLearning) model.learning = learningProgress(data.questions || [], data.concepts || [], data.reviews || {}, model.answerHistory, now);
    let courseIds = [], regionIds = [], locationIds = [];
    for (const course of data.world?.courses || []) {
      courseIds.push(course.id);
      for (const region of course.regions || []) { regionIds.push(region.id); for (const location of region.locations || []) locationIds.push(location.id); }
    }
    for (const [key, incoming] of Object.entries({ courses: courseIds, regions: regionIds, locations: locationIds })) model.unlocks[key] = [...new Set([...model.unlocks[key], ...incoming])];
    const wonBosses = new Set(model.battleHistory.filter(item => item.outcome === 'hero').map(item => item.boss));
    if (data.battle?.status === 'complete' && data.battle?.outcome === 'hero' && data.battle?.config?.boss) wonBosses.add(data.battle.config.boss);
    const knownBosses = Object.keys(data.assets?.bossesMeta || {});
    const requiredBosses = knownBosses.length ? knownBosses : ['frostwarden', 'mothscribe', 'ironmonger'];
    const allBossesDefeated = requiredBosses.length > 0 && requiredBosses.every(id => wonBosses.has(id));
    const definitions = [
      ['first-answer', count(hero.totalCorrect) >= 1],
      ['learning-streak', count(hero.bestCombo) >= 3],
      ['level-five', model.character.level >= 5],
      ['endurance-100', count(skills.endurance) >= 100],
      ['first-error', model.answerHistory.some(event => !event.correct)],
      ['first-boss-victory', wonBosses.size > 0],
      ['all-bosses-defeated', allBossesDefeated],
      ['combo-10', count(hero.bestCombo) >= 10],
      ['correct-50', count(hero.totalCorrect) >= 50],
      ['correct-100', count(hero.totalCorrect) >= 100],
      ['daily-quest-master', count(model.dailyQuests?.totalClaimed) >= 3]
    ];
    for (const [id, unlocked] of definitions) if (unlocked && !model.achievements[id]) model.achievements[id] = { unlockedAt: now };
    model.assets = {
      characters: [...new Set(['hero', ...Object.keys(data.assets?.characters || {})])], bosses: Object.keys(data.assets?.bossesMeta || {}),
      worlds: Object.keys(data.assets?.worlds || {}),
      animations: ['idle', 'training', 'attack', 'hit', 'power-up', 'special', 'level-up', 'victory', 'defeat']
    };
    let active = model.saves.slots[model.saves.activeId] || model.saves.slots.local;
    active.updatedAt = now;
    model.saves.slots[active.id] = active;
    return model;
  }

  function achievements(model) {
    let unlocked = model.achievements || {};
    return [
      ['first-answer', 'Erster Schritt', 'Eine Frage richtig beantworten'],
      ['learning-streak', 'Lernserie', 'Drei richtige Antworten in Folge'],
      ['combo-10', '10er-Combo', '10 richtige Antworten in Folge erreichen'],
      ['correct-50', '50 Richtige', '50 Fragen richtig beantworten'],
      ['correct-100', '100 Richtige', '100 Fragen richtig beantworten'],
      ['level-five', 'Aufstieg', 'Level 5 erreichen'],
      ['endurance-100', 'Durchhaltevermögen', '100 Ausdauer sammeln'],
      ['first-error', 'Aus Fehlern lernen', 'Eine falsche Antwort auswerten'],
      ['first-boss-victory', 'Erster Sieg', 'Einen Bosskampf gewinnen'],
      ['all-bosses-defeated', 'Boss-Bezwinger', 'Jeden Boss mindestens einmal besiegen'],
      ['daily-quest-master', 'Tages-Quest-Meister', '3 Tages-Quests abschließen']
    ].map(([id, title, goal]) => ({ id, title, goal, unlocked: !!unlocked[id], unlockedAt: unlocked[id]?.unlockedAt || null }));
  }

  function recordGrimoireEntries(rpg, incoming = [], now = Date.now()) {
    let model = normalize(rpg, now);
    let added = 0;
    for (const raw of Array.isArray(incoming) ? incoming : []) {
      if (!isObject(raw)) continue;
      let id = cleanId(raw.id);
      if (!id) continue;
      let existing = model.grimoire.entries[id];
      if (!existing) {
        added++;
        model.grimoire.entries[id] = {
          id,
          kind: ['grimoire', 'concept', 'scene'].includes(raw.kind) ? raw.kind : 'concept',
          title: text(raw.title).slice(0, 140) || id,
          conceptId: cleanId(raw.conceptId),
          storyId: cleanId(raw.storyId),
          storyTitle: text(raw.storyTitle).slice(0, 140),
          sceneId: cleanId(raw.sceneId),
          lecture: text(raw.lecture).slice(0, 120),
          chapter: text(raw.chapter).slice(0, 140),
          formula: text(raw.formula).slice(0, 500),
          statement: text(raw.statement).slice(0, 1000),
          proofIdea: text(raw.proofIdea).slice(0, 1000),
          example: text(raw.example).slice(0, 1000),
          pitfall: text(raw.pitfall).slice(0, 1000),
          source: text(raw.source).slice(0, 240),
          discoveredAt: Number.isFinite(raw.discoveredAt) ? raw.discoveredAt : now
        };
      } else {
        for (const field of ['title', 'conceptId', 'storyId', 'storyTitle', 'sceneId', 'lecture', 'chapter', 'formula', 'statement', 'proofIdea', 'example', 'pitfall', 'source']) {
          if (!existing[field] && text(raw[field])) existing[field] = text(raw[field]);
        }
      }
    }
    return { rpg: model, added };
  }

  return { VERSION, HISTORY_LIMIT, BATTLE_HISTORY_LIMIT, empty, normalize, recordAnswer, recordBattleOutcome, recordGrimoireEntries, learningProgress, synchronize, achievements };
})();
