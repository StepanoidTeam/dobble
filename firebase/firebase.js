import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js';
import { getAnalytics } from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-analytics.js';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  GoogleAuthProvider,
  linkWithPopup,
  updateProfile,
} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js';
import {
  getFirestore,
  collection,
  query,
  orderBy,
  limit,
  where,
  getCountFromServer,
  getDocs,
  getDoc,
  doc,
  setDoc,
  serverTimestamp,
  increment,
} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-firestore.js';

import { firebaseConfig } from './firebase.config.js';

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
export const auth = getAuth(app);
export const db = getFirestore(app);

export {
  signInAnonymously,
  onAuthStateChanged,
  GoogleAuthProvider,
  linkWithPopup,
  updateProfile,
  collection,
  query,
  orderBy,
  limit,
  where,
  getCountFromServer,
  getDocs,
  getDoc,
  doc,
  setDoc,
  serverTimestamp,
  increment,
};
