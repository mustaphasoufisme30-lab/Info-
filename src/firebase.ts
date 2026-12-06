// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAC1rNTVS0ihWZq8UVztMPay6W06_26mGk",
  authDomain: "info-f6979.firebaseapp.com",
  projectId: "info-f6979",
  storageBucket: "info-f6979.firebasestorage.app",
  messagingSenderId: "977983621409",
  appId: "1:977983621409:web:dd669ac8d27452a2981660",
  measurementId: "G-LDVPCKM8EV"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
