'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createApp, parseButtons, html, root } = require('./support/app-harness.cjs');

const text = markup => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const storyExample = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'axiom-story-example.json'), 'utf8'));
const dataset = app => ({ reviews: app.get('JSON.stringify(state.reviews)'), hero: app.get('JSON.stringify(state.hero)'), packs: app.get('JSON.stringify(state.packs)'), questions: app.get('JSON.stringify(state.questions)'), concepts: app.get('JSON.stringify(state.concepts)'), stories: app.get('JSON.stringify(state.stories)') });

function moduleApi() {
  const context = {};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'navigation.js'), 'utf8'), context);
  return context.AxiomNavigation;
}

function withStory(app) {
  app.context.__story = storyExample;
  app.run('state.stories=AxiomStorySystem.importDocument(__story,state.stories).stories;save(state,true);render()');
}

function openStoryReader(app) {
  app.click({ tab: 'learn' });
  app.click({ action: 'world-map' });
  const place = app.buttons().find(button => button.dataset.mapLocation);
  app.click({ mapLocation: place.dataset.mapLocation });
  app.click({ action: 'map-story' });
  const story = app.buttons().find(button => button.dataset.storyOpen);
  app.click({ storyOpen: story.dataset.storyOpen });
  return story.dataset.storyOpen;
}

function startQuiz(app) {
  app.click({ tab: 'learn' });
  app.click({ action: 'newquiz' });
  app.click({ action: 'start' });
}

function startBattle(app) {
  app.click({ tab: 'learn' });
  app.click({ action: 'world-map' });
  app.click({ action: 'battle-setup' });
  app.click({ action: 'battle-start' });
  app.click({ action: 'battle-round' });
}

test('navigation module defines exactly the three main tabs (Mein Hero, Lernen, Einstellungen), settings categories and legacy aliases', () => {
  const nav = moduleApi();
  assert.deepEqual(Array.from(nav.TABS, tab => [tab.id, tab.label]), [['hero', 'Mein Hero'], ['learn', 'Lernen'], ['settings', 'Einstellungen']]);
  assert.deepEqual(Array.from(nav.SETTINGS_CATEGORIES, category => [category.id, category.label]), [['character', 'Charakter'], ['audio', 'Audio'], ['learning', 'Lernen'], ['data', 'Datenverwaltung']]);
  assert.equal(nav.normalizeTab('home'), 'hero');
  assert.equal(nav.normalizeTab('concepts'), 'learn');
  assert.equal(nav.normalizeTab('library'), 'settings');
  assert.equal(nav.normalizeTab('settings'), 'settings');
  assert.equal(nav.normalizeTab('unknown'), 'hero');
  assert.equal(nav.normalizeTab('learn'), 'learn');
  assert.equal(nav.normalizeLearnView('battle'), 'battle');
  assert.equal(nav.normalizeLearnView('lexicon'), 'lexicon');
  assert.equal(nav.normalizeLearnView('unknown'), 'hub');
  assert.equal(nav.normalizeSettingsView('data'), 'data');
  assert.equal(nav.normalizeSettingsView('unknown'), 'home');
  assert.equal(nav.settingsCategory('audio').label, 'Audio');
  assert.equal(nav.settingsCategory('nope'), null);
  assert.ok(nav.isMainTab('hero') && nav.isMainTab('learn') && nav.isMainTab('settings') && !nav.isMainTab('library') && !nav.isMainTab('concepts'));
});

test('static chrome has three bottom tabs (Mein Hero, Lernen, Einstellungen), a slim brand header and safe-area handling', () => {
  const nav = html.match(/<nav class="nav"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual(parseButtons(nav).map(button => [button.dataset.tab, button.text]), [['hero', 'Mein Hero'], ['learn', 'Lernen'], ['settings', 'Einstellungen']]);
  assert.match(nav, /class="nav-pixel-svg"/, 'Bottom-Nav nutzt gestochen scharfe Pixel-Icons');
  assert.doesNotMatch(html, /data-tab="(home|library|concepts)"/);
  const header = html.match(/<header>[\s\S]*?<\/header>/)[0];
  assert.equal(parseButtons(header).length, 0, 'kein redundantes Zahnrad im Header mehr');
  assert.match(header, /<strong>Axiom<\/strong>/);
  assert.match(header, /id="header-status"/);
  assert.match(header, /class="header-version">v2\.35\.1<\/small>/, 'Versionsnummer ist sichtbar im App-Kopf');
  assert.match(html, /header\{[^}]*padding:calc\(8px \+ env\(safe-area-inset-top\)\)/);
  assert.match(html, /viewport-fit=cover/);
  for (const side of ['top', 'bottom', 'left', 'right']) assert.match(html, new RegExp(`env\\(safe-area-inset-${side}\\)`));
  assert.match(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), /\.\/game\/navigation\.js/);
  assert.match(html, /<script src="game\/navigation\.js"><\/script>/);
});

