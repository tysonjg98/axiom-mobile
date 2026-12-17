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
    return result;
  }

  return { locate, getProgress, visit, pause, answer, complete };
})();
