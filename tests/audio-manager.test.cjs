const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
class FakeParam {
  constructor(value = 0) { this.value = value; this.events = []; }
  setValueAtTime(value, at) { this.value = value; this.events.push([value, at]); }
  linearRampToValueAtTime(value, at) { this.value = value; this.events.push([value, at]); }
  exponentialRampToValueAtTime(value, at) { this.value = value; this.events.push([value, at]); }
  cancelScheduledValues() {}
}
class FakeNode {
  constructor() { this.connections = []; }
  connect(node) { this.connections.push(node); return node; }
}
class FakeContext {
  constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; this.sources = []; this.oscillators = []; this.gains = []; FakeContext.last = this; }
  createGain() { const node = new FakeNode(); node.gain = new FakeParam(); this.gains.push(node); return node; }
  createDynamicsCompressor() { const node = new FakeNode(); for (const key of ['threshold', 'knee', 'ratio', 'attack', 'release']) node[key] = new FakeParam(); return node; }
  createBufferSource() { const node = new FakeNode(); node.start = () => this.sources.push(node); node.stop = () => { node.stopped = true; node.onended?.(); }; return node; }
  createOscillator() { const node = new FakeNode(); node.frequency = new FakeParam(); node.start = () => this.oscillators.push(node); node.stop = () => { node.stopped = true; }; return node; }
  decodeAudioData(data, success) { const result = Promise.resolve({ duration: 30, sampleRate: 22050 }); result.then(success); return result; }
  async resume() { this.state = 'running'; }
  async suspend() { this.state = 'suspended'; }
}

class FakeAudio {
  constructor() { this.paused = true; this.currentTime = 0; this.plays = 0; this.pauseCount = 0; FakeAudio.last = this; }
  load() {}
  play() { this.paused = false; this.plays++; return Promise.resolve(); }
  pause() { this.paused = true; this.pauseCount++; }
}

async function flushMusicLoad() { await new Promise(resolve => setTimeout(resolve, 10)); }

function audioApi() {
  const listeners = new Map(), timers = new Map();
  let nextTimer = 1;
  const context = {
    fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(16) }),
    document: { addEventListener: (type, handler) => listeners.set(type, handler) },
    setTimeout: fn => { const id = nextTimer++; timers.set(id, fn); return id; },
    clearTimeout: id => timers.delete(id)
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'audio-manager.js'), 'utf8'), context);
  return { manager: context.AxiomAudioManager, audio: context.AxiomAudioManager.create({ AudioContext: FakeContext }), listeners, timers };
}

test('central music library has stable IDs, actual titles, and versioned offline assets', () => {
  const { manager } = audioApi();
  assert.equal(manager.MUSIC_LIBRARY.length, 3);
  assert.deepEqual(Array.from(manager.MUSIC_LIBRARY, t => t.id), ['fantasy-orchestral-theme-v1', 'getting-a-haircut-v1', 'baby-bear-v1']);
  assert.equal(manager.MUSIC_LIBRARY.find(track => track.id === 'getting-a-haircut-v1').title, 'Getting a Haircut');
  assert.equal(manager.MUSIC_LIBRARY.find(track => track.id === 'getting-a-haircut-v1').artist, 'Purrple Cat');
  assert.equal(manager.MUSIC_LIBRARY.find(track => track.id === 'baby-bear-v1').title, 'Baby Bear');
  assert.equal(manager.trackForRegion('frostpeak'), 'baby-bear-v1');
  assert.equal(manager.trackForRegion('unknown'), 'fantasy-orchestral-theme-v1');
  assert.equal(manager.isMusicId('main-menu'), true, 'legacy story IDs remain valid');
  assert.equal(manager.isMusicId('region-frostpeak'), true, 'removed synthetic region IDs remain valid legacy aliases for stories');
  assert.equal(manager.isMusicId('hero'), true, 'legacy Hero audio cue remains valid');
  assert.equal(manager.isMusicId('unknown-track'), false);
  assert.deepEqual(Object.keys(manager.DEFAULT_SETTINGS).sort(), ['dialogueSounds', 'dialogueVolume', 'effectsVolume', 'music', 'musicMode', 'musicVolume', 'selectedMusicId', 'sounds'].sort());
  for (const track of manager.MUSIC_LIBRARY) assert.match(track.src, /-v1\.mp3$/);
});

