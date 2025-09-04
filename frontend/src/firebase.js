// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "hireshield-app-e9bbd.firebaseapp.com",
  projectId: "hireshield-app-e9bbd",
  // Firebase Storage bucket must use appspot.com domain
  storageBucket: "hireshield-app-e9bbd.firebasestorage.app",
  messagingSenderId: "335462073494",
  appId: "1:335462073494:web:005339b4b2baad192caeb7",
  measurementId: "G-0LHXWZ4MW2"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app)
const googleProvider = new GoogleAuthProvider()
const db = getFirestore(app)
const storage = getStorage(app)

export { auth, googleProvider, db, storage }
 