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
  decodeAudioData(data, success) { const result = Promise.resolve({ duration: data.byteLength, sampleRate: 22050 }); result.then(success); return result; }
  async resume() { this.state = 'running'; }
  async suspend() { this.state = 'suspended'; }
}

function audioApi() {
  const listeners = new Map();
  const context = {
    fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(16) }),
    document: { addEventListener: (type, handler) => listeners.set(type, handler) }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'audio-manager.js'), 'utf8'), context);
  return { manager: context.AxiomAudioManager, audio: context.AxiomAudioManager.create({ AudioContext: FakeContext }), listeners };
}

test('audio catalog covers app scenes and each world has a local regional track', () => {
  const { manager } = audioApi();
  assert.equal(Object.keys(manager.MUSIC).length, 11);
  assert.equal(manager.trackForRegion('frostpeak'), 'region-frostpeak');
  assert.equal(manager.trackForRegion('emberfoundry'), 'region-emberfoundry');
  assert.equal(manager.trackForRegion('unknown'), 'world-map');
  assert.deepEqual(Object.keys(manager.DEFAULT_SETTINGS).sort(), ['dialogueSounds', 'dialogueVolume', 'effectsVolume', 'music', 'musicVolume', 'sounds'].sort());
});

test('music waits for user activation, loops offline assets and fades to only one active title', async () => {
  const { audio } = audioApi();
  audio.configure({ music: true, musicVolume: .4 });
  assert.equal(audio.state().contextState, 'uninitialized');
  await audio.setTrack('hero');
  assert.equal(audio.state().currentTrack, '');
  await audio.unlock();
  assert.equal(audio.state().currentTrack, 'hero');
  let state = audio.state(), context = FakeContext.last;
  assert.deepEqual(Array.from(state.loadedTracks), ['hero']);
  assert.equal(context.sources[0].loop, true);
  assert.equal(context.gains[1].gain.value, .4, 'music has its own output gain');
  await audio.setTrack('region-ruins');
  state = audio.state();
  assert.equal(state.currentTrack, 'region-ruins');
  assert.equal(state.contextState, 'running');
  assert.equal(context.sources.filter(source => !source.stopped).length, 1, 'the previous loop ends after its crossfade');
});

test('effects and dialogue have independent switches and volume controls', async () => {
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
  assert.equal(audio.state().settings.dialogueVolume, .2);
});

test('touching audio settings unlocks iOS audio before a switch changes from off to on', async () => {
  const { audio, listeners } = audioApi();
  audio.configure({ sounds: false, music: false, dialogueSounds: false });
  listeners.get('pointerdown')({ target: { closest: selector => selector === '.audio-settings' ? {} : null } });
  audio.configure({ sounds: true, music: true });
  await audio.unlock();
  assert.equal(audio.state().contextState, 'running');
  assert.equal(audio.playEffect('answer-correct'), true);
  assert.equal(audio.state().currentTrack, 'main-menu');
});

test('an effect requested during iOS context resume plays once resume completes', async () => {
  const { audio } = audioApi();
  audio.configure({ sounds: true });
  assert.equal(audio.playEffect('answer-correct'), true, 'the cue is queued during context activation');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(audio.state().contextState, 'running');
  assert.equal(FakeContext.last.oscillators.length, 2);
});

test('story scene audio is triggered once per visit and settings can pause/resume music', async () => {
  const { audio } = audioApi();
  audio.configure({ sounds: true, dialogueSounds: true, music: true });
  await audio.unlock();
  const context = FakeContext.last;
  audio.setStoryScene('story-a', 'scene-1', { enterEffectId: 'quest-complete' }, true);
  audio.setStoryScene('story-a', 'scene-1', { enterEffectId: 'quest-complete' }, true);
  assert.equal(audio.state().currentTrack, 'main-menu');
  assert.equal(context.oscillators.length, 6, 'scene entry and dialogue cues are each played once');
  await audio.pause();
  assert.equal(audio.state().contextState, 'suspended');
  await audio.resume();
  assert.equal(audio.state().contextState, 'running');
  assert.ok(context.oscillators.length > 0);
});

test('compressed original tracks are present and cached by the service worker', () => {
  const { manager } = audioApi();
  const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(serviceWorker, /axiom-mobile-2026-12-17-v18/);
  const app = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(app, /VERSION 2\.7\.3/);
  assert.match(app, /game\/audio-manager\.js/);
  assert.match(app, /data-audio-setting="music"/);
  assert.match(app, /data-audio-setting="dialogueSounds"/);
  assert.match(app, /data-audio-setting="musicVolume"/);
  assert.match(app, /button\('Testton abspielen','audio-test'/);
  assert.match(app, /syncAudioScene\(\)/);
  assert.match(serviceWorker, /\.\/game\/audio-manager\.js/);
  assert.equal(manager.MUSIC['main-menu'], './game/audio/fantasy-orchestral-theme-v1.mp3');
  for (const id of ['main-menu', 'world-map', 'hero', 'region-ruins', 'region-frostpeak', 'region-emberfoundry', 'region-moonarchive', 'story', 'boss', 'victory', 'defeat']) {
    const relative = manager.MUSIC[id].replace('./game/audio/', '');
    const file = fs.readFileSync(path.join(root, 'game', 'audio', relative));
    assert.ok(file.length > 1000 && file.length < (id === 'main-menu' ? 5_000_000 : 150_000), `${id} is compact MP3 audio`);
    if (id === 'main-menu') assert.equal(file.subarray(0, 3).toString('ascii'), 'ID3', 'the provided theme is installed as the menu and quiz track');
    else {
      assert.equal(file[0], 0xff);
      assert.equal(file[1] & 0xe0, 0xe0, `${id} begins with an MPEG audio frame`);
    }
    assert.ok(serviceWorker.includes(`./game/audio/${id}.mp3`), `${id} is precached for offline use`);
  }
});
