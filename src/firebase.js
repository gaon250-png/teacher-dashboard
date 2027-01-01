// src/firebase.js
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyAMAkDsofcu1wYOTXm4D5qkhZxzQUCyJsM", // 복사한 실제 값으로 교체
  authDomain: "teacher-dashboard-72ece.firebaseapp.com",
  projectId: "teacher-dashboard-72ece",
  storageBucket: "teacher-dashboard-72ece.firebasestorage.app",
  messagingSenderId: "1039356813027",
  appId: "1:1039356813027:web:808e6853f1f0626e716fd6"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();


