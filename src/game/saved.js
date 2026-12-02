const read = (storage, key) => {
 try {
  return JSON.parse(storage.getItem(key));
 } catch {
  return null;
 }
};

export function writeSaved(key, value) {
 try {
  window.localStorage.setItem(key, JSON.stringify(value));
 } catch {
 }
}

export function readSaved(key) {
 const saved = read(window.localStorage, key);
 if (saved) return saved;
 // Las misiones se guardaron un tiempo en sessionStorage: lo que quede ahí se pasa a localStorage para no perderlo
 const loose = read(window.sessionStorage, key);
 if (!loose) return null;
 writeSaved(key, loose);
 try {
  window.sessionStorage.removeItem(key);
 } catch {
 }
 return loose;
}
