// All data lives in IndexedDB on this device, as one document.
const DB = 'tally', STORE = 'kv';
const open = () => new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
export const EMPTY = () => ({ v: 1, profile: null, log: {}, custom: [], meals: [], weights: [], workouts: [], plan: null, mealPlan: null, session: null, units: 'imperial', lastBackup: null });
export async function load() {
  const db = await open();
  return new Promise((res, rej) => {
    const r = db.transaction(STORE).objectStore(STORE).get('state');
    r.onsuccess = () => res({ ...EMPTY(), ...r.result }); r.onerror = () => rej(r.error);
  });
}
export async function save(state) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, 'readwrite');
    t.objectStore(STORE).put(state, 'state');
    t.oncomplete = res; t.onerror = t.onabort = () => rej(t.error);
  });
}