test('the app opens on Mein Hero with interactive stage, quests, shop, trophies and central learning CTA', () => {
  const app = createApp();
  assert.equal(app.get('tab'), 'hero');
  assert.deepEqual(app.activeNavTabs(), ['hero']);
  const markup = app.markup();
  assert.match(markup, /<h1>Mein Hero<\/h1>/);
  assert.match(markup, /id="hero-pixel-canvas"/);
  assert.match(markup, /16 Fragen bereit/);
  assert.match(markup, /Trefferquote/);
  assert.match(markup, /Tages-Quests/);
  assert.match(markup, /Inventar &amp; Shop öffnen/);
  assert.match(markup, /Trophäen-Regal/);
  assert.ok(app.has({ action: 'newquiz' }));
  assert.ok(app.has({ action: 'hero-continue' }));
  assert.ok(app.has({ action: 'hero-shop-open' }));
  assert.ok(app.has({ action: 'hero-trophies-open' }));
  assert.doesNotMatch(markup, /hero-chapter-list/, 'keine doppelte Kapitel-Liste mehr auf Mein Hero');
  assert.doesNotMatch(markup, /Fähigkeiten/, 'Fähigkeiten-Card wurde von Mein Hero entfernt');
  assert.doesNotMatch(markup, /data-hero-setting/, 'Darstellung und Ton sind in die Einstellungen umgezogen');
  assert.ok(!app.has({ action: 'resume' }), 'ohne laufendes Quiz kein Fortsetzen');
  app.click({ action: 'hero-continue' });
  assert.equal(app.get('tab'), 'learn');
  assert.equal(app.get('learnView'), 'quiz');
  assert.deepEqual(Array.from(app.get('selection.chapters')), ['2.4 Normalteiler und Isomorphiesätze']);
  assert.ok(app.has({ action: 'start' }), 'Abenteuer fortsetzen öffnet das nächste Lernziel');
});

test('Lernen is a compact quick-access hub and World Map hosts chapters, stories and boss fights with working back links', () => {
  const app = createApp();
  app.click({ tab: 'learn' });
  assert.equal(app.get('tab'), 'learn');
  assert.equal(app.get('learnView'), 'hub');
  assert.deepEqual(app.activeNavTabs(), ['learn']);
  const markup = app.markup();
  assert.match(markup, /<h1>Lernen<\/h1>/);
  for (const action of ['quick-due', 'newquiz', 'lexicon-open', 'world-map']) assert.ok(app.has({ action }), action);
  assert.match(markup, /Noch keine Geschichte importiert/);
  app.click({ action: 'lexicon-open' });
  assert.equal(app.get('tab'), 'learn');
  assert.equal(app.get('learnView'), 'lexicon');
  assert.deepEqual(app.activeNavTabs(), ['learn'], 'Lexikon gehört zum Reiter Lernen');
  assert.ok(app.has({ action: 'learn-hub' }), 'Lexikon bietet Zurück-Button zum Lernen-Hub');
  app.click({ action: 'learn-hub' });
  assert.equal(app.get('learnView'), 'hub');
  app.click({ action: 'newquiz' });
  assert.ok(app.has({ action: 'start' }));
  app.click({ action: 'learn-hub' });
  assert.equal(app.get('learnView'), 'hub');
  app.click({ action: 'world-map' });
  assert.equal(app.get('learnView'), 'map');
  assert.deepEqual(app.activeNavTabs(), ['learn'], 'die Weltkarte gehört zum Reiter Lernen');
  assert.ok(app.has({ action: 'battle-setup' }), 'Bosskampf liegt in der Weltkarte');
  assert.ok(app.has({ action: 'settings-data' }), 'Story-Import-Hinweis liegt in der Weltkarte');
  app.click({ action: 'map-home' });
  assert.equal(app.get('learnView'), 'hub');
  app.click({ action: 'world-map' });
  app.click({ action: 'battle-setup' });
  assert.equal(app.get('learnView'), 'setup');
  assert.ok(app.has({ action: 'battle-start' }));
  app.click({ action: 'learn-hub' });
  assert.equal(app.get('learnView'), 'hub');
  app.click({ action: 'world-map' });
  app.click({ tab: 'learn' });
  assert.equal(app.get('learnView'), 'hub', 'erneutes Tippen auf Lernen führt zurück zur Übersicht');
});

