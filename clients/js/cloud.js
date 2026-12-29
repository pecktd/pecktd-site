/* The only file that talks to Firebase. The config is public by design: what each login
   may read or change is decided by the Firestore access rules, not by this file. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  getFirestore, collection, doc, query, where, onSnapshot, runTransaction
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyBGwe5tLnR6WIpaKYSuzYxINePz1T01f4Q',
  authDomain: 'pkrig-portal.firebaseapp.com',
  projectId: 'pkrig-portal',
  storageBucket: 'pkrig-portal.firebasestorage.app',
  messagingSenderId: '192665591716',
  appId: '1:192665591716:web:e67d6227f8e19b86d92b31'
});
const auth = getAuth(app);
const db = getFirestore(app);
const projects = collection(db, 'projects');

export const onUser = (fn) => onAuthStateChanged(auth, fn);
export const logIn = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const logOut = () => signOut(auth);

export async function resetPassword(email) {
  try {
    await sendPasswordResetEmail(auth, email, { url: location.origin + '/clients/' });
  } catch (e) {
    if (e.code !== 'auth/unauthorized-continue-uri') throw e;
    await sendPasswordResetEmail(auth, email);
  }
}

/* Calls fn({admin, projects}) now and after every change. Only admins may list every project;
   when that is refused, ask for the projects shared with this login. */
export function watchProjects(uid, fn, fail) {
  const send = (admin) => (snap) => fn({
    admin,
    projects: snap.docs.map((d) => ({ ...d.data(), id: d.id })).sort((a, b) => a.name.localeCompare(b.name))
  });
  onSnapshot(projects, send(true), (e) => {
    if (e.code !== 'permission-denied') return fail(e);
    onSnapshot(query(projects, where('members', 'array-contains', uid)), send(false), fail);
  });
}

/* change(project or null) returns the project to save. Always starts from the newest copy, so two
   admins working at once don't undo each other. */
export function saveProject(id, change) {
  return runTransaction(db, async (t) => {
    const ref = doc(projects, id);
    const snap = await t.get(ref);
    const { id: _, ...next } = change(snap.exists() ? snap.data() : null);
    next.updated_at = Portal.today();
    t.set(ref, next);
    return { ...next, id };
  });
}