test('automatic playback waits for user activation and the Hero scene continues the current song', async () => {
  const { audio } = audioApi();
  audio.configure({ music: true, musicVolume: .4, musicMode: 'auto' });
  await audio.setSceneTrack('main-menu');
  assert.equal(audio.state().contextState, 'uninitialized');
  await audio.unlock();
  await flushMusicLoad();
  assert.equal(audio.state().currentTrack, 'fantasy-orchestral-theme-v1');
  const context = FakeContext.last, originalSource = context.sources[0];
  assert.equal(originalSource.loop, true);
  assert.equal(context.gains[1].gain.value, .4, 'music has its own output gain');
  await audio.setSceneTrack('hero');
  assert.equal(audio.state().currentTrack, 'fantasy-orchestral-theme-v1');
  assert.equal(context.sources.length, 1, 'entering Mein Hero does not restart or replace the current track');
  await audio.setSceneTrack('region-ruins');
  assert.equal(audio.state().currentTrack, 'getting-a-haircut-v1');
  assert.equal(context.sources.filter(source => !source.stopped).length, 1, 'a scene transition leaves one active track after its fade');
});

test('gesture unlock does not wait for a slow music download or decode', async () => {
  const { manager } = audioApi();
  class SlowDecodeContext extends FakeContext { decodeAudioData() { return new Promise(() => {}); } }
  const audio = manager.create({ AudioContext: SlowDecodeContext });
  audio.configure({ music: true });
  await audio.setSceneTrack('main-menu');
  const startedAt = Date.now();
  assert.equal(await audio.unlock(), true);
  assert.ok(Date.now() - startedAt < 100, 'unlock reports the gesture result before asset decoding');
});

test('iOS native music preview uses one reusable offline player and resumes without restarting', async () => {
  const { manager } = audioApi();
  const audio = manager.create({ AudioContext: FakeContext, Audio: FakeAudio, forceNativeMusic: true });
  audio.configure({ music: false, musicMode: 'manual', selectedMusicId: 'getting-a-haircut-v1' });
  assert.equal(await audio.previewTrack('getting-a-haircut-v1'), true);
  const player = FakeAudio.last;
  assert.equal(player.src, './game/audio/getting-a-haircut-v1.mp3');
  assert.equal(audio.state().currentTrack, 'getting-a-haircut-v1');
  assert.equal(audio.state().nativeFallback, true);
  player.currentTime = 17;
  await audio.pause();
  assert.equal(player.paused, true);
  await audio.resume();
  assert.equal(player.currentTime, 17, 'resuming a paused song keeps its playback position');
  assert.equal(player.plays, 2);
  await audio.stopPreview();
  assert.equal(player.paused, true);
  assert.equal(audio.state().currentTrack, '');
});

test('iOS native random playback advances with one media element', async () => {
  const { manager } = audioApi();
  const audio = manager.create({ AudioContext: FakeContext, Audio: FakeAudio, forceNativeMusic: true });
  audio.configure({ music: true, musicMode: 'random' });
  assert.equal(await audio.unlock(), true);
  const player = FakeAudio.last, first = audio.state().currentTrack;
  assert.ok(first);
  player.onended();
  await new Promise(resolve => setImmediate(resolve));
  assert.notEqual(audio.state().currentTrack, first);
  assert.equal(FakeAudio.last, player, 'random playback reuses one native player');
  assert.equal(player.plays, 2);
});

