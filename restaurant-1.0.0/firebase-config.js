import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, GoogleAuthProvider } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDrcarG9CNRYgzO6E8OpM1807sGIksdkBk",
  authDomain: "ktdk2-41e64.firebaseapp.com",
  projectId: "ktdk2-41e64",
  storageBucket: "ktdk2-41e64.firebasestorage.app",
  messagingSenderId: "664553325977",
  appId: "1:664553325977:web:cd684e03f041999ad3bf08"
};

const app      = initializeApp(firebaseConfig);
const auth     = getAuth(app);
const db       = getFirestore(app);
const provider = new GoogleAuthProvider();

export { auth, db, provider };
