// ============================================================
//  Calendar settings. Events themselves now live in the shared
//  database and are added from the app's + button.
// ============================================================

const CALENDAR = {
  title: "Japan Holiday",
  subtitle: "Winter 2027 · Osaka → Sapporo",
  weekStartsOn: 1, // 0 = Sunday, 1 = Monday
};

// Categories give events their colour. Add/rename as you like.
const CATEGORIES = {
  flight:    { label: "Flights",   color: "#1c7ed6" },
  stay:      { label: "Stays",     color: "#0ca678" },
  travel:    { label: "Travel",    color: "#7048e8" },
  sights:    { label: "Sights",    color: "#d6336c" },
  food:      { label: "Food",      color: "#e8590c" },
  payment:   { label: "Payments",  color: "#f59f00" },
  todo:      { label: "To-do",     color: "#c92a2a" },
  general:   { label: "General",   color: "#868e96" },
};

// Firebase project settings (Firebase console → Project settings → Your apps → Web app).
// While this is left empty the app runs in "this phone only" test mode.
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDN3VEMzfWs_mhaJFOqWA7t_enNycqIOJU",
  authDomain: "shared-calendar-626c7.firebaseapp.com",
  projectId: "shared-calendar-626c7",
  storageBucket: "shared-calendar-626c7.firebasestorage.app",
  messagingSenderId: "76023648854",
  appId: "1:76023648854:web:5198e7a6e9ca0ff88ba1f7"
};