test('iOS native playback honors manual selection after changing modes', async () => {
  const { manager } = audioApi();
  const audio = manager.create({ AudioContext: FakeContext, Audio: FakeAudio, forceNativeMusic: true });
  audio.configure({ music: true, musicMode: 'random' });
  await audio.unlock();
  audio.configure({ musicMode: 'manual', selectedMusicId: 'baby-bear-v1' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(audio.state().currentTrack, 'baby-bear-v1');
  assert.equal(FakeAudio.last.loop, true);
});

test('manual selection stays through tab changes and switches only when the chosen song changes', async () => {
  const { audio } = audioApi();
  audio.configure({ music: true, musicMode: 'manual', selectedMusicId: 'getting-a-haircut-v1' });
  await audio.unlock();
  await flushMusicLoad();
  assert.equal(audio.state().currentTrack, 'getting-a-haircut-v1');
  const count = FakeContext.last.sources.length;
  await audio.setSceneTrack('region-moonarchive');
  assert.equal(audio.state().currentTrack, 'getting-a-haircut-v1');
  assert.equal(FakeContext.last.sources.length, count, 'tabs do not restart a manually selected song');
  audio.configure({ selectedMusicId: 'baby-bear-v1' });
  await audio.setSceneTrack('hero');
  assert.equal(audio.state().currentTrack, 'baby-bear-v1');
});

test('random mode advances through a shuffled playlist without replaying the same song immediately', async () => {
  const { audio, timers } = audioApi();
  audio.configure({ music: true, musicMode: 'random' });
  await audio.setSceneTrack('main-menu');
  await audio.unlock();
  await flushMusicLoad();
  const context = FakeContext.last, first = audio.state().currentTrack;
  assert.ok(['fantasy-orchestral-theme-v1', 'getting-a-haircut-v1', 'baby-bear-v1'].includes(first));
  assert.equal(context.sources[0].loop, false, 'random playback advances after each track');
  const advance = [...timers.values()][0];
  assert.equal(typeof advance, 'function', 'the next title is scheduled before the current file ends');
  timers.clear();
  advance();
  await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setImmediate(resolve));
  assert.notEqual(audio.state().currentTrack, first);
});

test('switching playback modes keeps the current song but changes loop behavior correctly', async () => {
  const { audio } = audioApi();
  audio.configure({ music: true, musicMode: 'manual', selectedMusicId: 'baby-bear-v1' });
  await audio.unlock();
  await flushMusicLoad();
  const context = FakeContext.last;
  assert.equal(context.sources[0].loop, true);
  audio.configure({ musicMode: 'random' });
  assert.equal(context.sources[0].loop, false);
  audio.configure({ musicMode: 'manual' });
  assert.equal(context.sources[0].loop, true);
  assert.equal(audio.state().currentTrack, 'baby-bear-v1');
});

test('music previews work with background music disabled and stop cleanly', async () => {
  const { audio } = audioApi();
  audio.configure({ music: false });
  assert.equal(await audio.previewTrack('baby-bear-v1'), true);
  assert.equal(audio.state().previewing, true);
  assert.equal(audio.state().currentTrack, 'baby-bear-v1');
  await audio.stopPreview();
  assert.equal(audio.state().previewing, false);
  assert.equal(audio.state().currentTrack, '', 'the preview source stops when background music is off');
});

test('effects and dialogue have independent switches; test tone works independently', async () => {
  const { audio } = audioApi();
  audio.configure({ sounds: true, effectsVolume: .6, dialogueSounds: false });
  await audio.unlock();
  assert.equal(audio.playEffect('answer-correct'), true);
  assert.equal(audio.playEffect('dialogue'), false);
  audio.configure({ sounds: false, dialogueSounds: true, dialogueVolume: .2 });
  assert.equal(audio.playEffect('answer-wrong'), false);
  assert.equal(audio.playEffect('dialogue'), true);
  assert.equal(audio.playEffect('not-an-audio-id'), false);
  assert.equal(FakeContext.last.gains[2].gain.value, 0, 'disabled effects are muted independently');
  assert.equal(FakeContext.last.gains[3].gain.value, .2, 'dialogue volume remains independently adjustable');
  assert.equal(audio.state().settings.effectsVolume, .6);
  assert.equal(await audio.testTone(), true);
  assert.equal(FakeContext.last.oscillators.at(-1).frequency.value, 880);
});

test('touching audio settings unlocks iOS audio before switches change', async () => {
  const { audio, listeners } = audioApi();
  audio.configure({ sounds: false, music: false, dialogueSounds: false, musicMode: 'auto' });
  listeners.get('pointerdown')({ target: { closest: selector => selector === '.audio-settings' ? {} : null } });
  audio.configure({ sounds: true, music: true, musicMode: 'auto' });
  await audio.unlock();
  await flushMusicLoad();
  assert.equal(audio.state().contextState, 'running');
  assert.equal(audio.playEffect('answer-correct'), true);
  assert.equal(audio.state().currentTrack, 'fantasy-orchestral-theme-v1');
});

test('effects requested while Safari resumes the context play after activation', async () => {
  const { audio } = audioApi();
  audio.configure({ sounds: true });
  assert.equal(audio.playEffect('answer-correct'), true, 'the cue is queued during context activation');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(audio.state().contextState, 'running');
  assert.equal(FakeContext.last.oscillators.length, 2);
});

test('story scene audio remains once-per-visit and audio pauses/resumes', async () => {
  const { audio } = audioApi();
  audio.configure({ sounds: true, dialogueSounds: true, music: true, musicMode: 'auto' });
  await audio.unlock();
  const context = FakeContext.last;
  audio.setStoryScene('story-a', 'scene-1', { musicId: 'story', enterEffectId: 'quest-complete' }, true);
  audio.setStoryScene('story-a', 'scene-1', { musicId: 'story', enterEffectId: 'quest-complete' }, true);
  await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(audio.state().currentTrack, 'getting-a-haircut-v1');
  assert.equal(context.oscillators.length, 6, 'scene entry and dialogue cues are each played once');
  await audio.pause();
  assert.equal(audio.state().contextState, 'suspended');
  await audio.resume();
  assert.equal(audio.state().contextState, 'running');
});

test('iPhone user agent uses Web Audio GainNode so live music volume, mute at 0 and song switches work on iOS', async () => {
  const { manager } = audioApi();
  const iphone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', platform: 'iPhone', maxTouchPoints: 5 };
  const audio = manager.create({ AudioContext: FakeContext, Audio: FakeAudio, navigator: iphone });
  audio.configure({ music: true, musicVolume: .65, effectsVolume: .5, dialogueVolume: .3, sounds: true, dialogueSounds: true, musicMode: 'manual', selectedMusicId: 'getting-a-haircut-v1' });
  assert.equal(await audio.unlock(), true);
  await flushMusicLoad();
  const ctx = FakeContext.last;
  assert.equal(audio.state().nativeFallback, false, 'iOS uses Web Audio GainNode instead of bypassing volume via raw HTMLAudioElement');
  assert.equal(audio.state().gainControlled, true);
  assert.equal(audio.state().currentTrack, 'getting-a-haircut-v1');
  assert.equal(ctx.gains[1].gain.value, .65, 'initial music volume is applied on musicBus');

  // Live volume change during playback
  audio.configure({ musicVolume: .2 });
  assert.equal(ctx.gains[1].gain.value, .2, 'music volume changes immediately during playback');
  assert.equal(ctx.gains[2].gain.value, .5, 'effects volume stays independent');
  assert.equal(ctx.gains[3].gain.value, .3, 'dialogue volume stays independent');

  // Song switch preserves configured volume and leaves no overlapping tracks
  audio.configure({ selectedMusicId: 'baby-bear-v1' });
  await flushMusicLoad();
  assert.equal(audio.state().currentTrack, 'baby-bear-v1');
  assert.equal(ctx.gains[1].gain.value, .2, 'switching songs never resets music volume');
  assert.equal(ctx.sources.filter(source => !source.stopped).length, 1, 'no overlapping background music');

  // Volume 0 mutes each channel completely
  audio.configure({ musicVolume: 0 });
  assert.equal(ctx.gains[1].gain.value, 0, 'musicVolume 0 mutes musicBus completely');
  audio.configure({ effectsVolume: 0 });
  assert.equal(ctx.gains[2].gain.value, 0);
  assert.equal(audio.playEffect('answer-correct'), false, 'effectsVolume 0 silences effects');
  assert.equal(await audio.testTone(), false, 'effectsVolume 0 silences test tone');
  audio.configure({ dialogueVolume: 0 });
  assert.equal(ctx.gains[3].gain.value, 0);
  assert.equal(audio.playEffect('dialogue'), false, 'dialogueVolume 0 silences dialogue cues');

  // Pause & resume preserves configured volume
  audio.configure({ musicVolume: .35, effectsVolume: .55, dialogueVolume: .25 });
  await audio.pause();
  await audio.resume();
  assert.equal(ctx.gains[1].gain.value, .35, 'music volume stays synchronized after pause/resume');
  assert.equal(ctx.gains[2].gain.value, .55, 'effects volume stays synchronized after pause/resume');
  assert.equal(ctx.gains[3].gain.value, .25, 'dialogue volume stays synchronized after pause/resume');
});

test('native player routes through Web Audio GainNode when available and mutes cleanly at 0 even without AudioContext', async () => {
  const { manager } = audioApi();
  class MediaSourceContext extends FakeContext {
    createMediaElementSource(element) {
      const node = new FakeNode();
      node.element = element;
      this.mediaSource = node;
      return node;
    }
  }
  const routed = manager.create({ AudioContext: MediaSourceContext, Audio: FakeAudio, forceNativeMusic: true });
  routed.configure({ music: true, musicVolume: .4, musicMode: 'manual', selectedMusicId: 'baby-bear-v1' });
  await routed.unlock();
  const ctx = FakeContext.last, player = FakeAudio.last;
  assert.ok(ctx.mediaSource && ctx.mediaSource.element === player, 'native player attaches to Web Audio musicBus');
  assert.equal(player.volume, 1, 'HTMLAudioElement stays at 1 when GainNode scales musicBus');
  assert.equal(ctx.gains[1].gain.value, .4);
  routed.configure({ musicVolume: .75 });
  assert.equal(ctx.gains[1].gain.value, .75);
  routed.configure({ musicVolume: 0 });
  assert.equal(ctx.gains[1].gain.value, 0);
  assert.equal(player.muted, true, 'volume 0 mutes the native element as well');

  // Without AudioContext at all, volume and muted still update (no early-return bug)
  const noWebAudio = manager.create({ AudioContext: null, Audio: FakeAudio, forceNativeMusic: true });
  noWebAudio.configure({ music: true, musicVolume: .5, musicMode: 'manual', selectedMusicId: 'baby-bear-v1' });
  await noWebAudio.previewTrack('baby-bear-v1');
  const rawPlayer = FakeAudio.last;
  assert.equal(rawPlayer.volume, .5);
  assert.equal(rawPlayer.muted, false);
  noWebAudio.configure({ musicVolume: 0 });
  assert.equal(rawPlayer.volume, 0);
  assert.equal(rawPlayer.muted, true);
  noWebAudio.configure({ musicVolume: .6 });
  assert.equal(rawPlayer.volume, .6);
  assert.equal(rawPlayer.muted, false);
});

test('interrupted iOS AudioContext recovers on fresh user gesture without overlapping audio', async () => {
  const { manager } = audioApi();
  let instances = 0;
  class RecoveringIOSContext extends FakeContext {
    constructor() {
      super();
      this.instanceNumber = ++instances;
      this.state = this.instanceNumber === 1 ? 'interrupted' : 'suspended';
    }
    createBuffer(channels, length, rate) { return { channels, length, rate }; }
    async resume() {
      if (this.instanceNumber === 1) throw new Error('interrupted');
      this.state = 'running';
    }
    close() { this.state = 'closed'; }
  }
  const audio = manager.create({ AudioContext: RecoveringIOSContext, Audio: FakeAudio });
  audio.configure({ music: true, musicVolume: .45, musicMode: 'manual', selectedMusicId: 'baby-bear-v1' });
  assert.equal(await audio.unlock(), true, 'rebuilds interrupted context on gesture');
  await flushMusicLoad();
  assert.equal(instances, 2);
  assert.equal(audio.state().nativeFallback, false);
  assert.equal(FakeContext.last.gains[1].gain.value, .45);
});

test('dragging audio volume sliders persists settings without interrupting an active quiz', () => {
  const { createApp } = require('./support/app-harness.cjs');
  const app = createApp();
  app.click({ tab: 'learn' });
  app.click({ action: 'newquiz' });
  app.click({ action: 'start' });
  const quizIds = app.get('JSON.stringify(session.ids)');
  app.click({ tab: 'settings' });
  app.click({ settings: 'audio' });
  app.input({ audioSetting: 'musicVolume' }, '0.75');
  app.input({ audioSetting: 'effectsVolume' }, '0');
  assert.equal(app.get('state.hero.settings.musicVolume'), 0.75);
  assert.equal(app.get('state.hero.settings.effectsVolume'), 0);
  const persisted = JSON.parse(app.store['axiom-mobile-v1']);
  assert.equal(persisted.hero.settings.musicVolume, 0.75, 'slider input persists immediately');
  assert.equal(persisted.hero.settings.effectsVolume, 0);
  app.click({ action: 'audio-test' });
  assert.match(app.markup(), /Effektlautstärke steht auf 0 %/);
  app.click({ action: 'settings-home' });
  app.click({ action: 'settings-close' });
  assert.equal(app.get('JSON.stringify(session.ids)'), quizIds, 'active quiz survives audio adjustments');
});

test('settings page is separate from Hero; all versioned tracks are cached for offline playback', () => {
  const { manager } = audioApi();
  const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(serviceWorker, /axiom-mobile-2026-12-19-v65/);
  assert.match(app, /APP_VERSION='2\.34\.2'/);
  assert.match(app, /data-tab="settings"/);
  assert.match(app, /function settingsPage\(\)/);
  assert.match(app, /settingsReturnScroll=window.scrollY;settingsOpen=true/);
  const openIndex = app.indexOf('function openSettingsTab()'), closeIndex = app.indexOf('function openLexicon(', openIndex);
  const openHandler = app.slice(openIndex, closeIndex);
  assert.doesNotMatch(openHandler, /\b(?:tab|session|activeQuiz)\s*=/, 'opening settings does not pause or replace an active quiz');
  assert.ok(app.includes('settingsOpen=false;void audioManager.stopPreview();render();window.scrollTo(0,settingsReturnScroll)'));
  assert.match(app, /if\(settingsOpen\)settingsPage\(\)/);
  assert.match(app, /data-audio-setting="musicMode"/);
  assert.match(app, /data-audio-setting="selectedMusicId"/);
  assert.match(app, /audio-preview/);
  assert.match(app, /function syncAudioScene\(\)/);
  assert.doesNotMatch(serviceWorker, /\.\/game\/audio\/(?:hero|main-menu|world-map-v1|region-ruins-v1|region-frostpeak-v1|region-emberfoundry-v1|region-moonarchive-v1|story-v1|boss-v1|victory-v1|defeat-v1)\.mp3/);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'game/audio-manager.js'), 'utf8'), /\.\/game\/audio\/hero\.mp3/);
  for (const track of manager.MUSIC_LIBRARY) {
    const relative = track.src.replace('./game/audio/', '');
    const file = fs.readFileSync(path.join(root, 'game', 'audio', relative));
    assert.ok(file.length > 1000, `${track.id} audio is present`);
    assert.ok(file.subarray(0, 3).toString('ascii') === 'ID3' || (file[0] === 0xff && (file[1] & 0xe0) === 0xe0), `${track.id} is MP3`);
    assert.ok(serviceWorker.includes(track.src), `${track.id} is cached for offline use`);
  }
});