test('legacy tab names still resolve and plain navigation never touches learning data', () => {
  const app = createApp();
  const before = dataset(app);
  app.run("navigate('home')");
  assert.equal(app.get('tab'), 'hero');
  app.run("navigate('library')");
  assert.equal(app.get('settingsOpen'), true);
  assert.equal(app.get('settingsView'), 'data');
  app.click({ action: 'settings-home' });
  app.click({ action: 'settings-close' });
  assert.equal(app.get('settingsOpen'), false);
  for (const tab of ['learn', 'settings', 'hero']) app.click({ tab });
  app.click({ tab: 'learn' });
  app.click({ action: 'lexicon-open' });
  app.click({ action: 'learn-hub' });
  app.click({ action: 'world-map' });
  app.click({ tab: 'hero' });
  assert.deepEqual(dataset(app), before, 'Navigation verändert weder Reviews noch Hero, Pakete oder Inhalte');
});

test('a running quiz survives tab changes, settings and the Lernen hub', () => {
  const app = createApp();
  startQuiz(app);
  assert.equal(app.get('learnView'), 'quiz');
  assert.ok(app.get('!!session'));
  const option = app.buttons().find(button => button.dataset.option !== undefined);
  app.click({ option: option.dataset.option });
  const selected = app.get('JSON.stringify(session.selected)');
  const index = app.get('session.i');
  const ids = app.get('JSON.stringify(session.ids)');
  for (const target of [{ tab: 'hero' }, { tab: 'settings' }]) {
    app.click(target);
    assert.ok(app.get('!!state.activeQuiz'), 'gespeichertes Quiz bleibt erhalten');
  }
  assert.ok(app.get('settingsOpen'));
  app.click({ tab: 'hero' });
  assert.equal(app.get('settingsOpen'), false);
  assert.ok(app.has({ action: 'resume' }), 'Mein Hero bietet Quiz fortsetzen');
  assert.ok(app.has({ action: 'terminate' }), 'Mein Hero bietet Quiz beenden');
  app.click({ tab: 'learn' });
  assert.equal(app.get('learnView'), 'quiz');
  assert.equal(app.get('session.i'), index);
  assert.equal(app.get('JSON.stringify(session.selected)'), selected);
  assert.equal(app.get('JSON.stringify(session.ids)'), ids);
  assert.equal(app.get('session.status'), 'active');
  assert.match(app.markup(), /data-action="submit"/);
  app.click({ tab: 'learn' });
  assert.equal(app.get('learnView'), 'hub', 'Reiter erneut antippen pausiert das Quiz und zeigt die Übersicht');
  assert.equal(app.get('state.activeQuiz.status'), 'paused');
  assert.equal(app.get('state.activeQuiz.i'), index);
  assert.ok(app.has({ action: 'resume' }));
  app.click({ action: 'resume' });
  assert.equal(app.get('learnView'), 'quiz');
  assert.equal(app.get('JSON.stringify(session.selected)'), selected);
  app.click({ action: 'pause' });
  assert.equal(app.get('learnView'), 'hub');
  assert.equal(app.get('tab'), 'learn');
  assert.equal(app.get('state.activeQuiz.i'), index);
  app.click({ tab: 'hero' });
  app.click({ action: 'resume' });
  assert.equal(app.get('tab'), 'learn');
  assert.equal(app.get('JSON.stringify(session.ids)'), ids);
  app.click({ tab: 'hero' });
  app.click({ action: 'terminate' });
  assert.equal(app.get('state.activeQuiz'), null, 'Quiz beenden bleibt über Mein Hero erreichbar');
  assert.equal(app.get('tab'), 'learn');
});

