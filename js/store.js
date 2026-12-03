import { firebaseConfig, isFirebaseConfigured } from './firebase-config.js';

const KEY = 'gather-demo-v1';
const UID = 'gather-demo-uid';
const id = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), x => x.toString(16).padStart(2, '0')).join('');

function demoStore() {
  let uid = localStorage.getItem(UID);
  if (!uid) { uid = id(); localStorage.setItem(UID, uid); }
  const listeners = new Set();
  const read = () => JSON.parse(localStorage.getItem(KEY) || '{}');
  const write = data => { localStorage.setItem(KEY, JSON.stringify(data)); listeners.forEach(fn => fn()); };
  window.addEventListener('storage', event => { if (event.key === KEY) listeners.forEach(fn => fn()); });
  return {
    mode: 'demo', uid,
    async createEvent(title, startDate) {
      const eventId = id(), data = read();
      data[eventId] = { event: { title, startDate, owner: uid }, people: {}, places: {} };
      write(data); return eventId;
    },
    subscribe(eventId, onData, onError) {
      const emit = () => { try { const item = read()[eventId]; onData(item ? { event: item.event, people: Object.entries(item.people).map(([uid, person]) => ({ uid, ...person })), places: Object.entries(item.places).map(([id, place]) => ({ id, ...place })) } : null); } catch (error) { onError(error); } };
      listeners.add(emit); emit(); return () => listeners.delete(emit);
    },
    async deleteEvent(eventId) {
      const data = read(); delete data[eventId]; write(data);
    },
    async deletePlace(eventId, placeId) {
      const data = read(); if (data[eventId]) { delete data[eventId].places[placeId]; write(data); }
    },
    async savePerson(eventId, person) {
      const data = read(); if (!data[eventId]) throw new Error('Event not found.');
      data[eventId].people[uid] = person; write(data);
    },
    async addPlace(eventId, name, why) {
      const data = read(); if (!data[eventId]) throw new Error('Event not found.');
      const lastTimestamp = Math.max(0, ...Object.values(data[eventId].places).map(place => place.timestamp || 0));
      data[eventId].places[id()] = { name, why, by: uid, timestamp: Math.max(Date.now(), lastTimestamp + 1) }; write(data);
    }
  };
}

async function cloudStore() {
  const [app, auth, db] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js')
  ]);
  const firebase = app.initializeApp(firebaseConfig);
  const authentication = auth.getAuth(firebase);
  await authentication.authStateReady();
  if (!authentication.currentUser) await auth.signInAnonymously(authentication);
  const uid = authentication.currentUser.uid, firestore = db.getFirestore(firebase);
  return {
    mode: 'cloud', uid,
    async createEvent(title, startDate) {
      const eventId = id();
      await db.setDoc(db.doc(firestore, 'events', eventId), { title, startDate, owner: uid });
      return eventId;
    },
    subscribe(eventId, onData, onError) {
      let event, people, places, childrenStarted = false;
      const emit = () => { if (event === null) onData(null); else if (event && people && places) onData({ event, people, places }); };
      const eventRef = db.doc(firestore, 'events', eventId);
      const unsubscribers = [];
      unsubscribers.push(db.onSnapshot(eventRef, snap => {
        event = snap.exists() ? snap.data() : null;
        if (event && !childrenStarted) {
          childrenStarted = true;
          unsubscribers.push(db.onSnapshot(db.collection(eventRef, 'people'), result => { people = result.docs.map(doc => ({ uid: doc.id, ...doc.data() })); emit(); }, onError));
          unsubscribers.push(db.onSnapshot(db.collection(eventRef, 'places'), result => { places = result.docs.map(doc => ({ id: doc.id, ...doc.data(), timestamp: doc.data().timestamp?.toMillis?.() ?? Number.MAX_SAFE_INTEGER })); emit(); }, onError));
        }
        emit();
      }, onError));
      return () => unsubscribers.forEach(unsubscribe => unsubscribe());
    },
    async deleteEvent(eventId) {
      const eventRef = db.doc(firestore, 'events', eventId);
      const [people, places] = await Promise.all([db.getDocs(db.collection(eventRef, 'people')), db.getDocs(db.collection(eventRef, 'places'))]);
      const refs = [...people.docs, ...places.docs].map(doc => doc.ref);
      for (let i = 0; i < refs.length; i += 400) {
        const batch = db.writeBatch(firestore);
        refs.slice(i, i + 400).forEach(ref => batch.delete(ref));
        await batch.commit();
      }
      await db.deleteDoc(eventRef);
    },
    async deletePlace(eventId, placeId) { await db.deleteDoc(db.doc(firestore, 'events', eventId, 'places', placeId)); },
    async savePerson(eventId, person) { await db.setDoc(db.doc(firestore, 'events', eventId, 'people', uid), person); },
    async addPlace(eventId, name, why) { await db.addDoc(db.collection(firestore, 'events', eventId, 'places'), { name, why, by: uid, timestamp: db.serverTimestamp() }); }
  };
}

export async function createStore() { return isFirebaseConfigured ? cloudStore() : demoStore(); }