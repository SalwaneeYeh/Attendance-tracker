// ใช้ compat ให้โค้ดสั้นและง่าย
const firebaseConfig = {
  apiKey: "AIzaSyCYXyGylo-pPfU5SKnEJzlrOe01qC0FS7Q",
  authDomain: "attendance-tracker-19064.firebaseapp.com",
  projectId: "attendance-tracker-19064",
  storageBucket: "attendance-tracker-19064.firebasestorage.app",
  appId: "1:938298733003:web:40650f24f6a2776e50c64e",
};

// เริ่มต้น Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const storage = firebase.storage();