test('a running boss fight is paused, not lost, when navigating anywhere', () => {
  const app = createApp();
  startBattle(app);
  assert.equal(app.get('state.battle.status'), 'active');
  const snapshot = app.get('JSON.stringify({q:state.battle.questions.map(x=>x.id),i:state.battle.questionIndex,h:state.battle.heroHp,b:state.battle.bossHp})');
  for (const target of [{ tab: 'hero' }, { tab: 'settings' }]) {
    app.click(target);
    assert.equal(app.get('state.battle.status'), 'paused', 'pausiert beim Wechsel');
    assert.ok(app.get('!!state.battle'));
    app.click({ tab: 'learn' });
    assert.equal(app.get('settingsOpen'), false);
    assert.equal(app.get('learnView'), 'battle');
    assert.ok(app.has({ action: 'battle-resume' }), 'pausierter Kampf lässt sich fortsetzen');
    app.click({ action: 'battle-resume' });
    assert.equal(app.get('state.battle.status'), 'active');
  }
  app.click({ tab: 'hero' });
  app.click({ tab: 'learn' });
  assert.equal(app.get('learnView'), 'battle');
  assert.ok(app.has({ action: 'battle-resume' }), 'pausierter Kampf lässt sich fortsetzen');
  app.click({ action: 'battle-resume' });
  assert.equal(app.get('state.battle.status'), 'active');
  app.click({ tab: 'learn' });
  assert.equal(app.get('learnView'), 'hub');
  assert.equal(app.get('state.battle.status'), 'paused');
  assert.ok(app.has({ action: 'battle-open' }), 'Übersicht bietet Bosskampf fortsetzen');
  app.click({ action: 'battle-open' });
  app.click({ action: 'battle-resume' });
  assert.equal(app.get('state.battle.status'), 'active');
  app.visibility(true);
  assert.equal(app.get('state.battle.status'), 'paused', 'App im Hintergrund pausiert den Kampf');
  app.visibility(false);
  assert.equal(app.get('JSON.stringify({q:state.battle.questions.map(x=>x.id),i:state.battle.questionIndex,h:state.battle.heroHp,b:state.battle.bossHp})'), snapshot);
  app.click({ action: 'battle-resume' });
  app.click({ action: 'battle-leave' });
  assert.equal(app.get('learnView'), 'hub', 'Kampf verlassen führt zu Lernen');
  assert.equal(app.get('tab'), 'learn');
});

test('stories pause when leaving Lernen, resume on return and stay reachable from the hub', () => {
  const app = createApp();
  withStory(app);
  app.click({ tab: 'learn' });
  assert.match(app.markup(), /1 Geschichte/);
  const id = openStoryReader(app);
  assert.equal(app.get('learnView'), 'story');
  assert.equal(app.get(`state.rpg.storyProgress['${id}'].status`), 'reading');
  app.click({ tab: 'hero' });
  assert.equal(app.get(`state.rpg.storyProgress['${id}'].status`), 'paused');
  app.click({ tab: 'learn' });
  assert.equal(app.get('learnView'), 'story');
  assert.equal(app.get(`state.rpg.storyProgress['${id}'].status`), 'reading');
  app.click({ tab: 'learn' });
  assert.equal(app.get('learnView'), 'hub');
  assert.equal(app.get(`state.rpg.storyProgress['${id}'].status`), 'paused');
  assert.ok(app.has({ storyOpen: id }), 'Übersicht bietet Geschichte fortsetzen');
  app.click({ storyOpen: id });
  assert.equal(app.get('learnView'), 'story');
  app.click({ action: 'story-pause' });
  assert.equal(app.get('learnView'), 'map');
});