test('music defaults to enabled random playback from startup and can be turned off permanently in Settings', async () => {
  const { manager, audio } = audioApi();
  assert.equal(manager.DEFAULT_SETTINGS.music, true);
  assert.equal(manager.DEFAULT_SETTINGS.musicMode, 'random');

  // Auto-start plays a random track immediately when browser permits audio
  assert.equal(await audio.attemptAutoStart(), true);
  await flushMusicLoad();
  assert.ok(manager.MUSIC_IDS.includes(audio.state().currentTrack), 'attemptAutoStart startet direkt einen Zufallstitel');
  assert.equal(FakeContext.last.sources[0].loop, false, 'Zufallsmodus loopt Einzeltitel nicht endlos');

  // When autoplay is blocked before gesture, attemptAutoStart does not corrupt nativeFallback and waits for first gesture
  class BlockedThenGestureContext extends FakeContext {
    constructor() { super(); this.blocked = true; }
    async resume() {
      if (this.blocked) return;
      this.state = 'running';
    }
  }
  const blocked = manager.create({ AudioContext: BlockedThenGestureContext, fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(16) }) });
  assert.equal(await blocked.attemptAutoStart(), false);
  assert.equal(blocked.state().nativeFallback, false, 'blockierter Autoplay zwingt keinen nativen Fallback');
  BlockedThenGestureContext.last.blocked = false;
  assert.equal(await blocked.unlock(), true);
  await flushMusicLoad();
  assert.ok(manager.MUSIC_IDS.includes(blocked.state().currentTrack), 'erste Geste startet Zufallsmusik sofort');

  // Fresh app starts with music enabled on random and turns off via Settings -> Audio
  const { createApp } = require('./support/app-harness.cjs');
  const fresh = createApp();
  assert.equal(fresh.get('state.hero.settings.music'), true);
  assert.equal(fresh.get('state.hero.settings.musicMode'), 'random');
  fresh.click({ tab: 'settings' });
  fresh.click({ settings: 'audio' });
  assert.match(fresh.markup(), /data-audio-setting="music" checked/);
  assert.match(fresh.markup(), /<option value="random" selected>/);
  fresh.change({ audioSetting: 'music' }, false);
  assert.equal(fresh.get('state.hero.settings.music'), false);
  assert.equal(fresh.get('audioManager.state().settings.music'), false);

  // Turning music off stays off across reload (migration flag prevents re-enabling)
  const reloadedOff = createApp({ storage: { ...fresh.store } });
  assert.equal(reloadedOff.get('state.hero.settings.music'), false, 'ausgeschaltete Musik bleibt nach Neustart aus');

  // Existing pre-update save with old untouched defaults (music: false, musicMode: auto) migrates once to random music on
  const legacySaved = JSON.parse(fresh.store['axiom-mobile-v1']);
  legacySaved.hero.settings.music = false;
  legacySaved.hero.settings.musicMode = 'auto';
  const migrated = createApp({ storage: { 'axiom-mobile-v1': JSON.stringify(legacySaved) } });
  assert.equal(migrated.get('state.hero.settings.music'), true, 'Altstand mit früherem Default wird einmalig auf Musik an umgestellt');
  assert.equal(migrated.get('state.hero.settings.musicMode'), 'random');
  assert.equal(migrated.store['axiom.audio.default-random.v1'], '1');
});
