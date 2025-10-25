import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyC-vVqCeuNdDQ5cCU9r2VPUmDWhThO0ZK8",
  authDomain: "simple-list-fun.firebaseapp.com",
  projectId: "simple-list-fun",
  storageBucket: "simple-list-fun.firebasestorage.app",
  messagingSenderId: "533070140967",
  appId: "1:533070140967:web:c883a64b67236a9bad6002"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