test('settings open from the bottom Einstellungen tab with four categories and return cleanly to the previous tab', () => {
  const app = createApp();
  app.click({ tab: 'learn' });
  app.click({ tab: 'settings' });
  assert.equal(app.get('settingsOpen'), true);
  assert.deepEqual(app.activeNavTabs(), ['settings'], 'nur der Einstellungen-Reiter ist aktiv');
  assert.match(app.markup(), /VERSION 2\.35\.1/, 'App-Version wird in den Einstellungen angezeigt');
  assert.match(app.markup(), /Release-Stand:/, 'Release-Stand wird in den Einstellungen angezeigt');
  const labels = app.buttons().filter(button => button.dataset.settings).map(button => [button.dataset.settings, button.text]);
  assert.deepEqual(labels.map(item => item[0]), ['character', 'audio', 'learning', 'data']);
  for (const label of ['Charakter', 'Audio', 'Lernen', 'Datenverwaltung']) assert.ok(labels.some(item => item[1].includes(label)), label);
  app.click({ action: 'settings-close' });
  assert.equal(app.get('settingsOpen'), false);
  assert.equal(app.get('tab'), 'learn', 'Zurück kehrt zum vorherigen Reiter zurück');
  app.click({ tab: 'hero' });
  app.click({ tab: 'settings' });
  app.click({ action: 'settings-close' });
  assert.equal(app.get('tab'), 'hero');
  app.click({ tab: 'settings' });
  app.click({ settings: 'character' });
  assert.equal(app.get('settingsView'), 'character');
  assert.match(app.markup(), /Animationen aktivieren/);
  assert.match(app.markup(), /data-hero-setting="animations"/);
  app.click({ action: 'settings-home' });
  assert.equal(app.get('settingsView'), 'home');
  app.click({ settings: 'audio' });
  assert.match(app.markup(), /data-audio-setting="sounds"/);
  assert.match(app.markup(), /data-audio-setting="musicMode"/);
  assert.match(app.markup(), /data-audio-setting="selectedMusicId"/);
  assert.match(app.markup(), /data-action="audio-preview"/);
  assert.match(app.markup(), /data-action="audio-test"/);
  app.click({ tab: 'settings' });
  assert.equal(app.get('settingsView'), 'home', 'Einstellungen erneut antippen führt zur Einstellungsübersicht');
  app.click({ settings: 'learning' });
  assert.match(app.markup(), /data-story-setting="typewriter"/);
  assert.match(app.markup(), /nie durch Level, Bosse oder andere Spielerfolge gesperrt/);
  app.click({ tab: 'learn' });
  assert.equal(app.get('settingsOpen'), false);
  assert.equal(app.get('tab'), 'learn');
});

test('settings toggles keep working and store the values in the existing hero and story settings', () => {
  const app = createApp();
  assert.equal(app.get('state.hero.settings.sounds'), false);
  app.click({ tab: 'settings' });
  app.click({ settings: 'audio' });
  app.change({ audioSetting: 'sounds' }, true);
  app.change({ audioSetting: 'music' }, true);
  app.change({ audioSetting: 'musicMode' }, 'manual');
  assert.equal(app.get('state.hero.settings.sounds'), true);
  assert.equal(app.get('state.hero.settings.music'), true);
  assert.equal(app.get('state.hero.settings.musicMode'), 'manual');
  app.click({ action: 'settings-home' });
  app.click({ settings: 'audio' });
  assert.match(app.markup(), /data-audio-setting="sounds" checked/);
  app.click({ action: 'settings-home' });
  app.click({ settings: 'character' });
  app.change({ heroSetting: 'animations' }, false);
  assert.equal(app.get('state.hero.settings.animations'), false);
  app.click({ action: 'settings-home' });
  app.click({ settings: 'learning' });
  app.change({ storySetting: 'typewriter' }, true);
  assert.equal(app.get('state.rpg.storySettings.typewriter'), true);
  assert.match(JSON.parse(app.store['axiom-mobile-v1']).hero.settings.sounds.toString(), /true/);
  app.click({ tab: 'hero' });
  assert.equal(app.get('state.hero.settings.animations'), false);
});

