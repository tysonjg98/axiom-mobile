/* Central offline audio service: decoded local music loops and synthesized UI/combat cues. */
globalThis.AxiomAudioManager = (() => {
  const MUSIC = Object.freeze({
    'main-menu': './game/audio/fantasy-orchestral-theme-v1.mp3',
    'world-map': './game/audio/world-map.mp3',
    hero: './game/audio/hero.mp3',
    'region-ruins': './game/audio/region-ruins.mp3',
    'region-frostpeak': './game/audio/region-frostpeak.mp3',
    'region-emberfoundry': './game/audio/region-emberfoundry.mp3',
    'region-moonarchive': './game/audio/region-moonarchive.mp3',
    story: './game/audio/story.mp3',
    boss: './game/audio/boss.mp3',
    victory: './game/audio/victory.mp3',
    defeat: './game/audio/defeat.mp3'
  });
  const REGION_TRACKS = Object.freeze({
    ruins: 'region-ruins',
    frostpeak: 'region-frostpeak',
    emberfoundry: 'region-emberfoundry',
    moonarchive: 'region-moonarchive'
  });
  const EFFECTS = Object.freeze({
    'answer-correct': { channel: 'effects', tones: [[659, 0, .1, 'square'], [880, .09, .16, 'triangle']] },
    'answer-wrong': { channel: 'effects', tones: [[260, 0, .13, 'triangle'], [220, .08, .18, 'sine']] },
    navigation: { channel: 'effects', tones: [[740, 0, .055, 'square']] },
    dialogue: { channel: 'dialogue', tones: [[520, 0, .04, 'sine'], [660, .035, .05, 'sine']] },
    attack: { channel: 'effects', tones: [[180, 0, .08, 'sawtooth'], [420, .055, .12, 'square']] },
    hit: { channel: 'effects', tones: [[150, 0, .11, 'triangle'], [95, .07, .16, 'sine']] },
    'critical-hit': { channel: 'effects', tones: [[360, 0, .08, 'sawtooth'], [740, .06, .12, 'square'], [1100, .12, .2, 'triangle']] },
    'level-up': { channel: 'effects', tones: [[523, 0, .11, 'square'], [659, .1, .11, 'square'], [784, .2, .11, 'square'], [1047, .3, .25, 'triangle']] },
    'quest-complete': { channel: 'effects', tones: [[523, 0, .11, 'triangle'], [659, .1, .11, 'triangle'], [784, .2, .12, 'triangle'], [988, .31, .23, 'sine']] },
    'item-unlock': { channel: 'effects', tones: [[880, 0, .07, 'square'], [1175, .08, .12, 'triangle']] },
    victory: { channel: 'effects', tones: [[523, 0, .12, 'triangle'], [659, .1, .12, 'triangle'], [784, .2, .12, 'triangle'], [1047, .3, .32, 'sine']] },
    defeat: { channel: 'effects', tones: [[392, 0, .16, 'triangle'], [311, .16, .18, 'triangle'], [233, .34, .35, 'sine']] },
    combo: { channel: 'effects', tones: [[740, 0, .07, 'square'], [988, .07, .12, 'triangle']] },
    comeback: { channel: 'effects', tones: [[440, 0, .12, 'triangle'], [660, .12, .14, 'triangle'], [880, .26, .2, 'sine']] }
  });
  const DEFAULT_SETTINGS = Object.freeze({
    music: false,
    sounds: false,
    dialogueSounds: false,
    musicVolume: .28,
    effectsVolume: .45,
    dialogueVolume: .32
  });
  const clampVolume = value => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  const normalizeSettings = (value = {}, base = DEFAULT_SETTINGS) => ({
    music: value.music === undefined ? base.music : value.music === true,
    sounds: value.sounds === undefined ? base.sounds : value.sounds === true,
    dialogueSounds: value.dialogueSounds === undefined ? base.dialogueSounds : value.dialogueSounds === true,
    musicVolume: value.musicVolume === undefined ? base.musicVolume : clampVolume(value.musicVolume),
    effectsVolume: value.effectsVolume === undefined ? base.effectsVolume : clampVolume(value.effectsVolume),
    dialogueVolume: value.dialogueVolume === undefined ? base.dialogueVolume : clampVolume(value.dialogueVolume)
  });

  function trackForRegion(world) {
    return REGION_TRACKS[world] || 'world-map';
  }

  function create(options = {}) {
    let context = null, master = null, musicBus = null, effectsBus = null, dialogueBus = null;
    let settings = normalizeSettings(), requestedTrack = 'main-menu', current = null, switchToken = 0;
    let unlockPending = null, storySceneKey = '';
    const buffers = new Map();
    const Context = options.AudioContext || globalThis.AudioContext || globalThis.webkitAudioContext;

    function ramp(param, target, duration = .12) {
      if (!param || !context) return;
      const now = context.currentTime;
      try {
        param.cancelScheduledValues(now);
        param.setValueAtTime(Number.isFinite(param.value) ? param.value : 0, now);
        if (duration > 0) param.linearRampToValueAtTime(target, now + duration);
        else param.setValueAtTime(target, now);
      } catch { param.value = target; }
    }

    function applyVolumes() {
      if (!context) return;
      ramp(musicBus?.gain, settings.music ? settings.musicVolume : 0);
      ramp(effectsBus?.gain, settings.sounds ? settings.effectsVolume : 0);
      ramp(dialogueBus?.gain, settings.dialogueSounds ? settings.dialogueVolume : 0);
    }

    function ensureContext() {
      if (context || typeof Context !== 'function') return !!context;
      try {
        context = new Context();
        master = context.createGain();
        musicBus = context.createGain();
        effectsBus = context.createGain();
        dialogueBus = context.createGain();
        const compressor = context.createDynamicsCompressor?.();
        if (compressor) {
          compressor.threshold.value = -12;
          compressor.knee.value = 12;
          compressor.ratio.value = 4;
          compressor.attack.value = .004;
          compressor.release.value = .18;
          musicBus.connect(compressor);
          effectsBus.connect(compressor);
          dialogueBus.connect(compressor);
          compressor.connect(master);
        } else {
          musicBus.connect(master);
          effectsBus.connect(master);
          dialogueBus.connect(master);
        }
        master.connect(context.destination);
        applyVolumes();
        return true;
      } catch {
        context = null;
        return false;
      }
    }

    function loadBuffer(id) {
      if (buffers.has(id)) {
        const cached = buffers.get(id);
        buffers.delete(id);
        buffers.set(id, cached);
        return cached;
      }
      const source = MUSIC[id];
      if (!source || typeof globalThis.fetch !== 'function' || !context) return Promise.reject(new Error('Audio-Asset nicht verfügbar.'));
      const pending = globalThis.fetch(source).then(response => {
        if (!response.ok) throw new Error(`Audio-Asset konnte nicht geladen werden: ${id}`);
        return response.arrayBuffer();
      }).then(data => new Promise((resolve, reject) => {
        let done = false;
        const success = buffer => { if (!done) { done = true; resolve(buffer); } };
        const failure = error => { if (!done) { done = true; reject(error); } };
        try {
          const result = context.decodeAudioData(data.slice(0), success, failure);
          if (result?.then) result.then(success, failure);
        } catch (error) { failure(error); }
      })).then(buffer => {
        while (buffers.size > 3) {
          const oldest = [...buffers.keys()].find(key => key !== id && key !== current?.id);
          if (!oldest) break;
          buffers.delete(oldest);
        }
        return buffer;
      }).catch(error => { buffers.delete(id); throw error; });
      buffers.set(id, pending);
      return pending;
    }

    async function setTrack(id) {
      requestedTrack = Object.hasOwn(MUSIC, id) ? id : 'main-menu';
      if (!settings.music || !context || context.state !== 'running') return false;
      if (current?.id === requestedTrack) return true;
      const token = ++switchToken, wanted = requestedTrack;
      let buffer;
      try { buffer = await loadBuffer(wanted); } catch { return false; }
      if (token !== switchToken || !settings.music || context.state !== 'running') return false;
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      gain.connect(musicBus);
      const now = context.currentTime, fade = .9, previous = current;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(1, now + fade);
      source.start(now);
      current = { id: wanted, source, gain };
      if (previous) {
        ramp(previous.gain.gain, 0, fade);
        try { previous.source.stop(now + fade + .025); } catch { }
      }
      source.onended = () => { if (current?.source === source) current = null; };
      return true;
    }

    function stopMusic() {
      ++switchToken;
      if (!current || !context) return;
      const previous = current;
      current = null;
      ramp(previous.gain.gain, 0, .18);
      try { previous.source.stop(context.currentTime + .2); } catch { }
    }

    function configure(next = {}) {
      settings = normalizeSettings(next, settings);
      applyVolumes();
      if (!settings.music) stopMusic();
      else if (context?.state === 'running') void setTrack(requestedTrack);
      return { ...settings };
    }

    async function unlock() {
      if (unlockPending) return unlockPending;
      if (!ensureContext()) return false;
      unlockPending = (async () => {
        try { if (context.state !== 'running') await context.resume(); }
        catch { return false; }
        if (settings.music) await setTrack(requestedTrack);
        return context.state === 'running';
      })().finally(() => { unlockPending = null; });
      return unlockPending;
    }

    function pause() {
      if (context?.state === 'running') return context.suspend().catch(() => undefined);
      return Promise.resolve();
    }

    async function resume() {
      if (!context) return false;
      try { if (context.state !== 'running') await context.resume(); }
      catch { return false; }
      if (settings.music) await setTrack(requestedTrack);
      return context.state === 'running';
    }

    function playEffect(id) {
      const alias = ({ correct: 'answer-correct', wrong: 'answer-wrong', levelup: 'level-up', 'quest': 'quest-complete', unlock: 'item-unlock' })[id] || id;
      const effect = EFFECTS[alias];
      if (!effect) return false;
      if (effect.channel === 'dialogue' ? !settings.dialogueSounds : !settings.sounds) return false;
      if (!context || context.state !== 'running') {
        // Safari may still be resuming the context when the click handler asks for a cue.
        // Queue that cue behind resume so the first answer sound is not silently discarded.
        void unlock().then(running => { if (running) playEffect(alias); });
        return true;
      }
      const bus = effect.channel === 'dialogue' ? dialogueBus : effectsBus, now = context.currentTime + .006;
      for (const [frequency, offset, duration, waveform] of effect.tones) {
        const oscillator = context.createOscillator(), envelope = context.createGain(), start = now + offset;
        oscillator.type = waveform;
        oscillator.frequency.setValueAtTime(frequency, start);
        envelope.gain.setValueAtTime(.0001, start);
        envelope.gain.exponentialRampToValueAtTime(.12, start + .012);
        envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
        oscillator.connect(envelope);
        envelope.connect(bus);
        oscillator.start(start);
        oscillator.stop(start + duration + .015);
      }
      return true;
    }

    function setStoryScene(storyId, sceneId, audio = {}, hasDialogue = false) {
      if (!storyId || !sceneId) { storySceneKey = ''; return; }
      const key = `${storyId}:${sceneId}`;
      if (key === storySceneKey) return;
      storySceneKey = key;
      if (audio.enterEffectId) playEffect(audio.enterEffectId);
      if (hasDialogue) playEffect(audio.dialogueEffectId || 'dialogue');
    }

    const onGesture = event => {
      const audioControl = event?.target?.closest?.('.audio-settings');
      if (settings.music || settings.sounds || settings.dialogueSounds || audioControl) void unlock();
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('pointerdown', onGesture, { passive: true });
      document.addEventListener('touchend', onGesture, { passive: true });
      document.addEventListener('keydown', onGesture);
    }

    return {
      configure,
      unlock,
      setTrack,
      setStoryScene,
      playEffect,
      pause,
      resume,
      state: () => ({ settings: { ...settings }, requestedTrack, currentTrack: current?.id || '', contextState: context?.state || 'uninitialized', loadedTracks: [...buffers.keys()] })
    };
  }

  return { MUSIC, REGION_TRACKS, EFFECTS, DEFAULT_SETTINGS, normalizeSettings, trackForRegion, create };
})();
