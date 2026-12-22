/* ============================================================================
   FIREBASE SETTINGS  (Firebase সেটিংস)
   ============================================================================
   Tuhin-এর Firebase প্রজেক্টের ওয়েব কনফিগ। এই মানগুলো Firebase কনসোলের
   Project settings → Your apps → SDK setup and configuration থেকে নেওয়া।

   এই ফাইলটি প্লেইন স্ক্রিপ্ট। কোনো বিল্ড টুল লাগে না।
   ============================================================================ */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyCR_kC1ajCZUpX_ZPQFUCN_4CD_wZI9fos",
  authDomain: "team-registration-9e64e.firebaseapp.com",
  projectId: "team-registration-9e64e",
  storageBucket: "team-registration-9e64e.firebasestorage.app",
  messagingSenderId: "190900161115",
  appId: "1:190900161115:web:ea1aa51ad94ae8f1d38d7e",
  measurementId: "G-J68SDNDT4J"
};

/* Firestore-এর কালেকশনের নাম এবং Firebase SDK-এর ভার্সন।
   SDK ফাইল https://www.gstatic.com/firebasejs/ থেকে ES মডিউল হিসেবে আসে। */
window.FIREBASE_SETTINGS = {
  collectionName: "teams",
  sdkVersion: "10.14.1",
};