test('every former Import function is reachable under Settings › Datenverwaltung submenus with back buttons and the Import tab is gone', () => {
  const app = createApp();
  app.click({ tab: 'settings' });
  app.click({ settings: 'data' });
  assert.equal(app.get('settingsView'), 'data');
  assert.equal(app.get('dataView'), 'home');
  const homeMarkup = app.markup();
  assert.match(homeMarkup, /<h1>Datenverwaltung<\/h1>/);
  for (const sub of ['import', 'stories', 'packages', 'backup', 'cloud']) {
    assert.ok(app.has({ dataView: sub }), `Untermenü ${sub} vorhanden`);
  }
  assert.equal(app.has({ tab: 'library' }), false);
  assert.ok(app.has({ action: 'settings-home' }));

  // Subview: Lernpaket importieren (ohne verwirrenden Kapitel-1-Direktbutton)
  app.click({ dataView: 'import' });
  assert.equal(app.get('dataView'), 'import');
  let markup = app.markup();
  assert.ok(app.has({ action: 'settings-data-home' }), 'Zurück-Button in Lernpaket importieren');
  assert.ok(app.has({ action: 'import' }));
  assert.ok(app.has({ action: 'schema' }));
  assert.equal(app.has({ action: 'story-bundle' }), false, 'Kapitel-1-Direktbutton entfernt');
  assert.match(markup, /id="import-mode"/);
  assert.match(markup, /value="replace"/);
  app.click({ action: 'import' });
  app.click({ action: 'settings-data-home' });
  assert.equal(app.get('dataView'), 'home');

  // Subview: Geschichten importieren
  app.click({ dataView: 'stories' });
  assert.equal(app.get('dataView'), 'stories');
  markup = app.markup();
  assert.ok(app.has({ action: 'settings-data-home' }), 'Zurück-Button in Geschichten importieren');
  assert.ok(app.has({ action: 'story-import' }));
  assert.match(markup, /Importierte Geschichten/);
  assert.match(markup, /href="\.\/examples\/axiom-story-example\.json"/);
  assert.match(markup, /href="\.\/examples\/algebra-kapitel-1-storypaket\.json"/);
  app.click({ action: 'settings-data-home' });
  assert.equal(app.get('dataView'), 'home');

  // Subview: Installierte Lernpakete
  app.click({ dataView: 'packages' });
  assert.equal(app.get('dataView'), 'packages');
  assert.ok(app.has({ action: 'settings-data-home' }));
  assert.ok(app.has({ deletePack: 'algebra-2-4-v1' }), 'Lernpaket löschen');
  assert.ok(app.has({ action: 'backup' }));
  app.click({ action: 'settings-data-home' });

  // Subview: Backup & Wiederherstellung
  app.click({ dataView: 'backup' });
  assert.equal(app.get('dataView'), 'backup');
  markup = app.markup();
  assert.ok(app.has({ action: 'settings-data-home' }));
  assert.ok(app.has({ action: 'backup' }));
  assert.ok(app.has({ action: 'restore' }));
  assert.match(markup, /Lernstand sichern/);
  assert.match(markup, /Als App installieren/);
  app.click({ action: 'restore' });
  assert.equal(app.fileInput.clicks, 2);
  app.click({ action: 'backup' });
  assert.equal(app.get('settingsOpen'), true);
});

test('importing a package or story from Datenverwaltung keeps the user in Datenverwaltung', async () => {
  const app = createApp();
  app.click({ tab: 'settings' });
  app.click({ settings: 'data' });
  app.click({ dataView: 'import' });
  const pack = { format: 'axiom-pack-v1', id: 'nav-test', version: '1.0.0', title: 'Test · Kapitel 9', source: 'Testskript', concepts: [{ id: 'nt1', title: 'Testbegriff', chapter: '9 Test', source: 'S. 1', definition: 'D', intuition: 'I', example: 'E', pitfall: 'P', related: [] }], questions: [{ id: 'ntq', concept: 'nt1', chapter: '9 Test', category: 'Definition', source: 'S. 1', question: 'Frage?', options: ['Ja', 'Nein'], correct: [0], option_notes: ['Richtig', 'Falsch'], explanation: 'Darum.' }] };
  const reviewsBefore = app.get('JSON.stringify(state.reviews)');
  const questionCount = app.get('Object.keys(state.questions).length');
  await app.fileInput.onchange({ target: { files: [{ size: 100, text: async () => JSON.stringify(pack) }], value: '' } });
  assert.equal(app.get('settingsOpen'), true);
  assert.equal(app.get('settingsView'), 'data');
  assert.equal(app.get('dataView'), 'packages');
  assert.equal(app.get('Object.keys(state.questions).length'), questionCount + 1);
  assert.equal(app.get('JSON.stringify(state.reviews)'), reviewsBefore);
  assert.match(app.markup(), /Paket ergänzt/);
  assert.match(app.markup(), /Test · Kapitel 9/);
  app.click({ action: 'settings-data-home' });
  app.click({ dataView: 'import' });
  app.click({ action: 'import' });
  await app.fileInput.onchange({ target: { files: [{ size: 100, text: async () => JSON.stringify(storyExample) }], value: '' } });
  assert.equal(app.get('settingsOpen'), true);
  assert.equal(app.get('dataView'), 'stories');
  assert.match(app.markup(), /Geschichten importiert: 1 neu/);
  assert.match(app.markup(), /Beispiel: Das Tor des Archivs/);
  app.click({ action: 'story-import' });
  assert.equal(app.get('storyImportMode'), true);
  await app.fileInput.onchange({ target: { files: [{ size: 100, text: async () => JSON.stringify(storyExample) }], value: '' } });
  assert.equal(app.get('settingsOpen'), true);
  assert.equal(app.get('settingsView'), 'data');
  assert.equal(app.get('dataView'), 'stories');
  assert.match(app.markup(), /1 unverändert/);
});

