// Where the family's data lives. The app only ever calls ready, watch, put, patch and remove,
// so this is the only file that knows where data lives: a Claude artifact's own database, or Firebase (see config.js), or this device.
//   family/{id}  {name, look, at, idea}   at = place id the avatar stands on, idea = place id with their flag
//   places/{id}  {name, near, kind, blurb, x, y}
//   plans/{id}   {place, placeName, date, who, note}
const Store = (() => {
  let db = null, local = null, fire = null, code = null; const chain = {};
  const KEY = 'family-tracker';
  const subs = {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(local)); } catch {} };
  const tell = c => (subs[c] || []).forEach(f => f({...local[c]}, true));
  return {
    // 'shared': every phone sees the same map. 'readonly': can look, not move. 'device': this phone only.
    async ready() {
      if (window.claude?.use) {
        db = await claude.use('db').catch(() => null);
        if (db) {
          const u = await claude.use('user').catch(() => null);
          return (await u?.can?.('data.write')) === false ? 'readonly' : 'shared';
        }
      }
      if (typeof FIREBASE === 'object' && FIREBASE) {
        // The family link ends in #family=<code>. The code is the key: the rules turn away anyone without it.
        const m = /[#&]family=([A-Za-z0-9]{16,64})/.exec(location.hash);
        try { if (m) localStorage.setItem('ft-code', m[1]); code = m?.[1] || localStorage.getItem('ft-code'); } catch { code = m?.[1]; }
        if (!code) return 'locked';
        const f = await import('./vendor/firestore.js'), app = f.initializeApp(FIREBASE);
        const store = f.initializeFirestore(app, {localCache:f.persistentLocalCache({tabManager:f.persistentMultipleTabManager()})});   // keeps working with no signal
        if (FIREBASE.emulator) f.connectFirestoreEmulator(store, '127.0.0.1', FIREBASE.emulator);
        fire = {f, col:c => f.collection(store, 'families', code, c), doc:(c, id) => f.doc(store, 'families', code, c, id)};
        return 'shared';
      }
      local = {family:{}, places:{}, plans:{}};
      try { Object.assign(local, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
      return 'device';
    },
    invite:() => code && location.origin + location.pathname + '#family=' + code,
    watch(c, cb, fail) {
      if (fire) return fire.f.onSnapshot(fire.col(c), {includeMetadataChanges:true}, s => cb(Object.fromEntries(s.docs.map(d => [d.id, d.data()])), !s.metadata.fromCache), fail);
      if (db) return db.collection(c).onSnapshot(s => cb(Object.fromEntries(s.docs.map(d => [d.id, d.data()])), !s.metadata.fromCache), fail);
      (subs[c] ||= []).push(cb); cb({...local[c]}, true);
    },
    write(op, c, id, data) {
      if (fire) return op === 'delete' ? fire.f.deleteDoc(fire.doc(c, id)) : op === 'set' ? fire.f.setDoc(fire.doc(c, id), data) : fire.f.updateDoc(fire.doc(c, id), data);
      if (!db) {
        if (op === 'delete') delete local[c][id]; else local[c][id] = op === 'set' ? data : {...local[c][id], ...data};
        save(); tell(c); return Promise.resolve();
      }
      const k = c + '/' + id, go = () => op === 'delete' ? db.doc(k).delete() : db.doc(k)[op](data);
      return chain[k] = (chain[k] || Promise.resolve()).catch(() => {}).then(go);   // one write at a time per item
    },
    put(c, id, d) { return this.write('set', c, id, d); },
    patch(c, id, d) { return this.write('update', c, id, d); },
    remove(c, id) { return this.write('delete', c, id); }
  };
})();
