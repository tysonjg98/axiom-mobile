/* Central offline audio service: one music manager plus synthesized local cues. */
globalThis.AxiomAudioManager = (() => {
  const MUSIC_LIBRARY = Object.freeze([
    { id: 'fantasy-orchestral-theme-v1', title: 'Fantasy Orchestral Theme', src: './game/audio/fantasy-orchestral-theme-v1.mp3', random: true },
    { id: 'getting-a-haircut-v1', title: 'Getting a Haircut', artist: 'Purrple Cat', src: './game/audio/getting-a-haircut-v1.mp3', random: true },
    { id: 'baby-bear-v1', title: 'Baby Bear', src: './game/audio/baby-bear-v1.mp3', random: true },
    { id: 'world-map', title: 'Weltkarte', src: './game/audio/world-map-v1.mp3', random: true },
    { id: 'region-ruins', title: 'Vergessene Ruinen', src: './game/audio/region-ruins-v1.mp3', random: true },
    { id: 'region-frostpeak', title: 'Kristallgebirge', src: './game/audio/region-frostpeak-v1.mp3', random: true },
    { id: 'region-emberfoundry', title: 'Unterirdische Schmiede', src: './game/audio/region-emberfoundry-v1.mp3', random: true },
    { id: 'region-moonarchive', title: 'Astrale Inseln', src: './game/audio/region-moonarchive-v1.mp3', random: true },
    { id: 'story', title: 'Geschichte', src: './game/audio/story-v1.mp3', random: true },
    { id: 'boss', title: 'Bosskampf', src: './game/audio/boss-v1.mp3', random: true },
    { id: 'victory', title: 'Sieg', src: './game/audio/victory-v1.mp3', random: true },
    { id: 'defeat', title: 'Niederlage', src: './game/audio/defeat-v1.mp3', random: true }
  ].map(item => Object.freeze(item)));
  const MUSIC = Object.freeze(Object.fromEntries(MUSIC_LIBRARY.map(item => [item.id, item.src])));
  const MUSIC_IDS = Object.freeze([...MUSIC_LIBRARY.map(item => item.id), 'main-menu', 'hero']);
  const LEGACY_MUSIC_ALIASES = Object.freeze({ 'main-menu': 'fantasy-orchestral-theme-v1', hero: 'continue' });
  const REGION_TRACKS = Object.freeze({
    ruins: 'region-ruins', frostpeak: 'region-frostpeak',
    emberfoundry: 'region-emberfoundry', moonarchive: 'region-moonarchive',
    'verdant-vale': 'region-ruins', 'ember-spire': 'region-emberfoundry'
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
    'trophy-inspect': { channel: 'effects', tones: [[784, 0, .07, 'triangle'], [1047, .065, .09, 'triangle'], [1319, .13, .16, 'sine']] },
    victory: { channel: 'effects', tones: [[523, 0, .12, 'triangle'], [659, .1, .12, 'triangle'], [784, .2, .12, 'triangle'], [1047, .3, .32, 'sine']] },
    defeat: { channel: 'effects', tones: [[392, 0, .16, 'triangle'], [311, .16, .18, 'triangle'], [233, .34, .35, 'sine']] },
    combo: { channel: 'effects', tones: [[740, 0, .07, 'square'], [988, .07, .12, 'triangle']] },
    comeback: { channel: 'effects', tones: [[440, 0, .12, 'triangle'], [660, .12, .14, 'triangle'], [880, .26, .2, 'sine']] }
  });
  const DEFAULT_SETTINGS = Object.freeze({
    music: true, sounds: false, dialogueSounds: false,
    musicVolume: .28, effectsVolume: .45, dialogueVolume: .32,
    musicMode: 'random', selectedMusicId: 'fantasy-orchestral-theme-v1'
  });
  const clampVolume = value => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  const normalizeSettings = (value = {}, base = DEFAULT_SETTINGS) => {
    const selected = MUSIC[value.selectedMusicId] ? value.selectedMusicId : base.selectedMusicId;
    return {
      music: value.music === undefined ? base.music : value.music === true,
      sounds: value.sounds === undefined ? base.sounds : value.sounds === true,
      dialogueSounds: value.dialogueSounds === undefined ? base.dialogueSounds : value.dialogueSounds === true,
      musicVolume: value.musicVolume === undefined ? base.musicVolume : clampVolume(value.musicVolume),
      effectsVolume: value.effectsVolume === undefined ? base.effectsVolume : clampVolume(value.effectsVolume),
      dialogueVolume: value.dialogueVolume === undefined ? base.dialogueVolume : clampVolume(value.dialogueVolume),
      musicMode: ['auto', 'manual', 'random'].includes(value.musicMode) ? value.musicMode : (base.musicMode || 'auto'),
      selectedMusicId: selected
    };
  };
  const isMusicId = id => MUSIC_IDS.includes(id);

  function trackForRegion(world) { return REGION_TRACKS[world] || 'world-map'; }

  function create(options = {}) {
    let context = null, master = null, musicBus = null, effectsBus = null, dialogueBus = null;
    let settings = normalizeSettings(), requestedTrack = '', sceneTrack = 'main-menu', current = null, switchToken = 0;
    let unlockPending = null, storySceneKey = '', previewing = false, previewTimer = 0, randomTimer = 0;
    let nativePlayer = null, nativeCurrent = null, nativeFallback = false, nativeMediaSource = null;
    let randomBag = [];
    const buffers = new Map();
    const Context = options.AudioContext || globalThis.AudioContext || globalThis.webkitAudioContext;
    const NativeAudio = options.Audio || globalThis.Audio;
    const preferNativeMusic = options.forceNativeMusic === true;
    const fadeSeconds = .9;

    function activeTrackId() { return nativeCurrent?.id || current?.id || ''; }

    function effectiveMusicVolume() { return settings.music || previewing ? settings.musicVolume : 0; }

    function ramp(param, target, duration = .03) {
      if (!param || !context) return;
      const now = context.currentTime;
      try {
        if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now);
        else {
          param.cancelScheduledValues(now);
          if (duration > 0 && target > 0) param.setValueAtTime(Number.isFinite(param.value) ? param.value : target, now);
        }
        if (duration > 0 && target > 0) param.linearRampToValueAtTime(target, now + duration);
        else param.setValueAtTime(target, now);
      } catch { param.value = target; }
    }

    function applyNativeVolume(target = effectiveMusicVolume()) {
      if (!nativePlayer) return;
      const muted = target <= 0;
      try { nativePlayer.muted = muted; } catch { }
      // When routed through Web Audio (createMediaElementSource), musicBus controls gain
      // so keep element volume at 1 to avoid squaring the attenuation; otherwise set directly.
      try { nativePlayer.volume = nativeMediaSource ? 1 : target; } catch { }
    }

    function applyVolumes(duration = .03) {
      const musicTarget = effectiveMusicVolume();
      const effectsTarget = settings.sounds ? settings.effectsVolume : 0;
      const dialogueTarget = settings.dialogueSounds ? settings.dialogueVolume : 0;
      if (context) {
        ramp(musicBus?.gain, musicTarget, duration);
        ramp(effectsBus?.gain, effectsTarget, duration);
        ramp(dialogueBus?.gain, dialogueTarget, duration);
      }
      applyNativeVolume(musicTarget);
    }

    function attachNativeToWebAudio() {
      if (!nativePlayer || !context || !musicBus || nativeMediaSource) return !!nativeMediaSource;
      if (typeof context.createMediaElementSource !== 'function') return false;
      try {
        nativeMediaSource = context.createMediaElementSource(nativePlayer);
        nativeMediaSource.connect(musicBus);
        applyNativeVolume();
        return true;
      } catch {
        nativeMediaSource = null;
        return false;
      }
    }

    function primeContext() {
      if (!context || typeof context.createBuffer !== 'function' || typeof context.createBufferSource !== 'function') return;
      try {
        const silent = context.createBuffer(1, 1, 22050);
        const source = context.createBufferSource();
        source.buffer = silent;
        source.connect(master || context.destination);
        source.start(0);
      } catch { }
    }

    function ensureNativePlayer() {
      if (nativePlayer || typeof NativeAudio !== 'function') return !!nativePlayer;
      try {
        nativePlayer = new NativeAudio();
        nativePlayer.preload = 'auto';
        nativePlayer.playsInline = true;
        nativePlayer.onended = () => {
          if (settings.musicMode !== 'random' || !settings.music || previewing) return;
          void playNativeTrack(takeRandomTrack());
        };
        if (context) attachNativeToWebAudio();
        applyNativeVolume();
        return true;
      } catch { nativePlayer = null; return false; }
    }

    function stopWebAudioMusic() {
      ++switchToken;
      stopRandomTimer();
      if (!current || !context) return;
      const previous = current;
      current = null;
      ramp(previous.gain.gain, 0, 0);
      try { previous.source.stop(context.currentTime); } catch { }
    }

    function playNativeTrack(id) {
      const wanted = MUSIC[id] ? id : 'fantasy-orchestral-theme-v1';
      requestedTrack = wanted;
      if ((!settings.music && !previewing) || !ensureNativePlayer()) return Promise.resolve(false);
      if (context?.state === 'running') attachNativeToWebAudio();
      applyVolumes(0);
      if (nativeCurrent?.id === wanted && !nativePlayer.paused) return Promise.resolve(true);
      if (nativeCurrent?.id === wanted && nativePlayer.paused) {
        try { return Promise.resolve(nativePlayer.play()).then(() => { applyVolumes(0); return true; }, () => false); }
        catch { return Promise.resolve(false); }
      }
      stopWebAudioMusic();
      const token = ++switchToken;
      nativeFallback = true;
      nativePlayer.loop = settings.musicMode !== 'random' || previewing;
      applyNativeVolume();
      nativePlayer.src = MUSIC[wanted];
      nativeCurrent = { id: wanted };
      let playback;
      try { playback = nativePlayer.play(); }
      catch { nativeCurrent = null; return Promise.resolve(false); }
      return Promise.resolve(playback).then(() => {
        const ok = token === switchToken && nativeCurrent?.id === wanted;
        if (ok) applyVolumes(0);
        return ok;
      }, () => {
        if (token === switchToken) nativeCurrent = null;
        return false;
      });
    }

    function pauseNative() {
      if (!nativePlayer) return;
      try { nativePlayer.pause(); } catch { }
    }

    function stopNative() {
      if (!nativePlayer) return;
      ++switchToken;
      try { nativePlayer.pause(); nativePlayer.currentTime = 0; } catch { }
      nativeCurrent = null;
    }

    function preferredTrack() {
      if (previewing) return requestedTrack || settings.selectedMusicId;
      if (settings.musicMode === 'manual') return settings.selectedMusicId;
      if (settings.musicMode === 'random') return activeTrackId() || takeRandomTrack();
      return resolveSceneTrack(sceneTrack);
    }

    function resetContext() {
      stopWebAudioMusic();
      buffers.clear();
      if (nativeMediaSource) { try { nativeMediaSource.disconnect?.(); } catch { } nativeMediaSource = null; }
      if (context) { try { context.onstatechange = null; void context.close?.(); } catch { } }
      context = null; master = null; musicBus = null; effectsBus = null; dialogueBus = null;
    }

    function ensureContext() {
      if (context && context.state !== 'closed') return true;
      if (context?.state === 'closed') resetContext();
      if (typeof Context !== 'function') return false;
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
        context.onstatechange = () => {
          if (context?.state === 'running') applyVolumes(0);
        };
        if (nativePlayer) attachNativeToWebAudio();
        applyVolumes(0);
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
      const src = MUSIC[id];
      if (!src || typeof globalThis.fetch !== 'function' || !context) return Promise.reject(new Error('Audio-Asset nicht verfügbar.'));
      const pending = globalThis.fetch(src).then(response => {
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

    function stopRandomTimer() {
      if (randomTimer) clearTimeout(randomTimer);
      randomTimer = 0;
    }

    function shuffledTracks() {
      const ids = MUSIC_LIBRARY.filter(item => item.random).map(item => item.id);
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      if (ids.length > 1 && ids[0] === activeTrackId()) [ids[0], ids[1]] = [ids[1], ids[0]];
      return ids;
    }

    function takeRandomTrack() {
      if (!randomBag.length) randomBag = shuffledTracks();
      return randomBag.shift() || 'fantasy-orchestral-theme-v1';
    }

    function scheduleRandomNext(source, buffer) {
      if (settings.musicMode !== 'random' || previewing || !buffer?.duration) return;
      if (!randomBag.length) randomBag = shuffledTracks();
      const next = randomBag[0];
      if (next) void loadBuffer(next).catch(() => undefined);
      const elapsed = current?.source === source ? Math.max(0, context.currentTime - current.startedAt) : 0;
      const delay = Math.max(0, (buffer.duration - elapsed - fadeSeconds) * 1000);
      randomTimer = setTimeout(() => {
        if (current?.source === source && settings.music && settings.musicMode === 'random' && !previewing) {
          const nextId = takeRandomTrack();
          void playTrack(nextId);
        }
      }, delay);
    }

    async function playTrack(id) {
      const wanted = MUSIC[id] ? id : 'fantasy-orchestral-theme-v1';
      requestedTrack = wanted;
      if (preferNativeMusic || nativeFallback) return playNativeTrack(wanted);
      if ((!settings.music && !previewing) || !context || context.state !== 'running') return false;
      if (nativeCurrent) stopNative();
      applyVolumes(0);
      if (current?.id === wanted) return true;
      const token = ++switchToken;
      let buffer;
      try { buffer = await loadBuffer(wanted); } catch { return false; }
      if (token !== switchToken || (!settings.music && !previewing) || !context || context.state !== 'running') return false;
      stopRandomTimer();
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = buffer;
      source.loop = settings.musicMode !== 'random' || previewing;
      source.connect(gain);
      gain.connect(musicBus);
      const now = context.currentTime, previous = current;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(1, now + fadeSeconds);
      source.start(now);
      current = { id: wanted, source, gain, buffer, startedAt: now };
      applyVolumes(0);
      if (previous) {
        ramp(previous.gain.gain, 0, fadeSeconds);
        try { previous.source.stop(now + fadeSeconds + .025); } catch { }
      }
      source.onended = () => {
        if (current?.source !== source) return;
        current = null;
        if (settings.musicMode === 'random' && settings.music && !previewing) {
          const next = takeRandomTrack();
          void playTrack(next);
        }
      };
      scheduleRandomNext(source, buffer);
      return true;
    }

    function resolveSceneTrack(id) {
      const alias = LEGACY_MUSIC_ALIASES[id];
      if (alias === 'continue') return activeTrackId();
      return alias || (MUSIC[id] ? id : 'fantasy-orchestral-theme-v1');
    }

    function setSceneTrack(id) {
      sceneTrack = isMusicId(id) ? id : 'main-menu';
      if (previewing) return Promise.resolve(true);
      if (settings.musicMode === 'manual') return playTrack(settings.selectedMusicId);
      if (settings.musicMode === 'random') {
        if (!settings.music || (!preferNativeMusic && !nativeFallback && (!context || context.state !== 'running'))) return Promise.resolve(false);
        if (activeTrackId()) return Promise.resolve(true);
        if (!randomBag.length) randomBag = shuffledTracks();
        return playTrack(takeRandomTrack());
      }
      const wanted = resolveSceneTrack(sceneTrack);
      if (!wanted) return Promise.resolve(true);
      return playTrack(wanted);
    }

    function setTrack(id) {
      if (id === 'hero') return setSceneTrack('hero');
      return playTrack(resolveSceneTrack(id));
    }

    function stopMusic() {
      ++switchToken;
      stopRandomTimer();
      if (nativeCurrent) stopNative();
      if (current && context) {
        const previous = current;
        current = null;
        ramp(previous.gain.gain, 0, .18);
        try { previous.source.stop(context.currentTime + .2); } catch { }
      }
    }

    function stopPreview() {
      if (previewTimer) clearTimeout(previewTimer);
      previewTimer = 0;
      if (!previewing) return Promise.resolve(false);
      previewing = false;
      applyVolumes();
      if (!settings.music) { stopMusic(); return Promise.resolve(true); }
      if (settings.musicMode === 'random') {
        stopMusic();
        return playTrack(takeRandomTrack());
      }
      return setSceneTrack(sceneTrack);
    }

    function configure(next = {}) {
      const previousMode = settings.musicMode, previousSelection = settings.selectedMusicId;
      settings = normalizeSettings(next, settings);
      applyVolumes();
      if (!settings.music) {
        if (previewing) { previewing = false; if (previewTimer) clearTimeout(previewTimer); previewTimer = 0; }
        stopMusic();
      } else if (nativeFallback || preferNativeMusic) {
        if (nativePlayer) nativePlayer.loop = settings.musicMode !== 'random' || previewing;
        if (settings.musicMode !== previousMode) {
          stopRandomTimer();
          if (settings.musicMode === 'random') randomBag = shuffledTracks();
          else void setSceneTrack(sceneTrack);
        }
        if ((settings.musicMode === previousMode && settings.musicMode === 'manual' && settings.selectedMusicId !== previousSelection) || !activeTrackId()) {
          void setSceneTrack(sceneTrack);
        }
      } else if (context?.state === 'running') {
        if (settings.musicMode !== previousMode) {
          stopRandomTimer();
          if (settings.musicMode === 'random') {
            randomBag = shuffledTracks();
            if (current) { current.source.loop = false; scheduleRandomNext(current.source, current.buffer); }
            else void playTrack(takeRandomTrack());
          } else {
            if (current) current.source.loop = true;
            void setSceneTrack(sceneTrack);
          }
        } else if (settings.selectedMusicId !== previousSelection && settings.musicMode === 'manual') {
          void setSceneTrack(sceneTrack);
        } else if (!current) void setSceneTrack(sceneTrack);
      }
      return { ...settings };
    }

    async function resumeContext() {
      if (!context) return false;
      if (context.state === 'running') return true;
      let timeoutId = 0;
      try {
        const resumed = Promise.resolve(context.resume()).then(() => true, () => false);
        const timeout = new Promise(resolve => { timeoutId = setTimeout(() => resolve(false), 1200); });
        const ok = await Promise.race([resumed, timeout]);
        return ok && context.state === 'running';
      } catch { return false; }
      finally { if (timeoutId) clearTimeout(timeoutId); }
    }

    async function attemptAutoStart() {
      if (!settings.music || previewing) return false;
      if (activeTrackId()) return true;
      if (preferNativeMusic) {
        return await playNativeTrack(preferredTrack());
      }
      if (!ensureContext()) return false;
      if (context.state !== 'running') {
        const resumed = await resumeContext();
        if (!resumed) return false;
      }
      applyVolumes(0);
      return await setSceneTrack(sceneTrack);
    }

    async function unlock() {
      if (unlockPending) return unlockPending;
      unlockPending = (async () => {
        const hasNativeStart = preferNativeMusic && (settings.music || previewing);
        const nativeStart = hasNativeStart ? playNativeTrack(preferredTrack()) : Promise.resolve(false);
        if (!ensureContext()) {
          if (settings.music || previewing) {
            nativeFallback = true;
            return await (hasNativeStart ? nativeStart : playNativeTrack(preferredTrack()));
          }
          return false;
        }
        primeContext();
        let resumed = await resumeContext();
        if (!resumed && context && context.state !== 'running') {
          // Recover from an interrupted iOS Web Audio context inside the fresh user gesture.
          resetContext();
          if (ensureContext()) {
            primeContext();
            resumed = await resumeContext();
          }
        }
        if (!resumed) {
          if (settings.music || previewing) {
            nativeFallback = true;
            return await (hasNativeStart ? nativeStart : playNativeTrack(preferredTrack()));
          }
          return false;
        }
        if (nativePlayer) attachNativeToWebAudio();
        applyVolumes(0);
        // Once Web Audio is running again, prefer its GainNode-controlled music pipeline
        // unless explicit native playback was requested.
        if (!preferNativeMusic) {
          if (nativeFallback) {
            nativeFallback = false;
            if (nativeCurrent) stopNative();
          }
          if (previewing) void playTrack(requestedTrack || settings.selectedMusicId);
          else if (settings.music) void setSceneTrack(sceneTrack);
        } else if (hasNativeStart) {
          await nativeStart;
        }
        return context.state === 'running';
      })().finally(() => { unlockPending = null; });
      return unlockPending;
    }

    async function previewTrack(id = settings.selectedMusicId) {
      if (!MUSIC[id]) return false;
      requestedTrack = id;
      if (previewTimer) clearTimeout(previewTimer);
      previewing = true;
      applyVolumes(0);
      if (preferNativeMusic) {
        if (ensureContext()) { primeContext(); void resumeContext().then(ok => { if (ok) { attachNativeToWebAudio(); applyVolumes(0); } }); }
        const started = await playNativeTrack(id);
        if (!started) { previewing = false; applyVolumes(0); return false; }
        previewTimer = setTimeout(() => { void stopPreview(); }, 20000);
        return true;
      }
      const unlocked = await unlock();
      let started = unlocked ? await playTrack(id) : false;
      if (!started && typeof NativeAudio === 'function') {
        nativeFallback = true;
        started = await playNativeTrack(id);
      }
      if (!started) { previewing = false; applyVolumes(0); return false; }
      previewTimer = setTimeout(() => { void stopPreview(); }, 20000);
      return true;
    }

    function testTone() {
      if (settings.effectsVolume <= 0) return Promise.resolve(false);
      if (!ensureContext()) return Promise.resolve(false);
      return unlock().then(running => {
        if (!running || !context || context.state !== 'running' || settings.effectsVolume <= 0) return false;
        const now = context.currentTime + .006, osc = context.createOscillator(), envelope = context.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(880, now);
        envelope.gain.setValueAtTime(.0001, now);
        envelope.gain.exponentialRampToValueAtTime(Math.max(.008, settings.effectsVolume * .16), now + .012);
        envelope.gain.exponentialRampToValueAtTime(.0001, now + .22);
        osc.connect(envelope); envelope.connect(master);
        osc.start(now); osc.stop(now + .24);
        return true;
      });
    }

    function pause() {
      stopRandomTimer();
      pauseNative();
      if (context?.state === 'running') return context.suspend().catch(() => undefined);
      return Promise.resolve();
    }

    async function resume() {
      if (nativeFallback || preferNativeMusic) {
        if (ensureContext() && context.state !== 'running') await resumeContext();
        if (context?.state === 'running') attachNativeToWebAudio();
        applyVolumes(0);
        const nativePlayback = (settings.music || previewing) && activeTrackId()
          ? playNativeTrack(activeTrackId()) : Promise.resolve(false);
        return await nativePlayback || context?.state === 'running';
      }
      if (!context || !await resumeContext()) return false;
      applyVolumes(0);
      if (previewing) void playTrack(requestedTrack || settings.selectedMusicId);
      else if (settings.music) {
        void setSceneTrack(sceneTrack);
        if (settings.musicMode === 'random' && current && !current.source.loop) scheduleRandomNext(current.source, current.buffer);
      }
      return context.state === 'running';
    }

    function playEffect(id) {
      const alias = ({ correct: 'answer-correct', wrong: 'answer-wrong', levelup: 'level-up', quest: 'quest-complete', unlock: 'item-unlock' })[id] || id;
      const effect = EFFECTS[alias];
      if (!effect) return false;
      const isDialogue = effect.channel === 'dialogue';
      if (isDialogue ? (!settings.dialogueSounds || settings.dialogueVolume <= 0) : (!settings.sounds || settings.effectsVolume <= 0)) return false;
      if (!context || context.state !== 'running') {
        void unlock().then(running => { if (running && context?.state === 'running') playEffect(alias); });
        return true;
      }
      applyVolumes(0);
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
      if (audio.musicId) void setSceneTrack(audio.musicId);
      if (audio.enterEffectId) playEffect(audio.enterEffectId);
      if (hasDialogue) playEffect(audio.dialogueEffectId || 'dialogue');
    }

    const onGesture = event => {
      const audioControl = event?.target?.closest?.('.audio-settings');
      const needsMusicStart = settings.music && !activeTrackId();
      const needsContext = (settings.music || settings.sounds || settings.dialogueSounds || audioControl) && context?.state !== 'running';
      if (needsContext || needsMusicStart) void unlock();
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('pointerdown', onGesture, { passive: true });
      document.addEventListener('touchend', onGesture, { passive: true });
      document.addEventListener('click', onGesture, { passive: true });
      document.addEventListener('keydown', onGesture);
    }

    return {
      configure, unlock, attemptAutoStart, setTrack, setSceneTrack, setStoryScene, playEffect,
      previewTrack, stopPreview, testTone, pause, resume,
      state: () => ({ settings: { ...settings }, requestedTrack, currentTrack: activeTrackId(), previewing, previewTrack: previewing ? activeTrackId() || requestedTrack : '', contextState: context?.state || 'uninitialized', nativeFallback: nativeFallback || preferNativeMusic, gainControlled: !!context && (!!current || !!nativeMediaSource || (!nativeFallback && !preferNativeMusic)), loadedTracks: [...buffers.keys()] })
    };
  }

  return { MUSIC, MUSIC_LIBRARY, MUSIC_IDS, LEGACY_MUSIC_ALIASES, REGION_TRACKS, EFFECTS, DEFAULT_SETTINGS, normalizeSettings, isMusicId, trackForRegion, create };
})();