test('the contextual story import on an empty place returns to the story list', async () => {
  const app = createApp();
  app.click({ tab: 'learn' });
  app.click({ action: 'world-map' });
  const place = app.buttons().find(button => button.dataset.mapLocation);
  app.click({ mapLocation: place.dataset.mapLocation });
  app.click({ action: 'map-story' });
  assert.equal(app.get('learnView'), 'story-list');
  app.click({ action: 'story-import' });
  await app.fileInput.onchange({ target: { files: [{ size: 100, text: async () => JSON.stringify(storyExample) }], value: '' } });
  assert.equal(app.get('settingsOpen'), false);
  assert.equal(app.get('tab'), 'learn');
  assert.equal(app.get('learnView'), 'story-list');
  assert.match(app.markup(), /Beispiel: Das Tor des Archivs/);
});

test('deleting a package and restoring a backup are confirmed in Datenverwaltung and never silently discard progress', async () => {
  const declined = createApp({ confirmAnswer: false });
  declined.click({ tab: 'settings' });
  declined.click({ settings: 'data' });
  declined.click({ dataView: 'packages' });
  const before = dataset(declined);
  declined.click({ deletePack: 'algebra-2-4-v1' });
  assert.equal(declined.confirms().length, 1);
  assert.match(declined.confirms()[0], /Reviews der entfernten Fragen/);
  assert.deepEqual(dataset(declined), before);
  const accepted = createApp();
  accepted.click({ tab: 'settings' });
  accepted.click({ settings: 'data' });
  accepted.click({ dataView: 'packages' });
  accepted.click({ deletePack: 'algebra-2-4-v1' });
  assert.equal(accepted.get('settingsOpen'), true);
  assert.equal(accepted.get('settingsView'), 'data');
  assert.equal(accepted.get('dataView'), 'packages');
  assert.match(accepted.markup(), /Lernpaket „Algebra · 2\.4 Normalteiler und Isomorphiesätze“ gelöscht/);
  const app = createApp();
  startQuiz(app);
  app.click({ tab: 'settings' });
  app.click({ settings: 'data' });
  app.click({ dataView: 'backup' });
  const backup = app.get('JSON.stringify(state)');
  app.click({ action: 'restore' });
  await app.fileInput.onchange({ target: { files: [{ size: backup.length, text: async () => backup }], value: '' } });
  assert.equal(app.get('settingsOpen'), true);
  assert.match(app.markup(), /Backup wiederhergestellt/);
  assert.equal(app.get('learnView'), 'hub');
  assert.ok(app.get('!!state.activeQuiz'), 'laufendes Quiz stammt aus dem Backup und bleibt fortsetzbar');
  app.click({ tab: 'hero' });
  assert.ok(app.has({ action: 'resume' }));
});

test('keyboard and assistive technology hooks: aria-current, labelled controls and 44px touch targets', () => {
  const app = createApp();
  for (const tab of ['hero', 'learn', 'settings']) {
    app.click({ tab });
    const current = app.navButtons.filter(button => button.attrs['aria-current'] === 'page').map(button => button.dataset.tab);
    assert.deepEqual(current, [tab], `genau ein aktiver Tab für ${tab}`);
  }
  app.click({ tab: 'learn' });
  app.click({ action: 'lexicon-open' });
  assert.deepEqual(app.navButtons.filter(button => button.attrs['aria-current'] === 'page').map(button => button.dataset.tab), ['learn'], 'Lexikon markiert Lernen als aktiv');
  assert.match(html, /\.nav button\{[^}]*min-height:50px/);
  assert.match(html, /data-tab="hero">[\s\S]*?Mein Hero<\/button>/);
  assert.match(html, /data-tab="settings">[\s\S]*?Einstellungen<\/button>/);
});
