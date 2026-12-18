/* Navigationsstruktur von Axiom: Hauptreiter, Lernbereich-Ansichten und Einstellungskategorien.
   Reine Daten und Hilfsfunktionen ohne DOM-Zugriff, damit sie gezielt getestet und erweitert werden können. */
globalThis.AxiomNavigation = (() => {
  const SETTINGS_TAB = 'settings';
  const TABS = Object.freeze([
    Object.freeze({ id: 'hero', label: 'Mein Hero', icon: '✦' }),
    Object.freeze({ id: 'learn', label: 'Lernen', icon: '▷' }),
    Object.freeze({ id: 'settings', label: 'Einstellungen', icon: '⚙' })
  ]);
  // Ansichten innerhalb des Reiters „Lernen“. Quiz, Weltkarte, Geschichten, Bosskampf und Lexikon behalten ihren Zustand,
  // wenn zwischen den Reitern gewechselt wird.
  const LEARN_VIEWS = Object.freeze(['hub', 'quiz', 'map', 'story-list', 'story', 'setup', 'battle', 'lexicon']);
  // Einstellungskategorien. Neue Kategorien hier ergänzen und in settingsPage() (index.html) rendern.
  const SETTINGS_CATEGORIES = Object.freeze([
    Object.freeze({ id: 'character', label: 'Charakter', icon: '✦', description: 'Darstellung und Animationen deines Heroes.' }),
    Object.freeze({ id: 'audio', label: 'Audio', icon: '♪', description: 'Musik, Lautstärke, Soundeffekte und Vorschau.' }),
    Object.freeze({ id: 'learning', label: 'Lernen', icon: '▷', description: 'Optionen für Quiz und Geschichten.' }),
    Object.freeze({ id: 'data', label: 'Datenverwaltung', icon: '▣', description: 'Lernpakete, Geschichten, Import, Backup und Export.' })
  ]);

  const DATA_VIEWS = Object.freeze([
    Object.freeze({ id: 'import', label: 'Lernpaket importieren', icon: '＋', description: 'Fragen und Begriffe als JSON-Datei hinzufügen.' }),
    Object.freeze({ id: 'stories', label: 'Geschichten importieren', icon: '✦', description: 'Visuelle Fantasy-Geschichten laden und ansehen.' }),
    Object.freeze({ id: 'packages', label: 'Installierte Lernpakete', icon: '▣', description: 'Geladene Pakete, Kapitel und Versionen verwalten.' }),
    Object.freeze({ id: 'backup', label: 'Backup & Wiederherstellung', icon: '⇵', description: 'Lernstand sichern, wiederherstellen und App installieren.' }),
    Object.freeze({ id: 'cloud', label: 'Account & Cloud-Sync', icon: '☁', description: 'Optionalen Account für iPhone, iPad und PC verwalten.' })
  ]);

  const tabIds = TABS.map(tab => tab.id);
  const isMainTab = id => tabIds.includes(id);
  // Frühere Reiter „Heute“ (home), „Lexikon“ (concepts) und „Import“ (library) bleiben als Alias gültig.
  function normalizeTab(id) {
    if (id === 'home') return 'hero';
    if (id === 'concepts') return 'learn';
    if (id === 'library') return SETTINGS_TAB;
    return isMainTab(id) || id === SETTINGS_TAB ? id : 'hero';
  }
  const normalizeLearnView = id => (LEARN_VIEWS.includes(id) ? id : 'hub');
  const settingsCategory = id => SETTINGS_CATEGORIES.find(category => category.id === id) || null;
  const normalizeSettingsView = id => (id === 'home' || settingsCategory(id) ? id : 'home');
  const dataViewItem = id => DATA_VIEWS.find(item => item.id === id) || null;
  const normalizeDataView = id => (id === 'home' || dataViewItem(id) ? id : 'home');

  return { SETTINGS_TAB, TABS, LEARN_VIEWS, SETTINGS_CATEGORIES, DATA_VIEWS, isMainTab, normalizeTab, normalizeLearnView, settingsCategory, normalizeSettingsView, dataViewItem, normalizeDataView };
})();
