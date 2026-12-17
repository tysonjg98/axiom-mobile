/* Robust local JSON file reading for Safari and mobile document providers. */
globalThis.AxiomImportFile = (() => {
  const providerNotFound = error => /object can not be found|not found here|notfounderror/i.test(`${error?.name || ''} ${error?.message || ''}`);

  async function readText(file, Reader = globalThis.FileReader) {
    const errors = [];
    if (typeof file?.text === 'function') {
      try {
        return await file.text();
      } catch (error) {
        errors.push(error);
      }
    }
    if (typeof Reader === 'function') {
      try {
        return await new Promise((resolve, reject) => {
          const reader = new Reader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.onerror = () => reject(reader.error || new Error('Datei konnte nicht gelesen werden.'));
          reader.onabort = () => reject(new Error('Dateilesen wurde abgebrochen.'));
          reader.readAsText(file, 'UTF-8');
        });
      } catch (error) {
        errors.push(error);
      }
    }
    const missing = errors.find(providerNotFound);
    if (missing) throw new Error('iOS kann auf diese Datei gerade nicht zugreifen. Speichere sie in „Dateien“ unter „Auf meinem iPhone“ und wähle sie erneut aus. Für das Kapitel-1-Paket kannst du stattdessen „Kapitel 1 direkt importieren“ in Axiom verwenden.');
    throw errors[errors.length - 1] || new Error('Die Datei konnte nicht gelesen werden.');
  }

  return { readText };
})();
