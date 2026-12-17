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
  assert.equal(manager.MUSIC_LIBRARY.length, 12);
  assert.equal(manager.MUSIC_LIBRARY.find(track => track.id === 'getting-a-haircut-v1').title, 'Getting a Haircut');
  assert.equal(manager.MUSIC_LIBRARY.find(track => track.id === 'getting-a-haircut-v1').artist, 'Purrple Cat');
  assert.equal(manager.MUSIC_LIBRARY.find(track => track.id === 'baby-bear-v1').title, 'Baby Bear');
  assert.equal(manager.trackForRegion('frostpeak'), 'region-frostpeak');
  assert.equal(manager.trackForRegion('unknown'), 'world-map');
  assert.equal(manager.isMusicId('main-menu'), true, 'legacy story IDs remain valid');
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
  assert.equal(audio.state().currentTrack, 'fantasy-orchestral-theme-v1');
  const context = FakeContext.last, originalSource = context.sources[0];
  assert.equal(originalSource.loop, true);
  assert.equal(context.gains[1].gain.value, .4, 'music has its own output gain');
  await audio.setSceneTrack('hero');
  assert.equal(audio.state().currentTrack, 'fantasy-orchestral-theme-v1');
  assert.equal(context.sources.length, 1, 'entering Mein Hero does not restart or replace the current track');
  await audio.setSceneTrack('region-ruins');
  assert.equal(audio.state().currentTrack, 'region-ruins');
  assert.equal(context.sources.filter(source => !source.stopped).length, 1, 'a scene transition leaves one active track after its fade');
});

test('manual selection stays through tab changes and switches only when the chosen song changes', async () => {
  const { audio } = audioApi();
  audio.configure({ music: true, musicMode: 'manual', selectedMusicId: 'getting-a-haircut-v1' });
  await audio.unlock();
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
  const context = FakeContext.last, first = audio.state().currentTrack;
  assert.ok(['fantasy-orchestral-theme-v1', 'getting-a-haircut-v1', 'baby-bear-v1', 'world-map', 'region-ruins', 'region-frostpeak', 'region-emberfoundry', 'region-moonarchive', 'story', 'boss', 'victory', 'defeat'].includes(first));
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
  audio.configure({ sounds: false, music: false, dialogueSounds: false });
  listeners.get('pointerdown')({ target: { closest: selector => selector === '.audio-settings' ? {} : null } });
  audio.configure({ sounds: true, music: true });
  await audio.unlock();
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
  audio.configure({ sounds: true, dialogueSounds: true, music: true });
  await audio.unlock();
  const context = FakeContext.last;
  audio.setStoryScene('story-a', 'scene-1', { musicId: 'story', enterEffectId: 'quest-complete' }, true);
  audio.setStoryScene('story-a', 'scene-1', { musicId: 'story', enterEffectId: 'quest-complete' }, true);
  await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(audio.state().currentTrack, 'story');
  assert.equal(context.oscillators.length, 6, 'scene entry and dialogue cues are each played once');
  await audio.pause();
  assert.equal(audio.state().contextState, 'suspended');
  await audio.resume();
  assert.equal(audio.state().contextState, 'running');
});

test('settings page is separate from Hero; all versioned tracks are cached for offline playback', () => {
  const { manager } = audioApi();
  const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(serviceWorker, /axiom-mobile-2026-12-17-v19/);
  assert.match(app, /VERSION 2\.8\.0/);
  assert.match(app, /data-action="settings-open"/);
  assert.match(app, /function settingsPage\(\)/);
  assert.match(app, /settingsReturnScroll=window.scrollY;settingsOpen=true/);
  const openIndex = app.indexOf("d.action==='settings-open'"), closeIndex = app.indexOf("d.action==='settings-close'", openIndex);
  const openHandler = app.slice(openIndex, closeIndex);
  assert.doesNotMatch(openHandler, /\b(?:tab|session|activeQuiz)\s*=/, 'opening settings does not pause or replace an active quiz');
  assert.ok(app.includes('settingsOpen=false;void audioManager.stopPreview();render();window.scrollTo(0,settingsReturnScroll)'));
  assert.match(app, /if\(settingsOpen\)settingsPage\(\)/);
  assert.match(app, /data-audio-setting="musicMode"/);
  assert.match(app, /data-audio-setting="selectedMusicId"/);
  assert.match(app, /audio-preview/);
  assert.match(app, /function syncAudioScene\(\)/);
  assert.doesNotMatch(serviceWorker, /\.\/game\/audio\/(?:hero|main-menu)\.mp3/);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'game/audio-manager.js'), 'utf8'), /\.\/game\/audio\/hero\.mp3/);
  for (const track of manager.MUSIC_LIBRARY) {
    const relative = track.src.replace('./game/audio/', '');
    const file = fs.readFileSync(path.join(root, 'game', 'audio', relative));
    assert.ok(file.length > 1000, `${track.id} audio is present`);
    assert.ok(file.subarray(0, 3).toString('ascii') === 'ID3' || (file[0] === 0xff && (file[1] & 0xe0) === 0xe0), `${track.id} is MP3`);
    assert.ok(serviceWorker.includes(track.src), `${track.id} is cached for offline use`);
  }
});
