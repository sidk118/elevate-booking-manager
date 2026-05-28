// src/firebase.js
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getFunctions } from "firebase/functions";

const firebaseConfig = {
  apiKey: "AIzaSyAT6JKtWdFvpIfPgu9QV-ieMGIEp-HXntY",
  authDomain: "tahmid-booking-manager.firebaseapp.com",
  projectId: "tahmid-booking-manager",
  storageBucket: "tahmid-booking-manager.firebasestorage.app",
  messagingSenderId: "179446605022",
  appId: "1:179446605022:web:0b2d5bcc553d6892334e4f",
  measurementId: "G-56GHY38KST",
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);

// Your functions are deployed in us-central1 (this is a Firebase region, not your location)
export const functions = getFunctions(app, "us-central1");
