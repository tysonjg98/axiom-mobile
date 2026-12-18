'use strict';
/* Minimaler DOM-Ersatz, der die komplette Axiom-App (index.html + game/*.js) in einem vm-Kontext ausführt.
   Er ermöglicht Navigationstests ohne Browser, Bibliotheken oder Netzwerk: Klicks werden aus dem erzeugten Markup
   (Kopfzeile, Hauptnavigation und aktuelle Ansicht) abgeleitet. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const unescapeHtml = value => value.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const camel = name => name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());

function parseButtons(markup) {
  const buttons = [];
  for (const match of markup.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
    const attrs = {}, dataset = {};
    for (const attr of match[1].matchAll(/([a-zA-Z][\w:-]*)(?:="([^"]*)")?/g)) {
      const value = attr[2] === undefined ? '' : unescapeHtml(attr[2]);
      attrs[attr[1]] = value;
      if (attr[1].startsWith('data-')) dataset[camel(attr[1].slice(5))] = value;
    }
    buttons.push({ attrs, dataset, text: unescapeHtml(match[2].replace(/<[^>]*>/g, '')).trim() });
  }
  return buttons;
}

function createApp({ confirmAnswer = true, storage = {}, settle = true, withStarter = true } = {}) {
  const chrome = html.slice(html.indexOf('<header>'), html.indexOf('<input id="file"'));
  const view = { innerHTML: '' };
  const listeners = {};
  const files = [];
  const makeControl = button => {
    const control = {
      dataset: button.dataset,
      active: false,
      attrs: {},
      classList: { toggle(name, on) { if (name === 'active') control.active = !!on; } },
      setAttribute(name, value) { control.attrs[name] = value; },
      removeAttribute(name) { delete control.attrs[name]; }
    };
    return control;
  };
  const bottomButtons = parseButtons(chrome).filter(button => button.dataset.tab !== undefined).map(makeControl);
  const rawGear = parseButtons(chrome).find(button => button.dataset.action === 'settings-open');
  const gearButton = rawGear ? makeControl(rawGear) : null;
  const navButtons = gearButton ? [...bottomButtons, gearButton] : [...bottomButtons];
  const generic = () => ({ textContent: '', value: '', checked: false, disabled: false, dataset: {}, style: {}, onchange: null, setAttribute() {}, addEventListener() {}, click() {}, classList: { toggle() {}, add() {}, remove() {} } });
  const starterText = html.match(/<script id="starter" type="application\/json">([\s\S]*?)<\/script>/)[1];
  const fileInput = Object.assign(generic(), { click() { fileInput.clicks++; }, clicks: 0 });
  const document = {
    hidden: false,
    visibilityState: 'visible',
    querySelector(selector) {
      if (selector === '#view') return view;
      if (selector === '#starter') return { textContent: starterText };
      if (selector === '#file') return fileInput;
      if (selector === '.settings-gear') return gearButton;
      if (/canvas/.test(selector)) return null;
      return generic();
    },
    querySelectorAll(selector) { return selector === '.nav button' ? bottomButtons : selector === '[data-tab]' ? navButtons : []; },
    getElementById() { return null; },
    addEventListener(type, handler) { (listeners[type] = listeners[type] || []).push(handler); },
    createElement() { return generic(); }
  };
  const store = { ...storage };
  const localStorage = { getItem: key => (key in store ? store[key] : null), setItem: (key, value) => { store[key] = String(value); } };
  let timerId = 0, scrolls = 0, confirms = [];
  const context = {
    document, localStorage, console,
    window: { scrollY: 0, scrollTo(_x = 0, y = 0) { this.scrollY = Number(y) || 0; scrolls++; }, addEventListener(type, handler) { (listeners['window:' + type] = listeners['window:' + type] || []).push(handler); } },
    navigator: {}, location: { protocol: 'file:' },
    confirm(message) { confirms.push(message); return typeof confirmAnswer === 'function' ? confirmAnswer(message) : confirmAnswer; },
    setTimeout() { return ++timerId; }, clearTimeout() {}, setInterval() { return ++timerId; }, clearInterval() {},
    fetch: async () => { throw new Error('offline'); }, URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} }, Blob: class {}
  };
  vm.createContext(context);
  for (const match of html.matchAll(/<script src="([^"]+)"><\/script>/g)) {
    vm.runInContext(fs.readFileSync(path.join(root, match[1]), 'utf8'), context, { filename: match[1] });
  }
  vm.runInContext(html.match(/<script>\s*([\s\S]*?)<\/script>/)[1], context, { filename: 'index.html' });

  // Bestehende Navigationstests erwarten ein geladenes Beispielpaket, sofern kein leerer Start (withStarter: false)
  // oder ein eigener localStorage-Stand übergeben wurde.
  if (withStarter && !('axiom-mobile-v1' in store)) {
    vm.runInContext('if(!own(state.packs,starter.id))save(importPack(starter).next,true,{skipSync:true});render()', context);
  } else if (settle) {
    vm.runInContext('save(state,true);render()', context);
  }

  const app = {
    context, view, navButtons, store, files, fileInput,
    get(expression) { return vm.runInContext(expression, context); },
    run(code) { return vm.runInContext(code, context); },
    markup() { return view.innerHTML; },
    buttons() { return parseButtons(chrome + view.innerHTML); },
    find(match) {
      const found = app.buttons().find(button => Object.entries(match).every(([key, value]) => (key === 'text' ? button.text.includes(value) : button.dataset[key] === value)));
      return found || null;
    },
    has(match) { return !!app.find(match); },
    click(match) {
      const button = app.find(match);
      if (!button) throw new Error('Schaltfläche nicht gefunden: ' + JSON.stringify(match) + '\nAnsicht: ' + view.innerHTML.slice(0, 400));
      const target = { closest: selector => (selector === 'button' ? { dataset: button.dataset } : null), matches: () => false, dataset: button.dataset };
      for (const handler of listeners.click || []) handler({ target });
      return button;
    },
    change(dataset, valueOrChecked) {
      const target = {
        dataset,
        checked: typeof valueOrChecked === 'boolean' ? valueOrChecked : false,
        value: typeof valueOrChecked === 'boolean' ? '' : String(valueOrChecked),
        closest: () => null,
        matches: () => false
      };
      for (const handler of listeners.change || []) handler({ target });
    },
    input(dataset, value) {
      const target = { dataset, value: String(value), closest: () => null, matches: () => false };
      for (const handler of listeners.input || []) handler({ target });
    },
    submit(selector, inputValue) {
      let prevented = false;
      const target = {
        matches: sel => sel === selector,
        querySelector: () => ({ value: inputValue })
      };
      for (const handler of listeners.submit || []) handler({ target, preventDefault() { prevented = true; } });
      return prevented;
    },
    visibility(hidden) {
      document.hidden = hidden; document.visibilityState = hidden ? 'hidden' : 'visible';
      for (const handler of listeners.visibilitychange || []) handler({});
    },
    activeNavTabs() { return navButtons.filter(button => button.active).map(button => button.dataset.tab || button.dataset.action); },
    visibleTab() { return app.get('tab'); },
    confirms: () => confirms,
    scrolls: () => scrolls
  };
  return app;
}

module.exports = { createApp, parseButtons, html, root };
