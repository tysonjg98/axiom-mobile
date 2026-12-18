/* Adapters between story state, the dynamic world map and Axiom storage. */
globalThis.AxiomStoryController = (() => {
  function locate(state, courses) {
    const map = state.rpg.map || {}, course = (courses || []).find(item => item.id === map.course), region = course?.regions.find(item => item.id === map.region), location = region?.locations.find(item => item.id === map.location);
    if (!course || !region || !location) return null;
    const stories = AxiomStorySystem.storiesForLocation(state.stories, course.label, location.chapterNames);
    return { course, region, location, stories };
  }

  function getProgress(state, storyId, now = Date.now()) {
    const story = state.stories?.[storyId];
    if (!story) return null;
    if (!state.rpg.storyProgress) state.rpg.storyProgress = {};
    return AxiomStorySystem.normalizeProgress(state.rpg.storyProgress[storyId], story, now);
  }

  function discoverGrimoire(state, storyId, sceneId, now = Date.now()) {
    const story = state.stories?.[storyId];
    if (!story || !globalThis.AxiomStorySystem?.extractSceneGrimoireEntries || !globalThis.AxiomRpgState?.recordGrimoireEntries) {
      return { entries: [], added: 0 };
    }
    const scene = story.scenes.find(item => item.id === sceneId);
    if (!scene) return { entries: [], added: 0 };
    const entries = AxiomStorySystem.extractSceneGrimoireEntries(story, scene, state.concepts || {});
    if (!entries.length) return { entries: [], added: 0 };
    const result = AxiomRpgState.recordGrimoireEntries(state.rpg, entries, now);
    state.rpg = result.rpg;
    return { entries, added: result.added };
  }

  function visit(state, storyId, sceneId, now = Date.now()) {
    const story = state.stories?.[storyId];
    if (!story) return null;
    const progress = AxiomStorySystem.visit(getProgress(state, storyId, now), story, sceneId, now);
    state.rpg.storyProgress[storyId] = progress;
    return progress;
  }

  function pause(state, storyId, now = Date.now()) {
    const story = state.stories?.[storyId];
    if (!story) return null;
    const progress = AxiomStorySystem.pause(getProgress(state, storyId, now), story, now);
    state.rpg.storyProgress[storyId] = progress;
    return progress;
  }

  function answer(state, storyId, questionId, selected, now = Date.now()) {
    const story = state.stories?.[storyId];
    if (!story) return null;
    const progress = AxiomStorySystem.answer(getProgress(state, storyId, now), story, questionId, selected, now);
    state.rpg.storyProgress[storyId] = progress;
    return progress;
  }

  function complete(state, storyId, now = Date.now()) {
    const story = state.stories?.[storyId];
    if (!story) return { progress: null, earnedXp: 0, rewards: [] };
    const result = AxiomStorySystem.complete(getProgress(state, storyId, now), story, now);
    state.rpg.storyProgress[storyId] = result.progress;
    if (result.earnedXp) state.hero.xp += result.earnedXp;
    for (const scene of story.scenes || []) discoverGrimoire(state, storyId, scene.id, now);
    return result;
  }

  return { locate, getProgress, discoverGrimoire, visit, pause, answer, complete };
})();
