const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'game', 'file-reader.js'), 'utf8');

function readerApi() {
  const context = { FileReader: undefined };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'file-reader.js' });
  return context.AxiomImportFile;
}

test('reads files through Blob.text when Safari provides it', async () => {
  const { readText } = readerApi();
  assert.equal(await readText({ text: async () => '{"ok":true}' }), '{"ok":true}');
});

test('falls back to FileReader when the iOS file provider rejects Blob.text', async () => {
  const { readText } = readerApi();
  class AvailableReader {
    readAsText(file, encoding) {
      assert.equal(encoding, 'UTF-8');
      this.result = file.contents;
      this.onload();
    }
  }
  const file = { contents: '{"stories":[]}', text: async () => { throw new Error('The object can not be found here.'); } };
  assert.equal(await readText(file, AvailableReader), '{"stories":[]}');
});

test('gives a specific Files-app recovery hint when both iOS read paths fail', async () => {
  const { readText } = readerApi();
  class MissingReader {
    readAsText() {
      this.error = new Error('The object can not be found here.');
      this.onerror();
    }
  }
  await assert.rejects(readText({ text: async () => { throw new Error('The object can not be found here.'); } }, MissingReader), /Dateien.*Auf meinem iPhone/s);
});
